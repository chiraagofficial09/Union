import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildRoute,rooms} from '../js/palm-live-route.js';
import {firstRooms,deferredRooms,openingPercent,loaderPercent,roomLevels,stopAt,upcoming} from '../js/palm-tour-loading.js';
import {levelPrints} from '../js/palm-levels.js';
import {COLLECTION} from '../js/collection.js';
import {tilePreview,villaPalette} from '../js/palm-glaze.js';
import {rippleDuration,rippleAt} from '../js/tile-ripple.js';

assert.equal(rippleDuration,250);
assert.equal(rippleAt(0,5).radius,0);
assert.equal(rippleAt(1,5).radius,5);
const asset=path=>readFileSync(new URL('../assets/'+path,import.meta.url));
for(const map of ['sm_nor.webp','sm_rough.webp']){
  const shared=asset('tiles/'+villaPalette.floor+'/'+map);
  for(const {id} of COLLECTION){
    assert(shared.equals(asset('tiles/'+id+'/'+map)),id+' needs its own '+map);
  }
}
for(const {id} of COLLECTION)assert(asset(tilePreview(id)).length>0,'Missing preview for '+id);

const read=name=>readFileSync(new URL('../assets/models/palm-live/'+name,import.meta.url));
const meta=JSON.parse(read('villa.json'));
function model(name){
  const buf=read(name+'.glb');
  assert.equal(buf.readUInt32LE(8),buf.length,name);
  return JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));
}
const short=buildRoute(meta,false),long=buildRoute(meta,true);
assert.equal(openingPercent,50);
assert.deepEqual([0,12.5,25,39,49,openingPercent,100].map(loaderPercent),[0,25,50,78,98,100,100]);
assert.deepEqual(firstRooms,['ground','shell']);
assert.deepEqual(new Set([...firstRooms,...deferredRooms]),new Set(Object.keys(levelPrints)));
assert.equal(short.stops.length,9);
assert.equal(long.stops.length,23);
assert.deepEqual(upcoming(short,4,1),['ground','stairs','family']);
assert.deepEqual(upcoming(short,5,1),['stairs','family','primary']);
assert.deepEqual(upcoming(short,6,1),['stairs','family','primary','bath2']);
assert.deepEqual(upcoming(short,6,-1),['stairs','family','primary']);
assert.deepEqual(upcoming(short,7,1),['stairs','family','primary','bath2','veranda']);
assert.deepEqual(upcoming(short,8,-1),['stairs','family','veranda','primary','bath2','suites']);
assert.deepEqual(roomLevels(short.stops.at(-1)),['stairs','family','veranda']);
for(const route of [short,long]){
  const stairs=route.stops.findIndex(s=>s.id==='stairs');
  for(let i=0;i<stairs-1;i++)assert.deepEqual(upcoming(route,i,1),['ground']);
  for(const stop of route.stops.slice(0,stairs))assert.deepEqual(roomLevels(stop),['ground']);
  for(const stop of route.stops.slice(stairs)){
    assert.deepEqual(roomLevels(stop).slice(0,2),['stairs','family'],stop.id+' must include the entire landing');
  }
  for(const i of route.stops.keys())for(const dir of [1,-1]){
    const near=upcoming(route,i,dir);
    const next=route.stops[i+dir];
    if(next)for(const level of roomLevels(next))assert(near.includes(level));
    if(i<route.stops.length-2)assert(!near.includes('veranda'),'Balcony requested too early');
    if(!route.full&&i<route.stops.length-1)assert(!near.includes('suites'),'Short Tour downloaded skipped rooms early');
  }
  const order=route.stops.flatMap((_,i)=>upcoming(route,i,1));
  assert.deepEqual(new Set([...firstRooms,...order]),new Set(Object.keys(levelPrints)));
}
assert.deepEqual(new Set([...firstRooms,...long.stops.flatMap(roomLevels)]),new Set(Object.keys(levelPrints)));
const bytes=level=>read(level==='ground'?'villa.glb':'villa-'+level+'.glb').length;
const fraction=firstRooms.reduce((sum,key)=>sum+bytes(key),0)/
  Object.keys(levelPrints).reduce((sum,key)=>sum+bytes(key),0);
console.log('Loader reaches '+loaderPercent(openingPercent)+'% at tour milestone '+openingPercent+'%. Opening geometry accounts for '+(fraction*100).toFixed(1)+'% of GLB bytes.');
const surfaces=new Map();
let nodes=0;
for(const [level,prints] of Object.entries(levelPrints)){
  const doc=model(level==='ground'?'villa':'villa-'+level);
  nodes+=doc.nodes.length;
  const ids=doc.materials.map(m=>Number(m.name.slice(1)));
  assert.deepEqual(ids.filter(i=>meta.materials[i]?.texture).sort((a,b)=>a-b),prints);
  for(const id of ids){
    const key=meta.materials[id]?.surface;
    if(!key)continue;
    assert(!surfaces.has(key),'Duplicate editable surface '+key);
    surfaces.set(key,level);
  }
}
assert.equal(nodes,model('villa').nodes.length+model('villa-upper').nodes.length);
for(const route of [short,long]){
  for(const [i,stop] of route.stops.entries()){
    assert.equal(stopAt(route,stop.start),i);
    assert.equal(stopAt(route,stop.time),i);
    const loaded=new Set([...firstRooms,...roomLevels(stop)]);
    for(const key of rooms[stop.id].slice(1)){
      assert(loaded.has(surfaces.get(key)),stop.id+' needs '+key);
    }
  }
}
for(const key of ['feature','kitchen.splash','island.top','pool.deck','puja','utility','bed1','powder']){
  assert.equal(surfaces.get(key),'ground');
}
const shell=model('villa-shell');
assert.equal(shell.nodes.length,20);
const shellIds=shell.materials.map(m=>Number(m.name.slice(1)));
for(const id of [38,39,40,42,43,51,52,53,55,61,165,60])assert(shellIds.includes(id));
assert(!shellIds.includes(93),'Lounge sofa must be deferred');
const landingIds=roomLevels(short.stops.find(s=>s.id==='stairs'))
  .flatMap(key=>model('villa-'+key).materials.map(m=>Number(m.name.slice(1))));
for(const id of [93,504,505,507,516,519,520,521,522,525,526]){
  assert(landingIds.includes(id),'Missing landing furniture '+meta.materials[id].name);
}
console.log('Verified both tour orders, '+nodes+' nodes and all editable room surfaces.');
