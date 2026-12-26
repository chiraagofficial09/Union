const T=window.Villa3D;

// The camera moves through a static building. Tight world bounds catch
// long walls and furniture that a sphere alone leaves in the draw list.
export function visibility(scene){
  const boxes=[],hidden=[],frustum=new T.Frustum(),matrix=new T.Matrix4();
  function add(root){
    root.updateMatrixWorld(true);
    root.traverse(mesh=>{
      if(!mesh.isMesh||mesh.isSkinnedMesh||mesh.morphTargetInfluences)return;
      const box=new T.Box3().setFromObject(mesh).expandByScalar(.05);
      boxes.push({mesh,box});
    });
  }
  add(scene);
  // All villa roots are static, including the sun and the planting. Newly
  // attached rooms and finish patches update their own matrices once.
  scene.matrixWorldAutoUpdate=false;
  // Each render pass (including mirrors and probes) has its own camera.
  // Shadow passes also need casters that are outside that camera's view.
  scene.onBeforeRender=(renderer,root,camera)=>{
    if(renderer.shadowMap.needsUpdate)return;
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const {box,mesh} of boxes){
      if(mesh.visible&&!frustum.intersectsBox(box)){
        mesh.visible=false;
        hidden.push(mesh);
      }
    }
  };
  scene.onAfterRender=()=>{
    for(const mesh of hidden)mesh.visible=true;
    hidden.length=0;
  };
  return {add};
}
