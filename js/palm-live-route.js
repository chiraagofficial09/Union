// The camera file uses Blender coordinates, degrees and focal length / film width.
export const rooms={
  avenue:['Entrance garden','path','monolith'],
  threshold:['Entrance hall','floor'],
  salon:['Living room','floor','feature'],
  table:['Dining room','floor','island.top'],
  breakfast:['Kitchen','floor','island.top','kitchen.splash'],
  utility:['Utility room','utility','utility.wall'],
  poolside:['Pool terrace','pool.deck'],
  court:['Courtyard','court'],
  powder:['Powder room','powder','powder.wall','powder.top'],
  passage:['Garden passage','floor'],
  puja:['Pooja room','puja','puja.back'],
  guest:['Guest suite','bed1','bed1.wall'],
  bath1:['Guest bath','bath1','bath1.wall','bath1.vanity'],
  stairs:['Staircase','treads','stair.wall'],
  gallery:['Upper gallery','gallery'],
  family:['Family lounge','den','den.wall'],
  twins:['Twin bedroom','bed3'],
  bath3:['Twin bath','bath3','bath3.wall','bath3.vanity'],
  primary:['Primary suite','bed2','bed2.wall'],
  bath2:['Primary bathroom','bath2','bath2.wall','bath2.vanity'],
  jade:['Jade suite','bed4','bed4.wall'],
  bath4:['Jade bath','bath4','bath4.wall','bath4.vanity'],
  veranda:['Balcony','balcony.court']
};
export const highlights=['avenue','salon','breakfast','poolside','puja','stairs','primary','bath2','veranda'];

function mix(a,b,t){
  return a.map((v,j)=>v+(b[j]-v)*t);
}
function aligned(p,last){
  const point=p.slice();
  point[3]+=360*Math.round((last[3]-p[3])/360);
  return point;
}
function smooth(points){
  // Smooth rotation over a longer span than position to clear narrow doors.
  function kernel(radius,sigma){
    const weights=Array.from({length:2*radius+1},(_,i)=>Math.exp(-.5*((i-radius)/sigma)**2));
    const sum=weights.reduce((a,b)=>a+b);
    return weights.map(w=>w/sum);
  }
  const position=kernel(6,2.8),look=kernel(13,5.2);
  // Reflect the path through each endpoint so smoothing never pulls the
  // first or last pose away from the assembly and balcony views.
  const extended=[
    ...points.slice(1,14).reverse().map(p=>mix(p,points[0],2)),
    ...points,
    ...points.slice(-14,-1).reverse().map(p=>mix(p,points.at(-1),2))
  ];
  return points.map((p,i)=>{
    if(i===0||i===points.length-1)return p;
    const result=[0,0,0,0,0,0];
    for(let k=-13;k<=13;k++){
      const source=extended[i+13+k];
      for(let j=0;j<3;j++){
        result[j]+=source[j]*(position[k+6]||0);
        result[j+3]+=source[j+3]*look[k+13];
      }
    }
    return result;
  });
}

export function buildRoute({poses,chapters},full){
  const path=[],frames=new Map();
  // Keep the original frame IDs on both routes. Move the camera back to
  // the clear space by each doorway and give the reveal a slow push in.
  const overrides=new Map();
  function compose(keys){
    for(let k=1;k<keys.length;k++){
      const [from,...a]=keys[k-1],[to,...b]=keys[k];
      const start=a.length?a:poses[from],end=aligned(b.length?b:poses[to],start);
      for(let i=from;i<=to;i++)overrides.set(i,mix(start,end,(i-from)/(to-from)));
    }
  }
  compose([
    [719],[731,5.27,6.19,1.402,55,-1,.365],
    [744,5.92,5.83,1.37,10,0,.295],
    [752,6.12,5.71,1.36,1,0,.273],
    [758,6.133,5.72,1.36,0,0,.274],
    [764,6.115,5.745,1.36,-1,0,.278],
    [776,5.52,6.18,1.411,-52,-1,.355],[787]
  ]);
  // Pass the wardrobe once in each direction. Back away from the vanity
  // facing the shower, avoiding the tight half turn inside the bathroom.
  compose([
    [1677],[1706,-7.45,8.71,5.04,-63,-3,.423],
    [1719,-8.51,8.96,5.07,-35,-3,.41],
    [1732,-8.83,10.03,5.06,1,-5,.407],
    [1745,-9.07,11.045,5.035,14,-9,.36],
    [1753,-9.115,11.12,5.03,16,-10,.35],
    [1762,-9.115,11.16,5.03,17,-10,.35],
    [1780,-8.89,10.59,5.06,10,-6,.391],
    [1801,-8.78,9.48,5.07,28,-4,.42],
    [1820,-8.47,8.95,5.06,72,-4,.424],
    [1834,-7.36,8.74,5.06,88,-5,.44],
    [1854,-5.39,8.59,5.08,104,-5,.44],
    [1872,-4.43,8.29,5.08,151,-4,.44],
    [1884,-4.4,7.43,5.08,148,-5,.44],[1903]
  ]);
  function span(start,end){
    for(let i=start;i<=end;i++){
      frames.set(i,path.length);
      path.push(aligned(overrides.get(i)||poses[i],path.at(-1)||poses[i]));
    }
  }
  function glide(steps,point){
    const a=path.at(-1),b=aligned(typeof point==='number'?poses[point]:point,a);
    for(let i=1;i<=steps;i++)path.push(mix(a,b,i/steps));
  }
  if(full){
    span(0,poses.length-1);
    // Keep the utility doorway in view, panning to the laundry only once inside.
    const turn=[[248,-56],[260,-135],[273,-171],[282,-173],[295,-124],
      [302,-154],[309,-168],[319,-116],[332,-43],[346,17]];
    for(let k=1;k<turn.length;k++){
      const [i,a]=turn[k-1],[end,b]=turn[k];
      for(let n=i;n<=end;n++)path[n][3]=a+(b-a)*(n-i)/(end-i);
    }
  }
  else{
    // Rejoin the kitchen aisle before its garden door.
    span(0,238);
    glide(14,346);
    span(347,496);
    // Follow the hall through the side opening of the prayer room.
    glide(12,[-.28,7.46,1.52,98,0,.44]);
    glide(16,[2.16,6.79,1.49,96,-1,.425]);
    glide(13,717);
    span(718,783);
    glide(11,[3.6,6.56,1.49,-84,-3,.43]);
    glide(9,1050);
    span(1051,1208);
    // Cross the upper landing and enter the main suite.
    glide(16,[-.495,6.85,5.103,-56,-10,.44]);
    glide(18,[-3.2,6.67,5.1,-59,-5,.44]);
    glide(19,1634);
    span(1635,1919);
    glide(22,[1.962,6.719,5.121,81,-3,.45]);
    glide(15,2199);
    span(2200,poses.length-1);
  }

  // Budget time for turns as well as travel. Use a local average so camera
  // speed doesn't jump when changing from a forward move to a pan.
  const samples=smooth(path);
  const reveals=[frames.get(758),frames.get(1753)];
  const cost=samples.slice(1).map((p,i)=>{
    const d=p.map((x,j)=>x-samples[i][j]);
    const reveal=Math.max(0,1-Math.min(...reveals.map(at=>Math.abs(i+.5-at)))/14);
    return Math.hypot(.56+1.5*reveal**2,d[0]/.155,d[1]/.155,d[2]/.12,d[3]/2.65,d[4]/2,d[5]/.012);
  });
  const times=[0];
  for(let i=0;i<cost.length;i++){
    const local=cost.slice(Math.max(i-4,0),i+5);
    times.push(times[i]+local.reduce((a,b)=>a+b)/local.length);
  }
  const duration=full?98:46;
  const factor=duration/times.at(-1);
  times.forEach((v,i)=>times[i]=v*factor);
  times[times.length-1]=duration;
  const timeAt=frame=>times[frames.get(frame)];
  const stops=chapters.filter(c=>full||highlights.includes(c.id)).map(({frame,id})=>({
    time:id==='veranda'?duration:timeAt(frame),id,title:rooms[id][0]
  }));
  for(const [i,stop] of stops.entries()){
    stop.start=i?(stops[i-1].time+stop.time)/2:0;
    if(!full&&stop.id==='salon')stop.start=timeAt(106);
  }
  // Use the same velocity on both sides of each sample, even when the
  // neighbouring time intervals differ. Reverse scrubbing follows this curve too.
  const tangent=samples.map((p,i)=>{
    const a=Math.max(0,i-1),b=Math.min(i+1,samples.length-1);
    return p.map((_,j)=>(samples[b][j]-samples[a][j])/(times[b]-times[a]));
  });
  function at(time){
    if(time<=0)return samples[0].slice();
    if(time>=duration)return samples.at(-1).slice();
    let lo=0,hi=times.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(times[mid]<=time)lo=mid;
      else hi=mid;
    }
    const dt=times[hi]-times[lo],u=(time-times[lo])/dt,s=u*u*(3-2*u);
    return samples[lo].map((x,j)=>x+(samples[hi][j]-x)*s+
      dt*u*(1-u)*((1-u)*tangent[lo][j]-u*tangent[hi][j]));
  }
  return {full,stops,duration,timeAt,at};
}

// Compare the final, smoothed poses. A shared source frame near a shortcut
// can have different neighbours, so its position may no longer coincide.
export function sharedFrames(short,full,count){
  const joins=[];
  for(let frame=0;frame<count;frame++){
    const time=short.timeAt(frame);
    if(time===undefined)continue;
    const a=short.at(time),b=full.at(full.timeAt(frame));
    const same=a.every((v,i)=>{
      const d=v-b[i];
      return Math.abs(i===3?d-360*Math.round(d/360):d)<1e-6;
    });
    if(same)joins.push(frame);
  }
  return joins;
}
