import {release} from '../dist/assets62.js';
import {TRACK} from '../dist/course.js';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';
const server=spawn(process.execPath,['server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']});
let a,b;
function waitFor(ws,predicate,ms=10000){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{ws.removeEventListener('message',on);reject(Error('timeout waiting for message'));},ms);function on(e){const d=JSON.parse(e.data);if(predicate(d)){clearTimeout(timer);ws.removeEventListener('message',on);resolve(d);}}ws.addEventListener('message',on);});}
function open(url,origin){return new Promise((resolve,reject)=>{let ws=new WebSocket(url,{headers:{origin}});ws.addEventListener('open',()=>resolve(ws),{once:true});ws.addEventListener('error',()=>reject(Error('WebSocket connection failed')),{once:true});});}
let sequence=0;function send(ws,body){ws.send(JSON.stringify({release,revision:1,seq:++sequence,...body}));}
try{
 const origin=await new Promise((resolve,reject)=>{let t=setTimeout(()=>reject(Error('server timeout')),5000);server.stdout.on('data',b=>{let m=b.toString().match(/http:\/\/127\.0\.0\.1:\d+/);if(m){clearTimeout(t);resolve(m[0]);}});});
 const url=origin.replace('http','ws')+'/race-socket';a=await open(url,origin);let room=waitFor(a,d=>d.type==='room');send(a,{type:'create',racer:0});let r=await room;assert.equal(r.players.length,1);b=await open(url,origin);room=waitFor(a,d=>d.type==='room'&&d.players.length===2);send(b,{type:'join',code:r.code,racer:0});r=await room;assert.equal(new Set(r.players.map(p=>p.racer)).size,2);
 const prepared=waitFor(a,d=>d.type==='room'&&d.players.every(p=>p.status==='ready'))
 for(const client of [a,b])send(client,{type:'ready',course:r.course})
 await prepared
 let sa=waitFor(a,d=>d.type==='start'),sb=waitFor(b,d=>d.type==='start');assert.equal(r.assistMode,'standard');send(a,{type:'start',assistMode:'easy'});for(const event of await Promise.all([sa,sb]))assert.equal(event.assistMode,'standard');let d=await waitFor(a,d=>d.type==='snapshot'&&d.phase==='running');assert.equal(d.course,TRACK.id);assert(d.cars.every(c=>c.gate===0&&c.laps===0));assert.equal(d.cars.length,6);assert.equal(d.cars.filter(c=>c.player).length,2);assert.equal(d.cars.filter(c=>!c.player).length,4);
 let chosen=r.players[0].racer,p=d.cars.find(c=>c.id===chosen);const startS=p.s;
 // A player must now turn into the first bends. Drive the test client using
 // only published snapshots, keeping the other player idle and all forged fields.
 const observe=e=>{
   const msg=JSON.parse(e.data);
   if(msg.type==='snapshot')p=msg.cars.find(c=>c.id===chosen);
 };
 b.addEventListener('message',observe);
 const input=setInterval(()=>{
   const steer=TRACK.at(p.s+7).curve*9-p.lat*.16-p.latVel*.16-p.yawRate*.24;
   send(a,{type:'input',assistMode:'easy',throttle:p.vel<22||p.s>65?1:0,steer,rescues:p.rescues,boost:true,energy:1,validTime:99,slip:.6,phase:'hold',boosts:3});
 },40);
 let next;
 try{next=await waitFor(b,d=>d.type==='snapshot'&&d.cars.find(c=>c.id===chosen).gate===1,20000)}
 finally{clearInterval(input);console.log('First gate probe',p.s,p.gate,p.rescues)}
 const rival=r.players[1].racer;
 const other=next.cars.find(c=>c.id===rival);
 assert.equal(other.throttle,0);
 assert.equal(other.energy,0);
 const engine=next.cars.find(c=>c.id===chosen);
 assert.equal(engine.energy,0);assert.equal(engine.boost,0);assert.equal(engine.boosts,0);
 assert(engine.throttle===1&&engine.rpm>1000&&engine.gear>=2);
 const brake=setInterval(()=>send(a,{type:'input',throttle:0,brake:1,steer:.3}),40);
 try{
   const reverse=await waitFor(b,d=>d.type==='snapshot'&&d.cars.some(c=>c.id===chosen&&c.gear===-1));
   const car=reverse.cars.find(c=>c.id===chosen);
   assert(car.vel<0&&car.brake===1&&car.boost===0);
 }finally{clearInterval(brake);console.log('Reverse probe',p.s,p.vel,p.rescues)}
 assert(next.cars.find(c=>c.id===chosen).s>=TRACK.checks[0]&&startS<0);console.log('PASS: real WebSocket two clients, unique racers, shared authority, two humans and four AI, synchronized movement.');
}finally{a?.close();b?.close();server.kill();}
