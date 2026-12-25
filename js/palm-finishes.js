const {Vector4}=window.Villa3D;

// Texture repeat in metres, base colour modulation, relief and roughness variation.
// Use a finer version of the same weave for soft furnishings than for the rugs.
const profiles=[
  [/^Jute$/,                            'linen',   .95,1.25,.65,.14],
  [/^(Linen|Cinnamon linen|Ocean washed linen|Cushion \| .+)$/, 'linen',.46,.74,.42,.10],
  [/^(Boucle|Pewter velvet|Moss cotton|Fresh cotton|Ochre)$/, 'cotton',.61,.84,.54,.13],
  [/^(Material_0|fabric Mystere Mango Velvet|bed base|mid_century_lounge_chair)$/, 'cotton',.77,1.12,.56,.16],
  [/^(Sofa_01|modern_arm_chair_01_pillow|pillow .+|bed back|bedsheet|blanket|cloth)$/, 'linen',.72,.87,.40,.13],
  [/^(Satin champagne|Antique brass|Dark patinated brass|Bronze anodised|Chrome)$/, 'brushed',.28,.19,.14,.22],
  [/^(Vitreous porcelain|Bone china|Hand blown opal)$/, 'mineral',.23,.045,.025,.047],
  [/^(Chalk lime render|Clay plaster)$/, 'mineral',.31,.23,.24,.065],
  [/^Parchment$/, 'mineral',.67,.18,.25,.065],
  [/^(Vein cut travertine|Sandstone|Board cast concrete)$/, 'mineral',.58,.27,.32,.09],
  [/^(bark|Coconut palm trunk.*|Coconut palm leaf scars.*|Palm root boss.*)$/, 'bark',1.05,1.10,.70,.14],
  [/^(Smoked oak|Quarter sawn walnut|Pale oak|Oiled teak)$/, 'oak',.92,.19,.24,.11]
];

// Project onto all three axes even when the original mesh has no UVs.
// Exclude translation so the texture moves with each assembly.
function project(mat,map,profile){
  const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  const parameters=new Vector4(...profile.slice(2));
  mat.customProgramCacheKey=()=>key+'-grain';
  mat.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    shader.uniforms.grainMap={value:map};
    shader.uniforms.grainParams={value:parameters};
    const varying='varying vec3 vGrainPosition;\n';
    shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec3 localGrain=transformed;
      #ifdef USE_INSTANCING
        localGrain=mat3(instanceMatrix)*localGrain;
      #endif
      vGrainPosition=mat3(modelMatrix)*localGrain;`);
    shader.fragmentShader=varying+`uniform sampler2D grainMap;
      uniform vec4 grainParams;
    `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      ${shader.uniforms.hasTileJoints?'if(!hasTileJoints)':''}{
      vec3 grainNormal=normalize((vec4(normal,0.)*viewMatrix).xyz);
      vec3 wt=grainNormal*grainNormal;
      wt*=wt;
      wt/=max(dot(wt,vec3(1.)),.0001);
      vec3 gp=vGrainPosition/grainParams.x;
      vec3 aX=texture2D(grainMap,gp.zy).rgb-.5;
      vec3 aY=texture2D(grainMap,gp.xz).rgb-.5;
      vec3 aZ=texture2D(grainMap,gp.xy).rgb-.5;
      float tooth=dot(vec3(aX.b,aY.b,aZ.b),wt);
      vec3 slope=wt.x*vec3(0.,-aX.g,aX.r)+wt.y*vec3(aY.r,0.,-aY.g)+wt.z*vec3(aZ.r,-aZ.g,0.);
      normal=normalize(normal+mat3(viewMatrix)*slope*2.*grainParams.z);
      diffuseColor.rgb*=1.+tooth*grainParams.y;
      roughnessFactor=clamp(roughnessFactor-tooth*grainParams.w,.08,1.);
      }`);
  };
}

export async function applyFinishes(scene,texture){
  const jobs=new Map();
  scene.traverse(obj=>{
    if(!obj.isMesh||jobs.has(obj.material))return;
    const mat=obj.material;
    const profile=profiles.find(([pattern])=>pattern.test(mat.name));
    if(!profile)return;
    const task=texture('models/palm-live/finishes/'+profile[1]+'.webp');
    jobs.set(mat,task.then(map=>project(mat,map,profile)));
  });
  await Promise.all(jobs.values());
}

// Each catalogue print holds four columns and two rows of 60 × 120 cm tiles.
// Estimate the joint coverage inside a pixel so the grout survives minification.
export function tileJoints(mat,enabled){
  const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  const uniform={value:enabled};
  mat.customProgramCacheKey=()=>key+'-porcelain';
  mat.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    shader.uniforms.hasTileJoints=uniform;
    shader.fragmentShader='uniform bool hasTileJoints;\n'+shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',`
      if(hasTileJoints){
        vec2 cells=vec2(4.,2.);
        vec2 dist=abs(fract(vMapUv*cells+.5)-.5)/cells;
        vec2 footprint=max(fwidth(vMapUv),vec2(.00001));
        vec2 coverage=clamp((min(dist+.5*footprint,vec2(.00054))-
          max(dist-.5*footprint,vec2(-.00054)))/footprint,0.,1.);
        float joint=max(coverage.x,coverage.y);
        diffuseColor.rgb*=1.-.39*joint;
        roughnessFactor=mix(roughnessFactor,.78,joint);
      }
      #include <normal_fragment_begin>`);
  };
  return uniform;
}
