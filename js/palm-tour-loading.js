// Both are required before any tour control or furniture request is enabled.
export const firstRooms=['ground','shell'];
// A tour milestone, independent of the compressed size of each floor.
export const openingPercent=50;
// The visible meter covers only the work required for the first view.
export function loaderPercent(progress){
  return Math.min(100,Math.round(100*progress/openingPercent));
}

const upperRooms={
  stairs:'stairs',gallery:'stairs',family:'family',twins:'suites',bath3:'suites',
  primary:'primary',bath2:'bath2',jade:'suites',bath4:'suites',veranda:'veranda'
};
export const deferredRooms=[...new Set(Object.values(upperRooms))];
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

// Look one stop ahead in the direction of travel. Finishing a request must
// never extend this window while the visitor is standing still.
export function upcoming(route,index,direction){
  const current=route.stops[index],next=route.stops[index+direction];
  const levels=new Set(roomLevels(current));
  if(next)for(const level of roomLevels(next))levels.add(level);
  // The Short Tour skips the front bedrooms. Only fill the view through
  // their glazing once the camera has reached the balcony.
  if(!route.full&&current.id==='veranda')levels.add('suites');
  return [...levels];
}
