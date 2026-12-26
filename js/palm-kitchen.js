const T=window.Villa3D;

// Local material variants keep the chair fabric, timber and brass elsewhere
// in the villa independent of the dining room. The swatches use linear RGB.
const profiles={
  table:     [[.245,.177,.125],.265,0,.6],
  pedestals: [[.78,.73,.68],.42,0,.43],
  pantry:    [[.304,.242,.197],.34,0,.7],
  drawers:   [[.332,.261,.201],.33,0,.7],
  islandBase:[[.316,.251,.199],.34,0,.77],
  flutes:    [[.274,.211,.156],.36,0,.58],
  skirts:    [[.243,.175,.112],.29,0,.47],
  island:    [[.97,.946,.915],.19,0,1.29],
  cupboards: [[.66,.586,.488],.32,.03,.71],
  fridge:    [[.135,.135,.135],.31,.86,.55],
  handles:   [[.53,.335,.158],.265,.93,.61],
  porcelain: [null,.185,0,.63],
  stoneware: [null,.49,0,.58],
  gold:      [null,.183,.96,.56],
  steel:     [null,.2,.93,.5],
  enamel:    [null,.074,.24,.46],
  lacquer:   [null,.146,.18,.54],
  leaves:    [null,.59,0,.48],
  wax:       [null,.65,0,.48],
  glass:     [null,.039,.91,1.04],
  linen:     [null,.88,0,.46],
  fruit:     [null,.39,0,.27],
  weave:     [null,.81,0,.45],
  display:   [null,.42,0,.34]
};

// Keep soft shadows at the contact line even when a plate is offscreen.
// Distances are measured from the actual centres in the furniture plan.
const shade={
  table:`
    vec2 centre=roomPos.xz+vec2(5.032,10.784);
    vec2 pair=abs(centre);
    float row=clamp(round((centre.y+.019)/1.031),-1.,1.)*1.031-.019;
    float plates=min(length(vec2(pair.x-.296,centre.y-row)),length(pair-vec2(0.,1.368)));
    float candles=length(abs(vec2(centre.x-.0215,abs(centre.y+.058)))-vec2(.0445,.597));
    float foot=min(plates-.172,min(candles-.04,length(centre)-.072));
    outgoingLight*=mix(.36,1.,smoothstep(-.013,.059,foot));
    outgoingLight*=1.-.17*exp(-16.*max(foot,0.));
  `,
  pedestals:`
    outgoingLight*=.32+.46*smoothstep(.0,.14,roomPos.y)*(1.-smoothstep(.24,.82,roomPos.y));
  `,
  chairs:`
    float under=1.-smoothstep(.44,.94,abs(roomPos.x+5.033));
    outgoingLight*=.83-.34*under*(1.-smoothstep(.39,.72,roomPos.y));
  `,
  flutes:`
    float depth=roomPos.x+7.239;
    float edge=smoothstep(-.014,.017,depth);
    outgoingLight*=.43+.53*edge;
    outgoingLight+=vec3(.142,.076,.026)*edge*exp(-8.*abs(.882-roomPos.y));
  `,
  island:`
    vec2 st=roomPos.xz;
    float bowl=length((st+vec2(7.591,10.802))*vec2(.94,1.13))-.112;
    float tap=length(st+vec2(7.553,11.744))-.034;
    float pot=length(st+vec2(7.52,12.631))-.059;
    float soap=length(st+vec2(7.57,12.01))-.039;
    float space=min(min(bowl,pot),min(tap,soap));
    outgoingLight*=.46+.54*smoothstep(-.012,.055,space);
    outgoingLight*=1.-.27*exp(-13.*max(bowl,0.));
  `,
  gold:`
    outgoingLight*=.7;
  `,
  enamel:`
    if(roomPos.x< -9.6&&roomPos.y<1.){
      float kettle=length(roomPos.xz+vec2(9.838,12.023));
      outgoingLight*=.25*smoothstep(.05,.162,kettle);
    }
  `,
  lacquer:`
    if(abs(roomPos.x+9.443)<.006&&roomPos.z < -10.3&&roomPos.z> -10.84){
      float height=mod(roomPos.y-.981+.2925,.585)-.2925;
      float band=abs(height);
      float racks=1.-smoothstep(.001,.004,abs(abs(height-.02)-.068));
      float side=abs(roomPos.z+10.581);
      float mask=(1.-smoothstep(.135,.157,band))*(1.-smoothstep(.2,.225,side));
      outgoingLight*=.25+.2*mask;
      outgoingLight+=vec3(.038,.033,.026)*mask*racks;
    }
  `
};
const chairs={
  'fabric Mystere Mango Velvet':[[.265,.17,.103],.78,0,.46],
  metal:[[.118,.088,.057],.29,.88,.75],
  'wood Brown':[[.48,.33,.23],.34,0,.55]
};

export function finishKitchen(mat,role){
  const [color,roughness,metalness,gain]=role==='chairs'?chairs[mat.name]:profiles[role];
  if(color)mat.color.setRGB(...color);
  else mat.color.setScalar(1);
  mat.roughness=roughness;
  mat.metalness=metalness;
  mat.envMapIntensity=gain;
  if(mat.normalMap&&/^(drawers|pantry|islandBase|flutes|table)$/.test(role))
    mat.normalScale.set(.23,-.23);
  if(role==='leaves')mat.side=T.DoubleSide;
  if(role==='glass'){
    mat.opacity=.105;
    mat.side=T.FrontSide;
  }
  if(role==='display'){
    mat.emissive.setRGB(1.05,.61,.23);
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance*=vColor.rgb;');
    };
    return;
  }
  const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  // Colours, gloss and metalness are uniforms. Only roles with different
  // shader code need a separate program in each lighting pass.
  const variant=shade[role]||role==='glass'||role==='fruit'?role:'common';
  mat.customProgramCacheKey=()=>key+'-kitchen-'+variant;
  mat.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    // Parallax correct the shared local probe against the ceiling, walls
    // and garden glazing. The reflected window tracks the tour viewpoint.
    const ibl=T.ShaderChunk.envmap_physical_pars_fragment.replace(
      'vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec,',`
        vec3 atKitchen=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec3 wall=mix(vec3(-10.35,0.,-14.12),vec3(.44,3.32,-7.97),step(vec3(0.),reflectVec));
        vec3 planes=abs(wall-atKitchen)/max(abs(reflectVec),vec3(.0001));
        float travel=max(0.,min(planes.x,min(planes.y,planes.z)));
        vec3 hit=atKitchen+travel*reflectVec;
        reflectVec=normalize(hit-vec3(-6.31,1.51,-11.12));
        vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec,`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',ibl);
    if(role==='glass'){
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 atGlass=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.5);
        float stem=1.-smoothstep(.887,.901,atGlass.y);
        float lip=smoothstep(1.003,1.007,atGlass.y);
        diffuseColor.a=.062+.59*rim+.39*stem+.34*lip;
        vec3 reflected=reflect(-normalize(vViewPosition),normal);
        vec3 worldRay=(vec4(reflected,0.)*viewMatrix).xyz;
        float window=smoothstep(.72,.94,-worldRay.z);
        outgoingLight=mix(outgoingLight*.76,vec3(.14,.135,.127),.48*rim+.24*stem);
        outgoingLight+=vec3(.57)*lip+vec3(.46,.53,.62)*window+rim*.18;
        #include <opaque_fragment>`);
      return;
    }
    if(role==='fruit'){
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec3 skinPos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec3 cell=fract(floor(skinPos*720.)*vec3(.1031,.11369,.13787));
        cell+=dot(cell,cell.yzx+19.19);
        float pores=mix(fract((cell.x+cell.y)*cell.z),.5,smoothstep(.0008,.003,length(fwidth(skinPos))));
        diffuseColor.rgb*=.723+.23*pores;
        roughnessFactor+=.21*(pores-.5);`);
    }
    // The two pendant rails and the under-cabinet strip. The finite radius
    // limits highlight brightness on small fittings and close-up glass.
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 roomPos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      vec3 roomNormal=normalize((vec4(normal,0.)*viewMatrix).xyz);
      vec3 toEye=normalize(cameraPosition-roomPos);
      vec3 ray=reflect(-toEye,roomNormal);
      vec3 bulb;
      float radius;
      if(roomPos.x < -9.19){
        bulb=vec3(-9.92,1.66,clamp(roomPos.z,-13.77,-10.9));
        radius=.093;
      }else if(roomPos.x < -6.36){
        bulb=vec3(-7.581,2.19,-11.546+.923*clamp(round((roomPos.z+11.546)/.923),-1.,1.));
        radius=.164;
      }else{
        bulb=vec3(-5.026,2.233,-10.762+.98*clamp(round((roomPos.z+10.762)/.98),-1.,1.));
        radius=.173;
      }
      vec3 delta=bulb-roomPos;
      float d2=dot(delta,delta)+.001;
      vec3 incoming=delta*inversesqrt(d2);
      float facing=max(0.,dot(roomNormal,incoming));
      float spread=radius*radius/d2+.68*pow(roughnessFactor,4.);
      float spot=exp(-max(0.,1.-dot(ray,incoming))*1.85/spread);
      vec3 lamplight=vec3(1.,.785,.545);
      vec3 spec=mix(vec3(.04),diffuseColor.rgb,metalnessFactor);
      float cone=spot*radius*radius/max(.00001,d2*spread);
      outgoingLight+=lamplight*facing*(.085*diffuseColor.rgb*(1.-metalnessFactor)/(d2+.38)+2.1*cone*spec);
      ${shade[role]||''}
      #include <opaque_fragment>`);
  };
}
