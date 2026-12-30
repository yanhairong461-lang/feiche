const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs')
const name=process.argv[2],url=process.env.DUO_URL+'?fleet=pilot&quality=mobile&bench=1&coast='+(name==='before'?'off':'v6')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:396,height:704},deviceScaleFactor:2,isMobile:true,hasTouch:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-400))})
 await p.goto(url)
 await p.waitForSelector('#stage[data-driver="0"]')
 await p.locator('#enter').tap()
 await p.waitForSelector('#world[data-lineup="111111"]',{state:'attached'})
 await p.route('**/fixture.mjs',r=>r.fulfill({path:__dirname+'/../../verification/arcade/driver.mjs',contentType:'text/javascript'}))
 await p.evaluate(async()=>{
  const {RaceSimulation}=await import('./race.js'),{touchSteer}=await import('./touch-steer.js'),{trial}=await import('./fixture.mjs')
  const step=RaceSimulation.prototype.step
  window.replay=trial(9,touchSteer)
  window.frames=[]
  const el=document.getElementById('world')
  let prev=0
  requestAnimationFrame(function tick(t){
   if(window.sim&&sim.phase==='running'){
    const c=sim.player
    if(prev)frames.push([c.s,c.laps,t-prev,+el.dataset.six,sim.elapsed])
    prev=t
   }
   requestAnimationFrame(tick)
  })
  RaceSimulation.prototype.step=function(dt,input){
   window.sim=this
   if(this.phase!=='running')return step.call(this,dt,input)
   if(this.elapsed<1.15)return step.call(this,dt,input)
   const slow=this.elapsed<5.3||(this.player.laps===0&&this.player.s>691&&this.player.s<816)
   for(let i=0;i<(slow?1:36)&&this.phase==='running';i++)replay.step(this,cmd=>step.call(this,1/60,cmd))
  }
 })
 await p.locator('#start').tap()
 await p.waitForFunction(()=>window.sim?.elapsed>1.53)
 await p.screenshot({path:__dirname+'/'+name+'/grid.jpg',quality:93})
 await p.waitForFunction(()=>sim.player.s>733)
 await p.screenshot({path:__dirname+'/'+name+'/moving.jpg',quality:93})
 await p.waitForSelector('#results .me',{timeout:105000})
 await p.screenshot({path:__dirname+'/'+name+'/finish.jpg',quality:93})
 const report=await p.evaluate(()=>({frames,laps:replay.laps,engine:{...document.getElementById('world').dataset}}))
 for(const [key,fn] of [['six',a=>a[3]&&a[4]<5],['cape',a=>a[1]===0&&a[0]>705&&a[0]<805]]){
   const t=report.frames.filter(fn).map(a=>a[2]).sort((a,b)=>a-b)
   report[key]={frames:t.length,fps:t.length*1000/t.reduce((a,b)=>a+b,0),p95:t[Math.floor(t.length*.95)]}
 }
 report.errors=errors
 console.log(report.six,report.cape,report.laps,errors)
 fs.writeFileSync(__dirname+'/performance/'+name+'-race.json',JSON.stringify(report))
 assert.equal(report.laps.length,3);assert(!errors.length)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
