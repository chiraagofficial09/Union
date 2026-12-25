// Both models use exactly the same lens, camera rail and look direction.
const rad=Math.PI/180;
export function placeCamera(camera,[x,y,z,bearing,elevation,focal],pan,tilt){
  camera.position.set(x,z,-y);
  camera.rotation.set(Math.max(-1.48,Math.min(1.48,elevation*rad+tilt)),-bearing*rad+pan,0,'YXZ');
  camera.fov=2*Math.atan(.5/(Math.min(1.67,Math.max(.94,camera.aspect))*focal))/rad;
  camera.updateProjectionMatrix();
}
