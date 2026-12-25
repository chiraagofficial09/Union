import {assetURL} from './assets.js';
import {startingMaterial,matchTileScale} from './palm-glaze.js';
import {placeCamera} from './palm-camera.js';

const T=window.Villa3D;
const asset=file=>assetURL('models/palm-live/'+file);

// One inexpensive daylight pass. The full scene builds shadow maps, reflection
// probes and tile shaders on its own canvas while this camera stays interactive.
const vertexShader=`
  varying vec2 tex,lightUV;
  varying vec3 tint,n,world;
  void main(){
    tex=uv;
    tint=vec3(1.);
    lightUV=vec2(0.);
    #ifdef USE_UV1
      lightUV=uv1;
    #endif
    #ifdef USE_COLOR
      tint=color.rgb;
    #endif
    vec4 point=vec4(position,1.);
    vec3 direction=normal;
    #ifdef USE_INSTANCING
      point=instanceMatrix*point;
      direction=mat3(instanceMatrix)*direction;
    #endif
    n=normalize(mat3(modelMatrix)*direction);
    world=(modelMatrix*point).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`;
const fragmentShader=`
  varying vec2 tex,lightUV;
  varying vec3 tint,n,world;
  uniform sampler2D paint,light,sky;
  uniform vec3 base;
  uniform float emission,metal,opacity,cutoff;
  uniform bool textured,baked;
  void main(){
    vec4 albedo=vec4(base*tint,1.);
    if(textured)albedo*=texture2D(paint,tex);
    if(albedo.a<cutoff)discard;
    vec3 normal=normalize(n)*(gl_FrontFacing?1.:-1.);
    float outside=smoothstep(-.7,1.2,world.z);
    float sun=max(0.,dot(normal,normalize(vec3(.7,1.,.94))));
    vec3 illumination=vec3(.58+.22*normal.y);
    if(baked){
      vec3 energy=texture2D(light,lightUV).rgb;
      illumination=energy*energy*5.36+.035;
    }
    illumination+=vec3(1.,.94,.86)*(.13+outside*(.28+sun*1.12));
    vec3 viewDir=normalize(world-cameraPosition);
    vec3 ray=reflect(viewDir,normal);
    vec2 st=vec2(atan(ray.z,ray.x)*.15915494+.5,asin(clamp(ray.y,-1.,1.))*.31830989+.5);
    float edge=pow(1.-abs(dot(normal,viewDir)),4.);
    vec3 color=albedo.rgb*(illumination+emission);
    color+=texture2D(sky,st).rgb*(.018+.23*metal+.22*edge)*(.24+.76*outside);
    gl_FragColor=vec4(color,opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export async function createEntrance(canvas,meta){
  const gltf=new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder);
  const loader=new T.TextureLoader();
  const [model,sun,room,sky]=await Promise.all([
    gltf.loadAsync(asset('entrance.glb')),
    loader.loadAsync(asset('entrance-sky.webp')),loader.loadAsync(asset('entrance-room.webp')),
    loader.loadAsync(assetURL('models/sky/bay_sky_equirect.webp'))
  ]);
  sun.flipY=room.flipY=false;
  sky.colorSpace=T.SRGBColorSpace;
  sky.mapping=T.EquirectangularReflectionMapping;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.032,165);
  scene.background=sky;
  scene.backgroundIntensity=1.26;
  scene.add(model.scene);
  const resources=new Set([sun,room,sky]);
  model.scene.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const source=mesh.material;
    const original=meta.materials[Number(source.name.slice(1))];
    const data=original?startingMaterial(original):{name:source.name,color:source.color.toArray(),metal:.35};
    if(data.catalogue)matchTileScale(mesh,original.scale);
    const pane=/architectural glazing|GlassTransmission|GlassAlpha|^Crystal$|garage\/window/.test(data.name);
    const paint=source.map;
    if(paint){
      paint.wrapS=paint.wrapT=T.RepeatWrapping;
      paint.anisotropy=2;
      resources.add(paint);
    }
    const base=new T.Color(...data.color);
    if(pane)base.setRGB(.28,.34,.4);
    if(data.name.startsWith('Coconut leaflets'))base.setRGB(.125,.257,.034);
    const baked=data.baked&&mesh.geometry.hasAttribute('uv1');
    mesh.material=new T.ShaderMaterial({
      vertexShader,fragmentShader,side:pane?T.FrontSide:T.DoubleSide,transparent:pane,depthWrite:!pane,
      defines:baked?{USE_UV1:1}:{},vertexColors:mesh.geometry.hasAttribute('color'),
      uniforms:{
        base:{value:base},paint:{value:paint},textured:{value:!!paint},sky:{value:sky},
        light:{value:data.roomMap?room:sun},baked:{value:!!baked},emission:{value:data.emission||0},
        metal:{value:data.metal||0},opacity:{value:pane?.19:1},cutoff:{value:data.alpha?.42:0}
      }
    });
    resources.add(mesh.geometry);
    resources.add(mesh.material);
    source.dispose();
  });
  const layer=document.createElement('canvas');
  layer.id='entrance';
  layer.setAttribute('aria-hidden','true');
  const renderer=new T.WebGLRenderer({canvas:layer,antialias:true,powerPreference:'high-performance'});
  renderer.toneMapping=T.AgXToneMapping;
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const ratio=Math.min(devicePixelRatio,1600/w,1200/h);
    renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
    camera.aspect=w/h;
  }
  function draw(pose,pan,tilt){
    placeCamera(camera,pose,pan,tilt);
    renderer.toneMappingExposure=1.14+.18*T.MathUtils.smoothstep(pose[1],-4,2);
    renderer.render(scene,camera);
  }
  function dispose(){
    layer.remove();
    for(const item of resources)item.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  resize();
  canvas.after(layer);
  return {draw,resize,dispose};
}
