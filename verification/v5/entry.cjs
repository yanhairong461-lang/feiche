// Developer-only fixed tank fixtures. These are deliberately separate from earning tests.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const fs=require('fs'),path=require('path')
const {open}=require('../v3/touch.cjs')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const {p,errors}=await open(b,'&quality=mobile',()=>{
   const Actual=window.AudioContext
   window.AudioContext=class extends Actual{constructor(...args){super(...args);window.engineCtx=this}}
 })
 const tap=id=>p.locator('#'+id).tap()
 await p.evaluate(async()=>{
   const {RaceSimulation}=await import('./race.js')
   const fn=RaceSimulation.prototype.step
   RaceSimulation.prototype.step=function(...args){
     window.fixture=this
     return fn.apply(this,args)
   }
 })
 await tap('start')
 await p.waitForFunction(()=>window.run?.status==='running')
 const live=await p.evaluate(async()=>{
   const t=performance.now(),clock=engineCtx.currentTime
   let frames=0
   do{await new Promise(requestAnimationFrame);frames++}while(performance.now()-t<3000)
   const elapsed=(performance.now()-t)/1000
   return {cars:fixture.cars.length,fps:frames/elapsed,elapsed,audioSeconds:engineCtx.currentTime-clock,
    state:engineCtx.state,voices:performance.getEntriesByType('resource').filter(r=>r.name.includes('/audio5/')).length}
 })
 assert(live.voices===14&&live.state==='running'&&live.audioSeconds>2.5&&live.cars===6)
 const rows=[]
 const label=()=>p.locator('#chargeLabel').innerText()
 for(const energy of [.49,.5,1]){
   await p.evaluate(energy=>{Object.assign(fixture.player,{energy,boost:0,prevBoost:false})},energy)
   await p.waitForTimeout(100)
   const text=await label()
   const enabled=await p.locator('#boost').isEnabled()
   assert.equal(enabled,energy>=.5)
   await p.locator('#boost').tap({force:true})
   await p.waitForTimeout(90)
   const after=await label()
   const left=await p.evaluate(()=>fixture.player.energy)
   assert.equal(left,energy>=.5?0:energy)
   if(energy>=.5)assert(after.includes('喷射中'))
   rows.push({energy,text,enabled,after,left})
 }
 await tap('throttle');await p.waitForFunction(()=>run.throttle>0)
 await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
 await p.waitForFunction(()=>run.throttle===0)
 await p.evaluate(()=>window.dispatchEvent(new Event('focus')))
 await p.waitForTimeout(250);assert.equal(await p.evaluate(()=>run.throttle),0)
 await tap('pause')
 await p.locator('#motors').evaluate(el=>{el.value=63;el.dispatchEvent(new Event('input'))})
 assert.equal(await p.evaluate(()=>localStorage.getItem('turbo-mix-motors')),'63')
 const result={live,rows,errors,blur:true,volume:true}
 console.log(result);assert.equal(errors.length,0)
 fs.writeFileSync(path.join(__dirname,'entry.json'),JSON.stringify(result,null,2))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
