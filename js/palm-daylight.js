import {villaPalette} from './palm-glaze.js';
const T=window.Villa3D;

// The light atlases store sqrt(linear irradiance / 8). Keep that indoor bounce,
// then add shadowed directional light at the current assembly pose.
function bouncedLight(shader){
  shader.fragmentShader=shader.fragmentShader.replace(
    'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;',
    `vec3 energy=texture2D(lightMap,vLightMapUv).rgb;
     vec3 totalDiffuse=diffuseColor.rgb*(energy*energy*8.*.67*lightMapIntensity+.006)
                       +reflectedLight.directDiffuse*.96;`
  ).replace('vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;',
    'vec3 totalSpecular=reflectedLight.indirectSpecular*.50+reflectedLight.directSpecular*.74;');
}

// Furniture and curved sanitaryware have no light-map UVs. Use the original
// ceiling, window and vanity light locations in metres for their local fill.
// The broad source radius softens the inverse-square falloff near a fitting.
function fittings(shader){
  localFill(shader,false);
}

export function vanityGlaze(shader){
  localFill(shader,true);
}

function localFill(shader,polished){
  const lamp=`
    vec3 fixture(vec3 at,vec3 light,vec3 n,vec3 flux,float size){
      vec3 delta=light-at;
      float d2=dot(delta,delta);
      float lightCos=max(0.,dot(n,delta)*inversesqrt(max(d2,.001)));
      return lightCos*flux/(d2+size*size);
    }`;
  shader.fragmentShader=lamp+'\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    vec3 at=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    if(at.z<0.&&at.z> -14.16&&abs(at.x)<10.5&&at.y<7.){
      vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);
      vec3 diffuseFill=vec3(0.);
      vec3 warm=vec3(1.,.82,.63);
      float level=at.y>3.51?3.6:0.;
      vec3 ceiling=at,halo=at;
      if(abs(at.x)>7.7&&at.z> -5.42){
        ceiling=vec3(sign(at.x)*8.95,level+3.18,-3.66);
        if(at.z> -2.28)ceiling.z=-1.49;
        halo=vec3(sign(at.x)*10.19,level+1.72,-3.36);
        diffuseFill=fixture(at,ceiling,wn,vec3(5.7,5.,4.12),.8)
             +fixture(at,halo,wn,.53*warm,.52);
      }else if(at.x>7.7&&at.z> -7.65){
        ceiling=vec3(9.14,3.07,-6.94);
        halo=vec3(9.46,1.69,-5.73);
        diffuseFill=fixture(at,ceiling,wn,5.8*warm,.76)
             +fixture(at,halo,wn,.86*warm,.46);
      }else if(at.x< -7.68&&at.z< -10.8&&level>0.){
        ceiling=vec3(-9.17,6.62,-12.11);
        halo=vec3(-7.78,5.32,at.z< -12.48?-13.03:-11.92);
        diffuseFill=fixture(at,ceiling,wn,7.4*warm,1.)
             +fixture(at,halo,wn,.64*warm,.5);
      }else if(abs(at.x)>3.1 && at.z> -5.7){
        diffuseFill=fixture(at,vec3(sign(at.x)*5.46,level+1.9,-.55),wn,vec3(4.,4.14,4.5),1.36)
             +fixture(at,vec3(sign(at.x)*6.23,level+3.13,-5.26),wn,1.9*warm,.92);
      }else if(at.x< -3.1&&at.z< -7.65&&level>0.){
        diffuseFill=fixture(at,vec3(-5.58,5.7,-13.92),wn,vec3(6.,6.2,6.6),1.25)
             +fixture(at,vec3(-3.42,6.68,-11.55),wn,2.5*warm,.88);
      }else if(at.z< -7.65&&level==0.){
        diffuseFill=fixture(at,vec3(-1.71,4.47,-13.95),wn,vec3(10.5,11.1,11.95),3.)
             +fixture(at,vec3(-7.,2.57,-13.96),wn,vec3(4.7,5.1,5.4),2.42)
             +fixture(at,vec3(-8.89,3.23,-11.62),wn,3.5*warm,.69);
      }
      ${polished?`
      // Match the specular lobe to the two broad sources above each vanity.
      // Use a wider lobe for a finite emitter so small highlights stay stable.
      if(ceiling.y>at.y){
        vec3 view=normalize(cameraPosition-at);
        PhysicalMaterial surface=material;
        surface.roughness=max(.32,material.roughness);
        vec3 l=normalize(ceiling-at);
        vec3 h=normalize(halo-at);
        reflectedLight.directSpecular+=warm*(
          fixture(at,ceiling,wn,vec3(3.2),.8)*BRDF_GGX(l,view,wn,surface)
         +fixture(at,halo,wn,vec3(.49),.5)*BRDF_GGX(h,view,wn,surface));
        reflectedLight.indirectDiffuse*=.72;
      }`:''}
      reflectedLight.indirectDiffuse*=vec3(.85,.76,.68);
      reflectedLight.indirectDiffuse+=material.diffuseColor*diffuseFill;
    }`);
}

// A frosted diffuser transmits less light on a grazing ray. The metal neck
// also masks the source at its upper pole. Keep reflected room light separate.
export function opalGlass(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    float facingGlass=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    float pole=(vec4(normal,0.)*viewMatrix).y;
    float throughGlass=.065+.84*pow(facingGlass,1.2);
    float socketMask=1.-.88*smoothstep(.45,.995,pole);
    totalEmissiveRadiance*=throughGlass*socketMask*vec3(1.,.94,.81);
    #ifndef TONE_MAPPING
      // Retain the bright core of a diffuser in the linear reflection
      // targets. The camera-facing glass has its own exposure above.
      totalEmissiveRadiance*=6.;
    #endif`);
}

function leaves(shader){
  // Branch-level colour depends on the physical location, including instances.
  // Compute this once per vertex so movement never slides a noise map over leaves.
  shader.vertexShader='varying float vGrowth;\n'+shader.vertexShader.replace(
    '#include <project_vertex>',`#include <project_vertex>
     vec3 wp=cameraPosition+(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;
     vGrowth=.5+.24*sin(dot(wp,vec3(1.05,2.61,-.82)))+.22*cos(dot(wp,vec3(3.1,1.8,2.9)));`);
  const lighting=T.ShaderChunk.lights_fragment_begin.replace(
    /getDirectionalLightInfo\( directionalLight, directLight \);[\s\S]*?RE_Direct\(/,
    match=>match.replace('RE_Direct(',`{ float backLeaf = pow(max(0.,-dot(normal,directLight.direction)),1.5);
        float rimLeaf = pow(max(0.,-dot(normalize(vViewPosition),directLight.direction)),3.);
        reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.06,1.24,.46)
          *directLight.color*backLeaf*(.115+.15*rimLeaf); }
        RE_Direct(`));
  shader.fragmentShader='varying float vGrowth;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
      diffuseColor.rgb*=mix(vec3(.68,.87,.78),vec3(1.49,1.22,.81),vGrowth);`)
    .replace('#include <lights_fragment_begin>',lighting)
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
       reflectedLight.indirectDiffuse *= vec3(.52,.62,.47);
       reflectedLight.indirectSpecular *= .47;`);
}

function glazing(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float grazing=pow(1.-abs(dot(normalize(vViewPosition),normal)),4.);
    diffuseColor.a=mix(opacity,.81,grazing);
    #include <opaque_fragment>`);
}

// The low chassis blocks skylight under the parked cars even when the
// underside is hidden from the contact pass. Limit this to the porch paving.
function carportShade(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 paving=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    if(abs(paving.y+.016)<.005 && paving.x< -4.15 && paving.z<.1 && paving.z> -5.56){
      bool left=paving.x< -7.44;
      vec2 d=paving.xz-(left?vec2(-8.83,-2.7):vec2(-6.05,-2.64));
      float yaw=left?.055:-.035;
      d+=yaw*vec2(-d.y,d.x);
      vec2 size=left?vec2(.94,2.17):vec2(1.06,2.07);
      vec2 edge=abs(d)-size+.36;
      float body=length(max(edge,vec2(0.)))+min(0.,max(edge.x,edge.y))-.36;
      vec2 tyre=abs(vec2(d.x,d.y+(left?.17:.08)))-(left?vec2(.83,1.33):vec2(.98,1.33));
      float tyreDistance=length(tyre*vec2(.8,1.));
      float visibility=mix(.18,1.,smoothstep(-.34,.31,body));
      outgoingLight*=visibility*mix(.24,1.,smoothstep(.035,.36,tyreDistance));
    }
    #include <opaque_fragment>`);
}

// All waves use metres and elapsed seconds. Fade the displacement at the
// stone coping and combine travelling swells with two scales of capillary ripples.
function poolSurface(shader,clock){
  shader.uniforms.poolTime=clock;
  const header='uniform float poolTime;\nvarying vec2 poolSlope;\n';
  shader.vertexShader=header+shader.vertexShader.replace('#include <project_vertex>',`
    vec2 at=(modelMatrix*vec4(transformed,1.)).xz;
    float shore=smoothstep(0.,.32,min(5.98-abs(at.x),1.915-abs(at.y+18.68)));
    vec3 phase=vec3(dot(at,vec2(5.1,2.1)),dot(at,vec2(-2.6,7.2)),dot(at,vec2(-9.1,-3.8)))
               -poolTime*vec3(2.25,2.97,3.56);
    vec3 amplitude=shore*vec3(.006,.0036,.0019);
    float swell=dot(amplitude,sin(phase));
    vec3 slope=amplitude*cos(phase);
    poolSlope=vec2(dot(slope,vec3(5.1,-2.6,-9.1)),dot(slope,vec3(2.1,7.2,-3.8)));
    vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);
    mvPosition.xyz+=viewMatrix[1].xyz*swell;
    gl_Position=projectionMatrix*mvPosition;`);
  shader.fragmentShader=header+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    vec2 base=vNormalMapUv;
    vec2 breeze=texture2D(normalMap,base+poolTime*vec2(-.038,.024)).xy*2.-1.;
    vec2 crossWave=texture2D(normalMap,vec2(-base.y,base.x)*1.72+poolTime*vec2(.019,-.051)).xy*2.-1.;
    vec2 ripples=(breeze*.81+vec2(crossWave.y,-crossWave.x)*.51)*normalScale;
    normal=normalize(tbn*vec3(ripples,1.)-mat3(viewMatrix)*vec3(poolSlope.x,0.,poolSlope.y));`);
  glazing(shader);
}

function mosaic(shader,clock){
  bouncedLight(shader);
  shader.uniforms.poolTime=clock;
  shader.fragmentShader='uniform float poolTime;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 p=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    vec3 n=abs((vec4(normalize(vNormal),0.)*viewMatrix).xyz);
    // Project each submerged point back to the moving waterline. The tile
    // joints bend more at the bottom than they do along the rim.
    vec3 ray=cameraPosition-p;
    float depth=max(0.,-.116-p.y);
    vec2 hit=p.xz+ray.xz*clamp(depth/max(.001,ray.y),0.,1.);
    vec3 waves=cos(vec3(dot(hit,vec2(5.1,2.1)),dot(hit,vec2(-2.6,7.2)),dot(hit,vec2(-9.1,-3.8)))
                   -poolTime*vec3(2.25,2.97,3.56));
    vec2 bend=vec2(dot(waves,vec3(.031,-.009,-.017)),dot(waves,vec3(.013,.026,-.007)));
    p.xz+=bend*depth*.38;
    p.y+=dot(bend,normalize(ray).xz)*depth*.32;
    vec2 uv=(n.y>.65?p.xz:n.x>.65?p.zy:p.xy)*10.;
    vec2 d=abs(fract(uv)-.5);
    vec2 edge=smoothstep(vec2(.478)-fwidth(uv)*.53,vec2(.478)+fwidth(uv)*.53,d);
    float grout=max(edge.x,edge.y);
    float variation=fract(sin(dot(floor(uv),vec2(29.7,35.8)))*653.1);
    diffuseColor.rgb=mix(mix(vec3(.054,.31,.29),vec3(.13,.54,.61),variation),vec3(.025,.147,.151),grout);
    // Light concentrated by crossing wave fronts on the submerged tiles.
    vec2 q=p.xz*9.+p.y*vec2(3.,4.);
    q+=sin(q.yx*.69+poolTime*vec2(.8,-.71))*.92;
    float focus=sin(q.x+poolTime*1.17)+sin(q.y-poolTime*.94)+sin(dot(q,vec2(.82,.63))-.74*poolTime);
    float caustic=1.-smoothstep(.03,.39+fwidth(focus),abs(focus));
    diffuseColor.rgb*=.91+.48*caustic;`);
}

const finishes={
  'Board cast concrete':'concrete035','Vein cut travertine':'travertine001',
  'Smoked oak':'wood049','Pale oak':'wood049','Oiled teak':'wood049',
  'Quarter sawn walnut':'wood049','Chalk lime render':'plaster001',
  'Tropical groundcover':'ground110','Gravel and basalt':'asphalt028a',
  'Dark basalt':'concrete034','Granite pavers':'concrete035',
  'Courtyard stone':'pavingstones057',Sandstone:'travertine001'
};
// These wall scans are already shipped with the site. Use their original
// 2K colour for close views and retain the UV scale of the packed geometry.
const wallScans=new Set(['plaster001','travertine001','concrete035']);
export function surfacePrint(data){
  const scan=finishes[data.name];
  return !data.catalogue&&wallScans.has(scan)?'models/pbr/'+scan+'/color.webp':data.texture;
}
const foliage=name=>/leaves|leaflets|lawn|fern|shrub_0|flower_|calathea|shrub_sorrel|pinnae|Material_0\.00[169]$/.test(name);

export function daylight(loader,anisotropy,scans){
  const poolTime={value:0};
  const loads=new Map();
  // Neutral one-pixel maps keep the same shader variants while walking.
  // Only architectural relief is optional. Tiles keep their real maps,
  // including any finish the visitor saved or changed during the tour.
  function pixel(r,g,b){
    const map=new T.DataTexture(new Uint8Array([r,g,b,255]),1,1);
    map.needsUpdate=true;
    return map;
  }
  const smooth={normal:pixel(128,128,255),rough:pixel(82,82,82),depth:0};
  const pending=new Map();
  let refining=false;
  async function refine(redraw){
    refining=true;
    for(const {data,materials} of pending.values()){
      try{
        const detail=await relief(data);
        for(const mat of materials)setMaps(mat,detail);
        redraw();
      }catch(error){console.warn('Keeping base finish',data.name,error);}
    }
    pending.clear();
  }
  function texture(url){
    if(!loads.has(url))loads.set(url,loader.loadAsync(url).then(t=>{
      t.flipY=false;
      t.wrapS=t.wrapT=T.RepeatWrapping;
      t.anisotropy=Math.min(4,anisotropy);
      // Roughness reads green only, so an RG8 upload keeps the original
      // sampled value at every pixel while halving the GPU allocation.
      // The minimal engine bundle omits the named Three.js RGFormat export.
      if(url.endsWith('/orm_1k.webp'))t.format=T.RGFormat??1030;
      return t;
    }).catch(error=>{loads.delete(url);throw error;}));
    return loads.get(url);
  }
  async function relief(data){
    const key=finishes[data.name],tile=data.catalogue;
    if(!tile&&!key)return null;
    // All catalogue finishes share identical normal and roughness images.
    // Reuse the pair already loaded for the default porcelain.
    const base=tile?'tiles/'+villaPalette.floor+'/sm_':'models/pbr/'+key+'/';
    const [normal,rough]=await Promise.all([
      texture(base+(tile?'nor.webp':key==='plaster001'?'normal.webp':'normal_1k.webp')),
      texture(base+(tile?'rough.webp':'orm_1k.webp'))
    ]);
    return {normal,rough,depth:tile?.17:key==='plaster001'?.26:key==='wood049'?.53:key==='travertine001'?.86:.57};
  }
  function setMaps(mat,detail){
    if(!detail)return;
    mat.normalMap=detail.normal;
    mat.normalScale.set(detail.depth,-detail.depth);
    mat.roughnessMap=detail.rough;
  }
  async function assign(mat,data,pane,water){
    const key=finishes[data.name];
    const defer=!refining&&key&&!data.catalogue&&!data.surface&&!scans[data.name];
    if(defer){
      if(!pending.has(key))pending.set(key,{data,materials:[]});
      pending.get(key).materials.push(mat);
    }
    const detail=defer?smooth:await relief(data);
    setMaps(mat,detail);
    if(scans[data.name]){
      mat.normalMap=await texture('models/palm-live/relief/'+scans[data.name]+'.webp');
      const strength=foliage(data.name)?.35:.49;
      mat.normalScale.set(strength,-strength);
    }
    if(data.baked)mat.onBeforeCompile=bouncedLight;
    else if(!data.emission&&!data.alpha&&!/palm|tree|shrub|Lawn|branch|stem|street|flower/i.test(data.name))mat.onBeforeCompile=fittings;
    if(data.name==='Hand glazed sea-green mosaic')mat.onBeforeCompile=shader=>mosaic(shader,poolTime);
    if(data.name==='Hand blown opal'){
      mat.onBeforeCompile=opalGlass;
      mat.roughness=.23;
      mat.color.setRGB(.41,.37,.32);
      mat.emissive.multiplyScalar(.82);
    }
    if(foliage(data.name)){
      mat.side=T.DoubleSide;
      mat.roughness=.61;
      mat.metalness=0;
      mat.envMapIntensity=.44;
      mat.onBeforeCompile=leaves;
      if(data.name.startsWith('Coconut leaflets'))mat.color.setRGB(.125,.257,.034);
      if(data.name.startsWith('Understorey shrub leaves'))mat.color.setRGB(.032,.103,.016);
    }
    if(pane)mat.onBeforeCompile=glazing;
    if(water){
      mat.normalMap=await texture('models/pbr/water/normal.webp');
      mat.normalMap.repeat.set(1.57,2.36);
      mat.normalScale.set(.24,-.22);
      mat.onBeforeCompile=shader=>poolSurface(shader,poolTime);
    }
    // Keep the measured base roughness. The packed green channel contains
    // relatively dark values on the polished travertine scan.
    if(detail){
      const previous=mat.onBeforeCompile;
      mat.onBeforeCompile=shader=>{
        previous(shader);
        // Keep the lime wash fine on large ceilings and across window reveals.
        if(data.name==='Chalk lime render'){
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
            T.ShaderChunk.map_fragment.replace('diffuseColor *= sampledDiffuseColor;',
              'diffuseColor.rgb *= sampledDiffuseColor.rgb+vec3(.026,.025,.018);'));
        }
        shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
          T.ShaderChunk.roughnessmap_fragment.replace('roughnessFactor *= texelRoughness.g;',
            'roughnessFactor = clamp(roughnessFactor + (texelRoughness.g - .32) * .21, .12, .94);'));
      };
      mat.customProgramCacheKey=()=>data.name==='Chalk lime render'?'daylight-lime':data.baked?'daylight-baked-relief':previous===fittings?'daylight-fitted-relief':'daylight-relief';
    }
    if(data.name==='Vein cut travertine'&&data.zone==='house'&&data.baked&&!data.surface){
      const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
      mat.onBeforeCompile=shader=>{compile(shader);carportShade(shader);};
      mat.customProgramCacheKey=()=>key+'-porch';
    }
    return detail;
  }
  function plant(geometry,library){
    const scans=new Map([...library.values()].map(m=>[m.name,m]));
    geometry.traverse(obj=>{
      if(!obj.isMesh)return;
      const name=obj.material.name;
      if(name==='pinnae'||name==='bark'){
        const mat=new T.MeshStandardMaterial({name,vertexColors:true,side:T.DoubleSide,roughness:.79});
        if(name==='pinnae'){
          mat.roughness=.59;
          mat.envMapIntensity=.37;
          mat.onBeforeCompile=leaves;
        }
        obj.material=mat;
      }else{
        const m=scans.get(name);
        if(!m)throw Error('Missing landscape finish '+name);
        obj.material=m;
      }
      obj.receiveShadow=true;
      obj.castShadow=!/shrub|fern/.test(name);
    });
  }
  return {assign,plant,relief,setMaps,texture,poolTime,refine};
}
