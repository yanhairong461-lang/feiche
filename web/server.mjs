import http from 'node:http';
import {attachRooms} from './room-server.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'dist');
const mime={'.webp':'image/webp','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.glb':'model/gltf-binary','.json':'application/json'};
const server=http.createServer(async(req,res)=>{
 try{
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const target=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
 if(target!==root&&!target.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
 const data=await fs.readFile(target);res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream','Cache-Control':'no-cache'});
 res.end(req.method==='HEAD'?undefined:data);
 }catch{res.writeHead(404);res.end('Not found');}
});
attachRooms(server);
const port=Number(process.env.PORT||8000);const host=process.env.LAN==='1'?'0.0.0.0':'127.0.0.1';
server.listen(port,host,()=>console.log('Turbo Island: http://127.0.0.1:'+server.address().port+' | '+(host==='0.0.0.0'?'LAN room service enabled':'local room service')));
