// Shared by the small room models and Palm Court. All distances are in metres.
export const rippleDuration=1500;

export function rippleAt(t,maxRadius){
  return {radius:(1-(1-t)**3)*maxRadius,ring:1-t*.6};
}

export const rippleShader=`
  float rippleWeight(float distanceM,float radius){
    return 1.0-smoothstep(radius-0.06,radius,distanceM);
  }
  vec3 rippleGlow(float distanceM,float radius,float ring){
    float edge=(distanceM-radius)*7.0;
    return vec3(1.0,0.78,0.5)*exp(-edge*edge)*ring*1.6;
  }`;
