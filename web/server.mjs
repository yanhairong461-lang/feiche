import {release} from './dist/assets62.js';
import {gzip} from 'node:zlib';
import {promisify} from 'node:util';
import http from 'node:http';
import {attachRooms} from './room-server.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'dist');
const mime={'.wav':'audio/wav','.webp':'image/webp','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.glb':'model/gltf-binary','.json':'application/json'};
// One bounded entry, built outside the request path. Originals stay available.
const deck=path.join(root,'assets','windmill_mountain.glb')
const tagOf=s=>s.size+'-'+s.mtimeMs
const compressed=fs.stat(deck).then(async stat=>{
 if(stat.size>32*1024**2)return
 const body=await promisify(gzip)(await fs.readFile(deck),{level:1})
 return {tag:tagOf(stat),body}
}).catch(()=>null)
const server=http.createServer(async(req,res)=>{
 try{
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const target=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
 if(target!==root&&!target.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
 const stat=await fs.stat(target)
 if(!stat.isFile())throw Error('not a file')
 const immutable=pathname.startsWith('/assets/')&&new URL(req.url,'http://localhost').searchParams.get('v')===release
 const tag='W/"'+tagOf(stat)+'"'
 const headers={'Content-Type':mime[path.extname(target)]||'application/octet-stream',
   'Cache-Control':immutable?'public,max-age=604800,immutable':'no-cache',ETag:tag,Vary:'Accept-Encoding'}
 if(req.headers['if-none-match']===tag){res.writeHead(304,headers);return res.end()}
 const zip=target===deck&&/(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding']||'')?await compressed:null
 const packed=zip?.tag===tagOf(stat)
 if(packed)headers['Content-Encoding']='gzip'
 const data=packed?zip.body:await fs.readFile(target)
 headers['Content-Length']=data.length
 res.writeHead(200,headers);
 res.end(req.method==='HEAD'?undefined:data);
 }catch{res.writeHead(404);res.end('Not found');}
});
attachRooms(server);
const port=Number(process.env.PORT||8000);const host=process.env.LAN==='1'?'0.0.0.0':'127.0.0.1';
server.listen(port,host,()=>console.log('Turbo Island: http://127.0.0.1:'+server.address().port+' | '+(host==='0.0.0.0'?'LAN room service enabled':'local room service')));
