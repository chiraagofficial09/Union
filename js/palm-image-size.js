// Shared by the asset builder and the original-file fallback.
export function imageLimit(path,compact){
  const detailed=/^models\/sky\/|^tiles\/|-light\.webp$|\/color\.webp$/.test(path);
  return compact?(detailed?1024:512):(detailed?2048:1024);
}
