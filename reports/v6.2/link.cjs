// Isolated user-space impairment link. Only local test traffic enters it.
// Split both TCP byte streams below WebSocket framing. Send real UDP datagrams
// on loopback. Inject seeded receive loss, retry and restore byte order.
// This is not a kernel TCP implementation or an OS-wide packet filter.
const net=require('node:net'),udp=require('node:dgram')
module.exports=async function link(upstream,ms,jitter,loss){
 const stats={ms,jitter,loss,datagrams:0,dropped:0}
 let seed=62
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const sockets=new Set()
 const server=net.createServer(client=>{
   const target=net.connect(+new URL(upstream).port,'127.0.0.1')
   const ends=[client,target],lanes=[]
   let closed=false
   function stop(){
     if(closed)return
     closed=true
     for(const t of ends)t.destroy()
     for(const d of lanes)d.close()
     sockets.delete(stop)
   }
   sockets.add(stop)
   for(const src of ends){
     src.on('error',stop);src.on('close',stop);src.setNoDelay(true)
     src.pause()
   }
   for(const [i,src] of ends.entries()){
     const dest=ends[1-i],tx=udp.createSocket('udp4'),rx=udp.createSocket('udp4')
     lanes.push(tx,rx)
     let seq=0,next=0
     const waiting=new Map(),flight=new Map()
     function transmit(packet){
       if(closed)return
       stats.datagrams++
       tx.send(packet,rx.address().port,'127.0.0.1',()=>{})
       setTimeout(()=>{if(!closed&&flight.has(packet.readUInt32BE()))transmit(packet)},ms+2*jitter+90)
     }
     rx.on('message',buf=>{
       if(closed)return
       if(rand()<loss){stats.dropped++;return}
       const n=buf.readUInt32BE()
       flight.delete(n)
       setTimeout(()=>{
         if(closed||n<next)return
         waiting.set(n,buf.subarray(4))
         while(waiting.has(next)){
           dest.write(waiting.get(next))
           waiting.delete(next++)
         }
       },Math.max(0,ms*.5+(rand()-.5)*jitter))
     })
     rx.bind(0,'127.0.0.1',()=>{
       if(closed)return
       src.on('data',b=>{
         for(let j=0;j<b.length;j+=1120){
           const bytes=b.subarray(j,j+1120),packet=Buffer.alloc(4+bytes.length)
           packet.writeUInt32BE(seq);bytes.copy(packet,4)
           flight.set(seq++,packet);transmit(packet)
         }
       })
       src.resume()
     })
   }
 })
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
 return {url:'http://127.0.0.1:'+server.address().port,stats,close(){for(const stop of sockets)stop();server.close()}}
}
