import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
const token=randomBytes(16).toString('hex');
const host='127.0.0.1',port=8022;
const base='http://'+host+':'+port;
const prefix='/'+token+'/';
createServer(async(req,res)=>{
  const deny=()=>res.writeHead(404).end();
  if(req.headers.host!==host+':'+port||req.method!=='GET'||!req.url.startsWith(prefix))return deny();
  const path=req.url.slice(prefix.length);
  const file=path==='lab/'?'lab/index.html':path;
  if(!/^(lab\/(drive|plane|course)\.mjs|lab\/index\.html|dist\/(?:[\w-]+\/)*[\w.-]+\.js|dist\/assets\/pilot\/huobao_(kart|driver)0\.glb)$/.test(file))return deny();
  try{
    const bytes=await readFile(new URL('../'+file,import.meta.url));
    res.writeHead(200,{'Cache-Control':'no-store','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin',
      'Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self' blob: data:; frame-ancestors 'none'",
      'Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.glb')?'model/gltf-binary':'text/javascript'});
    res.end(bytes);
  }catch{deny()}
}).listen(port,host,()=>console.log(base+prefix+'lab/'));
