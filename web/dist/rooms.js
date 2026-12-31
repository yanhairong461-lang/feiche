import {release} from './assets62.js'
const key='turbo-room-62'
const now=()=>performance.timeOrigin+performance.now()
export class Rooms{
 constructor(handler){
   this.handler=handler
   this.close()
   window.addEventListener('online',()=>this.retryNow())
   window.addEventListener('pagehide',()=>{
     if(!this.session)return
     this.sleeping=true
     this.socket?.close()
   })
   window.addEventListener('pageshow',()=>{this.sleeping=false;this.retryNow()})
   document.addEventListener('visibilitychange',()=>{
     if(!document.hidden)this.retryNow()
   })
 }
 serverTime(){return now()+(this.offset||0)}
 store(data){
   this.session=data
   try{if(data)sessionStorage.setItem(key,JSON.stringify(data));else sessionStorage.removeItem(key)}catch{}
 }
 restore(){
   let data
   try{data=JSON.parse(sessionStorage.getItem(key))}catch{}
   if(!data?.token||data.release!==release)return false
   this.session=data;this.reconnect()
   return true
 }
 open(message){this.close();this.connect(message)}
 retryNow(){
   if(!this.session||this.sleeping)return
   if(this.socket?.readyState===1){
     if(now()-this.heard<8500){this.ping();return}
     this.socket.close()
   }
   if(!this.socket||this.socket.readyState>=2)this.reconnect()
 }
 reconnect(){
   if(!this.session||this.sleeping)return
   if(!this.since)this.since=now()
   if(now()-this.since>30500)return this.handler({type:'expired',message:'重连已超时，请重新加入。'})
   clearTimeout(this.retry)
   this.handler({type:'reconnecting'})
   this.connect({type:'resume',...this.session})
 }
 ping(){this.send({type:'ping',time:now()})}
 connect(message){
   clearInterval(this.heartbeat)
   const proto=location.protocol==='https:'?'wss':'ws'
   const ws=this.socket=new WebSocket(proto+'://'+location.host+'/race-socket')
   this.heard=now();this.best=Infinity;this.seq=0
   this.heartbeat=setInterval(()=>{
     if(now()-this.heard>8500){
       ws.close()
       if(this.session)this.reconnect()
       return
     }
     this.ping()
   },1500)
   ws.onopen=()=>{
     if(this.socket!==ws)return
     this.send(message);this.ping()
   }
   ws.onmessage=e=>{
     if(this.socket!==ws)return
     let d
     try{d=JSON.parse(e.data)}catch{return}
     this.heard=now()
     if(d.type==='pong'){
       const rtt=this.heard-d.echo
       if(rtt>=0&&rtt<=this.best+5){
         this.best=Math.min(this.best,rtt)
         this.rtt=rtt;this.offset=d.now+rtt/2-this.heard
       }
       return
     }
     if(d.type==='identity'){
       this.since=0;this.attempt=0;this.peer=d.peer;this.racer=d.racer
       this.store({peer:d.peer,code:d.code,token:d.token,release})
     }
     if(d.type==='room'){
       if(d.revision<this.revision)return
       this.revision=d.revision
     }
     if(d.type==='start'){
       if(d.revision!==this.revision)return
       this.lastSnapshot=-1;this.startAt=d.startAt
       if(this.best===Infinity)this.offset=d.now-this.heard
     }
     if(d.type==='snapshot'){
       if(d.revision!==this.revision||d.seq<=this.lastSnapshot||d.startAt!==this.startAt)return
       this.lastSnapshot=d.seq
     }
     this.handler(d)
   }
   ws.onerror=()=>{}
   ws.onclose=()=>{
     if(this.socket!==ws)return
     clearInterval(this.heartbeat)
     this.socket=null
     if(!this.session)return this.handler({type:'disconnected'})
     this.handler({type:'reconnecting'})
     if(this.sleeping)return
     this.since||=now()
     this.retry=setTimeout(()=>this.reconnect(),Math.min(2200,250*2**this.attempt++))
   }
 }
 send(d){
   const ws=this.socket
   if(ws?.readyState!==1)return
   if(d.type==='input'&&ws.bufferedAmount>16384&&(d.throttle||d.steer||d.drift)&&!d.boost&&!d.brake)return
   ws.send(JSON.stringify({release,revision:this.revision,seq:++this.seq,...d}))
 }
 close(){
   clearTimeout(this.retry);clearInterval(this.heartbeat)
   const old=this.socket
   if(old){
     this.send({type:'leave'})
     this.store(null)
     old.onclose=null;old.close()
   }else if(this.session)this.store(null)
   this.socket=null;this.session=null;this.peer=null;this.host=null;this.racer=null
   this.revision=0;this.attempt=0;this.since=0;this.offset=0;this.rtt=0;this.lastSnapshot=-1
 }
}
