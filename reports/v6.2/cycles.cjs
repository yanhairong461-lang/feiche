const http=require('node:http'),Peer=require('./peer.cjs'),fs=require('node:fs'),assert=require('node:assert/strict')
const {attachRooms}=require('../../web/room-server.mjs')
const wait=ms=>new Promise(ok=>setTimeout(ok,ms))
;(async()=>{
 const server=http.createServer()
 attachRooms(server)
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
 const url='http://127.0.0.1:'+server.address().port
 const data=[]
 try{
  for(let i=0;i<10;i++){
   const members=Array.from({length:6},()=>new Peer(url))
   const a=members[0]
   try{
    await a.connect({type:'create',racer:0});await a.until(p=>p.room)
    a.send({type:'create',racer:1})
    await a.until(p=>p.events.some(d=>d.type==='error'))
    await Promise.all(members.slice(1).map(async (p,j)=>{
     await p.connect({type:'join',racer:j+1,code:a.code});await p.until(t=>t.room)
    }))
    for(const p of members)p.ready()
    await a.until(p=>p.room.players.length===6&&p.room.players.every(x=>x.status==='ready'))
    a.send({type:'start'});await a.until(p=>p.state?.phase==='countdown')
   }finally{for(const p of members)p.close()}
   await wait(150)
   const live=await new Promise(ok=>server.getConnections((e,n)=>ok(n)))
   global.gc()
   const {heapUsed,rss}=process.memoryUsage()
   data.push({iteration:i+1,live,heapUsed,rss})
   assert.equal(live,0)
   await wait(70)
  }
  console.log(data[0],data.at(-1))
  fs.writeFileSync(__dirname+'/cycles.json',JSON.stringify(data,null,2))
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
