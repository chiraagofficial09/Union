// The original villa already contains the entire ground floor. Separate the
// upper structure from its furniture without changing geometry, UVs or tile IDs.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
import assert from 'node:assert/strict';

await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const root=fileURLToPath(new URL('../assets/models/palm-live/',import.meta.url));
const meta=JSON.parse(fs.readFileSync(root+'villa.json'));
const compression='EXT_meshopt_compression';
const instancing='EXT_mesh_gpu_instancing';
function read(name){
  const data=fs.readFileSync(root+name+'.glb');
  const end=20+data.readUInt32LE(12);
  return {json:JSON.parse(data.toString('utf8',20,end)),bin:data.subarray(end+8)};
}
// The exporter shares some furniture across rooms. These ranges identify
// meshes in this export, independently of their material names.
function upstairs(i,mat){
  // Floors, windows, frames, curtains, doors and the landing railing.
  if(i<=16||(i>=18&&i<=20))return 'shell';
  if(mat.zone==='primary')return i>=126&&i<=144?'bath2':'primary';
  if(mat.zone==='suites')return 'suites';
  assert.equal(mat.zone,'upper');
  if([158,161,162,163,188].includes(i))return 'stairs';
  if(i===174||i===175||i>=189)return 'veranda';
  return 'family';
}
function split({json:source,bin},key,groups){
  const doc=structuredClone(source);
  const nodes=doc.scenes[0].nodes.map(i=>doc.nodes[i]).filter(n=>groups[n.mesh]===key);
  assert(nodes.every(n=>!n.children),'Expected a flat Palm Court export');
  doc.nodes=nodes;
  doc.scenes=[{nodes:nodes.map((_,i)=>i)}];
  // Keep shared accessors shared within each output.
  function subset(key){
    const all=doc[key],ids=new Map();
    doc[key]=[];
    return id=>{
      if(!ids.has(id))ids.set(id,doc[key].push(all[id])-1);
      return ids.get(id);
    };
  }
  const mesh=subset('meshes'),material=subset('materials'),accessor=subset('accessors'),view=subset('bufferViews');
  function remap(attrs){for(const key in attrs)attrs[key]=accessor(attrs[key]);}
  for(const node of nodes){
    node.mesh=mesh(node.mesh);
    remap(node.extensions?.[instancing]?.attributes);
  }
  for(const m of doc.meshes)for(const p of m.primitives){
    p.material=material(p.material);
    p.indices=accessor(p.indices);
    remap(p.attributes);
  }
  for(const a of doc.accessors)a.bufferView=view(a.bufferView);
  assert(!doc.images?.length,'Upper rooms should use the shared texture library');
  const chunks=[];
  let length=0,decodedSize=0;
  for(const [id,v] of doc.bufferViews.entries()){
    const ext=v.extensions?.[compression],ref=ext||v;
    let data=bin.subarray(ref.byteOffset,ref.byteOffset+ref.byteLength);
    if(ext?.mode==='TRIANGLES'){
      // The two floors share a large index stream. Repack just the selected
      // ranges in triangle order to preserve saved panel IDs and picking.
      const all=Buffer.alloc(v.byteLength),stride=ext.byteStride;
      MeshoptDecoder.decodeGltfBuffer(all,ext.count,stride,data,ext.mode);
      const ranges=[];
      let offset=0;
      for(const a of doc.accessors.filter(a=>a.bufferView===id)){
        ranges.push(all.subarray(a.byteOffset,a.byteOffset+a.count*stride));
        a.byteOffset=offset;
        offset+=a.count*stride;
      }
      const compact=Buffer.concat(ranges);
      ext.count=offset/stride;
      v.byteLength=offset;
      data=MeshoptEncoder.encodeGltfBuffer(compact,ext.count,stride,ext.mode);
    }
    if(ext){
      v.byteOffset=decodedSize;
      decodedSize+=Math.ceil(v.byteLength/4)*4;
    }
    ref.byteOffset=length;
    ref.byteLength=data.length;
    const padding=Buffer.alloc((4-data.length%4)%4);
    chunks.push(data,padding);
    length+=data.length+padding.length;
  }
  doc.buffers[0].byteLength=length;
  doc.buffers[1].byteLength=decodedSize;
  const json=Buffer.from(JSON.stringify(doc));
  const header=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
  const u32=n=>Buffer.from(Uint32Array.of(n).buffer);
  const file=Buffer.concat([Buffer.from('glTF'),u32(2),u32(28+header.length+length),u32(header.length),
    Buffer.from('JSON'),header,u32(length),Buffer.from('BIN\0'),...chunks]);
  const name='villa-'+key;
  fs.writeFileSync(root+name+'.glb',file);
  console.log(name,nodes.length,'nodes',file.length,'bytes');
  return doc;
}
// Let the player request only the prints used by each pack, in parallel with
// its geometry. The ids refer to the unchanged material table in villa.json.
function prints(doc){
  return doc.materials.map(m=>Number(m.name.slice(1))).filter(i=>meta.materials[i]?.texture).sort((a,b)=>a-b);
}
const levels={ground:prints(read('villa').json)};
const source=read('villa-upper'),{json}=source;
assert.equal(json.meshes.length,193,'Check room assignments for the new export');
const groups=json.meshes.map((mesh,i)=>{
  const id=Number(json.materials[mesh.primitives[0].material].name.slice(1));
  return upstairs(i,meta.materials[id]);
});
let total=0;
for(const key of new Set(groups)){
  assert(!levels[key]&&key!=='upper');
  const doc=split(source,key,groups);
  total+=doc.nodes.length;
  levels[key]=prints(doc);
}
assert.equal(total,json.nodes.length);
fs.writeFileSync(new URL('../js/palm-levels.js',import.meta.url),
  '// Generated by tools/split-levels.mjs from the room material tables.\nexport const levelPrints='+JSON.stringify(levels)+';\n');
