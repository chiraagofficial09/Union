// Offline only. Cull a triangle only when its entire expanded bounding
// box is in the interior of a closed opaque solid from the same room pack.
// Orientation and camera direction do not matter for this test.
import {mirrors,pool,ground,upper,street,terrace} from '../js/palm-reflection-planes.js';
const pad=.002;
const clipping=[pool,ground,upper,street,terrace,...mirrors.map(([,axis,d])=>({axis,d}))];
const empty=()=>[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
function extend(box,other){
  for(let d=0;d<3;d++){
    box[d]=Math.min(box[d],other[d]);
    box[d+3]=Math.max(box[d+3],other[d+3]);
  }
}
function contains(b,a){
  return a[0]>b[0]&&a[1]>b[1]&&a[2]>b[2]&&a[3]<b[3]&&a[4]<b[4]&&a[5]<b[5];
}
function overlaps(b,a){
  return a[0]<=b[3]&&a[1]<=b[4]&&a[2]<=b[5]&&a[3]>=b[0]&&a[4]>=b[1]&&a[5]>=b[2];
}
function bounds(p,ids,i,box,margin=0){
  const a=3*ids[i],b=3*ids[i+1],c=3*ids[i+2];
  for(let d=0;d<3;d++){
    box[d]=Math.min(p[a+d],p[b+d],p[c+d])-margin;
    box[d+3]=Math.max(p[a+d],p[b+d],p[c+d])+margin;
  }
  return box;
}

// A hierarchy of boxes keeps the build bounded even for dense upholstery.
function tree(entries){
  const box=empty();
  for(const e of entries)extend(box,e.box);
  if(entries.length<=8)return {box,entries};
  let d=0;
  for(let i=1;i<3;i++)if(box[i+3]-box[i]>box[d+3]-box[d])d=i;
  entries.sort((a,b)=>(a.box[d]+a.box[d+3])-(b.box[d]+b.box[d+3]));
  const n=entries.length>>1;
  return {box,left:tree(entries.slice(0,n)),right:tree(entries.slice(n))};
}
function touches(node,box){
  if(!overlaps(node.box,box))return false;
  if(!node.entries)return touches(node.left,box)||touches(node.right,box);
  return node.entries.some(f=>overlaps(f.box,box));
}
// Signed +X crossings. Reject rays that run exactly through a seam.
// As the box doesn't touch any boundary, the same winding holds throughout.
function winding(node,x,y,z){
  const box=node.box;
  if(y<box[1]||y>box[4]||z<box[2]||z>box[5]||x>=box[3])return 0;
  if(!node.entries)return winding(node.left,x,y,z)+winding(node.right,x,y,z);
  let count=0;
  for(const {p,a,b,c} of node.entries){
    const by=p[b+1]-p[a+1],bz=p[b+2]-p[a+2],cy=p[c+1]-p[a+1],cz=p[c+2]-p[a+2];
    const dy=y-p[a+1],dz=z-p[a+2],det=by*cz-bz*cy;
    if(Math.abs(det)<1e-15)continue;
    const u=(dy*cz-dz*cy)/det,v=(by*dz-bz*dy)/det,w=1-u-v;
    if(Math.min(u,v,w)<-1e-8)continue;
    if(w*p[a]+u*p[b]+v*p[c]<=x)continue;
    if(Math.min(u,v,w)<1e-8)return NaN;
    count+=Math.sign(det);
  }
  return count;
}

export function welded(pos){
  const ids=new Uint32Array(pos.length/4),index=new Map();
  for(let i=0;i<ids.length;i++){
    const k=pos[i*4]*4294967296+pos[i*4+1]*65536+pos[i*4+2];
    if(!index.has(k))index.set(k,i);
    ids[i]=index.get(k);
  }
  return ids;
}
export function worldPositions(pos,node){
  const out=new Float64Array(pos.length/4*3);
  for(let i=0;i<pos.length/4;i++)for(let j=0;j<3;j++)
    out[3*i+j]=node.translation[j]+node.scale[j]*Math.max(-1,pos[4*i+j]/32767);
  return out;
}

// Prove closure per connected component, welding only identical positions.
// UV islands and hard normals are not cracks. An unmatched or multiply used
// edge disqualifies the whole component as an occluder.
function shells(mesh,eyes,solids){
  const {pos,idx,p}=mesh;
  mesh.owner=new Uint32Array(idx.length/3);
  const ids=welded(pos),n=ids.length,parent=Uint32Array.from(ids);
  function root(i){
    while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  const edges=new Map();
  function edge(a,b){
    const key=Math.min(a,b)*n+Math.max(a,b);
    const orientation=a<b?1:-1;
    if(!edges.has(key))edges.set(key,orientation);
    else edges.set(key,edges.get(key)===-orientation?0:2);
  }
  for(let i=0;i<idx.length;i+=3){
    const a=ids[idx[i]],b=ids[idx[i+1]],c=ids[idx[i+2]];
    if(a===b||b===c||a===c)continue;
    parent[root(b)]=root(a);parent[root(c)]=root(a);
    edge(a,b);edge(b,c);edge(c,a);
  }
  const invalid=new Set();
  for(const [key,v] of edges)if(v)invalid.add(root(key%n));
  const groups=new Map();
  for(let i=0;i<idx.length;i+=3){
    const a=ids[idx[i]],b=ids[idx[i+1]],c=ids[idx[i+2]];
    if(a===b||b===c||a===c)continue;
    const id=root(idx[i]);
    if(invalid.has(id))continue;
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(i);
  }
  const scratch=empty();
  for(const group of groups.values()){
    if(group.length<4)continue;
    const box=empty();
    for(const i of group)extend(box,bounds(p,idx,i,scratch));
    if([0,1,2].some(d=>box[d+3]-box[d]<=2*pad))continue;
    // An oblique reflection near plane can cut open an otherwise sealed
    // object. Keep both sides of every such cut, including the bias margin.
    if(clipping.some(({axis,d})=>box[axis]-.006<d&&box[axis+3]+.006>d))continue;
    // Never use a shell that an eye or a reflection probe can enter.
    if(eyes.some(([x,y,z])=>x>box[0]-.12&&x<box[3]+.12&&y>box[1]-.12&&y<box[4]+.12&&z>box[2]-.12&&z<box[5]+.12))continue;
    const id=solids.length+1;
    for(const i of group)mesh.owner[i/3]=id;
    solids.push({id,box,group,p,idx});
  }
}

function inside(node,box,owner){
  if(!contains(node.box,box))return false;
  if(!node.entries)return inside(node.left,box,owner)||inside(node.right,box,owner);
  for(const solid of node.entries){
    if(solid.id===owner||!contains(solid.box,box))continue;
    if(!solid.faces){
      const {group,p,idx}=solid;
      solid.faces=tree(group.map(i=>({box:bounds(p,idx,i,empty()),p,a:3*idx[i],b:3*idx[i+1],c:3*idx[i+2]})));
    }
    if(touches(solid.faces,box))continue;
    const x=(box[0]+box[3])*.5,y=box[1]*.421+box[4]*.579,z=box[2]*.617+box[5]*.383;
    if(winding(solid.faces,x,y,z)===1)return true;
  }
  return false;
}
export function enclosures(meshes,eyes){
  const solids=[],scratch=empty();
  for(const m of meshes)if(m.shield)shells(m,eyes,solids);
  const index=tree(solids);
  return {count:solids.length,hidden:(m,i)=>inside(index,bounds(m.p,m.idx,i,scratch,pad),m.owner?.[i/3])};
}
