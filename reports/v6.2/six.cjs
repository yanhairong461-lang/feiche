// Six independent network drivers. Read only published telemetry and send controls.
const assert=require('node:assert/strict'),Peer=require('./peer.cjs'),fs=require('fs')
const {TRACK}=require('../../web/dist/course.js')
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms))
require('./local.cjs')(async url=>{
 const players=Array.from({length:6},()=>new Peer(url))
 const host=players[0],out={starts:[],rounds:[]}
 const save=()=>fs.writeFileSync(__dirname+'/six.json',JSON.stringify(out,null,2))
 try{
  await host.connect({type:'create',racer:0});await host.until(p=>p.room)
  await Promise.all(players.slice(1).map(async(p,i)=>{
    await p.connect({type:'join',code:host.code,racer:i+1});await p.until(x=>x.room)
  }))
  for(let round=1;round<=2;round++){
   if(round>1){
    host.send({type:'selectCourse',course:TRACK.id})
    await Promise.all(players.map(p=>p.until(x=>x.revision===round)))
   }
   const starts=[]
   for(const [i,p] of players.entries()){
    p.state=null
    p.handle=d=>{
     if(d.type!=='snapshot'||d.phase!=='running'||d.revision!==round)return
     starts[i]??=d.received
     const c=d.cars.find(a=>a.id===p.racer)
     const bend=TRACK.at(c.s+Math.max(3,c.vel*.24)).curve
     const steer=Math.max(-1,Math.min(1,bend*10-.143*c.lat-.109*c.latVel-.16*c.yawRate))
     p.send({type:'input',rescues:c.rescues,steer,throttle:+(c.vel<(i===0?25:22+i*.47)),brake:0,drift:false})
    }
    if(i===5)await sleep(1350)
    p.ready()
   }
   await host.until(p=>p.room.players.length===6&&p.room.players.every(c=>c.status==='ready'))
   host.send({type:'start'})
   await host.until(p=>p.state?.phase==='running')
   await sleep(350)
   assert.equal(starts.filter(Boolean).length,6)
   out.starts.push({gap:Math.max(...starts)-Math.min(...starts),at:host.state.startAt})
   save()
   const progress=setInterval(()=>{console.log('laps',round,host.state.cars.map(c=>c.laps+'/'+Math.floor(c.s)))},40000)
   try{await Promise.all(players.map(p=>p.until(x=>x.state?.phase==='finished',220000)))}finally{clearInterval(progress)}
   const result=host.state.cars.map(c=>[c.id,c.laps,c.finished,c.rescues])
   for(const p of players){
    assert(p.state.cars.every(c=>c.player&&c.laps===3&&c.finished!==null))
    assert.deepEqual(result,p.state.cars.map(c=>[c.id,c.laps,c.finished,c.rescues]))
   }
   out.rounds.push(result);save();console.log('PASS',round,result)
  }
 }finally{players.forEach(p=>p.close())}
}).catch(e=>{console.error(e);process.exitCode=1})
