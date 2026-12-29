const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const p=await browser.newPage()
 await p.goto('http://127.0.0.1:8021/race.js')
 const data=await p.evaluate(async()=>{
   const {RaceSimulation}=await import('./race.js'),{createMixer,contactSound}=await import('./engine-audio.js')
   const straight={length:1e6,pads:[],checks:[],at:(s,x=0)=>({x,z:s,y:0,grade:0,curve:0,nx:1,nz:0,dx:0,dz:1})}
   function flat(id=0){
     const sim=new RaceSimulation(id,straight)
     sim.phase='running';sim.cars=[sim.player];sim.boundary=()=>{}
     Object.assign(sim.player,{lat:0,s:0})
     return sim
   }
   const boost=[.49,.5,.75,1].map(energy=>{
     const sim=flat(),c=sim.player
     Object.assign(c,{vel:55,gear:4,energy})
     let duration=0,after=0
     for(let i=0;i<320;i++){
       sim.step(1/120,{throttle:1,boost:i===0})
       if(c.boost)duration+=1/120
       if(i===119)after=c.vel
     }
     return {energy,duration,after:after*3.6,accel:after-55,remaining:c.energy,boosts:c.boosts}
   })
   const collision=[]
   for(const [a,b,normal,tangential,side,offset] of [[1,3,1.4,2,true,0],[0,4,18,0,false,0],[2,5,3,9,true,.8],[0,2,6,0,false,0]]){
     const r=new RaceSimulation(a,straight,[a,b]),c=r.player,o=r.cars.find(t=>t.id===b)
     r.cars=[c,o];r.phase='running'
     Object.assign(c,{s:0,lat:0,vel:20+(side?0:normal),course:side?Math.asin(normal/20):0})
     Object.assign(o,{s:side?offset:2.92,lat:side?2.04:0,vel:20-tangential})
     r.step(1/120,{})
     collision.push({a,b,hits:c.hits,...c.soundHit,...contactSound(c,b)})
   }
   const mixes=[]
   for(let id=0;id<6;id++){
     const sr=24000,ctx=new OfflineAudioContext(2,sr*6,sr),mix=createMixer(ctx)
     const missing=await mix.ready
     const sim=flat(id),c=sim.player
     const start=performance.now()
     let strikes=0
     const orig=ctx.createBufferSource.bind(ctx)
     ctx.createBufferSource=()=>{strikes++;return orig()}
     const stages=[]
     function frame(k){
       for(let i=0;i<3;i++){
         if(k===65&&i===0)c.energy=id%2?.5:1
         sim.step(1/60,{throttle:k<9||k>=108?0:1,steer:k>=38&&k<64?.92:0,drift:k>=38&&k<64,boost:k===65})
       }
       // Synthetic repeated snapshots for deduplication and scrape envelope.
       if(k>=109){
         c.hits=1+Math.floor((k-109)/3);c.hitTime=.02;c.impact=.66;c.hitX=.91;c.hitZ=.2
         c.scrapeTime=0;c.scrapeSpeed=11
         c.soundHit={other:2,closing:6,impulse:3,rub:11}
       }
       if(k===109)strikes=0
       mix.update(sim)
       if([0,32,56,65,86,107].includes(k))stages.push([k,c.rpm,c.vel,c.slip,c.boost,c.energy])
     }
     frame(0)
     const stops=Array.from({length:119},(_,k)=>ctx.suspend((k+1)*.05))
     const result=ctx.startRendering()
     for(let k=1;k<120;k++){await stops[k-1];frame(k);await ctx.resume()}
     const wav=await result,pcm=wav.getChannelData(0)
     const ms=performance.now()-start
     let peak=0
     for(const x of pcm)peak=Math.max(peak,Math.abs(x))
     const bands=[.5,1.3,2.5,3.5,5.5].map(t=>{
       let rms=0,z=0
       for(let i=sr*t;i<sr*(t+.35);i++){rms+=pcm[i]**2;z+=Number(pcm[i]*pcm[i-1]<0)}
       return [Math.sqrt(rms/(.35*sr)),z]
     })
     mixes.push({id,peak,ms,missing,bands,stages,strikes,pcm:Array.from(pcm,x=>Math.round(32767*x))})
   }
   return {boost,collision,mixes}
 })
 for(const m of data.mixes){
   fs.writeFileSync(path.join(os.tmpdir(),'ti5-mix'+m.id+'.pcm'),Buffer.from(Int16Array.from(m.pcm).buffer))
   delete m.pcm
 }
 fs.writeFileSync(path.join(__dirname,'mix.json'),JSON.stringify(data,null,2))
 console.table(data.boost);console.table(data.collision);console.table(data.mixes.map(({id,peak,ms,strikes})=>({id,peak,ms,strikes})))
 assert(data.collision.every(c=>c.hits===1&&c.impulse>0))
 assert(data.collision[1].strength>data.collision[0].strength*3)
 for(const r of data.boost){
   assert(Math.abs(r.duration-(r.energy<.5?0:r.energy*2.05))<.01)
   if(r.energy>=.5)assert(!r.remaining&&r.accel>data.boost[0].accel)
   else assert(r.remaining===r.energy)
 }
 for(const m of data.mixes)assert(!m.missing.length&&m.peak<.95&&m.bands.every(([rms])=>rms>.002)&&m.strikes===2)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
