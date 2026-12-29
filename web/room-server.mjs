import {roomMode} from './dist/drift-assist.js';
// Minimal, dependency-free RFC 6455 server for trusted local networks.
// The server, never the clients, advances the shared simulation and calculates results.
import {createHash,randomBytes} from 'node:crypto';
import {RaceSimulation,RACERS,TRACK} from './dist/race.js';
import {command} from './dist/commands.js';
const rooms=new Map(),peers=new Set();
const ALPH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function code(){let s;do{s=[...randomBytes(5)].map(x=>ALPH[x%ALPH.length]).join('');}while(rooms.has(s));return s;}
function send(p,obj){if(p.socket.destroyed)return;const d=Buffer.from(JSON.stringify(obj));if(p.socket.writableLength>512*1024){p.socket.destroy();return;}let header=d.length<126?Buffer.from([0x81,d.length]):Buffer.from([0x81,126,d.length>>8,d.length&255]);if(d.length>65535)return;p.socket.write(Buffer.concat([header,d]));}
function notice(p,message){send(p,{type:'error',message});}
function roomState(r){return {type:'room',assistMode:roomMode,code:r.code,host:r.host?.id,players:[...r.peers].map(p=>({peer:p.id,racer:p.racer,name:RACERS[p.racer].name})),active:!!r.sim};}
function broadcast(r,data){for(const p of r.peers)send(p,data);}
function leave(p){let r=p.room;if(!r)return;r.peers.delete(p);p.room=null;if(r.sim){let c=r.sim.cars.find(c=>c.id===p.racer);if(c){c.player=false;r.sim.humans.delete(c.id);}}if(!r.peers.size){rooms.delete(r.code);return;}if(r.host===p)r.host=[...r.peers][0];broadcast(r,roomState(r));}
function join(p,r,wanted){if(r.sim||r.peers.size>=6)return notice(p,'房间正在比赛或已满。');if(p.room)leave(p);let used=new Set([...r.peers].map(x=>x.racer));p.racer=Number.isInteger(wanted)&&wanted>=0&&wanted<6&&!used.has(wanted)?wanted:[0,1,2,3,4,5].find(x=>!used.has(x));p.room=r;r.peers.add(p);if(!r.host)r.host=p;send(p,{type:'identity',peer:p.id,racer:p.racer});broadcast(r,roomState(r));}
function message(p,m){
 if(!m||typeof m!=='object')return;
 if(m.type==='create'){if(rooms.size>=100)return notice(p,'房间过多，请稍后重试。');const r={code:code(),host:null,peers:new Set(),sim:null};rooms.set(r.code,r);join(p,r,m.racer);}
 else if(m.type==='join'){const r=rooms.get(String(m.code||'').toUpperCase());if(!r)return notice(p,'没有找到该房间。');join(p,r,m.racer);}
 else if(m.type==='leave'){leave(p);}
 else if(m.type==='start'){const r=p.room;if(!r||r.host!==p||r.sim)return;if(r.peers.size<2)return notice(p,'至少需要两名真实玩家加入。');let ids=[...r.peers].map(q=>q.racer);r.sim=new RaceSimulation(p.racer,TRACK,ids);for(const q of r.peers){q.cmd={throttle:0};q.pendingBoost=false;}broadcast(r,{type:'start',assistMode:roomMode,course:TRACK.id});}
 else if(m.type==='input'&&p.room?.sim){const t=Date.now();const car=p.room.sim.cars.find(c=>c.id===p.racer);
   if(car.excursion||(m.rescues??0)!==car.rescues){p.cmd={};p.pendingBoost=false;return}
   p.lastInput=t;
   if(m.brake||(!m.boost&&!m.throttle&&!m.steer&&!m.drift))p.pendingBoost=false;
   if(m.boost===true&&!p.cmd.boost)p.pendingBoost=true;
   p.cmd=command(m);
 }
}
function frame(p){while(p.inbox.length>=2){const b=p.inbox,op=b[0]&15;if(!(b[0]&128)||!(b[1]&128)){p.socket.destroy();return;}let n=b[1]&127,head=2;if(n===126){if(b.length<4)return;n=b.readUInt16BE(2);head=4;}else if(n===127){p.socket.destroy();return;}if(n>4096){p.socket.destroy();return;}if(b.length<head+4+n)return;const mask=b.subarray(head,head+4),body=Buffer.from(b.subarray(head+4,head+4+n));p.inbox=b.subarray(head+4+n);for(let i=0;i<n;i++)body[i]^=mask[i%4];if(op===8){p.socket.end(Buffer.from([0x88,0]));return;}if(op===9){p.socket.write(Buffer.concat([Buffer.from([0x8a,n]),body]));continue;}if(op!==1){p.socket.destroy();return;}try{message(p,JSON.parse(body.toString('utf8')));}catch{notice(p,'无效消息');}}}
function snapshot(c){
 const {id,player,s,lat,vel,latVel,energy,boost,drift,finished,steer,gate,laps,
   throttle,brake,rpm,load,gear,shifts,shift,impact,hits,skid,pitch,roll,pop,travel,
   rescues,excursion,drop,breach,hitX,hitZ,hitTime,yaw,course,slip,frontAngle,traction,validTime,phase,boosts,frontGrip,rearGrip,slide,yawRate}=c;
 return {id,player,s,lat,vel,latVel,energy,boost,drift,finished,steer,gate,laps,
   throttle,brake,rpm,load,gear,shifts,shift,impact,hits,skid,pitch,roll,pop,travel,
   rescues,excursion,drop,breach,hitX,hitZ,hitTime,yaw,course,slip,frontAngle,traction,validTime,phase,boosts,frontGrip,rearGrip,slide,yawRate};
}

export function attachRooms(server){
 server.on('upgrade',(req,socket,head)=>{let origin;try{origin=new URL(req.headers.origin||'http://invalid').host;}catch{origin='';}
 // Require same-origin WebSocket in production clients (local browser).
 if(req.url!='/race-socket'||req.headers.upgrade?.toLowerCase()!=='websocket'||!req.headers['sec-websocket-key']||origin!==req.headers.host||peers.size>=600){socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;}
 const accept=createHash('sha1').update(req.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
 socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');const p={socket,id:randomBytes(6).toString('hex'),room:null,racer:null,inbox:Buffer.from(head),cmd:{},lastInput:0};peers.add(p);socket.on('data',d=>{p.inbox=Buffer.concat([p.inbox,d]);if(p.inbox.length>16384){socket.destroy();return;}frame(p);});socket.on('error',()=>{});socket.on('close',()=>{leave(p);peers.delete(p);});frame(p);
 });
 let tick=0;
 const timer=setInterval(()=>{tick++;for(const r of rooms.values()){if(!r.sim)continue;let cmds={};for(const p of r.peers){
   const car=r.sim.cars.find(c=>c.id===p.racer);
   if(car.excursion){p.cmd={};p.pendingBoost=false}
   cmds[p.racer]=Date.now()-p.lastInput>500?{throttle:0}:{...p.cmd,boost:p.cmd.boost||p.pendingBoost};
   p.pendingBoost=false;
 }
 // Two fixed 60 Hz steps per authority tick, with 15 Hz snapshots.
 r.sim.step(1/60,cmds);
 r.sim.step(1/60,cmds);
 if(tick%2===0)broadcast(r,{type:'snapshot',course:TRACK.id,elapsed:r.sim.elapsed,countdown:r.sim.countdown,phase:r.sim.phase,lastEvent:r.sim.lastEvent,eventUntil:r.sim.eventUntil,cars:r.sim.cars.map(snapshot)});
 }},1000/30);timer.unref();server.once('close',()=>clearInterval(timer));
}
