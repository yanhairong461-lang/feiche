const assert=require('node:assert/strict'),Peer=require('./peer.cjs'),fs=require('fs')
require('./local.cjs')(async base=>{
 const [a,b,c,d]=Array.from({length:4},()=>new Peer(base))
 try{
   await a.connect({type:'create',racer:0});await a.until(q=>q.room);a.ready()
   for(const [i,p] of [b,c].entries()){
    await p.connect({type:'join',code:a.code,racer:i+1});await p.until(q=>q.room)
   }
   const started=Date.now()
   const old={type:'resume',token:b.token,code:b.code,peer:b.id}
   b.ws.close()
   await a.until(q=>q.room.players.some(p=>p.status==='offline'))
   await a.until(q=>q.room.players.length===2,35000)
   const expiration=Date.now()-started
   await d.connect(old);await d.until(q=>q.events.some(e=>e.type==='expired'))
   await a.until(q=>q.room.players.length===1,20000)
   assert(a.room.host===a.id)
   const result={expiration,loadingTimeout:Date.now()-started,staleRejected:true,remaining:a.room.players.length}
   fs.writeFileSync(__dirname+'/expiry.json',JSON.stringify(result))
   console.log(result)
 }finally{for(const p of [a,b,c,d])p.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
