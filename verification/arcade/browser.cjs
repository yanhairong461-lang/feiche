const {chromium}=require('playwright-core')
const {open}=require('../v52/web.cjs'),assert=require('node:assert/strict'),fs=require('node:fs')
const file=name=>require('node:path').join(__dirname,name)
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const {p,errors}=await open(b)
  await p.route('**/fixture.mjs',r=>r.fulfill({path:file('driver.mjs'),contentType:'text/javascript'}))
  await p.evaluate(async()=>{
   const {RaceSimulation}=await import('./race.js')
   const {touchSteer}=await import('./touch-steer.js')
   const {trial}=await import('./fixture.mjs')
   const orig=RaceSimulation.prototype.step
   // Only this browser test accelerates the replay. Keep the physical
   // simulation steps, substeps, opponents, collisions and race gates.
   window.probe=trial(12,touchSteer)
   let count=0
   RaceSimulation.prototype.step=function(dt,input){
     if(this.busy||this.phase!=='running')return orig.call(this,dt,input)
     this.busy=true
     for(let k=0;k<30&&this.phase==='running'&&count++<18000;k++){
       probe.step(this,cmd=>orig.call(this,1/60,cmd))
     }
     this.busy=false
   }
  })
  await p.locator('#start').tap()
  await p.waitForSelector('#results .me',{timeout:75000})
  const laps=await p.evaluate(()=>probe.laps)
  console.log(laps,errors)
  assert(!errors.length&&laps.length===3)
  await p.screenshot({path:file('finish.jpg'),quality:90})
  fs.writeFileSync(file('browser.json'),JSON.stringify(laps))
  const ref=require('./after.json').races[1].laps
  for(const [i,x] of laps.entries()){
    assert.equal(x.hits,ref[i].hits)
    assert.equal(x.rescues,ref[i].rescues)
    assert(Math.abs(x.seconds-ref[i].seconds)<.15)
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
