// A distance-based camera move with a cruising section between two smooth
// acceleration ramps. Endpoints have zero speed and zero acceleration.
export function dolly(t,ramp=.24) {
  const s=Math.max(0,Math.min(1,t));
  const edge=Math.min(s,1-s);
  const u=edge/ramp;
  const distance=edge<ramp ? ramp*u*u*u*(1-u*.5) : edge-ramp*.5;
  return s<.5 ? distance/(1-ramp) : 1-distance/(1-ramp);
}

export function arrivalTitle(element,reduced) {
  if (reduced || !element.animate) return;
  for (const animation of element.getAnimations()) animation.cancel();
  element.animate([
    {opacity:0,transform:'translate3d(0,.42em,0)',clipPath:'inset(0 -4% 100%)'},
    {opacity:1,transform:'none',clipPath:'inset(-12% -4% -25%)'}
  ],{duration:820,easing:'cubic-bezier(.18,.74,.24,1)'});
}

// Integrate a critically damped spring analytically, including a hard stop
// when a new scroll target reverses the previous direction of travel.
export function approach(value,target,velocity,dt,rate,epsilon=.001) {
  const delta=target-value;
  if(Math.abs(delta)<epsilon) return [target,0];
  if(velocity*delta<0) velocity=0;
  const decay=Math.exp(-rate*dt);
  const change=(rate*delta-velocity)*dt;
  const next=target-(delta+change)*decay;
  if((target-next)*delta<=0) return [target,0];
  return [next,(velocity+rate*change)*decay];
}
