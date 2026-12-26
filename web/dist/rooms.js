export class Rooms{
 constructor(handler){this.handler=handler;this.socket=null;this.peer=null;this.racer=null;}
 open(message){this.close();const proto=location.protocol==='https:'?'wss':'ws';const ws=new WebSocket(proto+'://'+location.host+'/race-socket');this.socket=ws;
 ws.onopen=()=>{if(this.socket===ws)ws.send(JSON.stringify(message));};ws.onmessage=e=>{if(this.socket!==ws)return;try{const d=JSON.parse(e.data);if(d.type==='identity'){this.peer=d.peer;this.racer=d.racer;}this.handler(d);}catch{}};ws.onerror=()=>{if(this.socket===ws)this.handler({type:'error',message:'联机需要使用开发包内 Node 服务器，纯静态预览不提供房间服务。'});};ws.onclose=()=>{if(this.socket===ws)this.handler({type:'disconnected'});};}
 send(d){if(this.socket?.readyState===WebSocket.OPEN)this.socket.send(JSON.stringify(d));}
 close(){let old=this.socket;this.socket=null;this.peer=null;this.racer=null;if(old){old.onclose=null;old.close();}}
}
