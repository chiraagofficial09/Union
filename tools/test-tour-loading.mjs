import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildRoute,rooms} from '../js/palm-live-route.js';
import {firstRooms,openingPercent,roomLevels,stopAt,upcoming} from '../js/palm-tour-loading.js';
import {levelPrints} from '../js/palm-levels.js';

const read=name=>readFileSync(new URL('../assets/models/palm-live/'+name,import.meta.url));
const meta=JSON.parse(read('villa.json'));
function model(name){
  const buf=read(name+'.glb');
  assert.equal(buf.readUInt32LE(8),buf.length,name);
  return JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));
}
const short=buildRoute(meta,false),long=buildRoute(meta,true);
const order=['ground','stairs','family','primary','bath2','veranda','suites'];
assert.equal(openingPercent,70);
assert.deepEqual(firstRooms,['ground','shell']);
assert.equal(short.stops.length,9);
assert.equal(long.stops.length,23);
assert.deepEqual(upcoming(short,0,1),order);
assert.deepEqual(upcoming(short,8,-1),['stairs','family','veranda','primary','bath2','ground','suites']);
assert.deepEqual(upcoming(long,0,1),['ground','stairs','family','suites','primary','bath2','veranda']);
for(const route of [short,long]){
  const stairs=route.stops.findIndex(s=>s.id==='stairs');
  for(const stop of route.stops.slice(0,stairs))assert.deepEqual(roomLevels(stop),['ground']);
  for(const stop of route.stops.slice(stairs)){
    assert.deepEqual(roomLevels(stop).slice(0,2),['stairs','family'],stop.id+' must include the entire landing');
  }
  for(const i of route.stops.keys())for(const dir of [1,-1]){
    assert.deepEqual(new Set([...firstRooms,...upcoming(route,i,dir)]),new Set(Object.keys(levelPrints)));
  }
}
assert.deepEqual(new Set([...firstRooms,...long.stops.flatMap(roomLevels)]),new Set(Object.keys(levelPrints)));
const bytes=level=>read(level==='ground'?'villa.glb':'villa-'+level+'.glb').length;
const fraction=firstRooms.reduce((sum,key)=>sum+bytes(key),0)/
  Object.keys(levelPrints).reduce((sum,key)=>sum+bytes(key),0);
assert(fraction>=openingPercent/100,'Less than 70% of the model is in the opening load');
console.log('Opening geometry:',(fraction*100).toFixed(1)+'%');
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
