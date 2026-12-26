const T=window.Villa3D;
import {compactImages,packedModels} from './palm-compact.js';
import {imageLimit} from './palm-image-size.js';
import {visibility} from './palm-visibility.js';
import {applyFinishes,tileJoints} from './palm-finishes.js';
import {surfacePicker,patchGeometry} from './palm-picking.js';
import {finishKitchen} from './palm-kitchen.js';
import {levelPrints} from './palm-levels.js';
import {firstRooms} from './palm-tour-loading.js';
import {contacts} from './palm-contacts.js';
import {reflections} from './palm-reflections.js';
import {daylight,opalGlass,vanityGlaze,surfacePrint} from './palm-daylight.js';
import {ceilingLighting} from './palm-ceiling-light.js';
import {startingMaterial,matchTileScale,glazedRoughness,tilePrint,tilePreview} from './palm-glaze.js';
import {tileReveals} from './palm-tile-reveal.js';
const {GLTFLoader}=window.Villa3D;
const {MeshoptDecoder}=window.Villa3D;
import {assetURL} from './assets.js';
import {placeCamera} from './palm-camera.js';

const folder='models/palm-live/';
const asset=name=>folder+name;
const width=3840;
const height=2400;

export async function createLive(canvas,progress,meta){
  const compact=matchMedia('(pointer:coarse)').matches||Math.max(innerWidth,innerHeight)<=900||
    navigator.deviceMemory<=4||(navigator.deviceMemory<=8&&navigator.hardwareConcurrency<=8);
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'});
  renderer.toneMapping=T.AgXToneMapping;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.032,165);
  const scans=fetch(assetURL(asset('relief/index.json'))).then(r=>r.json());
  const {poses}=meta;
  const materials=meta.materials.map(startingMaterial);
  const printNames=level=>[...new Set(levelPrints[level].map(id=>surfacePrint(materials[id])))];
  const manager=new T.LoadingManager();
  manager.setURLModifier(assetURL);
  const cache=new Map(),textures=new T.TextureLoader(manager);
  // Budget decoded texture and environment-map memory on modest hardware.
  // Keep the tile and lighting maps sharper than the decorative surface grain.
  async function readImage(path){
    const variant=compact&&compactImages[path];
    if(variant){
      const key='models/compact/'+variant+'.webp';
      if(!window.villaFiles||window.villaFiles.has(key)){
        try{return await textures.loadAsync(key);}
        catch{/* A cached page or older ZIP may only have the original. */}
      }
    }
    return textures.loadAsync(path);
  }
  const loader={async loadAsync(path){
    const map=await readImage(path);
    const sky=path.startsWith('models/sky/');
    const limit=imageLimit(path,compact);
    const {width,height}=map.image;
    if(Math.max(width,height)>limit&&window.createImageBitmap){
      const scale=limit/Math.max(width,height);
      // ImageBitmaps apply orientation on decode instead of at WebGL upload.
      map.image=await createImageBitmap(map.image,{
        imageOrientation:sky?'flipY':'none',premultiplyAlpha:'none',
        resizeWidth:Math.round(width*scale),resizeHeight:Math.round(height*scale)
      });
    }
    // These static textures are uploaded once. Catalogue images can be
    // cloned and re-uploaded later, so keep their shared sources available.
    if(!sky&&!path.startsWith('tiles/'))map.onUpdate=texture=>texture.image.close?.();
    return map;
  }};
  const aniso=Math.min(renderer.capabilities.getMaxAnisotropy(),8);
  function colorMap(map){
    map.flipY=false;
    map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=aniso;
    return map;
  }
  const maps=async path=>colorMap(await loader.loadAsync(path));
  const gltf=new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
  // Use the original wall prints for the first frame. The higher resolution
  // scans use the same UVs and can replace them without changing tile choices.
  const wallPrints=new Map();
  for(const data of materials){
    const name=surfacePrint(data);
    if(data.texture&&name!==data.texture)wallPrints.set(name,data.texture);
  }
  const details=[];
  async function loadPrint(name){
    if(cache.has(name))return;
    const path=wallPrints.get(name)||name;
    cache.set(name,await maps(/^(tiles|models)\//.test(path)?path:asset(path)));
  }
  const fetchGlb=async (name,report)=>{
    const key=asset(name);
    // Stream into one GLB buffer, with the original as a fallback for
    // unsupported browsers, older offline folders and failed transfers.
    const pack=window.DecompressionStream&&packedModels[name];
    for(let attempt=0;attempt<2;attempt++){
      const path=pack&&'models/compact/'+pack.id+'.gz';
      const packed=path&&attempt===0&&(!window.villaFiles||window.villaFiles.has(path));
      try{
        const source=packed?path:key;
        const file=window.villaFiles?.get(source);
        const res=file?new Response(file):await fetch(assetURL(source),{priority:report?'high':'auto'});
        if(!res.ok){
          const err=Error(`Failed to load ${name} (HTTP ${res.status})`);
          if(res.status<500||attempt===1)throw err;
          continue;
        }
        const total=packed?pack.size:file?.size||Number(res.headers.get('Content-Length'))||0;
        if(!packed&&(!report||!res.body?.getReader)){
          const buf=await res.arrayBuffer();
          report?.(1);
          return buf;
        }
        const body=packed&&res.headers.get('Content-Encoding')!=='gzip'
          ?res.body.pipeThrough(new DecompressionStream('gzip')):res.body;
        const reader=body.getReader();
        let bytes=new Uint8Array(total),received=0;
        while(true){
          const {done,value}=await reader.read();
          if(done)break;
          if(received+value.byteLength>bytes.length){
            if(packed){
              await reader.cancel();
              throw Error('Unexpected model length: '+name);
            }
            const larger=new Uint8Array(Math.max(bytes.length*2,received+value.byteLength));
            larger.set(bytes);
            bytes=larger;
          }
          bytes.set(value,received);
          received+=value.byteLength;
          if(total)report?.(Math.min(1,received/total));
        }
        if(packed&&(received!==total||new DataView(bytes.buffer).getUint32(0,true)!==0x46546c67))
          throw Error('Incomplete model: '+name);
        return received===bytes.length?bytes.buffer:bytes.buffer.slice(0,received);
      }catch(err){
        if(attempt===1||(!packed&&/HTTP 4\d\d/.test(err.message)))throw err;
      }
    }
  };
  async function downloadRoom(level){
    const [room]=await Promise.all([
      fetchGlb('villa-'+level+'.glb').then(buf=>gltf.parseAsync(buf,'')),
      ...printNames(level).map(loadPrint)
    ]);
    return room;
  }
  async function groundFloor(){
    const names=[...new Set(firstRooms.flatMap(printNames))];
    let loaded=0,ground=0,shell=0;
    const update=()=>progress(4+9*ground+shell+5*loaded/names.length);
    const [base,structure]=await Promise.all([
      fetchGlb('villa.glb',t=>{ground=t;update();}).then(buf=>gltf.parseAsync(buf,'')),
      fetchGlb('villa-shell.glb',t=>{shell=t;update();}).then(buf=>gltf.parseAsync(buf,'')),
      ...names.map(async name=>{await loadPrint(name);loaded++;update();})
    ]);
    base.scene.add(structure.scene);
    // Only retain scene objects, not the GLTF parser and its binary caches.
    return base.scene;
  }
  const [model,light,sky,rooms,plants,reliefIndex]=await Promise.all([
    groundFloor(),loader.loadAsync(asset('sky-light.webp')),loader.loadAsync('models/sky/bay_sky_equirect.webp'),
    loader.loadAsync(asset('room-light.webp')),gltf.loadAsync(asset('planting.glb')).then(g=>g.scene),scans
  ]);
  // The bundled engine exposes TextureLoader but not its Texture class.
  const Texture=light.constructor;
  const look=daylight(loader,aniso,reliefIndex);
  progress(20);
  for(const t of [light,rooms]){
    t.channel=1;
    t.flipY=false;
    t.anisotropy=aniso;
  }
  sky.colorSpace=T.SRGBColorSpace;
  sky.mapping=T.EquirectangularReflectionMapping;
  scene.background=scene.environment=sky;
  scene.backgroundIntensity=1.26;
  scene.environmentIntensity=.42;
  // Light through the pool glazing and a wider, cooler fill from the street.
  // Cache both shadow maps between assembly updates, including while walking.
  const sun=[];
  function daylightSource(color,intensity,position,target,size,radius,span,bias){
    const light=new T.DirectionalLight(color,intensity);
    light.position.set(...position);
    light.target.position.set(...target);
    light.castShadow=true;
    light.shadow.mapSize.set(size,size);
    light.shadow.radius=radius;
    Object.assign(light.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.2,far:70});
    light.shadow.normalBias=bias;
    light.shadow.bias=-.00009;
    scene.add(light,light.target);
    sun.push({light,intensity,color});
  }
  daylightSource(0xffe3bb,7.24,[10,15,-35],[0,0,-7],compact?1536:2048,3.1,20,.012);
  daylightSource(0xfff3df,3.27,[17,18,20],[0,0,-7],1024,5.1,21,.018);
  const dome=new T.HemisphereLight(0xddeaff,0xcfab81,.74);
  scene.add(dome);
  const fill=new T.PointLight(0xffefd4,4.8,10);
  fill.position.set(-.2,4.6,-11.9);
  scene.add(fill);
  let dusk=false;
  function shadeMaterial(mat){
    mat.userData.daylight??=[mat.lightMapIntensity,mat.envMapIntensity,mat.emissiveIntensity];
    const [baked,reflection,emission]=mat.userData.daylight;
    mat.lightMapIntensity=baked*(dusk ? .31 : 1);
    mat.envMapIntensity=reflection*(dusk ? .38 : 1);
    mat.emissiveIntensity=emission*(dusk ? 1.5 : 1);
  }
  function evening(on){
    dusk=on;
    scene.backgroundIntensity=on?.085:1.26;
    scene.environmentIntensity=on?.12:.42;
    for(const {light,intensity,color} of sun){
      light.intensity=intensity*(on?.095:1);
      light.color.setHex(on?0x8cadff:color);
    }
    dome.intensity=on?.21:.74;
    fill.intensity=on?19:4.8;
    const materials=new Set();
    scene.traverse(obj=>{
      const mat=obj.material;
      if(!mat?.isMeshStandardMaterial||materials.has(mat))return;
      materials.add(mat);
      shadeMaterial(mat);
    });
  }
  const surfaces=new Map(),library=new Map();
  const reveals=tileReveals();
  const lighting=ceilingLighting(model);
  const ceilings=new Map();
  const glass=[],fixtures=[],garage=[],entries=[];
  const kitchen=new Map();
  function registerMeshes(root,outDetails,outFixtures,outEntries,outMats,outSurfaceKeys){
    // The stair finish also occurs upstairs. Keep material hooks local to
    // each level so loading upstairs never re-patches an existing shader.
    const localLibrary=root===model?library:new Map();
    root.traverse(obj=>{
      if(!obj.isMesh)return;
      if(obj.userData.vehicle){
        garage.push(obj);
        obj.castShadow=!obj.material.transparent;
        obj.receiveShadow=true;
        if(obj.material.transparent){
          obj.material.depthWrite=false;
          obj.material.onBeforeCompile=carGlass;
        }
        return;
      }
      const id=Number(obj.material.name.substring(1));
      const data=materials[id];
      if(!data)throw Error('Missing material '+obj.material.name);
      if(data.catalogue)matchTileScale(obj,meta.materials[id].scale);
      // Crystal is the transparent shower screen in the original villa.
      const pane=/architectural glazing|GlassTransmission|GlassAlpha|^Crystal$/.test(data.name);
      const water=data.name==='Pool | clear water';
      const vegetation=/palm|leaves|lawn|fern|plant|shrub|flower|tree|calathea/i.test(data.name);
      obj.castShadow=!pane&&!water&&!data.emission;
      obj.receiveShadow=!pane;
      if(pane)glass.push(obj);
      if(water&&!obj.geometry.hasAttribute('uv')){
        // The live export skips UV0 on untextured materials. Project the pool
        // ripples in metres after undoing the mesh's position quantization.
        obj.updateWorldMatrix(true,false);
        const positions=obj.geometry.getAttribute('position');
        const uv=new Float32Array(positions.count*2),point=new T.Vector3();
        for(let i=0;i<positions.count;i++){
          point.fromBufferAttribute(positions,i).applyMatrix4(obj.matrixWorld);
          uv[2*i]=point.x*.255;
          uv[2*i+1]=point.z*.255;
        }
        obj.geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
      }
      const role=obj.userData.kitchen;
      const ceiling=obj.userData.ceiling;
      const bank=ceiling?ceilings:role?kitchen:localLibrary;
      const key=role?role+'-'+id:id;
      if(!bank.has(key)){
        const mat=new T.MeshStandardMaterial({
          vertexColors:obj.geometry.hasAttribute('color'),
          name:data.name,roughness:data.rough,metalness:data.metal,
          color:new T.Color(...data.color),map:cache.get(surfacePrint(data))||null,
          side:vegetation||data.alpha||data.name==='Linen'?T.DoubleSide:T.FrontSide,
          alphaTest:data.alpha ? .42 : 0
        });
        if(data.baked){
          mat.lightMap=data.roomMap?rooms:light;
        }
        if(data.emission>0)mat.emissive.copy(mat.color).multiplyScalar(data.emission*1.55);
        if(data.name==='Material_0')mat.color.setRGB(1.35,1.11,.91);
        if(/^(Material_0|fabric Mystere Mango Velvet|bed base|bed back|Sofa_01|pillow .+|blanket|bedsheet)$/.test(data.name)){
          mat.roughness=.82;
          mat.metalness=0;
        }
        if(data.floorReflection)mat.userData.floorReflection=true;
        if(pane){
          mat.transparent=true;mat.opacity=.16;mat.depthWrite=false;
          mat.color.setRGB(.41,.43,.42);
          mat.metalness=.97;mat.roughness=.078;mat.envMapIntensity=1.75;
        }
        if(water){mat.color.setHex(0x378e92);mat.roughness=.095;mat.metalness=.49;mat.transparent=true;mat.opacity=.36;mat.depthWrite=false;}
        if(data.surface==='tv'){
          mat.color.setHex(0x121417);
          mat.metalness=.17;
          mat.roughness=.14;
        }
        if(data.surface && data.surface!=='tv'){
          surfaces.set(data.surface,{mat,data,original:mat.map,color:mat.color.clone(),version:0,meshes:[]});
          outSurfaceKeys?.push(data.surface);
        }
        outDetails.push(look.assign(mat,data,pane,water).then(detail=>{
          if(role)finishKitchen(mat,role);
          if(data.catalogue){
            mat.roughness=data.rough;
            mat.color.setRGB(...data.color);
            mat.envMapIntensity=2.35;
          }
          if(ceiling==='plaster')lighting.attach(mat,'plaster');
          else if(data.catalogue)lighting.attach(mat,'glaze');
          else if(data.name==='Chalk lime render'&&data.zone==='upper')lighting.attach(mat,'slab');
          else if(!data.emission&&!pane&&!water&&!vegetation&&!data.alpha&&data.surface!=='tv'&&
            !['street','pool'].includes(data.zone)&&data.name!=='Silvered mirror')lighting.attach(mat);
          if(data.catalogue){
            const joints=tileJoints(mat,true);
            if(data.surface){
              const surface=surfaces.get(data.surface);
              surface.detail=detail;
              surface.joints=joints;
              reveals.attach(mat);
            }
          }
        }));
        bank.set(key,mat);
        if(bank===localLibrary)outMats.push([id,mat]);
      }
      obj.material=bank.get(key);
      if(data.surface&&data.surface!=='tv')surfaces.get(data.surface).meshes.push(obj);
      if(!ceiling)outEntries.push({mesh:obj,id,data});
      if(obj.userData.sculta){
        const vanity=obj.userData.sculta.some(part=>part==='basin'||part==='spout'||part==='drain');
        outFixtures.push({obj,data,vanity});
      }
    });
  }
  const coreMats=[];
  registerMeshes(model,details,fixtures,entries,coreMats);
  await Promise.all(details);
  progress(23);
  // The originals share material IDs with other furniture. Keep the local
  // reflections and diffuser treatment on the turned fittings only.
  function finishFixtures(list){
    for(const {obj,data,vanity} of list){
      const original=obj.material;
      obj.material=original.clone();
      obj.material.onBeforeCompile=vanity?vanityGlaze:original.onBeforeCompile;
      if(vanity && data.metal>.5)obj.material.roughness*=.8;
      if(data.name==='Hand blown opal')obj.material.onBeforeCompile=opalGlass;
    }
  }
  finishFixtures(fixtures);
  look.plant(plants,library);
  scene.add(model,plants);
  // Multisample coverage softens cut-out leaf edges without softening the tile prints.
  scene.traverse(obj=>{
    if(obj.material?.alphaTest>0)obj.material.alphaToCoverage=true;
  });
  const picker=surfacePicker(scene,entries,surfaces);
  function pick(clientX,clientY){
    const rect=canvas.getBoundingClientRect();
    const x=2*(clientX-rect.left)/rect.width-1,y=1-2*(clientY-rect.top)/rect.height;
    if(Math.abs(x)<=1&&Math.abs(y)<=1){
      const origin=new T.Vector3();
      const result=picker.pick(camera,x,y,origin);
      if(result)return {...result,origin};
    }
  }
  await applyFinishes(scene,look.texture);
  const limit=Math.min(renderer.capabilities.maxTextureSize,renderer.getContext().getParameter(renderer.getContext().MAX_RENDERBUFFER_SIZE));
  let lastView;
  function resize(){
    lastView=null;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    // Keep the canvas and its multisample buffers within the device budget.
    const dpr=Math.min(devicePixelRatio||1,1.5);
    const pixelBudget=compact?2073600:9216000;
    const ratio=Math.min(dpr,width/w,(w>h?height:width)/h,limit/Math.max(w,h),Math.sqrt(pixelBudget/(w*h)));
    renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
    camera.aspect=w/h;
  }
  resize();
  const visible=visibility(scene);
  function draw(pose,pan,tilt,now=performance.now(),revealing=false){
    // During a stationary ripple the depth and reflection buffers can be
    // reused. The final frame always refreshes both with the new finish.
    if(revealing&&lastView&&pan===lastView.pan&&tilt===lastView.tilt&&
       pose.every((v,i)=>v===lastView.pose[i])&&!renderer.shadowMap.needsUpdate){
      ripple(now);
      return false;
    }
    lastView={pose,pan,tilt};
    placeCamera(camera,pose,pan,tilt);
    renderer.toneMappingExposure=(dusk?.77:1)*(1.14+.18*T.MathUtils.smoothstep(pose[1],-4,2));
    look.poolTime.value=now*.001;
    contact.active.value=false;
    planar.update(camera,true);
    contact.update(camera);
    contact.active.value=true;
    renderer.render(scene,camera);
    return pool&&planar.poolVisible(camera);
  }
  // The room and camera are still. Keep the previous reflection and contact
  // buffers, updating only the water phase and the final colour pass.
  function ripple(now){
    look.poolTime.value=now*.001;
    renderer.render(scene,camera);
  }
  progress(25);
  renderer.shadowMap.needsUpdate=true;
  // Capture the actual courtyard and living room once. The reflection vector
  // still changes with the camera and material roughness while walking.
  const probes=[];
  let upstairs;
  const planar=reflections(renderer,scene,compact);
  const contact=contacts(renderer,scene,compact);
  const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  // Queuing the whole villa in one compileAsync call can still block input
  // while the driver creates the programs. Share the work across frames.
  async function prepare(root,linear,report){
    const meshes=[],seen=new Set();
    root.traverse(obj=>{
      if(!obj.isMesh)return;
      // Repeated pieces often share a material. Instancing, tangents and
      // vertex alpha can still select different shader programs.
      const a=obj.geometry.attributes;
      const key=[obj.material.id,!!obj.isInstancedMesh,!!obj.instanceColor,!!a.tangent,a.color?.itemSize].join('/');
      if(!seen.has(key)){seen.add(key);meshes.push(obj);}
    });
    // Let the first environment conversion finish before queueing more
    // programs. Limit concurrent work on shared-memory GPUs and during walks.
    const size=report?16:10;
    let submitted=0,completed=0;
    while(submitted<meshes.length){
      const jobs=[];
      const warmup=linear&&report&&!submitted;
      const count=warmup?1:compact?2:3;
      for(let i=0;i<count&&submitted<meshes.length;i++){
        if(submitted||warmup)await nextFrame();
        if(renderer.getContext().isContextLost())throw Error('Graphics context lost');
        const batch=new T.Scene();
        batch.children=meshes.slice(submitted,submitted+(warmup?2:size));
        submitted+=batch.children.length;
        const job=linear?planar.prepare(camera,batch):renderer.compileAsync(batch,camera,scene);
        jobs.push(job.then(()=>{
          completed+=batch.children.length;
          report?.(completed/meshes.length);
        }));
      }
      await Promise.all(jobs);
    }
  }
  async function probe(x,y,z,size=128,hidden=glass,extra=null){
    await nextFrame();
    const cube=new T.WebGLCubeRenderTarget(size,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType});
    const viewer=new T.CubeCamera(.06,110,cube);
    viewer.position.set(x,y,z);
    // Isolate changes to this synchronous capture. The user may be walking
    // between captures, with contact shadows and reflections active.
    const visible=hidden.filter(o=>o.visible);
    const previous=contact.active.value,restoreDusk=dusk;
    const restore=planar.suspend();
    try{
      contact.active.value=false;
      // Captures are always daylight maps. Evening mode scales them once.
      if(restoreDusk)evening(false);
      if(extra)scene.add(extra);
      for(const o of visible)o.visible=false;
      viewer.update(renderer,scene);
    }finally{
      if(extra)scene.remove(extra);
      if(restoreDusk)evening(true);
      for(const o of visible)o.visible=true;
      contact.active.value=previous;
      restore();
    }
    probes.push(cube);
    if(!extra)progress(32+probes.length);
    return cube.texture;
  }
  // Compile the linear shaders once for both cube captures and live reflections.
  await prepare(scene,true,t=>progress(25+7*t));
  const outside=await probe(-1,2.9,1.5,128);
  const inside=await probe(-1,1.6,-9.5,128);
  const dining=await probe(-6.31,1.51,-11.12,64);
  // The mirrors need a view inside the room, away from the outdoor sky.
  const mirrors=new Map();
  const mirrorRooms={bath2:['primary','bath2'],suites:['suites','bath3']};
  async function captureMirror(zone,room,extra){
    const [x,y,z]=poses[meta.chapters.find(c=>c.id===room).frame];
    mirrors.set(zone,await probe(x,z,-y,64,glass,extra));
  }
  await captureMirror('guest','bath1');
  await captureMirror('house','powder');
  const pool=await probe(0,.38,-18.75,128);
  for(const mat of kitchen.values())mat.envMap=dining;
  // Capture the canopy strips, palms and driveway at bonnet height without
  // reflecting the car back onto its own paint.
  const carport=await probe(-7.42,1.14,-1.32,64,garage);
  for(const obj of garage){
    obj.material.envMap=carport;
    obj.material.envMapIntensity=obj.material.transparent?1.8:1.18;
  }
  function assignEnvMaps(matEntries,fixList){
    for(const [id,mat] of matEntries){
      const m=materials[id];
      if(m.name==='Silvered mirror'){
        mat.envMap=mirrors.get(m.zone)||upstairs||inside;
        mat.envMapIntensity=.83;
      }
      if(mat.transparent||m.surface||m.catalogue){
        mat.envMap=['primary','suites','upper'].includes(m.zone)?(upstairs||inside):inside;
        if(/^(bath\d|powder)(\.|$)/.test(m.surface))mat.envMap=mirrors.get(m.zone)||upstairs||inside;
        if(m.surface==='kitchen.splash'||m.surface==='island.top')mat.envMap=dining;
        if(['court','balcony.court'].includes(m.surface)||glass.some(o=>o.material===mat))mat.envMap=outside;
        if(m.surface==='pool.deck'||m.name==='Pool | clear water')mat.envMap=pool;
      }
      if(m.surface==='tv'||m.surface==='floor'){
        mat.envMap=inside;
        mat.envMapIntensity=m.surface==='floor'?1.16:.8;
      }
      if(m.surface==='path'||m.surface==='monolith')mat.envMap=outside;
    }
    for(const {obj,data,vanity} of fixList){
      obj.material.envMap=vanity?(mirrors.get(data.zone)||upstairs||inside):inside;
      obj.material.envMapIntensity=vanity?.70:.68;
    }
  }
  assignEnvMaps(coreMats,fixtures);
  await prepare(scene,false,t=>progress(39+8*t));
  async function refineSurfaces(redraw){
    // Limit optional downloads so furniture can take priority on a slow link.
    for(const name of wallPrints.keys()){
      const map=cache.get(name);
      if(!map)continue;
      try{
        const full=await maps(name);
        await nextFrame();
        map.dispose();
        map.image=full.image;
        map.needsUpdate=true;
        redraw();
      }catch(error){console.warn('Keeping original wall print',name,error);}
    }
    await look.refine(redraw);
  }
  // Only allocate geometry for an applied finish. A patch inherits the parent
  // transform (including assembly motion) and its baked lighting coordinates.
  function removePatch(item){
    if(!item.patch)return;
    item.patch.removeFromParent();
    item.patch.geometry.dispose();
    for(const map of [item.mat.map,item.mat.normalMap,item.mat.roughnessMap])map?.dispose();
    item.mat.dispose();
    item.patch=item.mat=item.override=null;
  }
  async function addPatch(item,tile,serial){
    const parent=item.entry.mesh,source=parent.material;
    const mat=new T.MeshStandardMaterial({
      name:'Surface finish',lightMap:source.lightMap,envMap:source.envMap||inside,
      envMapIntensity:2.35,polygonOffset:true,
      polygonOffsetFactor:-1,polygonOffsetUnits:-2
    });
    await look.assign(mat,{name:mat.name,baked:true,catalogue:tile.id},false,false);
    if(dusk)shadeMaterial(mat);
    lighting.attach(mat,'glaze');
    if(serial!==item.version){mat.dispose();return false;}
    const geometry=patchGeometry(item.entry,item.plane);
    const patch=new T.Mesh(geometry,mat);
    patch.receiveShadow=true;
    patch.renderOrder=1;
    item.mat=mat;
    item.color=new T.Color();
    item.joints=tileJoints(mat,true);
    reveals.attach(mat);
    item.patch=patch;
    mat.userData.floorReflection=source.userData.floorReflection;
    // Reflection passes already hide the parent and its children together.
    planar.attach(patch,false);
    contact.attach(patch);
    parent.add(patch);
    patch.updateMatrixWorld(true);
    return true;
  }
  // Keep just the last few full prints for fast switching. Materials have
  // independent UV transforms even when they share the same source image.
  const recent=new Map(),downloading=new Map();
  function cachedPrint(id){
    const original=cache.get(tilePrint(id));
    if(original)return original;
    if(recent.has(id))return recent.get(id);
    for(const item of surfaces.values()){
      if(item.mat?.map?.name===id)return item.mat.map;
    }
  }
  async function fullPrint(id){
    const existing=cachedPrint(id);
    if(existing)return existing;
    if(!downloading.has(id)){
      const request=maps(tilePrint(id)).then(map=>{
        recent.set(id,map);
        if(recent.size>(compact?2:3))recent.delete(recent.keys().next().value);
        return map;
      }).finally(()=>downloading.delete(id));
      downloading.set(id,request);
    }
    return downloading.get(id);
  }
  async function sharpen(item,serial,id,preview,redraw){
    try{
      const full=await fullPrint(id);
      if(item.version!==serial)return;
      // Keep the texture object so compare mode, rotation and panel UVs
      // survive a late download, even when originals are currently visible.
      preview.dispose();
      preview.source=full.source;
      preview.name=id;
      preview.needsUpdate=true;
      redraw();
    }catch(error){console.warn('Keeping tile preview',id,error);}
  }
  async function finish(key,tile,rotate,{animation,thumbnail,redraw}={}){
    const item=surfaces.get(key);
    if(!item)throw Error('Surface missing '+key);
    const serial=++item.version;
    reveals.settle(item);
    if(!tile&&item.entry){
      if(animation&&item.patch)reveals.start(item,camera,animation.origin,null,()=>removePatch(item),true);
      else removePatch(item);
      return true;
    }
    let next=item.original,detail=item.detail,preview=false;
    if(tile){
      const full=cachedPrint(tile.id);
      if(full)next=full.clone();
      else if(redraw&&thumbnail?.complete&&thumbnail.naturalWidth){
        // Use the already visible design even when HTTP caching is disabled.
        next=colorMap(new Texture(thumbnail));
        next.needsUpdate=true;
        preview=true;
      }else if(redraw){
        try{
          next=await maps(tilePreview(tile.id));
          preview=true;
        }catch{next=(await fullPrint(tile.id)).clone();}
      }else next=(await fullPrint(tile.id)).clone();
      const scan=await look.relief({catalogue:tile.id});
      if(serial===item.version&&item.entry&&!item.mat)await addPatch(item,tile,serial);
      if(serial!==item.version){next.dispose();return false;}
      if(!preview)next.name=tile.id;
      next.repeat.setScalar(1/(tile.span*item.data.scale));
      next.rotation=rotate?Math.PI/2:0;
      next.center.set(.5,.5);
      detail={...scan,normal:scan.normal.clone(),rough:scan.rough.clone()};
      for(const map of [detail.normal,detail.rough]){
        map.repeat.copy(next.repeat);
        map.center.copy(next.center);
        map.rotation=next.rotation;
      }
    }
    const old=item.mat.map,override=item.override;
    const previous=old&&{map:old,normal:item.mat.normalMap,rough:item.mat.roughnessMap};
    item.override=tile?detail:null;
    const hadDetail=!!item.mat.normalMap;
    if(!detail){
      item.mat.normalMap=null;
      item.mat.roughnessMap=null;
    }else look.setMaps(item.mat,detail);
    if(hadDetail!==!!detail)item.mat.needsUpdate=true;
    item.joints.value=!!(tile||item.data.catalogue);
    item.mat.map=next;
    item.mat.color.copy(item.color);
    if(tile)item.mat.color.setRGB(.97,.95,.91);
    item.mat.roughness=tile?glazedRoughness(tile):item.data.rough;
    const release=()=>{
      if(old&&old!==item.original)old.dispose();
      if(override){override.normal.dispose();override.rough.dispose();}
      // A superseded ripple never starts an unnecessary large download.
      if(preview&&serial===item.version)sharpen(item,serial,tile.id,next,redraw);
    };
    if(animation)reveals.start(item,camera,animation.origin,previous,release);
    else release();
    return true;
  }
  // Compare in place, retaining the live edits and their GPU textures.
  const revert=[];
  function originals(on){
    if(!on){for(const undo of revert.splice(0))undo();return;}
    if(revert.length)return;
    reveals.update(0,true);
    for(const item of surfaces.values()){
      if(item.patch){
        const patch=item.patch;
        patch.visible=false;
        revert.push(()=>patch.visible=true);
      }else if(item.override){
        const {mat,detail}=item;
        const {map,normalMap,roughnessMap,roughness}=mat;
        const scale=mat.normalScale.clone(),color=mat.color.clone();
        mat.map=item.original;
        mat.normalMap=mat.roughnessMap=null;
        look.setMaps(mat,detail);
        mat.color.copy(item.color);
        mat.roughness=item.data.rough;
        const changed=!!normalMap!==!!mat.normalMap;
        if(changed)mat.needsUpdate=true;
        revert.push(()=>{
          Object.assign(mat,{map,normalMap,roughnessMap,roughness});
          mat.normalScale.copy(scale);
          mat.color.copy(color);
          if(changed)mat.needsUpdate=true;
        });
      }
    }
  }
  async function loadLevel(level){
    const {scene:root}=await downloadRoom(level);
    const jobs=[],fittings=[],targets=[],mats=[],keys=[];
    await nextFrame();
    registerMeshes(root,jobs,fittings,targets,mats,keys);
    await Promise.all(jobs);
    finishFixtures(fittings);
    await applyFinishes(root,look.texture);
    await nextFrame();
    root.traverse(obj=>{
      if(!obj.isMesh)return;
      if(obj.material.alphaTest>0)obj.material.alphaToCoverage=true;
      planar.attach(obj);
      contact.attach(obj);
    });
    await prepare(root,true);
    root.updateMatrixWorld(true);
    renderer.shadowMap.needsUpdate=true;
    if(level==='primary'){
      upstairs=await probe(-6.25,5.2,-9.2,128,glass,root);
    }else if(mirrorRooms[level]){
      await captureMirror(...mirrorRooms[level],root);
    }
    assignEnvMaps(mats,fittings);
    // Resolve the new environment maps before the first visible draw.
    await prepare(root,false);
    if(level==='primary'){
      assignEnvMaps(coreMats.filter(([id])=>['upper','primary','suites'].includes(materials[id].zone)),[]);
    }
    root.traverse(obj=>{
      if(obj.material?.isMeshStandardMaterial)shadeMaterial(obj.material);
    });
    model.add(root);
    visible.add(root);
    renderer.shadowMap.needsUpdate=true;
    picker.add(root,targets);
    return keys;
  }
  function dispose(){
    reveals.update(0,true);
    lighting.dispose();
    planar.dispose();
    contact.dispose();
    for(const probe of probes)probe.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return {draw,ripple,resize,pick,restore:picker.restore,finish,evening,originals,updateReveals:reveals.update,
    loadLevel,refineSurfaces,dispose,surfaces,poses,chapters:meta.chapters};
}

function carGlass(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float angle=clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.);
    float reflectance=.043+.957*pow(1.-angle,5.);
    diffuseColor.a=mix(opacity,.97,reflectance);
    #include <opaque_fragment>`);
}
