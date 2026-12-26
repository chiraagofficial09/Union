// A loopback-only static file server for the extracted villa. No dependencies.
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {spawn}=require('node:child_process');
const types={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',json:'application/json',
  webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2',glb:'model/gltf-binary',gz:'application/gzip'};
const server=http.createServer((req,res)=>{
  const name=req.url.split('?')[0].slice(1)||'index.html';
  const mime=types[name.split('.').pop()];
  if(!['GET','HEAD'].includes(req.method)||!mime||
    !/^(?:index\.html|villa\.css|(?:assets|js|brand)\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:webp|svg|woff2|glb|js|json)|assets\/models\/compact\/[a-f0-9]{16}\.gz)$/.test(name)){
    res.writeHead(404);res.end();return;
  }
  const file=path.join(__dirname,name);
  fs.stat(file,(err,stat)=>{
    if(err||!stat.isFile()){res.writeHead(404);res.end();return;}
    const etag='W/"'+stat.size+'-'+stat.mtimeMs+'"';
    const headers={'Content-Type':mime,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache',ETag:etag};
    if(req.headers['if-none-match']===etag){res.writeHead(304,headers);res.end();return;}
    res.writeHead(200,{...headers,'Content-Length':stat.size});
    if(req.method==='HEAD'){res.end();return;}
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
});
let port=8126;
server.on('error',err=>{
  if(err.code==='EADDRINUSE' && port<8146){server.listen(++port,'127.0.0.1');return;}
  console.error(err.message);process.exitCode=1;
});
server.on('listening',()=>{
  const url='http://127.0.0.1:'+port+'/';
  console.log('Union Ceramic Villa  '+url+'\nKeep this window open during the tour. Press Ctrl+C to stop.');
  if(process.platform==='win32'&&process.argv.includes('--open')){
    spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'}).on('error',()=>console.log('Open '+url));
  }
});
server.listen(port,'127.0.0.1');
