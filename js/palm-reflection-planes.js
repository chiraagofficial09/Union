// All positions are in the villa's Y-up coordinates, in metres. The mirrors
// sharing a plane can use one capture even when the exporter merged the mesh.
export const mirrors=[
  ['mirror',0,10.148,[10.15,1.71,-3.36],.68],
  ['mirror',0,-10.149,[-10.15,5.31,-3.36],.68],
  ['mirror',0,10.148,[10.15,5.31,-3.36],.68],
  ['mirror',0,-7.8,[-7.81,5.31,-12.5],1.18],
  ['mirror',2,-5.804,[9.43,1.7,-5.82],.68],
  ['mirror',0,-7.642,[-7.65,5.16,-10.09],1.51],
  ['mirror',2,-2.314,[9.15,1.45,-2.29],1.49],
  ['mirror',2,-2.314,[9.15,5.05,-2.29],1.49],
  ['mirror',2,-2.314,[-9.15,5.05,-2.29],1.49]
];
export const pool={kind:'pool',axis:1,d:-.116};
export const ground={kind:'floor',axis:1,d:0},upper={kind:'floor',axis:1,d:3.6};
export const street={kind:'window',axis:2,d:-.078};
export const terrace={kind:'window',axis:2,d:-14.18};
