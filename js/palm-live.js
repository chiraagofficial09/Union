import {createLive} from './palm-live-scene.js';
import {buildRoute,rooms,highlights,sharedFrames} from './palm-live-route.js';
import {firstRooms,openingPercent,roomLevels,stopAt,upcoming} from './palm-tour-loading.js';
import {COLLECTION} from './collection.js';
import {assetURL} from './assets.js';
import {arrivalTitle,dolly} from './camera-motion.js';
import {advanceWalk,glideWheel,scrollTarget,turnAngle} from './palm-live-motion.js';

const $=s=>document.querySelector(s);
const canvas=$('#villa'),studio=$('#studio');
const roomPicker=$('#roomPicker'),roomList=$('#rooms');
const shortButton=$('#short'),longButton=$('#long'),playButton=$('#play');
const playProgress=$('#play circle');
const names={path:'path',monolith:'entrance.monolith',floor:'living',feature:'living.feature'};
const nameFor=key=>names[key]||key;
const labels={path:'Entry paving',monolith:'Stone façade',feature:'TV wall','kitchen.splash':'Splashback',
  'island.top':'Island','pool.deck':'Deck',court:'Paving',treads:'Steps','stair.wall':'Stair wall',
  'puja.back':'Backdrop','powder.top':'Counter','balcony.court':'Paving'};
const labelFor=k=>model.surfaces.get(k)?.label||labels[k]||(k.endsWith('.vanity')?'Vanity':k.endsWith('.wall')?'Wall':'Floor');
const storage='union-ceramic.villa.finishes.v1';
const byId=new Map(COLLECTION.map(t=>[t.id,t]));
const options=new URLSearchParams(location.search);
if(options.has('timing')){
  new PerformanceObserver(list=>{
    for(const mark of list.getEntries())document.title+=' '+mark.name+' '+Math.round(mark.startTime)+'ms';
  }).observe({type:'mark'});
  for(const key of ['error','warn']){
    const report=console[key];
    console[key]=(...args)=>{report(...args);document.title+=' '+String(args.join(' ')).slice(0,180);};
  }
}
const selections={};
try{Object.assign(selections,JSON.parse(localStorage.getItem(storage)||'{}'));}catch{}
const tileFor=key=>byId.get(selections[nameFor(key)]?.id);
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const touch=matchMedia('(pointer:coarse)').matches;
const clamp=(v,min,high)=>Math.min(high,Math.max(min,v));
const thumb=t=>assetURL('tiles/'+t.id+'/sm_diff.webp');
let model,route,shortRoute,fullRoute,chapter=-1,active,drag=null,picked=null,pickOrigin=null;
const details=$('#details');
const ready=new Set(),failed=new Set();
let waiting=null,loadingRoom=false,idleScheduled=false,direction=1,opened=false;
function missingRoom(path,time){
  return roomLevels(path.stops[stopAt(path,time)]).find(level=>!ready.has(level));
}
let pos=0,goal=0,pan=0,tilt=0,head=0,pitch=0,frame=0,last=0;
let velocity=0,move=null,pending=null,playing=null,programY=-1;
let lastWheel=-Infinity,gliding=false;
let joins;
let waterFrame=0;
let capture=false,confirmation;
history.scrollRestoration='manual';
const pixels=touch?180:310;
function follow(){
  const y=Math.round(pos*pixels);
  if(y!==scrollY)scrollTo(0,y);
  programY=scrollY;
}
function updateTourButtons(){
  const selected=pending?.next||route;
  shortButton.setAttribute('aria-pressed',String(!selected.full));
  longButton.setAttribute('aria-pressed',String(selected.full));
  $('#tour').setAttribute('aria-busy',String(!!pending));
  const running=!!(pending?.resume||playing);
  playButton.title=running?'Pause tour':'Play tour';
  playButton.setAttribute('aria-label',playButton.title);
  playButton.setAttribute('aria-pressed',String(running));
}
function cancel(){
  const changed=playing||pending;
  playing=pending=move=null;
  if(changed)updateTourButtons();
}
function pause(){
  cancel();
  velocity=0;
  goal=pos;
  follow();
  if(waiting)showWaiting(null);
}
function togglePlay(){
  if(!route)return;
  if(pending){pending.resume=!pending.resume;updateTourButtons();return;}
  if(playing){pause();return;}
  if(!studio.hidden)studioOpen(false);
  pause();
  head=pitch=0;
  const end=pos>=route.duration?0:route.duration;
  playing={from:pos,end,age:0,duration:Math.abs(end-pos)};
  updateTourButtons();
  schedule();
}
function setRoute(next,time){
  route=next;
  pos=goal=time;
  direction=time===route.duration?-1:1;
  velocity=0;
  move=pending=null;
  chapter=-1;
  document.body.style.setProperty('--run',route.duration*pixels+'px');
  updateTourButtons();
  roomList.replaceChildren();
  for(const stop of route.stops){
    const b=document.createElement('button');
    b.textContent=stop.title;
    b.onclick=()=>{roomPicker.hidePopover();jump(stop.time);};
    roomList.append(b);
  }
  follow();
}
function switchTour(next){
  if(!route)return;
  if(pending?.next===next)return;
  if(pending)pause();
  if(route===next)return;
  if(!studio.hidden)studioOpen(false);
  const resume=!!playing;
  let nearest=0;
  for(const i of joins){
    if(Math.abs(route.timeAt(i)-pos)<Math.abs(route.timeAt(nearest)-pos))nearest=i;
  }
  jump(route.timeAt(nearest));
  pending={next,time:next.timeAt(nearest),resume};
  updateTourButtons();
}
function showRoom(index){
  chapter=index;
  const {id,title}=route.stops[index];
  $('#title').textContent=title;
  $('#room').setAttribute('aria-label',title+', choose a room');
  arrivalTitle($('#title'),reduced.matches);
  if(location.protocol!=='file:'){
    const url=new URL(location.href);
    if(route.full)url.searchParams.set('tour','long');else url.searchParams.delete('tour');
    url.hash=id;
    history.replaceState(null,'',url);
  }
  roomList.querySelector('[aria-current]')?.removeAttribute('aria-current');
  roomList.children[index].setAttribute('aria-current','location');
  if(model){showAreas();sync();}
}
function showAreas(surface=null,origin=null){
  picked=surface;
  pickOrigin=origin;
  const keys=rooms[route.stops[chapter].id].slice(1);
  active=surface||keys[0];
  $('#studio h2').textContent=surface?labelFor(surface):'Surfaces';
  $('#scope').hidden=!surface;
  $('#areas').hidden=!!surface;
  $('#areas').replaceChildren();
  if(surface)return;
  for(const key of keys){
    const b=document.createElement('button');
    b.dataset.key=key;
    b.textContent=labelFor(key);
    b.onclick=()=>focusArea(key);
    $('#areas').append(b);
  }
}
function selectAt(x,y){
  if(!opened)return;
  const selection=model.pick(x,y);
  if(!selection){
    if(picked)studioOpen(false);
    return;
  }
  head=pan;pitch=tilt;
  showAreas(selection.surface,selection.origin);
  studio.classList.toggle('left',x>innerWidth/2);
  studio.classList.toggle('top',y>innerHeight/2);
  studioOpen(true);
  const marker=$('#pickMark');
  marker.style.left=x+'px';
  marker.style.top=y+'px';
  marker.animate([{opacity:1,scale:reduced.matches?1:.55},{opacity:0,scale:reduced.matches?1:1.35}],
    {duration:720,easing:'ease-out'});
}
function paint(now){
  frame=0;
  const dt=last?clamp((now-last)/1000,.001,.04):1/60;
  last=now;
  const before=pos,animation=playing||move;
  if(playing){
    playing.age+=dt;
    const {from,end,age,duration}=playing;
    const t=dolly(age/duration,Math.min(.24,.65/duration));
    pos=goal=age>=duration?end:from+(end-from)*t;
  }else if(move){
    move.age+=dt;
    const t=Math.min(1,move.age/move.duration);
    pos=move.from+(goal-move.from)*dolly(t,Math.min(.24,.46/move.duration));
    if(t===1)pos=goal;
  }else if(reduced.matches){
    pos=goal;velocity=0;
  }else{
    const advance=gliding?glideWheel:advanceWalk;
    [pos,velocity]=advance(pos,goal,velocity,dt);
  }
  // Hold at the last furnished frame if the user outruns a background load.
  // Pause the animation clock too, so resuming never skips part of the tour.
  const previousDirection=direction;
  if(pos!==before)direction=Math.sign(pos-before);
  const level=missingRoom(route,pos)||
    (pending&&pos===goal?missingRoom(pending.next,pending.time):null);
  const stopped=!!level;
  if(stopped){
    pos=before;
    velocity=0;
    if(animation)animation.age-=dt;
    if(playing)goal=pos;
    if(!loadingRoom&&!failed.has(level))loadRoom(level);
  }else if(playing&&playing.age>=playing.duration)cancel();
  else if(move&&pos===goal)move=null;
  showWaiting(level);
  if(animation||stopped)follow();
  if(!stopped&&pending&&pos===goal){
    const {next,time,resume}=pending;
    setRoute(next,time);
    if(resume)togglePlay();
  }
  playProgress.setAttribute('stroke-dashoffset',String(1-pos/route.duration));
  pan=reduced.matches?head:turnAngle(pan,head,dt,drag);
  tilt=reduced.matches?pitch:turnAngle(tilt,pitch,dt,drag);
  const revealing=model?.updateReveals(now,reduced.matches);
  const poolInView=model.draw(route.at(pos),pan,tilt,reduced.matches?0:now);
  if(capture){
    capture=false;
    const filename='Union-Ceramic-Villa-'+route.stops[chapter].id+'.jpg';
    canvas.toBlob(blob=>{
      if(!blob)return notify('Could not save this view');
      const a=document.createElement('a');
      a.href=URL.createObjectURL(blob);
      a.download=filename;
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    },'image/jpeg',.97);
  }
  const index=stopAt(route,pos);
  const changed=chapter!==index;
  if(changed)showRoom(index);
  if(changed||direction!==previousDirection)prefetchRooms();
  canvas.dataset.position=pos.toFixed(3);
  if(revealing||(!stopped&&(playing||pos!==goal))||head!==pan||tilt!==pitch)schedule();
  else if(poolInView&&!reduced.matches)waterFrame=requestAnimationFrame(animateWater);
}
function animateWater(now){
  waterFrame=0;
  if(reduced.matches||document.hidden)return;
  if(now-last>=1000/30-1){
    model.ripple(now);
    last=now;
  }
  waterFrame=requestAnimationFrame(animateWater);
}
function schedule(){
  if(waterFrame){cancelAnimationFrame(waterFrame);waterFrame=0;}
  if(route&&!frame){
    if(performance.now()-last>100)last=0;
    frame=requestAnimationFrame(paint);
  }
}
reduced.addEventListener('change',schedule);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});
function jump(value){
  if(!route)return;
  if(picked)studioOpen(false);
  cancel();
  goal=clamp(value,0,route.duration);
  const level=missingRoom(route,goal);
  if(level)failed.delete(level);
  velocity=0;
  const distance=Math.abs(pos-goal);
  if(distance>.04&&!reduced.matches){
    move={from:pos,age:0,duration:.42+distance*.46};
  }else{
    if(!level)pos=goal;
    follow();
  }
  head=pitch=0;
  schedule();
}
function step(dir){
  if(!route)return;
  const match=dir>0?route.stops.find(s=>s.time>goal+.01):route.stops.findLast(s=>s.time<goal-.01);
  jump(match?.time??(dir>0?route.duration:0));
}
function sync(){
  const info=model.surfaces.get(active);
  if(!info)return;
  const t=tileFor(active);
  const {data}=info;
  const sample=t||byId.get(data.catalogue);
  const src=sample?thumb(sample):assetURL('models/palm-live/'+data.texture);
  $('#sample').style.backgroundImage='url("'+src+'")';
  $('#choice').textContent=sample?.name||data.name;
  $('#before').disabled=!Object.keys(selections).length;
  $('#rotate').disabled=$('#reset').disabled=!t;
  $('#rotate').setAttribute('aria-pressed',String(!!selections[nameFor(active)]?.rotate));
  for(const b of $('#areas').children)b.setAttribute('aria-pressed',String(active===b.dataset.key));
  if(!studio.hidden)for(const b of $('#designs').children)b.setAttribute('aria-pressed',String(sample?.id===b.dataset.id));
}
function focusArea(key){
  active=key;
  const target=key==='path'?route.timeAt(45):key==='monolith'?route.timeAt(60):route.stops[chapter].time;
  jump(target);
  if(labelFor(key)==='Floor'||['pool.deck','court','balcony.court','treads'].includes(key))pitch=-.63;
  if(key==='path')pitch=-.44;
  if(key==='feature')head=-.46;
  if(key==='monolith')head=-.86;
  if(key.endsWith('.vanity')||key.endsWith('.top'))pitch=-.34;
  sync();
}
function persist(id){
  try{
    const data=JSON.parse(localStorage.getItem(storage)||'{}');
    if(selections[id])data[id]=selections[id];else delete data[id];
    localStorage.setItem(storage,JSON.stringify(data));
    return true;
  }catch{notify('Storage unavailable · changes last for this visit');return false;}
}
async function apply(tile,rotate=false){
  const key=active,id=nameFor(key);
  try{
    compare(false);
    const animation=reduced.matches?null:{origin:pickOrigin};
    if(!await model.finish(key,tile,rotate,animation))return;
    if(tile)selections[id]={id:tile.id,rotate};else delete selections[id];
    persist(id);
    sync();schedule();
  }catch{if(active===key)$('#choice').textContent='Could not load this finish. Please retry.';}
}
function studioOpen(on){
  studio.hidden=!on;
  document.body.classList.toggle('editing',on);
  $('#edit').setAttribute('aria-expanded',String(on));
  if(on){compare(false);pause();sync();$('#done').focus({preventScroll:true});}
  else{
    studio.classList.remove('left','top');
    if(picked){showAreas();sync();}
    else head=pitch=0;
    schedule();$('#edit').focus({preventScroll:true});
  }
}
const featured=['ukrain_black','wild_onyx','statuario_ice','katni_natural','statuario_red'];
for(const t of [...featured.map(id=>byId.get(id)),...COLLECTION.filter(t=>!featured.includes(t.id))]){
  const b=document.createElement('button'),img=new Image();
  b.dataset.id=t.id;b.title=t.name;b.setAttribute('aria-label',t.name);
  img.alt='';img.loading='lazy';img.src=thumb(t);
  b.append(img);b.onclick=()=>apply(t);
  $('#designs').append(b);
}
shortButton.onclick=()=>switchTour(shortRoute);
longButton.onclick=()=>switchTour(fullRoute);
playButton.onclick=togglePlay;
function notify(message){
  const note=$('#confirmation');
  note.textContent=message;note.hidden=false;
  clearTimeout(confirmation);
  confirmation=setTimeout(()=>note.hidden=true,2400);
}
const tools=$('#options');
tools.addEventListener('beforetoggle',e=>{
  if(e.newState==='open'){
    if(!route){e.preventDefault();return;}
    pause();
    if(!studio.hidden)studioOpen(false);
  }
});
$('#evening').onclick=e=>{
  const b=e.currentTarget,on=b.getAttribute('aria-pressed')!=='true';
  b.setAttribute('aria-pressed',String(on));
  b.textContent=on?'Switch to daylight':'Switch to evening';
  model.evening(on);tools.hidePopover();schedule();
};
function compare(on){
  if($('#after').hidden===!on)return;
  model.originals(on);
  $('#after').hidden=!on;
  $('#before').textContent=on?'Show my design':'Show original tiles';
  schedule();
}
$('#before').onclick=()=>{compare($('#after').hidden);tools.hidePopover();};
$('#after').onclick=()=>compare(false);
$('#capture').onclick=()=>{tools.hidePopover();capture=true;schedule();};
$('#edit').onclick=()=>studioOpen(studio.hidden);
$('#done').onclick=()=>studioOpen(false);
$('#reset').onclick=()=>apply(null);
$('#rotate').onclick=()=>apply(tileFor(active),!selections[nameFor(active)]?.rotate);
$('#home').onclick=()=>{head=pitch=0;schedule();};
roomPicker.addEventListener('beforetoggle',e=>{
  if(e.newState!=='open')return;
  if(!route){e.preventDefault();return;}
  if(!studio.hidden)studioOpen(false);
  pause();
});
roomPicker.addEventListener('toggle',e=>{
  if(e.newState!=='open')return;
  const current=roomList.children[chapter];
  current?.focus({preventScroll:true});
  if(current)roomList.scrollTop=current.offsetTop-(roomList.clientHeight-current.offsetHeight)/2;
});
roomList.onkeydown=e=>{
  const index=Array.from(roomList.children).indexOf(e.target);
  const last=roomList.childElementCount-1;
  const next={ArrowDown:index+1,ArrowUp:index-1,Home:0,End:last}[e.key];
  if(next===undefined)return;
  e.preventDefault();
  const button=roomList.children[clamp(next,0,last)];
  button.focus({preventScroll:true});
  button.scrollIntoView({block:'nearest'});
};
$('#fullscreen').hidden=!document.fullscreenEnabled;
$('#fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
if(touch)$('#guide').textContent='Swipe to walk · Tap a wall or tile';
canvas.onpointerdown=e=>{
  if(!route||roomPicker.matches(':popover-open')||e.button!==0||!e.isPrimary)return;
  canvas.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,head,pitch,moved:false,threshold:e.pointerType==='touch'?9:5};
};
canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<drag.threshold)return;
  drag.moved=true;
  const factor=2.8/Math.max(canvas.clientWidth,500);
  head=drag.head+(e.clientX-drag.x)*factor;
  pitch=clamp(drag.pitch+(e.clientY-drag.y)*factor,-1.37,1.36);
  schedule();
};
canvas.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  const tap=!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<drag.threshold;
  drag=null;
  if(tap)selectAt(e.clientX,e.clientY);
};
canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null;};
// Observe wheel input without blocking native scrolling. Latch the easing
// for the whole glide so touch swipes keep their own browser momentum.
addEventListener('wheel',e=>{
  if(e.deltaY&&!e.ctrlKey)lastWheel=performance.now();
},{passive:true});
addEventListener('scroll',()=>{
  if(!route||Math.abs(scrollY-programY)<.6)return;
  gliding=performance.now()-lastWheel<120;
  drag=null;
  const next=clamp(scrollY/pixels,0,route.duration);
  if(roomPicker.matches(':popover-open'))roomPicker.hidePopover();
  const previous=move||playing?pos:goal;
  programY=-1;
  cancel();
  goal=reduced.matches?next:scrollTarget(pos,previous,next,route.duration);
  // Keep native scroll in sync when ignoring excess momentum or reversing.
  if(Math.abs(goal*pixels-scrollY)>.5){
    scrollTo(0,Math.round(goal*pixels));
    programY=scrollY;
  }
  if(!studio.hidden)studioOpen(false);
  schedule();
},{passive:true});
addEventListener('resize',()=>{
  if(!route||!canvas.clientWidth||!canvas.clientHeight)return;
  model.resize();
  schedule();
});
addEventListener('keydown',e=>{
  if(!route||e.altKey||e.metaKey||e.ctrlKey||roomPicker.matches(':popover-open')||tools.matches(':popover-open'))return;
  if(e.key===' '&&e.target.closest('button')&&e.target.matches(':focus-visible'))return;
  const run={Home:()=>jump(0),End:()=>jump(route.duration),PageDown:()=>step(1),PageUp:()=>step(-1),
    ' ':togglePlay,ArrowLeft:()=>{head+=.13;},ArrowRight:()=>{head-=.13;},
    Escape:()=>{pause();if(studio.hidden)$('#home').click();else studioOpen(false);}}[e.key];
  if(run){e.preventDefault();run();schedule();}
});
function fail(error){
  console.error(error);
  const loading=$('#loading');
  loading.hidden=false;
  loading.classList.remove('ready');
  loading.classList.add('error');
  $('#retry').hidden=false;
  const detail=error?.message?` (${String(error.message).slice(0,140)})`:'';
  $('#message').textContent='Could not open the 3D villa. Check the extracted files and enable graphics acceleration in your browser.'+detail;
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(Error('Graphics context lost'));});
canvas.addEventListener('webglcontextrestored',()=>location.reload());
async function restoreFinishes(scene,keys=[...scene.surfaces.keys()]){
  // A saved tile may refer to geometry from an older pack. The rest of the
  // tour should still load if a particular finish is no longer available.
  async function restoreFinish(key){
    const tile=tileFor(key);
    if(!tile)return;
    try{await scene.finish(key,tile,!!selections[nameFor(key)].rotate);}
    catch{delete selections[nameFor(key)];}
  }
  for(const key of Object.keys(selections)){
    if(key.startsWith('panel~')&&!scene.surfaces.has(key)&&scene.restore(key))keys.push(key);
  }
  await Promise.all(keys.filter(tileFor).map(restoreFinish));
}
function showWaiting(level){
  if(waiting===level&&(!level||$('#details button').hidden===!failed.has(level)))return;
  waiting=level;
  details.hidden=!level;
  $('#edit').hidden=!!level;
  if(!level)return;
  const name=level==='suites'?'bedrooms':rooms[level][0].toLowerCase();
  $('#details span').textContent=failed.has(level)?'Could not load '+name:'Loading '+name;
  $('#details button').hidden=!failed.has(level);
}
$('#details button').onclick=()=>{
  if(waiting){failed.delete(waiting);schedule();}
};
async function loadRoom(level){
  loadingRoom=true;
  failed.delete(level);
  if(waiting===level)showWaiting(level);
  try{
    const keys=await model.loadLevel(level);
    await restoreFinishes(model,keys);
    if(!$('#after').hidden){model.originals(false);model.originals(true);}
    ready.add(level);
    performance.mark('villa-'+level);
    if(opened)updateBackgroundProgress();
    return true;
  }catch(error){
    console.error('Could not load '+level,error);
    failed.add(level);
    return false;
  }finally{
    loadingRoom=false;
    schedule();
    prefetchRooms();
  }
}
function updateBackgroundProgress(){
  const furniture=upcoming(route,chapter,direction).filter(key=>!firstRooms.includes(key));
  const count=furniture.filter(key=>ready.has(key)).length;
  const ratio=furniture.length?count/furniture.length:1;
  setProgress(openingPercent+(100-openingPercent)*ratio);
}
function prefetchRooms(){
  if(!opened||loadingRoom||idleScheduled)return;
  idleScheduled=true;
  function next(){
    idleScheduled=false;
    if(loadingRoom||waiting)return;
    const levels=upcoming(route,chapter,direction);
    const level=levels.find(key=>!ready.has(key)&&!failed.has(key));
    if(level)loadRoom(level);
  }
  if(window.requestIdleCallback)requestIdleCallback(next,{timeout:350});
  else requestAnimationFrame(next);
}
let lastPercent=0;
function setProgress(n,text){
  const v=Math.max(opened?openingPercent:lastPercent,Math.min(100,Math.round(n)));
  lastPercent=v;
  const loading=$('#loading');
  loading.style.setProperty('--progress',String(v));
  if(!opened){
    // These are the same milestones as the model, lighting and reflection passes.
    if(v>=4)loading.classList.add('has-site');
    if(v>=27)loading.classList.add('has-frame');
    if(v>=32)loading.classList.add('has-glass');
    if(v>=36)loading.classList.add('has-screens');
    if(v>=42)loading.classList.add('has-light');
    if(v>=56)loading.classList.add('has-finish');
  }
  $('progress').value=v;
  const pct=$('#percent');
  if(pct)pct.textContent=v+'%';
  if(text)$('#message').textContent=text;
}
const afterPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
async function reveal(){
  await afterPaint();
  const loading=$('#loading');
  loading.classList.add('ready');
  setTimeout(()=>{if(loading.classList.contains('ready'))loading.hidden=true;},reduced.matches?0:800);
}
async function init(){
  setProgress(2,'Preparing your villa');
  const meta=await fetch(assetURL('models/palm-live/villa.json')).then(r=>{
    if(!r.ok)throw Error(`Failed to load villa.json (HTTP ${r.status})`);
    return r.json();
  });
  shortRoute=buildRoute(meta,false);
  fullRoute=buildRoute(meta,true);
  joins=sharedFrames(shortRoute,fullRoute,meta.poses.length);
  const id=location.hash.slice(1);
  const full=['long','full'].includes(options.get('tour'))||(Object.hasOwn(rooms,id)&&!highlights.includes(id));
  const start=full?fullRoute:shortRoute;
  const time=start.stops.find(s=>s.id===id)?.time||0;
  // Keep controls and camera inactive until the furnished ground floor,
  // its lighting, reflections and the saved finishes are ready to draw.
  model=await createLive(canvas,n=>{
    const label=n<27?'Loading the villa and furniture'
      :n<32?'Applying tiles and finishes'
      :n<42?'Setting up daylight'
      :n<56?'Preparing reflections'
      :'Finishing the ground floor';
    setProgress(n,label);
  },meta);
  setProgress(68,'Applying saved finishes');
  await restoreFinishes(model);
  for(const level of firstRooms)ready.add(level);
  model.resize();
  const stop=start.stops[stopAt(start,time)];
  // Render the actual villa behind the loader, including the pool and the
  // upstairs facade. Upper furniture is requested only after this frame.
  setProgress(69,'Preparing your view');
  model.draw(start.at(0),0,0);
  await afterPaint();
  performance.mark('villa-ground');
  setProgress(openingPercent,'Ground floor ready');
  let available=true;
  for(const level of roomLevels(stop)){
    if(ready.has(level))continue;
    setProgress(openingPercent,'Opening '+stop.title);
    if(!await loadRoom(level)){available=false;break;}
  }
  setRoute(start,available?time:0);
  paint(performance.now());
  await reveal();
  opened=true;
  performance.mark('villa-open');
  if(!available)notify('Room unavailable. Choose it again to retry.');
  updateBackgroundProgress();
  prefetchRooms();
}
init().catch(fail);
