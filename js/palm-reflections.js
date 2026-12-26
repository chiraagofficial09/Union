const T=window.Villa3D;
const {Reflector}=window.Villa3D;

// All positions are in the villa's Y-up coordinates, in metres. The mirrors
// sharing a plane can use one capture even when the exporter merged the mesh.
const planes=[
  ['mirror',0,10.148,[10.15,1.71,-3.36],.68],
  ['mirror',0,-10.149,[-10.15,5.31,-3.36],.68],
  ['mirror',0,10.148,[10.15,5.31,-3.36],.68],
  ['mirror',0,-7.8,[-7.81,5.31,-12.5],1.18],
  ['mirror',2,-5.804,[9.43,1.7,-5.82],.68],
  ['mirror',0,-7.642,[-7.65,5.16,-10.09],1.51],
  ['mirror',2,-2.314,[9.15,1.45,-2.29],1.49],
  ['mirror',2,-2.314,[9.15,5.05,-2.29],1.49],
  ['mirror',2,-2.314,[-9.15,5.05,-2.29],1.49]
].map(([kind,axis,d,xyz,r])=>({kind,axis,d,bounds:new T.Sphere(new T.Vector3(...xyz),r)}));

const pixelHeader=`
  uniform sampler2D reflectionImage;
  uniform mat4 reflectedFromWorld;
  uniform vec4 activePlane;
  uniform float reflectionMix;
`;
const pixelBody=`
  // Recover the pixel's world position, including assembly rig transforms.
  vec3 atWorld = cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
  float planeDistance = abs(dot(activePlane,vec4(atWorld,1.0)));
  vec4 projected = reflectedFromWorld * vec4(atWorld,1.);
  vec2 coord = projected.xy / max(projected.w,.00001);
  float facing = clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.);
  vec3 nWorld=normalize((vec4(normal,0.)*viewMatrix).xyz);
  float alignment = abs(dot(nWorld,activePlane.xyz));
`;
function applyReflection(kind,shader,uniforms){
  Object.assign(shader.uniforms,uniforms);
  const surface=kind==='pool'?`
    // Apply ripple slopes in world space to the reflection, not the pool liner.
    coord += nWorld.xz*vec2(.081,.124)*clamp(projected.w*.31,.25,1.);
    float fresnel = .0204+.9796*pow(1.-facing,5.);
    float opacityWater = .13+.87*fresnel;
    vec3 natural = texture2D(reflectionImage,clamp(coord,.002,.998)).rgb;
    outgoingLight = mix(outgoingLight,mix(vec3(.012,.18,.206),natural,
                         fresnel/opacityWater)+reflectedLight.directSpecular,reflectionMix);
    diffuseColor.a = mix(diffuseColor.a,opacityWater,reflectionMix);`
    :kind==='floor'?`
    if(reflectionMix>.001 && alignment>.95 && planeDistance<.009){
      // The roughness and view angle control the footprint of the reflected
      // image. Grazing angles reveal furniture and window frames in the glaze.
      float sheen=.155+.58*pow(1.-facing,4.);
      float keep=reflectionMix*sheen*(1.-smoothstep(.21,.62,roughnessFactor));
      vec2 delta=(.0005+roughnessFactor*.009)*vec2(.7,1.45);
      vec3 glaze=texture2D(reflectionImage,coord).rgb*.28;
      glaze+=.18*(texture2D(reflectionImage,coord+delta).rgb+
        texture2D(reflectionImage,coord-delta).rgb+
        texture2D(reflectionImage,coord+vec2(delta.x,-delta.y)).rgb+
        texture2D(reflectionImage,coord-vec2(delta.x,-delta.y)).rgb);
      outgoingLight=mix(outgoingLight,glaze,keep);
    }`
    :kind==='mirror'?`
    float keep=reflectionMix*(1.-smoothstep(.022,.052,planeDistance))*smoothstep(.91,.99,alignment);
    outgoingLight = mix(outgoingLight,texture2D(reflectionImage,clamp(coord,.002,.998)).rgb*.92,keep);`
    :`
    float keep=reflectionMix*(1.-smoothstep(.09,.19,planeDistance))*smoothstep(.93,.99,alignment);
    float fresnel=.042+.958*pow(1.-facing,5.);
    // A thin architectural pane has two air/glass interfaces.
    float reflectance = 2.*fresnel/(1.+fresnel);
    outgoingLight = mix(outgoingLight,texture2D(reflectionImage,clamp(coord,.002,.998)).rgb,keep);
    diffuseColor.a=mix(diffuseColor.a,min(.96,reflectance+.014),keep);`;
  shader.fragmentShader=pixelHeader+shader.fragmentShader.replace('#include <opaque_fragment>',
    pixelBody+surface+'\n#include <opaque_fragment>');
}

// One visible plane per frame. The reflected camera is clipped against the
// selected surface. All other reflective materials use the local light probes.
export function reflections(renderer,scene,mobile){
  const target=new Reflector(new T.PlaneGeometry(1,1),{
    textureWidth:mobile?384:768,textureHeight:mobile?384:768,multisample:0,clipBias:.00004
  });
  const reflected=target.getRenderTarget();
  const blank=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);
  blank.needsUpdate=true;
  const image={value:blank},matrix={value:new T.Matrix4()},plane={value:new T.Vector4()};
  const weights={floor:{value:0},mirror:{value:0},pool:{value:0},window:{value:0}};
  const objects={floor:[],mirror:[],pool:[],window:[]};
  const seen=new WeakSet();
  function attach(o,register=true){
    if(!o.isMesh)return;
    const mat=o.material;
    const kind=mat.userData.floorReflection?'floor':mat.name==='Silvered mirror'?'mirror':mat.name==='Pool | clear water'?'pool':
      mat.name.startsWith('Low iron')?'window':null;
    if(!kind)return;
    if(register)objects[kind].push(o);
    if(seen.has(mat))return;
    seen.add(mat);
    const uniforms={reflectionImage:image,reflectedFromWorld:matrix,activePlane:plane,reflectionMix:weights[kind]};
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.onBeforeCompile=shader=>{
      compile(shader);
      applyReflection(kind,shader,uniforms);
    };
    mat.customProgramCacheKey=()=>key+kind+'-planar'+(mat.lightMap?'-light':'');
    mat.needsUpdate=true;
  }
  scene.traverse(attach);
  const frustum=new T.Frustum(),projection=new T.Matrix4(),inverse=new T.Matrix4();
  const normal=new T.Vector3(),forward=new T.Vector3(0,0,1);
  const projected=new T.Vector3();
  const poolBox=new T.Box3(new T.Vector3(-5.99,-.13,-20.61),new T.Vector3(5.99,-.10,-16.76));
  const pool={kind:'pool',axis:1,d:-.116};
  const ground={kind:'floor',axis:1,d:0},upper={kind:'floor',axis:1,d:3.6};
  const street={kind:'window',axis:2,d:-.078};
  const terrace={kind:'window',axis:2,d:-14.18};
  function choose(camera,assembled){
    const p=camera.position;
    if(assembled){
      let best=null,score=Infinity;
      for(const prop of planes){
        const distance=prop.bounds.center.distanceTo(p);
        if(distance>4.1||!frustum.intersectsSphere(prop.bounds))continue;
        projected.copy(prop.bounds.center).applyMatrix4(camera.matrixWorldInverse);
        if(projected.z>-.16)continue;
        projected.applyMatrix4(camera.projectionMatrix);
        const next=distance*(1+projected.x**2+projected.y**2);
        if(next<score){
          best=prop;
          score=next;
        }
      }
      if(best)return best;
      if(p.z<0 && p.z> -13.9 && Math.abs(p.x)<10.4 && camera.rotation.x<.4){
        if(p.y>4.1)return upper;
        if(p.y>.4 && p.y<3.05)return ground;
      }
      if(p.z<-7.3 && frustum.intersectsBox(poolBox))return pool;
    }
    if(p.z>.42)return street;
    if(p.z<-6.2&&Math.abs(p.z-terrace.d)>.28)return terrace;
    return null;
  }
  function update(camera,assembled){
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const selected=choose(camera,assembled);
    for(const w of Object.values(weights))w.value=0;
    if(!selected)return;
    const {axis,d,kind}=selected;
    const sign=camera.position.getComponent(axis)>d?1:-1;
    normal.set(0,0,0).setComponent(axis,sign);
    plane.value.set(normal.x,normal.y,normal.z,-d*sign);
    target.position.set(0,0,0).setComponent(axis,d);
    target.quaternion.setFromUnitVectors(forward,normal);
    target.updateMatrixWorld();
    image.value=blank; // Never sample a render target while writing into it.
    for(const o of objects[kind])o.visible=false;
    try{
      target.onBeforeRender(renderer,scene,camera);
      matrix.value.copy(target.material.uniforms.textureMatrix.value).multiply(inverse.copy(target.matrixWorld).invert());
      image.value=reflected.texture;
      weights[kind].value=kind==='floor'?T.MathUtils.smoothstep(-camera.position.z,0,1.1)*
        T.MathUtils.smoothstep(camera.position.z,-13.9,-12.6)*(1-T.MathUtils.smoothstep(camera.rotation.x,.2,.4)):1;
    }finally{
      for(const o of objects[kind])o.visible=true;
    }
  }
  // Reflections render in linear colour. The screen's tone-mapped shader
  // programs cannot be reused for this pass when a new plane comes into view.
  function prepare(camera,root=scene){
    const previous=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(reflected);
      // compileAsync queues work synchronously. Restore the target before
      // awaiting it so the active tour never draws into this texture.
      return renderer.compileAsync(root,camera,scene);
    }finally{
      renderer.setRenderTarget(previous);
    }
  }
  function poolVisible(camera){
    const p=camera.position;
    // Avoid running an idle animation in rooms behind the solid front walls.
    const terrace=p.z< -13.85;
    const glazing=p.z< -7.3 && p.x> -7.55 && p.x<4.65;
    return (terrace||glazing) && frustum.intersectsBox(poolBox);
  }
  function suspend(){
    const values=Object.values(weights).map(w=>w.value);
    for(const w of Object.values(weights))w.value=0;
    return ()=>Object.values(weights).forEach((w,i)=>w.value=values[i]);
  }
  return {prepare,attach,update,poolVisible,suspend,dispose(){
    target.geometry.dispose();
    target.dispose();
    blank.dispose();
  }};
}
