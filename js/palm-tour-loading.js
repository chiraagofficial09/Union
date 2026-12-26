// Both are required before any tour control or furniture request is enabled.
export const firstRooms=['ground','shell'];
export const openingPercent=70;

const upperRooms={
  stairs:'stairs',gallery:'stairs',family:'family',twins:'suites',bath3:'suites',
  primary:'primary',bath2:'bath2',jade:'suites',bath4:'suites',veranda:'veranda'
};
// The landing looks straight into the lounge, even on the Short Tour.
// Its table and shelves share a model with the balcony, but the sofa,
// cabinetry and decorations are in the family room model.
const landing=['stairs','family'];
export function roomLevels(stop){
  const room=upperRooms[stop.id];
  if(!room)return ['ground'];
  if(landing.includes(room))return landing;
  if(room==='bath2')return [...landing,'primary','bath2'];
  return [...landing,room];
}

export function stopAt(route,time){
  return route.stops.findLastIndex(stop=>time>=stop.start);
}

// Start close to the camera, then finish the rest of the selected route.
export function upcoming(route,index,direction){
  const levels=new Set();
  const forward=route.stops.slice(index),backward=route.stops.slice(0,index).reverse();
  const stops=direction>0?[...forward,...backward]:[forward[0],...backward,...forward.slice(1)];
  for(const stop of stops)for(const level of roomLevels(stop))levels.add(level);
  // The front rooms are visible through the glazing. Finish them after
  // the selected route, even when the camera skips their interior stops.
  levels.add('suites');
  return [...levels];
}
