(() => {
  const message=document.getElementById('message');
  const retry=document.getElementById('retry');
  const meter=document.querySelector('progress');
  const choose=document.getElementById('chooseFiles');
  const folder=document.getElementById('folder');
  const local=location.protocol==='file:';
  // Reset only a refresh, before the player chooses a room or fetches furniture.
  // A fresh visit to a shared room link still opens that room.
  if(!local&&performance.getEntriesByType('navigation')[0]?.type==='reload'){
    const entrance=new URL(location.href);
    entrance.searchParams.delete('tour');
    entrance.hash='avenue';
    history.replaceState(history.state,'',entrance);
  }
  retry.onclick=()=>location.reload();
  function load(src){
    return new Promise((resolve,reject)=>{
      const tag=document.createElement('script');
      tag.onload=resolve;
      tag.onerror=reject;
      tag.src=src;
      document.body.append(tag);
    });
  }
  async function start(){
    choose.hidden=true;
    meter.hidden=false;
    message.textContent='Preparing the 3D villa';
    try{
      await load('js/engine.js');
      if(local)await load('js/offline.js');
      else await import('./palm-live.js');
    }catch(error){
      console.error(error);
      message.textContent='Extract the complete Union Ceramic Villa ZIP and try again.';
      meter.hidden=true;
      retry.hidden=false;
    }
  }
  if(!local){start();return;}
  meter.hidden=true;
  choose.hidden=false;
  message.textContent='Select the extracted “assets” folder to open the villa offline. The files stay on your device.';
  choose.onclick=()=>folder.click();
  folder.onchange=()=>{
    const files=new Map();
    for(const file of folder.files){
      const path=file.webkitRelativePath.split('/').slice(1).join('/').replace(/^assets\//,'');
      if(/^(models|tiles)\/.*\.(glb|json|webp)$/.test(path)) files.set(path,file);
    }
    if(!['models/palm-live/villa.glb','models/palm-live/villa-shell.glb','models/palm-live/villa.json','tiles/ukrain_black/print.webp'].every(x=>files.has(x))){
      message.textContent='Choose the “assets” folder inside the extracted Union Ceramic Villa folder.';
      folder.value='';
      return;
    }
    window.villaFiles=files;
    start();
  };
})();
