// Build the first, walkable level of detail from the original Palm Court export.
// Only this offline build step needs npm packages.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {MeshoptDecoder as decoder,MeshoptEncoder as encoder,MeshoptSimplifier as simplifier} from 'meshoptimizer';
import {startingMaterial} from '../js/palm-glaze.js';

globalThis.window={};
const {surfacePrint}=await import('../js/palm-daylight.js');
await Promise.all([decoder.ready,encoder.ready,simplifier.ready]);
process.chdir(fileURLToPath(new URL('../assets/models/palm-live/',import.meta.url)));
const meta=JSON.parse(fs.readFileSync('villa.json'));
const source=fs.readFileSync('villa.glb');
const jsonEnd=20+source.readUInt32LE(12);
const input=JSON.parse(source.toString('utf8',20,jsonEnd));
const binary=source.subarray(jsonEnd+8);
const extension='EXT_meshopt_compression';
const instancing='EXT_mesh_gpu_instancing';
const required=[extension,'KHR_mesh_quantization','EXT_texture_webp'];
const out={
  asset:{version:'2.0'},extensionsUsed:[...required,instancing],extensionsRequired:required,
  scenes:[{nodes:[]}],scene:0,nodes:[],meshes:[],materials:[],images:[],textures:[],
  bufferViews:[],accessors:[],buffers:[{byteLength:0},{byteLength:0,extensions:{[extension]:{fallback:true}}}]
};
const chunks=[];
function append(buffer){
  const byteOffset=out.buffers[0].byteLength;
  const pad=(4-buffer.length%4)%4;
  chunks.push(buffer,Buffer.alloc(pad));
  out.buffers[0].byteLength+=buffer.length+pad;
  return {buffer:0,byteOffset,byteLength:buffer.length};
}
const decoded=new Map();
function read(index){
  const a=input.accessors[index],v=input.bufferViews[a.bufferView];
  const e=v.extensions[extension];
  if(!decoded.has(v)){
    const data=Buffer.alloc(v.byteLength);
    decoder.decodeGltfBuffer(data,e.count,e.byteStride,binary.subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter);
    decoded.set(v,data);
  }
  return decoded.get(v).subarray(a.byteOffset,a.byteOffset+a.count*e.byteStride);
}
function write(index,data,mode='ATTRIBUTES',count=input.accessors[index].count,componentType=input.accessors[index].componentType){
  const a=input.accessors[index],v=input.bufferViews[a.bufferView];
  const byteStride=data.length/count;
  const bytes=encoder.encodeGltfBuffer(data,count,byteStride,mode);
  const packed={...append(bytes),count,mode,byteStride};
  const fallback=out.buffers[1];
  const view={buffer:1,byteOffset:fallback.byteLength,byteLength:data.length,target:v.target,
    extensions:{[extension]:packed}};
  if(v.byteStride)view.byteStride=byteStride;
  fallback.byteLength+=Math.ceil(data.length/4)*4;
  const bufferView=out.bufferViews.push(view)-1;
  return out.accessors.push({...a,bufferView,byteOffset:0,count,componentType})-1;
}
const images=new Map();
async function texture(name){
  if(images.has(name))return images.get(name);
  const file=/^(tiles|models)\//.test(name)?'../../'+name:name;
  const size=/^(tiles|models)\//.test(name)?384:192;
  const data=await sharp(file).resize(size,size,{fit:'inside',withoutEnlargement:true}).webp({quality:70}).toBuffer();
  const bufferView=out.bufferViews.push(append(data))-1;
  const source=out.images.push({bufferView,mimeType:'image/webp'})-1;
  const index=out.textures.push({extensions:{EXT_texture_webp:{source}}})-1;
  images.set(name,index);
  return index;
}
// Keep the upper exterior, including the balcony, glazing, roof and slab
// above the entrance. Furniture upstairs and the rear pool load in villa.glb.
function visible(i,mat){
  if(!mat)return true; // cars
  if(mat.zone==='pool'||mat.surface==='pool.deck'||(i>=305&&i<=321))return false;
  if(['upper','suites','primary','guest'].includes(mat.zone))
    return i<=44||(i>=72&&i<=109)||i===148||i===626||i===629;
  // Table settings, utility fixtures, small ornaments and individual lawn blades.
  return !(i>=590&&i<=625)&&!(i>=165&&i<=167)&&![134,135,136,153,203].includes(i);
}
const meshes=new Map(),materials=new Map();
let triangles=0;
for(const node of input.nodes){
  const mesh=input.meshes[node.mesh],p=mesh.primitives[0];
  const original=input.materials[p.material];
  const mat=meta.materials[Number(original.name.slice(1))];
  if(!visible(node.mesh,mat))continue;
  if(!materials.has(original)){
    const pbrMetallicRoughness={};
    if(mat?.texture){
      const name=surfacePrint(startingMaterial(mat));
      pbrMetallicRoughness.baseColorTexture={index:await texture(name)};
    }else if(!mat){
      pbrMetallicRoughness.baseColorFactor=original.pbrMetallicRoughness.baseColorFactor||[.055,.055,.055,1];
    }
    materials.set(original,out.materials.push({name:original.name,pbrMetallicRoughness})-1);
  }
  if(!meshes.has(mesh)){
    const idx=read(p.indices),pos=read(p.attributes.POSITION);
    const Index=input.accessors[p.indices].componentType===5125?Uint32Array:Uint16Array;
    let indices=Uint32Array.from(new Index(idx.buffer,idx.byteOffset,idx.length/Index.BYTES_PER_ELEMENT));
    // Position and normal data in this pack are 16-bit with a padded 4th lane.
    const xyz=Float32Array.from(new Int16Array(pos.buffer,pos.byteOffset,pos.length/2));
    if(indices.length>300){
      const target=Math.max(90,Math.floor(indices.length*(mat?.alpha?.5:mat?.baked?.18:.09)/3)*3);
      [indices]=simplifier.simplify(indices,xyz,4,target,mat?.baked?.002:.012,['Permissive']);
    }
    const [remap,count]=encoder.reorderMesh(indices,true,false);
    triangles+=indices.length/3;
    const attributes={};
    for(const [key,index] of Object.entries(p.attributes)){
      if(!['POSITION','NORMAL','TEXCOORD_0','TEXCOORD_1','COLOR_0'].includes(key))continue;
      if(key==='TEXCOORD_0'&&!mat?.texture)continue;
      const src=read(index),stride=src.length/input.accessors[index].count;
      const data=Buffer.alloc(count*stride);
      for(let v=0;v<remap.length;v++)if(remap[v]<count)
        src.copy(data,remap[v]*stride,v*stride,(v+1)*stride);
      if(key==='NORMAL'){
        const small=Buffer.alloc(count*4);
        for(let j=0;j<small.length;j++)small.writeInt8(Math.round(127*data.readInt16LE(j*2)/32767),j);
        attributes[key]=write(index,small,'ATTRIBUTES',count,5120);
      }else attributes[key]=write(index,data,'ATTRIBUTES',count);
    }
    const packed=Buffer.from(Index.from(indices).buffer);
    const primitive={attributes,indices:write(p.indices,packed,'TRIANGLES',indices.length),material:materials.get(original)};
    meshes.set(mesh,out.meshes.push({primitives:[primitive]})-1);
  }
  const next={...node,mesh:meshes.get(mesh)};
  const instance=node.extensions?.[instancing];
  if(instance){
    const attributes={};
    for(const [key,i] of Object.entries(instance.attributes))attributes[key]=write(i,read(i));
    next.extensions={[instancing]:{attributes}};
  }
  out.scenes[0].nodes.push(out.nodes.push(next)-1);
}
const json=Buffer.from(JSON.stringify(out));
const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
const bin=Buffer.concat(chunks);
const uint=value=>Buffer.from(Uint32Array.of(value).buffer);
const file=Buffer.concat([Buffer.from('glTF'),uint(2),uint(28+padded.length+bin.length),
  uint(padded.length),Buffer.from('JSON'),padded,uint(bin.length),Buffer.from('BIN\0'),bin]);
fs.writeFileSync('entrance.glb',file);
for(const name of ['sky','room']){
  await sharp(name+'-light.webp').resize(1280).webp({quality:78}).toFile('entrance-'+name+'.webp');
}
console.log({meshes:meshes.size,triangles,textures:images.size,bytes:file.length});
