const {release}=require('../../web/dist/assets62.js')
class Peer{
 constructor(url){
  this.url=url;this.revision=1;this.events=[];this.seq=0
 }
 async connect(body){
  const ws=this.ws=new WebSocket(this.url.replace('http','ws')+'/race-socket',{headers:{origin:this.url}})
  ws.onmessage=e=>{
   const d=JSON.parse(e.data)
   if(ws!==this.ws)return
   d.received=Date.now()
   if(d.type==='room'){this.room=d;this.revision=d.revision}
   if(d.type==='identity'){this.id=d.peer;this.token=d.token;this.racer=d.racer;this.code=d.code;this.seq=0}
   if(d.type==='snapshot')this.state=d
   this.events.push(d);if(this.events.length>60)this.events.shift()
   this.handle?.(d)
  }
  clearInterval(this.beat)
  this.beat=setInterval(()=>this.send({type:'ping',time:Date.now()}),1500)
  this.beat.unref()
  await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no})
  this.send(body)
 }
 send(body){if(this.ws.readyState===1)this.ws.send(JSON.stringify({release,revision:this.revision,seq:++this.seq,...body}))}
 async until(fn,ms=7000){
  const end=Date.now()+ms
  while(Date.now()<end){
   if(fn(this))return
   await new Promise(ok=>setTimeout(ok,10))
  }
  throw Error('timeout '+fn+' '+this.events.slice(-2).map(m=>m.type+' '+(m.message||m.phase)))
 }
 ready(){this.send({type:'ready',course:this.room.course})}
 close(){clearInterval(this.beat);this.send({type:'leave'});this.ws.close()}
}
module.exports=Peer
