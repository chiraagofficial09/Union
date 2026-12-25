const T=window.Villa3D;
import {rippleAt,rippleDuration,rippleShader} from './tile-ripple.js';

// The room models project tile UVs in metres. The villa packs many faces
// together, so measure in world metres instead. A wave crosses seams and
// waterfall edges continuously and appears at the same spot in the mirror.
const reveal=`
  float tileCoverage=1.;
  float tileWeight=1.;
  vec3 tileGlow=vec3(0.);
  vec2 uvBefore=(previousUv*vec3(vMapUv,1.)).xy;
  if(tileChange.y>0.){
    vec3 point=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    float distanceM=distance(point,tileOrigin);
    tileWeight=rippleWeight(distanceM,tileChange.x);
    tileGlow=rippleGlow(distanceM,tileChange.x,tileChange.z);
    if(tileChange.y==1.){
      diffuseColor.rgb=mix(diffuse*texture2D(previousPrint,uvBefore).rgb,diffuseColor.rgb,tileWeight);
    }else{
      // A newly tiled plaster panel has the real wall behind it. Let the
      // bright edge show over both the original and the tiled side.
      float cover=tileChange.y==2.?tileWeight:1.-tileWeight;
      tileCoverage=max(cover,min(1.,tileGlow.r));
    }
  }`;

// For changes made from the menu, aim at the part of the selected
// surface in front of the visitor, even for the shared ground floor.
function rippleBounds(item,camera,origin){
  const meshes=item.patch?[item.patch]:item.meshes;
  const bounds=new T.Box3();
  for(const mesh of meshes)bounds.expandByObject(mesh);
  if(!origin){
    const ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector2(0,-.42),camera);
    origin=ray.intersectObjects(meshes,false)[0]?.point;
    if(!origin){
      const centre=bounds.getCenter(new T.Vector3());
      const size=bounds.getSize(new T.Vector3());
      if(size.y<.3&&size.length()>6){
        const ahead=camera.getWorldDirection(new T.Vector3()).multiplyScalar(2).add(camera.position);
        origin=bounds.clampPoint(ahead,centre);
      }else origin=centre;
    }
  }
  // Most rooms occupy one material. The entrance, kitchen and lounge
  // share a single 25 m floor, and the pool deck wraps the whole pool.
  // Keep the local wave at room scale before reaching those distant cuts.
  const diagonal=bounds.getSize(new T.Vector3()).length();
  const far=bounds.max.clone().sub(origin).max(origin.clone().sub(bounds.min)).length()+.32;
  const local=Math.min(diagonal,Math.max(3.8,2.4*camera.position.distanceTo(origin)),8.25);
  const radius=diagonal>10?local:diagonal;
  return {origin,radius,extra:Math.max(0,far-radius)};
}

export function tileReveals(){
  const bindings=new WeakMap(),running=new Map();
  function attach(mat){
    const uniforms={
      tileOrigin:{value:new T.Vector3()},tileChange:{value:new T.Vector3()},
      previousPrint:{value:null},previousNormal:{value:null},previousRough:{value:null},
      previousUv:{value:new T.Matrix3()}
    };
    bindings.set(mat,uniforms);
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-room-ripple';
    mat.onBeforeCompile=(shader,renderer)=>{
      compile(shader,renderer);
      Object.assign(shader.uniforms,uniforms);
      const normals=T.ShaderChunk.normal_fragment_maps.replaceAll(
        'texture2D( normalMap, vNormalMapUv )',
        '(tileChange.y==1.?mix(texture2D(previousNormal,uvBefore),texture2D(normalMap,vNormalMapUv),tileWeight):texture2D(normalMap,vNormalMapUv))');
      shader.fragmentShader=rippleShader+`
        uniform vec3 tileOrigin,tileChange;
        uniform sampler2D previousPrint,previousNormal,previousRough;
        uniform mat3 previousUv;
      `+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+reveal)
        .replace('vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );',`
          vec4 texelRoughness=texture2D(roughnessMap,vRoughnessMapUv);
          if(tileChange.y==1.)texelRoughness=mix(texture2D(previousRough,uvBefore),texelRoughness,tileWeight);`)
        .replace('#include <normal_fragment_maps>',normals)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          totalEmissiveRadiance+=tileGlow;`)
        .replace('#include <opaque_fragment>',`#include <opaque_fragment>
          gl_FragColor.a*=tileCoverage;`);
    };
  }

  function start(item,camera,picked,previous,release,removing=false){
    const mat=item.mat,u=bindings.get(mat);
    const {origin,radius,extra}=rippleBounds(item,camera,picked);
    u.tileOrigin.value.copy(origin);
    u.tileChange.value.set(0,previous?1:removing?3:2,1);
    if(previous){
      previous.map.updateMatrix();
      mat.map.updateMatrix();
      u.previousPrint.value=previous.map;
      u.previousNormal.value=previous.normal;
      u.previousRough.value=previous.rough;
      u.previousUv.value.copy(previous.map.matrix).multiply(new T.Matrix3().copy(mat.map.matrix).invert());
    }else{
      mat.blending=T.CustomBlending;
      mat.blendSrcAlpha=T.OneFactor;
      mat.blendDstAlpha=T.OneMinusSrcAlphaFactor;
    }
    const effect={startTime:null,radius,extra};
    effect.end=()=>{
      running.delete(item);
      u.tileChange.value.set(0,0,0);
      u.previousPrint.value=u.previousNormal.value=u.previousRough.value=null;
      mat.blending=T.NormalBlending;
      release();
    };
    running.set(item,effect);
  }

  function settle(item){
    running.get(item)?.end();
  }
  function update(now,immediate=false){
    for(const [item,effect] of running){
      effect.startTime??=now;
      const t=(now-effect.startTime)/rippleDuration;
      if(immediate||t>=1){effect.end();continue;}
      const {radius,ring}=rippleAt(t,effect.radius);
      const change=bindings.get(item.mat).tileChange.value;
      change.x=radius+effect.extra*T.MathUtils.smoothstep(t,.47,1);
      change.z=ring;
    }
    return running.size>0;
  }
  return {attach,start,settle,update};
}
