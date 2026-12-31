const Peer=require('./peer.cjs'),link=require('./link.cjs'),assert=require('node:assert/strict'),fs=require('fs')
const {Playback}=require('../../web/dist/sync62.js'),{TRACK}=require('../../web/dist/course.js')
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms))
const avg=a=>+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(3)
const p95=a=>+a.sort((x,y)=>x-y)[Math.ceil(.95*a.length)-1].toFixed(3)
require('./local.cjs')(async url=>{
 const out=[]
 for(const [ms,jitter,loss,seconds] of [[50,8,.01,3],[100,27,.03,5],[200,48,.05,10]]){
  const relay=await link(url,ms,jitter,loss)
  const a=new Peer(url),b=new Peer(relay.url),bad=new Peer(url)
  const ping=[],errors=[],wire=[],view=new Playback(),frames=new Map()
  let prior,render,cmd={throttle:1,steer:0},model={selected:1}
  try{
   await a.connect({type:'create',racer:0});await a.until(p=>p.room)
   await b.connect({type:'join',racer:1,code:a.code});await b.until(p=>p.room)
   // The two endpoints use the same test-machine clock. Paint on an
   // independent timer and compare against the fast, contemporaneous peer.
   let prev=Date.now()
   render=setInterval(()=>{
    const now=Date.now()
    view.paint(model,now,Math.min(.2,(now-prev)*.001),cmd)
    prev=now
   },16)
   a.handle=d=>{
    if(d.type!=='snapshot')return
    frames.set(d.seq,d)
    if(prior&&model.player&&d.phase==='running'){
      const real=d.cars.find(c=>c.id===1)
      errors.push(Math.hypot(real.s-model.player.s,real.lat-model.player.lat))
    }
   }
   b.handle=d=>{
    if(d.type==='pong')ping.push(Date.now()-d.echo)
    if(d.type!=='snapshot'||d.phase!=='running')return
    const c=d.cars.find(v=>v.id===1)
    view.push(d);prior=d
    if(frames.has(d.seq)){
     const ref=frames.get(d.seq)
     assert.deepEqual(ref.cars,d.cars)
     wire.push(d.received-ref.received)
    }
    cmd={steer:TRACK.at(c.s+5).curve*9-.15*c.lat-.15*c.latVel-.2*c.yawRate,throttle:+(c.vel<17)}
    b.send({type:'input',rescues:c.rescues,...cmd})
   }
   a.ready();b.ready();await a.until(p=>p.room.players.every(q=>q.status==='ready'))
   a.send({type:'start'})
   const interval=setInterval(()=>b.send({type:'ping',time:Date.now()}),340)
   interval.unref()
   await b.until(p=>p.state?.phase==='running')
   await sleep(4850)
   const old={type:'resume',token:b.token,code:b.code,peer:b.id}
   const before=b.state.elapsed
   prior=null;view.reset();b.ws.close()
   await a.until(p=>p.room.players.some(q=>q.status==='offline'))
   await sleep(seconds*1000)
   const start=Date.now()
   b.room=null;b.state=null;prior=null;view.reset()
   await b.connect(old);await b.until(p=>p.room)
   assert.equal(b.id,old.peer);assert.notEqual(old.token,b.token)
   b.ready();await b.until(p=>p.state?.elapsed>before+seconds-.3)
   const restore=Date.now()-start
   clearInterval(interval)
   await bad.connect(old)
   await bad.until(p=>p.events.some(e=>e.type==='expired'))
   assert.equal(b.room.players.length,2)
   assert.equal(b.racer,1)
   const result={...relay.stats,seconds,restore,avgRTT:avg(ping),p95RTT:p95(ping),equal:wire.length,
     receiveLag:avg(wire),samples:errors.length,avgError:avg(errors),p95Error:p95(errors),staleRejected:true}
   console.log(result);out.push(result);fs.writeFileSync(__dirname+'/network.json',JSON.stringify(out,null,2))
  }finally{clearInterval(render);for(const x of [a,b,bad])x.close();relay.close()}
 }
}).catch(e=>{console.error(e);process.exitCode=1})
