import {release} from './assets62.js';
export class Rooms{
 constructor(handler){this.handler=handler;this.socket=null;this.peer=null;this.racer=null;this.revision=0;}
 open(message){this.close();const proto=location.protocol==='https:'?'wss':'ws';const ws=new WebSocket(proto+'://'+location.host+'/race-socket');this.socket=ws;
 ws.onopen=()=>{if(this.socket===ws)ws.send(JSON.stringify({release,...message}));};ws.onmessage=e=>{if(this.socket!==ws)return;try{const d=JSON.parse(e.data);if(d.type==='identity'){this.peer=d.peer;this.racer=d.racer;}if(d.type==='room')this.revision=d.revision;this.handler(d);}catch{}};ws.onerror=()=>{if(this.socket===ws)this.handler({type:'error',message:'联机需要使用开发包内 Node 服务器，纯静态预览不提供房间服务。'});};ws.onclose=()=>{if(this.socket===ws)this.handler({type:'disconnected'});};}
 send(d){if(this.socket?.readyState===WebSocket.OPEN)this.socket.send(JSON.stringify({release,revision:this.revision,...d}));}
 close(){let old=this.socket;this.socket=null;this.peer=null;this.racer=null;this.revision=0;if(old){if(old.readyState===1)old.send(JSON.stringify({type:'leave'}));old.onclose=null;old.close();}}
}
