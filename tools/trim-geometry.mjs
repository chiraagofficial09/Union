// Build-time geometry pass for the Palm Court export. Original model files
// remain available as a fallback. Never simplify or resample visible faces.
import assert from 'node:assert/strict';
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
import {buildRoute} from '../js/palm-live-route.js';
import {startingMaterial} from '../js/palm-glaze.js';
import {enclosures,welded,worldPositions} from './enclosures.mjs';

await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const compression='EXT_meshopt_compression';

export function readModel(file){
  const end=20+file.readUInt32LE(12);
  const doc=JSON.parse(file.toString('utf8',20,end)),bin=file.subarray(end+8);
  const decoded=new Map();
  function source(view){
    const ref=view.extensions?.[compression]||view;
    const offset=ref.byteOffset||0;
    return bin.subarray(offset,offset+ref.byteLength);
  }
  function decode(id,filtered=false){
    const view=doc.bufferViews[id],ext=view.extensions[compression];
    const data=Buffer.alloc(view.byteLength);
    MeshoptDecoder.decodeGltfBuffer(data,ext.count,ext.byteStride,source(view),ext.mode,filtered?ext.filter:undefined);
    return data;
  }
  function read(i){
    const a=doc.accessors[i],id=a.bufferView;
    if(!decoded.has(id))decoded.set(id,decode(id,true));
    const view=decoded.get(id);
    const type={5122:Int16Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
    return new type(view.buffer,view.byteOffset+(a.byteOffset||0),a.count*(a.type==='VEC3'?4:1));
  }
  return {doc,source,decode,read};
}

function cameraPoints(meta){
  const points=meta.poses.map(([x,y,z])=>[x,z,-y]);
  for(const full of [false,true]){
    const route=buildRoute(meta,full);
    for(let i=0;i<=route.duration*60;i++){
      const [x,y,z]=route.at(i/60);
      points.push([x,z,-y]);
    }
  }
  return points.concat([[-1,2.9,1.5],[-1,1.6,-9.5],[-6.31,1.51,-11.12],
    [0,.38,-18.75],[-7.42,1.14,-1.32],[-6.25,5.2,-9.2]]);
}
const panel=/^(Chalk lime render|Vein cut travertine|Board cast concrete|Granite pavers|Courtyard stone|Dark basalt|Sandstone)$/;
function meshList({doc,read},meta){
  const uses=new Uint32Array(doc.accessors.length);
  for(const m of doc.meshes)for(const p of m.primitives){
    for(const i of [p.indices,...Object.values(p.attributes)])uses[i]++;
  }
  const list=[];
  for(const [id,m] of doc.meshes.entries()){
    const nodes=doc.nodes.filter(n=>n.mesh===id);
    if(m.primitives.length!==1||nodes.length!==1)continue;
    const node=nodes[0],prim=m.primitives[0],attr=prim.attributes,mat=doc.materials[prim.material];
    const car=m.extras?.vehicle,data=meta.materials[Number(mat.name.slice(1))];
    if(node.extensions||node.rotation||node.matrix||!node.scale||!node.translation||node.scale.some(v=>v<=0))continue;
    if(mat.alphaMode&&mat.alphaMode!=='OPAQUE'||mat.doubleSided)continue;
    if(!car&&(!data||data.alpha||data.emission>0||/architectural glazing|Glass|^Crystal$|Pool |mirror|palm|leaves|lawn|fern|plant|shrub|flower|tree|calathea|^Linen$/i.test(data.name)))continue;
    // Preserve every face index used by surfacePicker. Ceiling returns
    // and unbaked trim can share a wall finish without being selectable.
    const canPickPanel=!m.extras?.ceiling&&data?.baked&&data.texture&&data.scale&&
      attr.TEXCOORD_0!==undefined&&attr.TEXCOORD_1!==undefined&&panel.test(data.name);
    const editable=data&&(data.surface||data.catalogue||canPickPanel);
    const shared=[prim.indices,...Object.values(attr)].some(i=>uses[i]>1);
    const pos=read(attr.POSITION),idx=read(prim.indices);
    assert(pos instanceof Int16Array&&doc.accessors[attr.POSITION].normalized);
    const p=worldPositions(pos,node);
    const shield=!car&&!startingMaterial(data).floorReflection;
    list.push({id,prim,m,idx,pos,p,car,name:data?.name||mat.name,shield,trim:!editable&&!shared});
  }
  return list;
}

function flat(pos,a,b,c){
  a*=4;b*=4;c*=4;
  const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2];
  const u=pos[c]-pos[a],v=pos[c+1]-pos[a+1],w=pos[c+2]-pos[a+2];
  return y*w===z*v&&z*u===x*w&&x*v===y*u;
}
// Canonical cyclic order. Do not treat different UVs, normals or opposite
// winding as duplicates, even if all three vertex positions coincide.
function key(a,b,c,n){
  if(b<a&&b<c)return (b*n+c)*n+a;
  if(c<a&&c<b)return (c*n+a)*n+b;
  return (a*n+b)*n+c;
}
function matchBacks(mesh,triangles,normal){
  const {pos}=mesh,n=pos.length/4,ids=welded(pos),seen=new Map();
  const paired=new Uint8Array(triangles.length/3);
  for(let i=0;i<triangles.length;i+=3){
    const a=ids[triangles[i]],b=ids[triangles[i+1]],c=ids[triangles[i+2]];
    const reverse=key(a,c,b,n);
    if(!seen.has(reverse)){
      seen.set(key(a,b,c,n),i);
      continue;
    }
    const j=seen.get(reverse);
    const offset=ids[triangles[j]]===a?0:ids[triangles[j+1]]===a?1:2;
    let exact=true;
    for(let k=0;k<3;k++){
      const v=triangles[i+k],u=triangles[j+(offset+3-k)%3];
      for(let d=0;d<3;d++)if(normal[4*u+d]!==-normal[4*v+d])exact=false;
    }
    if(!exact)continue;
    paired[j/3]=1;paired[i/3]=2;
    seen.delete(reverse);
  }
  const single=[],both=[];
  for(let i=0;i<triangles.length;i+=3){
    const kind=paired[i/3];
    if(kind!==2)(kind?both:single).push(triangles[i],triangles[i+1],triangles[i+2]);
  }
  // Avoid adding a draw call to save a handful of triangles.
  return both.length>=300?{single,both}:{single:triangles,both:[]};
}

export function prune(model,meta){
  const meshes=meshList(model,meta);
  const solids=enclosures(meshes,cameraPoints(meta));
  const changes=[];
  for(const mesh of meshes){
    if(!mesh.trim)continue;
    const {idx,pos,prim,car}=mesh;
    const n=pos.length/4;
    assert(Number.isSafeInteger(n**3));
    const seen=new Set(),triangles=[];
    let zero=0,duplicate=0,inside=0;
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2];
      if(flat(pos,a,b,c)){zero++;continue;}
      const k=key(a,b,c,n);
      if(seen.has(k)){duplicate++;continue;}
      seen.add(k);
      if(!car&&solids.hidden(mesh,i)){inside++;continue;}
      triangles.push(a,b,c);
    }
    if(!triangles.length)continue;
    const {single,both}=car&&Object.keys(prim.attributes).length===2
      ?matchBacks(mesh,triangles,model.read(prim.attributes.NORMAL)):{single:triangles,both:[]};
    if(inside+duplicate+zero+both.length>0)
      changes.push({mesh,single,both,zero,duplicate,inside,paired:both.length/3});
  }
  return {changes,solids:solids.count};
}

// Keep accessor IDs and triangle order stable on every untouched primitive.
// Copy the quantized streams before the meshopt filters, so normals, colours
// and UVs of retained vertices never go through a second quantization.
function compactVertices(model,change,attributes){
  const {mesh:{prim,pos},single,both}=change;
  const remap=new Int32Array(pos.length/4).fill(-1);
  for(const list of [single,both])for(const i of list)remap[i]=0;
  let count=0;
  for(let i=0;i<remap.length;i++)if(remap[i]===0)remap[i]=count++;
  for(const list of [single,both])for(let i=0;i<list.length;i++)list[i]=remap[list[i]];
  if(count===remap.length)return;
  for(const [kind,id] of Object.entries(prim.attributes)){
    const a=model.doc.accessors[id],v=model.doc.bufferViews[a.bufferView];
    const stride=v.byteStride,source=model.decode(a.bufferView);
    assert(a.count===remap.length&&a.byteOffset===0&&source.length===stride*a.count);
    const out=Buffer.alloc(count*stride);
    for(let i=0;i<remap.length;i++)if(remap[i]!==-1)
      source.copy(out,remap[i]*stride,i*stride,(i+1)*stride);
    if(a.min||a.max){
      assert.equal(kind,'POSITION');
      for(let j=0;j<3;j++){
        let min=Infinity,max=-Infinity;
        for(let i=0;i<remap.length;i++)if(remap[i]!==-1){
          const x=pos[i*4+j];
          min=Math.min(min,x);max=Math.max(max,x);
        }
        a.min[j]=min;a.max[j]=max;
      }
    }
    a.count=count;
    attributes.set(a.bufferView,out);
  }
}

function pack(model,changes){
  const {doc}=model,attributes=new Map(),indices=new Map();
  for(const change of changes){
    const {mesh:{prim,m},single,both}=change;
    compactVertices(model,change,attributes);
    if(!both.length){
      indices.set(prim.indices,single);
      continue;
    }
    const double={...prim,material:doc.materials.push({...doc.materials[prim.material],doubleSided:true})-1};
    if(single.length){
      double.indices=doc.accessors.push({...doc.accessors[prim.indices]})-1;
      indices.set(prim.indices,single);
      m.primitives.push(double);
    }else m.primitives[0]=double;
    indices.set(double.indices,both);
  }

  const chunks=[];
  let length=0,decodedSize=0;
  for(const [id,v] of doc.bufferViews.entries()){
    const ext=v.extensions?.[compression],ref=ext||v;
    let data=model.source(v),raw=attributes.get(id);
    if(ext?.mode==='TRIANGLES'){
      const accessors=doc.accessors.map((a,i)=>({a,i})).filter(({a})=>a.bufferView===id);
      if(accessors.some(({i})=>indices.has(i))){
        accessors.sort((x,y)=>x.a.byteOffset-y.a.byteOffset);
        // Decode all old offsets before assigning the new ones.
        const arrays=accessors.map(({a,i})=>{
          const Type=a.componentType===5123?Uint16Array:Uint32Array;
          return indices.has(i)?new Type(indices.get(i)):model.read(i);
        });
        const parts=[];
        let offset=0;
        for(const [j,{a}] of accessors.entries()){
          const array=arrays[j];
          a.byteOffset=offset;a.count=array.length;
          parts.push(Buffer.from(array.buffer,array.byteOffset,array.byteLength));
          offset+=array.byteLength;
        }
        raw=Buffer.concat(parts);
      }
    }
    if(raw){
      ext.count=raw.length/ext.byteStride;
      v.byteLength=raw.length;
      data=MeshoptEncoder.encodeGltfBuffer(raw,ext.count,ext.byteStride,ext.mode,data[0]&15);
    }
    if(ext){
      v.byteOffset=decodedSize;
      decodedSize+=Math.ceil(v.byteLength/4)*4;
    }
    ref.byteOffset=length;
    ref.byteLength=data.length;
    const padding=Buffer.alloc((4-data.length%4)%4);
    chunks.push(data,padding);length+=data.length+padding.length;
  }
  doc.buffers[0].byteLength=length;
  doc.buffers[1].byteLength=decodedSize;
  const json=Buffer.from(JSON.stringify(doc));
  const header=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
  const u32=n=>Buffer.from(Uint32Array.of(n).buffer);
  return Buffer.concat([Buffer.from('glTF'),u32(2),u32(28+header.length+length),u32(header.length),
    Buffer.from('JSON'),header,u32(length),Buffer.from('BIN\0'),...chunks]);
}

export function trimGeometry(file,meta){
  const model=readModel(file);
  const {changes,solids}=prune(model,meta);
  const stats={solids,inside:0,zero:0,duplicate:0,paired:0};
  for(const c of changes)for(const key of ['inside','zero','duplicate','paired'])stats[key]+=c[key];
  const bytes=changes.length?pack(model,changes):file;
  return {bytes,stats};
}
