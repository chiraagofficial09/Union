// These are the two installation defaults. Surface choices saved in this
// browser are applied over them, without writing defaults to user storage.
export const villaPalette={floor:'endless_golden_satvario',wall:'endless_nivea_grey'};
const glossy=.145;
const floors=new Set(['floor','treads','utility','puja','powder','den','gallery','path','court',
  'balcony.court','pool.deck','bed1','bed2','bed3','bed4','bath1','bath2','bath3','bath4']);
export const tilePrint=id=>'tiles/'+id+'/print.webp';
export const tilePreview=id=>'tiles/'+id+'/sm_diff.webp';

export function glazedRoughness(tile){
  return tile.finish==='Glossy'?glossy:tile.rough;
}

export function startingMaterial(m){
  if(m.surface==='tv'||(!m.catalogue&&!m.surface))return m;
  // Unlabelled dressing-room floor panels are packed separately from the
  // main bedrooms. The other unlabelled cuts are cladding and worktops.
  const floor=m.surface?floors.has(m.surface):m.name==='Taupe | wet rooms'||m.name==='Ivory | interior porcelain';
  const catalogue=floor?villaPalette.floor:villaPalette.wall;
  return {...m,catalogue,texture:tilePrint(catalogue),scale:1/2.4,rough:glossy,color:[.97,.95,.91],metal:0,
    floorReflection:floor&&!['treads','path','court','balcony.court','pool.deck'].includes(m.surface)};
}

// Travertine and the tile library have different physical print scales.
// Bake this correction into a private UV attribute once so the material,
// normals and grout all use exactly the same mapping on both defaults.
export function matchTileScale(mesh,scale){
  const repeat=1/(2.4*scale);
  if(Math.abs(repeat-1)<.00001)return;
  const source=mesh.geometry.attributes.uv;
  const uv=source.clone();
  for(let i=0;i<source.count;i++){
    uv.setXY(i,(source.getX(i)-.5)*repeat+.5,(source.getY(i)-.5)*repeat+.5);
  }
  mesh.geometry.setAttribute('uv',uv);
}
