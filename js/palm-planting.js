// These canopy scans expose triangular leaf cards. Omit their entire
// hierarchy in both geometry packs, including the freestanding trunks.
// Keep the source material table intact so existing mesh IDs stay stable.
export function excludedTree(name){
  return /^(?:tree_small_02|island_tree_0[23]|jacaranda_tree)(?:_(?:trunk|branches|leaves))?$/.test(name);
}

// The asphalt starts at Blender Y = -10.98 (live Z = 10.98). Linked hedge
// scans have off-centre origins, so check the branches in world space.
export function reachesRoad(positions,matrix){
  for(let i=0;i<positions.length;i+=3){
    const z=matrix[2]*positions[i]+matrix[6]*positions[i+1]+matrix[10]*positions[i+2]+matrix[14];
    if(z>=10.98)return true;
  }
  return false;
}
