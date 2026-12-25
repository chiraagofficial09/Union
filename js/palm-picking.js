const T=window.Villa3D;

// A single material can cover separate walls as well as both sides of a
// partition. Index only the flat triangles touched by the ray, on demand.
const shell=/^(Chalk lime render|Vein cut travertine|Board cast concrete|Granite pavers|Courtyard stone|Dark basalt|Sandstone)$/;
const pitch=2.4;
const signOf=(axis,sign)=>axis*2+(sign>0?1:0);
const dimension=face=>Math.floor(face/2);
const local=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
const triangle=new T.Triangle(a,b,c);
function vertex(geometry,i,out){
  return out.fromBufferAttribute(geometry.attributes.position,geometry.index.getX(i));
}
function faceAt(geometry,i){
  vertex(geometry,i,a);vertex(geometry,i+1,b);vertex(geometry,i+2,c);
  triangle.getNormal(local);
  for(let k=0;k<3;k++){
    if(Math.abs(local.getComponent(k))>.999)return signOf(k,local.getComponent(k));
  }
  return -1;
}

function region(entry,seed){
  const {mesh,planes}=entry,g=mesh.geometry;
  if(!Number.isInteger(seed)||seed<0||seed*3>=g.index.count)return;
  if(planes.has(seed))return planes.get(seed);
  const face=faceAt(g,seed*3);
  if(face<0)return;
  const axis=dimension(face);
  const depth=a.getComponent(axis);
  const scale=mesh.scale.getComponent(axis);
  const boxes=[];
  for(let i=0;i<g.index.count;i+=3){
    if(Math.abs((vertex(g,i,a).getComponent(axis)-depth)*scale)>.0025||faceAt(g,i)!==face)continue;
    const box=new T.Box3().setFromPoints([a,b,c]);
    boxes.push({id:i/3,box});
  }
  // Join panels around openings, without linking a parallel wall across a room.
  const first=boxes.find(o=>o.id===seed);
  const connected=[first];
  first.used=true;
  const padding=new T.Vector3(.022,.022,.022).divide(mesh.scale);
  for(const tile of connected){
    const expanded=tile.box.clone().expandByVector(padding);
    for(const other of boxes){
      if(!other.used&&expanded.intersectsBox(other.box)){
        other.used=true;connected.push(other);
      }
    }
  }
  const indices=connected.map(o=>o.id).sort((a,b)=>a-b);
  const plane={face,indices,seed:indices[0]};
  for(const id of indices)planes.set(id,plane);
  return plane;
}

// Copy the entire connected panel. Keep the baked lighting UVs and match
// the catalogue's print scale even on walls originally finished in plaster.
export function patchGeometry(entry,plane){
  const {index,attributes}=entry.mesh.geometry;
  const output=new T.BufferGeometry();
  const scale=1/(pitch*entry.data.scale);
  for(const name of ['position','normal','uv','uv1']){
    const source=attributes[name];
    const values=new Float32Array(plane.indices.length*3*source.itemSize);
    let offset=0;
    for(const face of plane.indices){
      for(let k=0;k<3;k++){
        const i=index.getX(face*3+k);
        for(let j=0;j<source.itemSize;j++){
          const v=source.getComponent(i,j);
          values[offset++]=name==='uv'?(v-.5)*scale+.5:v;
        }
      }
    }
    output.setAttribute(name,new T.BufferAttribute(values,source.itemSize));
  }
  return output;
}

export function surfacePicker(scene,entries,surfaces){
  const targets=new Map(),byMesh=new Map(),ray=new T.Raycaster(),pointer=new T.Vector2();
  // Only the original meshes participate in picking, including opaque
  // furniture. A glass shower screen should not block the tile behind it.
  const objects=[];
  function add(root,list){
    for(const {mesh,id,data} of list){
      if(!data.baked||!data.texture||!data.scale||mesh.isInstancedMesh||!mesh.geometry.index||
        !mesh.geometry.attributes.uv||!mesh.geometry.attributes.uv1||data.surface==='tv')continue;
      if(!data.surface&&!data.catalogue&&!shell.test(data.name))continue;
      const token=id+'-'+(mesh.userData.assembly||'base');
      const entry={token,mesh,data,planes:new Map()};
      targets.set(token,entry);byMesh.set(mesh,entry);
    }
    root.traverse(o=>{
      if(o.isMesh&&(!o.material.transparent||o.material.name==='Pool | clear water'))objects.push(o);
    });
  }
  add(scene,entries);
  function pick(camera,x,y,point){
    ray.setFromCamera(pointer.set(x,y),camera);
    const hit=ray.intersectObjects(objects,false)[0];
    if(!hit||!byMesh.has(hit.object))return;
    point?.copy(hit.point);
    const entry=byMesh.get(hit.object);
    if(entry.data.surface)return {surface:entry.data.surface};
    if(hit.face.normal.y<-.9)return;
    const plane=region(entry,hit.faceIndex);
    if(plane)return {surface:panel(entry,plane)};
  }
  function panel(entry,plane){
    const {mesh,token,data}=entry;
    const surface='panel~'+token+'~'+plane.seed;
    if(!surfaces.has(surface)){
      const horizontal=dimension(plane.face)===1;
      const y=mesh.localToWorld(vertex(mesh.geometry,plane.seed*3,local)).y;
      const counter=(y>.4&&y<1.5)||(y>4&&y<5.1);
      const label=horizontal?(counter?'Counter':'Floor'):'Wall';
      surfaces.set(surface,{data:{...data,scale:1/pitch},label,entry,plane,version:0});
    }
    return surface;
  }
  function restore(key){
    const [kind,token,seed,extra]=key.split('~');
    const entry=targets.get(token);
    if(kind!=='panel'||extra!==undefined||!entry||entry.data.surface)return;
    const plane=region(entry,Number(seed));
    if(plane)return panel(entry,plane);
  }
  return {pick,restore,add};
}
