import {approach} from './camera-motion.js';

// Distances are in seconds along the camera path. Limit queued wheel/touch
// travel independently of camera speed, including on a high-inertia trackpad.
export function scrollTarget(pos,goal,next,duration){
  const delta=next-goal;
  const wanted=(goal-pos)*delta<0?pos+delta:next;
  return Math.max(0,pos-.85,Math.min(duration,pos+.85,wanted));
}

export function advanceWalk(pos,goal,velocity,dt,seeking){
  // The rail is absolute. Only relative movement needs a cruising speed.
  const target=seeking?goal:Math.max(pos-.195,Math.min(pos+.195,goal));
  return approach(pos,target,velocity,dt,seeking?38:28,.0008);
}

// Keep the wheel's destination on the native scroll rail. A wider lead
// and softer spring preserve cruising speed but spread braking over the
// last half second. Give a fresh notch or reversal an immediate response.
export function glideWheel(pos,goal,velocity,dt){
  const lead=Math.max(-.5,Math.min(.5,goal-pos));
  if(velocity*lead<=0)velocity=3.8*lead;
  return approach(pos,pos+lead,velocity,dt,11,.0016);
}

export function turnAngle(current,target,dt,dragging){
  // After several drags, recenter by the shortest arc. Limit the return
  // speed without slowing the pointer while the user is looking around.
  const turn=2*Math.PI;
  const delta=current-target-turn*Math.round((current-target)/turn);
  if(Math.abs(delta)<.0004)return target;
  const returning=!dragging && target===0;
  const tau=dragging ? .017 : returning ? .103 : .028;
  const step=delta*(1-Math.exp(-dt/tau));
  return target+delta-(returning?Math.max(-5*dt,Math.min(5*dt,step)):step);
}
