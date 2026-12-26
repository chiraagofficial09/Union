const T=window.Villa3D;
import {deck,roof} from './palm-ceiling-layout.js';

// Integrate the downlights once in villa coordinates. Each voxel stores a
// directional irradiance vector, so a wall, floor and ceiling at the same
// point receive different amounts of light. One filtered lookup per pixel.
const nx=176,ny=60,nz=120;
export function ceilingField(spots){
  // Accumulate a single horizontal slice at a time. Each voxel receives
  // exactly the same lamps, in the same order as the full-volume sum.
  const values=new Float32Array(nx*nz*3);
  const pixels=new Uint8Array(nx*ny*nz*4);
  for(let j=0;j<ny;j++){
    values.fill(0);
    for(const [x,y,d] of spots){
      const atrium=x>-3.04&&x<4.58&&d>7.63;
      const floor=y>3.6&&!atrium?3.6:0;
      if(j<floor*8||j>=y*8)continue;
      const dy=y-j/8;
      const radius=Math.min(3.3,dy*1.06);
      for(let k=Math.max(0,Math.floor((d-radius)*8));k<=Math.min(nz-1,(d+radius)*8);k++){
        const dz=k/8-d;
        for(let i=Math.max(0,Math.floor((11+x-radius)*8));i<=Math.min(nx-1,(11+x+radius)*8);i++){
          const px=i/8-11,dx=x-px;
          // Only the double-height opening admits light past the first floor.
          if(atrium&&j<3.6*8&&(px<-3.04||px>4.58||k/8<7.63||k/8>14.18))continue;
          const dist2=dx*dx+dy*dy+dz*dz;
          const spread=(dx*dx+dz*dz)/(radius*radius);
          if(spread>=1)continue;
          const falloff=1-spread;
          const power=(atrium?3.4:1.95)*(falloff*falloff*falloff)/((dist2+.45)*Math.sqrt(dist2));
          const offset=3*(k*nx+i);
          values[offset]+=dx*power;
          values[offset+1]+=dy*power;
          values[offset+2]+=dz*power;
        }
      }
    }
    for(let k=0;k<nz;k++){
      let src=3*k*nx,dst=4*(k*ny+j)*nx;
      for(let i=0;i<nx;i++,src+=3,dst+=4){
        pixels[dst]=T.MathUtils.clamp(Math.round(128+values[src]*92),0,255);
        pixels[dst+1]=Math.min(255,Math.round(values[src+1]*80));
        pixels[dst+2]=T.MathUtils.clamp(Math.round(128+values[src+2]*92),0,255);
        pixels[dst+3]=255;
      }
    }
  }
  return pixels;
}

// Store the closest lens position in metres, not a rasterised highlight.
// Each storey occupies half the texture. The fourth channel identifies the
// ceiling above a point, preventing highlights from the next room over.
export function lampAtlas(spots){
  const values=new Float32Array(nx*nz*2*4);
  for(const [level,rooms] of [deck,roof].entries()){
    const lamps=spots.filter(([,y])=>(y>3.6)===!!level);
    const offset=level*nx*nz;
    const distances=new Float32Array(nx*nz).fill(Infinity);
    for(const [room,[l,r,f,b]] of rooms.entries()){
      const local=lamps.filter(([x,,d])=>x>=l&&x<=r&&d>=f&&d<=b);
      if(!local.length)continue;
      // Allow for the setback from the plaster edge to the finished walls.
      const pad=level===1&&room===0?.9:.31;
      for(let k=Math.max(0,Math.floor((f-pad)*8));k<Math.min(nz,(b+pad)*8);k++){
        for(let i=Math.max(0,Math.floor((11+l-pad)*8));i<Math.min(nx,(11+r+pad)*8);i++){
          const x=(i+.5)/8-11,d=(k+.5)/8;
          const gap=Math.max(l-x,x-r,f-d,d-b),cell=k*nx+i;
          if(gap>=distances[cell])continue;
          distances[cell]=gap;
          const index=4*(cell+offset);
          let min=Infinity;
          for(const [px,py,pd] of local){
            const dist=(px-x)**2+(pd-d)**2;
            if(dist>=min)continue;
            min=dist;
            values[index]=px;
            values[index+1]=py;
            values[index+2]=-pd;
            values[index+3]=level*deck.length+room+1;
          }
        }
      }
    }
  }
  return values;
}

// Reflect the view ray towards the actual ceiling. Compute the distance
// to the lens along that ray so even a small light stays smooth in motion.
const glazedLight=`
  vec3 eyeDir=normalize(cameraPosition-floorPoint);
  vec3 glazeRay=reflect(-eyeDir,nWorld);
  if(glazeRay.y>.18 && roughnessFactor<.38){
    bool atrium=floorPoint.x> -3.04 && floorPoint.x<4.58 && floorPoint.z< -7.63;
    float level=(floorPoint.y>3.52||atrium)?1.:0.;
    float flight=(3.17+level*3.6-floorPoint.y)/glazeRay.y;
    vec3 hit=floorPoint+glazeRay*flight;
    vec2 uvLamp=vec2(hit.x+11.,-hit.z)/vec2(22.,15.);
    if(flight>0. && all(greaterThan(uvLamp,vec2(0.))) && all(lessThan(uvLamp,vec2(1.)))){
      vec4 lens=textureLod(ceilingLamps,vec2(uvLamp.x,(uvLamp.y+level)*.5),0.);
      vec2 origin=vec2(floorPoint.x+11.,-floorPoint.z+level*15.)/vec2(22.,30.);
      if(lens.w>0. && textureLod(ceilingLamps,origin,0.).w==lens.w){
        vec3 toLens=lens.xyz-floorPoint;
        float along=dot(glazeRay,toLens);
        vec3 miss=toLens-along*glazeRay;
        float radius2=.0016+.35*pow(roughnessFactor,4.)*along*along;
        float core=radius2/(radius2+dot(miss,miss));
        float fresnel=1.+10.*pow(1.-clamp(dot(nWorld,eyeDir),0.,1.),5.);
        float beam=smoothstep(.18,.51,glazeRay.y)*(1.-smoothstep(.21,.38,roughnessFactor));
        float shine=core*core*(.039/radius2)+.27*exp(-dot(miss,miss)/(8.*radius2));
        // The recessed strip sits above the downlight fascia. Evaluate
        // its rounded inner edge on that higher plane in the same room.
        vec4 edges=coveBounds[int(lens.w)-1];
        vec2 strip=vec2(hit.x,-hit.z)+vec2(glazeRay.x,-glazeRay.z)*(.14/glazeRay.y);
        vec2 q=abs(strip-edges.xy)-edges.zw+.17;
        float edge=length(max(q,vec2(0.)))+min(max(q.x,q.y),0.)-.17;
        float spread=.003+radius2;
        float cove=.052*inversesqrt(spread)*exp(-edge*edge/spread);
        outgoingLight+=(vec3(1.,.77,.51)*shine+vec3(1.,.67,.39)*cove)*beam*fresnel*spotPower;
      }
    }
  }`;

export function ceilingLighting(root){
  const spots=[];
  root.traverse(o=>{if(o.userData.spots)spots.push(...o.userData.spots);});
  const volume=new T.Data3DTexture(ceilingField(spots),nx,ny,nz);
  volume.minFilter=volume.magFilter=T.LinearFilter;
  volume.needsUpdate=true;
  const lamps=new T.DataTexture(lampAtlas(spots),nx,nz*2,T.RGBAFormat,T.FloatType);
  lamps.needsUpdate=true;
  const coves=[...deck,...roof].map(([l,r,f,b,width])=>
    new T.Vector4((l+r)/2,(f+b)/2,(r-l)/2-width,(b-f)/2-width));
  const power={value:1};
  function attach(mat,finish=''){
    const plaster=finish==='plaster';
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-downlights-'+finish;
    if(plaster){
      mat.roughness=.85;
      mat.normalScale.multiplyScalar(.24);
    }
    mat.onBeforeCompile=(shader,renderer)=>{
      compile(shader,renderer);
      if(plaster||finish==='slab'){
        // Retain the broad daylight gradient without projecting the old
        // ceiling lamps' small baked shadows onto the new skim coat or
        // exposed return above the headboards. Keep vertical walls intact.
        shader.fragmentShader=shader.fragmentShader
          .replace('vec3 energy=texture2D(lightMap,vLightMapUv).rgb;',`
            vec3 energy;
            if(${plaster?'true':'(vec4(normal,0.)*viewMatrix).y < -.95'}){
              vec2 tap=vec2(4.,4.)/vec2(textureSize(lightMap,0));
              energy=.25*(textureLod(lightMap,vLightMapUv+tap,3.).rgb
                        +textureLod(lightMap,vLightMapUv-tap,3.).rgb
                        +textureLod(lightMap,vLightMapUv+vec2(tap.x,-tap.y),3.).rgb
                        +textureLod(lightMap,vLightMapUv+vec2(-tap.x,tap.y),3.).rgb);
              diffuseColor.rgb=mix(vec3(.745,.729,.703),diffuseColor.rgb,.16)${plaster?'*vColor.r':''};
            }else energy=texture2D(lightMap,vLightMapUv).rgb;`);
      }
      if(plaster){
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','')
          .replace('#include <emissivemap_fragment>',`
            #include <emissivemap_fragment>
            totalEmissiveRadiance+=vec3(1.,.55,.235)*11.*vColor.g*vColor.g;`);
        return;
      }
      shader.uniforms.spotField={value:volume};
      shader.uniforms.spotPower=power;
      if(finish==='glaze'){
        shader.uniforms.ceilingLamps={value:lamps};
        shader.uniforms.coveBounds={value:coves};
        shader.fragmentShader=`uniform highp sampler2D ceilingLamps;
          uniform vec4 coveBounds[${coves.length}];
          `+shader.fragmentShader;
      }
      shader.fragmentShader='uniform highp sampler3D spotField;\nuniform float spotPower;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',`
        vec3 floorPoint=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec3 gridPoint=(vec3(floorPoint.x+11.,floorPoint.y,-floorPoint.z)*8.+.5)/vec3(${nx}.,${ny}.,${nz}.);
        if(all(greaterThan(gridPoint,vec3(0.)))&&all(lessThan(gridPoint,vec3(1.)))){
          vec3 lightVector=(texture(spotField,gridPoint).rgb*255.-vec3(128.,0.,128.))/vec3(92.,80.,92.);
          vec3 nWorld=(vec4(normal,0.)*viewMatrix).xyz;
          float lux=max(dot(nWorld,lightVector),0.);
          outgoingLight+=diffuseColor.rgb*(1.-metalnessFactor)*vec3(1.,.765,.52)*lux*spotPower;
          ${finish==='glaze'?glazedLight:''}
        }
        #include <opaque_fragment>`);
    };
  }
  return {attach,assembly(t){power.value=T.MathUtils.smoothstep(t,.69,.84);},dispose(){volume.dispose();lamps.dispose();}};
}
