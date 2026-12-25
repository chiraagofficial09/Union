const T=window.Villa3D;

// Work on the resolved display colours. Smooth abrupt subpixel transitions
// (railings, cabinet edges, highlights), leaving subtle stone grain untouched.
export function edgeFilter(renderer){
  const view=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const size=new T.Vector2();
  const pass=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,toneMapped:false,
    uniforms:{frame:{value:null},stepUV:{value:new T.Vector2()}},
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D frame;
      uniform vec2 stepUV;
      varying vec2 coord;
      float luma(vec3 v){return dot(v,vec3(.213,.715,.072));}
      void main(){
        vec3 c=texture2D(frame,coord).rgb;
        vec3 a=texture2D(frame,coord+stepUV).rgb;
        vec3 b=texture2D(frame,coord-stepUV).rgb;
        vec3 d=texture2D(frame,coord+vec2(stepUV.x,-stepUV.y)).rgb;
        vec3 e=texture2D(frame,coord+vec2(-stepUV.x,stepUV.y)).rgb;
        vec3 avg=.25*(a+b+d+e);
        float contrast=max(abs(luma(a-b)),abs(luma(d-e)));
        float weight=.48*smoothstep(.048,.29,max(contrast,abs(luma(c-avg))));
        gl_FragColor=vec4(mix(c,avg,weight),1.);
      }`
  }));
  pass.frustumCulled=false;
  let texture;
  function draw(){
    renderer.getDrawingBufferSize(size);
    if(!texture||texture.image.width!==size.x||texture.image.height!==size.y){
      texture?.dispose();
      texture=new T.FramebufferTexture(size.x,size.y);
      texture.minFilter=texture.magFilter=T.LinearFilter;
      pass.material.uniforms.frame.value=texture;
      const width=Math.min(1.48,Math.max(.76,size.x/2600));
      pass.material.uniforms.stepUV.value.set(width/size.x,width/size.y);
    }
    renderer.copyFramebufferToTexture(texture);
    renderer.render(pass,view);
  }
  return {draw,dispose(){texture?.dispose();pass.geometry.dispose();pass.material.dispose();}};
}
