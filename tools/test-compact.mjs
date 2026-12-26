import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {compactImages,packedModels} from '../js/palm-compact.js';
import {imageLimit} from '../js/palm-image-size.js';
import {levelPrints} from '../js/palm-levels.js';
import {readModel,prune} from './trim-geometry.mjs';

const hash=data=>createHash('sha256').update(data).digest('hex');
const read=name=>readFileSync(new URL('../assets/'+name,import.meta.url));
function variant(id,ext){
  const bytes=read('models/compact/'+id+'.'+ext);
  assert.equal(hash(bytes).slice(0,16),id);
  return bytes;
}
const meta=JSON.parse(read('models/palm-live/villa.json'));
const totals={inside:0,zero:0,duplicate:0,paired:0,bufferBytes:0};

// Meshopt can rotate a triangle's first corner but must keep its orientation,
// face number and all attribute bytes. Check the actual decoded exports.
function checkFaces(actual,indices,vertices){
  assert.equal(actual.length,indices.length);
  for(let i=0;i<indices.length;i+=3){
    const a=vertices?vertices[actual[i]]:actual[i];
    const b=vertices?vertices[actual[i+1]]:actual[i+1];
    const c=vertices?vertices[actual[i+2]]:actual[i+2];
    const x=indices[i],y=indices[i+1],z=indices[i+2];
    assert((a===x&&b===y&&c===z)||(a===z&&b===x&&c===y)||(a===y&&b===z&&c===x),'Changed triangle '+i/3);
  }
}
function checkModel(original,file){
  const from=readModel(original);
  const {changes}=prune(from,meta);
  const to=readModel(file);
  assert.deepEqual(from.doc.nodes,to.doc.nodes);
  assert.equal(from.doc.meshes.length,to.doc.meshes.length);
  totals.bufferBytes+=from.doc.buffers[1].byteLength-to.doc.buffers[1].byteLength;
  for(const [id,m] of from.doc.meshes.entries()){
    const out=to.doc.meshes[id],p=m.primitives[0];
    assert.deepEqual(m.extras,out.extras);
    const change=changes.find(c=>c.mesh.id===id);
    if(!change){
      assert.deepEqual(m,out);
      checkFaces(to.read(p.indices),from.read(p.indices));
      continue;
    }
    const {single,both}=change;
    for(const k of ['inside','zero','duplicate','paired'])totals[k]+=change[k];
    assert.equal(from.read(p.indices).length,single.length+2*both.length+3*(change.zero+change.duplicate+change.inside));
    const used=new Uint8Array(change.mesh.pos.length/4);
    for(const list of [single,both])for(const i of list)used[i]=1;
    const vertices=[];
    for(let i=0;i<used.length;i++)if(used[i])vertices.push(i);
    for(const a of Object.values(p.attributes)){
      const src=from.doc.accessors[a],dst=to.doc.accessors[a];
      assert.equal(dst.count,vertices.length);
      const before=from.decode(src.bufferView,true),after=to.decode(dst.bufferView,true);
      const stride=before.length/src.count;
      for(let i=0;i<vertices.length;i++)
        assert.equal(before.compare(after,i*stride,(i+1)*stride,vertices[i]*stride,(vertices[i]+1)*stride),0);
    }
    assert.equal(out.primitives.length,Number(!!single.length)+Number(!!both.length));
    for(const q of out.primitives){
      assert.deepEqual(p.attributes,q.attributes);
      const mat=to.doc.materials[q.material];
      const originalMat=from.doc.materials[p.material];
      assert.deepEqual(mat,mat.doubleSided?{...originalMat,doubleSided:true}:originalMat);
      checkFaces(to.read(q.indices),mat.doubleSided?both:single,vertices);
    }
  }
}
for(const [name,{id,size}] of Object.entries(packedModels)){
  const original=read('models/palm-live/'+name);
  const compressed=variant(id,'gz');
  const file=gunzipSync(compressed);
  assert.equal(file.length,size);
  assert(file.length<=original.length);
  assert(compressed.length<size);
  if(!original.equals(file))checkModel(original,file);
}
console.log('Verified geometry savings',totals);
assert.equal(Object.keys(packedModels).length,Object.keys(levelPrints).length);
for(const [name,id] of Object.entries(compactImages)){
  assert(!name.startsWith('tiles/'));
  const file=read(name),small=variant(id,'webp');
  assert(small.length<file.length,name);
  const limit=imageLimit(name,true);
  const {data,info}=await sharp(file).resize(limit,limit,{fit:'inside',kernel:'linear'}).raw().toBuffer({resolveWithObject:true});
  const actual=await sharp(small).raw().toBuffer({resolveWithObject:true});
  assert.equal(actual.info.width,info.width,name);
  assert.equal(actual.info.height,info.height,name);
  assert.equal(actual.data.length,data.length,name);
  let sum=0;
  for(let i=0;i<data.length;i++)sum+=(actual.data[i]-data[i])**2;
  assert(sum/data.length<=6.5,'Check texture detail for '+name);
}
// Compare every encoded lighting voxel against the previous full-volume calculation.
globalThis.window={Villa3D:{MathUtils:{clamp:(v,l,h)=>Math.min(h,Math.max(l,v))}}};
const {ceilingField}=await import('../js/palm-ceiling-light.js');
const villa=read('models/palm-live/villa.glb');
const doc=JSON.parse(villa.toString('utf8',20,20+villa.readUInt32LE(12)));
const spots=doc.meshes.flatMap(m=>m.extras?.spots||[]);
assert.equal(hash(ceilingField(spots)),'fbb5be16c37565028506ebfacf7d35f7a9bad65ea55850ab289c865771040093');
console.log('Verified all compressed models, '+Object.keys(compactImages).length+' compact textures and '+spots.length+' downlights.');
