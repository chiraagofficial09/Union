const T=window.Villa3D;

// Short-range ambient occlusion for contact points on the actual moving model.
// Use the geometric normal here so pore and weave textures stay in the BRDF.
export function contacts(renderer,scene,mobile){
  const normals=new T.WebGLRenderTarget(1,1,{
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  });
  const occlusion=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const surface=new T.MeshNormalMaterial({side:T.DoubleSide});
  const nearFar=new T.Vector2();
  const invFocal=new T.Vector2();
  const screen=new T.Vector2();
  const active={value:false},view=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const plane=new T.PlaneGeometry(2,2);
  const pass=new T.Mesh(plane,new T.ShaderMaterial({
    uniforms:{
      normalBuffer:{value:normals.texture},zBuffer:{value:normals.depthTexture},
      lens:{value:invFocal},bounds:{value:nearFar},pixels:{value:new T.Vector2()}
    },
    depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D normalBuffer,zBuffer;
      uniform vec2 lens,bounds,pixels;
      vec3 positionAt(vec2 uv){
        float z=textureLod(zBuffer,uv,0.).x;
        float depth=bounds.x*bounds.y/mix(bounds.y,bounds.x,z);
        return vec3((2.*uv-1.)*lens,-1.)*depth;
      }
      // Only round neighbouring faces close in depth, never across a distant silhouette.
      vec3 bevel(vec2 offsetUV,vec3 p,vec3 n,float reach){
        vec2 at=coord+offsetUV;
        vec3 delta=positionAt(at)-p;
        vec3 other=textureLod(normalBuffer,at,0.).xyz*2.-1.;
        float cosine=dot(n,other);
        float corner=smoothstep(-.35,.02,cosine)*(1.-smoothstep(.64,.97,cosine));
        return (other-n)*corner*(1.-smoothstep(reach,reach*2.3,length(delta)));
      }
      void main(){
        vec3 p=positionAt(coord);
        if(p.z< -29.){gl_FragColor=vec4(1.,.5,.5,.5);return;}
        vec3 n=textureLod(normalBuffer,coord,0.).xyz*2.-1.;
        float radius=clamp(-p.z*.065,.16,.54);
        vec2 uvRadius=min(radius/(-2.*p.z*lens),pixels*75.);
        float angle=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        vec2 axis=vec2(cos(angle),sin(angle));
        float ao=0.;
        const int COUNT=${mobile?9:15};
        for(int i=0;i<COUNT;i++){
          float f=(float(i)+.5)/float(COUNT);
          vec2 uv=coord+axis*(uvRadius*(.045+.955*f*f)+pixels*1.25);
          uv=(floor(uv/pixels)+.5)*pixels;
          vec3 d=positionAt(uv)-p;
          float len=max(.0001,length(d));
          float facing=max(0.,(dot(n,d)-.0018)/len-.055);
          ao+=facing*(1.-smoothstep(.015,radius,len));
          axis=mat2(-.737369,.67549,-.67549,-.737369)*axis;
        }
        float attenuation=1.-min(.58,ao*(2.33/float(COUNT)))*(1.-smoothstep(20.,29.,-p.z));
        float footprint=-2.*p.z*lens.x*pixels.x;
        float reach=clamp(footprint*1.55,.003,.018);
        vec2 dx=vec2(pixels.x,0.),dy=vec2(0.,pixels.y);
        vec3 bend=bevel(dx,p,n,reach)+bevel(-dx,p,n,reach)
                 +bevel(dy,p,n,reach)+bevel(-dy,p,n,reach);
        gl_FragColor=vec4(attenuation,.5+.18*bend);
      }`
  }));
  pass.frustumCulled=false;
  const linked=new WeakSet();
  function attach(obj){
    if(!obj.isMesh)return;
    const m=obj.material;
    if(m.transparent||m.alphaTest||/mirror|pinnae|leaflets|leaves|Lawn blade/.test(m.name))return;
    obj.layers.enable(1);
    if(linked.has(m)||m.emissive&&(m.emissive.r+m.emissive.g+m.emissive.b)>0)return;
    linked.add(m);
    const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'-contacts';
    m.onBeforeCompile=(shader,r)=>{
      compile(shader,r);
      shader.uniforms.contactMap={value:occlusion.texture};
      shader.uniforms.screenSize={value:screen};
      shader.uniforms.useContact=active;
      shader.fragmentShader=`uniform sampler2D contactMap;
        uniform vec2 screenSize;
        uniform bool useContact;
      `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        if(useContact){
          vec3 bend=texture2D(contactMap,gl_FragCoord.xy/screenSize).gba-vec3(128./255.);
          normal=normalize(normal+1.65*bend);
        }
      `).replace('#include <opaque_fragment>',`
        if(useContact){
          vec2 at=gl_FragCoord.xy/screenSize;
          vec2 pixel=.88/vec2(textureSize(contactMap,0));
          float visibility=.25*(texture2D(contactMap,at+pixel).r+texture2D(contactMap,at-pixel).r
            +texture2D(contactMap,at+vec2(pixel.x,-pixel.y)).r+texture2D(contactMap,at+vec2(-pixel.x,pixel.y)).r);
          outgoingLight*=visibility;
        }
        #include <opaque_fragment>`);
    };
    m.needsUpdate=true;
  }
  scene.traverse(attach);
  function update(camera){
    renderer.getDrawingBufferSize(screen);
    const scale=Math.min(1,(mobile?840:1600)/Math.max(screen.x,screen.y));
    const w=Math.round(screen.x*scale),h=Math.round(screen.y*scale);
    normals.setSize(w,h);
    occlusion.setSize(w,h);
    nearFar.set(camera.near,camera.far);
    invFocal.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
    pass.material.uniforms.pixels.value.set(1/w,1/h);
    const mask=camera.layers.mask,sky=scene.background,shadow=renderer.shadowMap.enabled;
    const target=renderer.getRenderTarget();
    try{
      scene.background=null;
      scene.overrideMaterial=surface;
      renderer.shadowMap.enabled=false;
      camera.layers.set(1);
      renderer.setRenderTarget(normals);
      renderer.render(scene,camera);
      renderer.setRenderTarget(occlusion);
      renderer.render(pass,view);
    }finally{
      scene.background=sky;
      scene.overrideMaterial=null;
      renderer.shadowMap.enabled=shadow;
      camera.layers.mask=mask;
      renderer.setRenderTarget(target);
    }
  }
  return {active,attach,update,dispose(){
    normals.dispose();
    occlusion.dispose();
    surface.dispose();
    pass.material.dispose();
    plane.dispose();
  }};
}
