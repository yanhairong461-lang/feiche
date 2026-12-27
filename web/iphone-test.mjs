// Short-lived, local-only single player performance test. No room server.
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
const host=process.argv[2];
if(!Object.values(os.networkInterfaces()).flat().some(i=>i.address===host)||
  !/^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(host))throw Error('Select an assigned private Wi-Fi address');
const root=fileURLToPath(new URL('./dist/',import.meta.url));
const prefix='/'+randomBytes(9).toString('base64url')+'/';
const dest=fileURLToPath(new URL('../art/cars/chiyan_v010/checks/',import.meta.url));
await fs.mkdir(dest,{recursive:true});
let readings=0;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.glb':'model/gltf-binary','.png':'image/png','.json':'application/json'};
const server=http.createServer(async(req,res)=>{
 const stop=n=>{res.writeHead(n);res.end();};
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('X-Content-Type-Options','nosniff');
 const u=new URL(req.url,'http://localhost');
 if(!u.pathname.startsWith(prefix))return stop(404);
 const key=u.pathname.slice(prefix.length)||'index.html';
 try{
  if(key==='reading'&&req.method==='POST'){
    if(readings>=20||Number(req.headers['content-length']||3000)>2048)return stop(413);
    let raw='';
    for await(const c of req){raw+=c;if(raw.length>2048)return stop(413);}
    const r=JSON.parse(raw),record={};
    if(!['legacy','v010-lod0','v010-lod1'].includes(r.car))return stop(400);
    record.car=r.car;
    for(const k of ['width','height','frames','elapsedMs','fps','p95Ms','over50','readyMs','sixFrames','sixMs','sixFps']){
      if(!Number.isFinite(r[k])||r[k]<0)return stop(400);
      record[k]=r[k];
    }
    if(!['iPhone','iPad','desktop'].includes(r.device)||!['legacy','v09-lod0','v09-lod1'].includes(r.driver))return stop(400);
    Object.assign(record,{device:r.device,safari:r.safari===true,driver:r.driver,three:r.renderer==='p1',huobao:r.selected==='火宝'});
    readings++;
    await fs.writeFile(path.join(dest,'mobile_'+Date.now()+'.json'),JSON.stringify(record,null,2)+'\n',{flag:'wx'});
    console.log('READING',record);return stop(204);
  }
  if(!['GET','HEAD'].includes(req.method))return stop(405);
  if(!/^[a-z0-9_./-]+$/i.test(key)||key.includes('..'))return stop(404);
  const type=types[path.extname(key)];
  if(!type)return stop(404);
  const file=path.resolve(root,key);
  if(!file.startsWith(root))return stop(404);
  const bytes=await fs.readFile(file);
  if(key==='index.html')console.log('Opened',new Date().toISOString());
  res.writeHead(200,{'Content-Type':type,'Content-Length':bytes.length});
  res.end(req.method==='GET'?bytes:undefined);
 }catch{stop(404);}
});
server.listen(0,host,()=>console.log('PHONE http://'+host+':'+server.address().port+prefix+'?phone&bench'));
setTimeout(()=>server.close(),30*60*1000).unref();
