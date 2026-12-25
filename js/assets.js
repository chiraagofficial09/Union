// The HTTP player uses normal relative paths. Local files chosen by the user
// are read in the browser via object URLs and never uploaded.
const urls=new Map();
export function assetURL(path){
  if(/^(blob:|data:)/.test(path))return path;
  if(!/^(models|tiles)\//.test(path))throw Error('Unexpected asset path '+path);
  if(!window.villaFiles)return 'assets/'+path;
  if(!urls.has(path)){
    const file=window.villaFiles.get(path);
    if(!file)throw Error('Missing file '+path);
    urls.set(path,URL.createObjectURL(file));
  }
  return urls.get(path);
}
