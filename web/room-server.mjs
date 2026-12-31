import {authority} from './room-state.mjs';
// Minimal, dependency-free RFC 6455 server for trusted local networks.
// The server, never the clients, advances the shared simulation and calculates results.
import {createHash,randomBytes} from 'node:crypto';
const peers=new Set();
function send(p,obj){if(p.socket.destroyed)return;const d=Buffer.from(JSON.stringify(obj));if(p.socket.writableLength>512*1024){p.socket.destroy();return;}let header=d.length<126?Buffer.from([0x81,d.length]):Buffer.from([0x81,126,d.length>>8,d.length&255]);if(d.length>65535)return;p.socket.write(Buffer.concat([header,d]));}
function notice(p,message){send(p,{type:'error',message});}
const {message,disconnect,tick}=authority(send,snapshot);
function frame(p){while(p.inbox.length>=2){const b=p.inbox,op=b[0]&15;if(!(b[0]&128)||!(b[1]&128)){p.socket.destroy();return;}let n=b[1]&127,head=2;if(n===126){if(b.length<4)return;n=b.readUInt16BE(2);head=4;}else if(n===127){p.socket.destroy();return;}if(n>4096){p.socket.destroy();return;}if(b.length<head+4+n)return;const mask=b.subarray(head,head+4),body=Buffer.from(b.subarray(head+4,head+4+n));p.inbox=b.subarray(head+4+n);for(let i=0;i<n;i++)body[i]^=mask[i%4];if(op===8){p.socket.end(Buffer.from([0x88,0]));return;}if(op===9){p.socket.write(Buffer.concat([Buffer.from([0x8a,n]),body]));continue;}if(op!==1){p.socket.destroy();return;}try{message(p,JSON.parse(body.toString('utf8')));}catch{notice(p,'无效消息');}}}
function snapshot(c){
 const {id,player,s,lat,vel,latVel,energy,boost,drift,finished,steer,gate,laps,
   throttle,brake,rpm,load,gear,shifts,shift,impact,hits,skid,pitch,roll,pop,travel,
   rescues,excursion,drop,breach,hitX,hitZ,hitTime,yaw,course,slip,frontAngle,traction,validTime,phase,boosts,frontGrip,rearGrip,slide,yawRate}=c;
 const out={id,player,s,lat,vel,latVel,energy,boost,drift,finished,steer,gate,laps,
   throttle,brake,rpm,load,gear,shifts,shift,impact,hits,skid,pitch,roll,pop,travel,
   rescues,excursion,drop,breach,hitX,hitZ,hitTime,yaw,course,slip,frontAngle,traction,validTime,phase,boosts,frontGrip,rearGrip,slide,yawRate};
 // Compact continuous display channels only. Never quantize race results,
 // boost thresholds, input or state used by the authoritative simulation.
 for(const key of displayFields)if(Number.isFinite(out[key]))out[key]=Math.round(out[key]*10000)/10000
 return out
}
const displayFields='s lat vel latVel steer rpm load shift impact skid pitch roll pop travel drop breach hitX hitZ hitTime yaw course slip frontAngle traction validTime frontGrip rearGrip slide yawRate'.split(' ')


export function attachRooms(server){
 server.on('upgrade',(req,socket,head)=>{let origin;try{origin=new URL(req.headers.origin||'http://invalid').host;}catch{origin='';}
 // Require same-origin WebSocket in production clients (local browser).
 if(req.url!='/race-socket'||req.headers.upgrade?.toLowerCase()!=='websocket'||!req.headers['sec-websocket-key']||origin!==req.headers.host||peers.size>=600){socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;}
 const accept=createHash('sha1').update(req.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
 socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');const p={socket,id:randomBytes(6).toString('hex'),room:null,racer:null,inbox:Buffer.from(head),cmd:{},lastInput:0,lastSeen:performance.timeOrigin+performance.now()};peers.add(p);socket.on('data',d=>{p.inbox=Buffer.concat([p.inbox,d]);if(p.inbox.length>16384){socket.destroy();return;}frame(p);});socket.on('error',()=>{});socket.on('close',()=>{disconnect(p);peers.delete(p);});frame(p);
 });
 const timer=setInterval(tick,1000/60);
 const heartbeat=setInterval(()=>{
   const now=performance.timeOrigin+performance.now()
   for(const p of peers)if(now-p.lastSeen>15000)p.socket.destroy()
 },2000)
 heartbeat.unref();timer.unref();
 server.once('close',()=>{clearInterval(timer);clearInterval(heartbeat)});

}
