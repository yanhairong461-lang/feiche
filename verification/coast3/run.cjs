const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),assert=require('assert')
const file=n=>path.join(__dirname,n)
const name=process.argv[2]||'sample',quality=process.argv[3]||'high'
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try {
 const errors=[]
 const p=await b.newPage({viewport:{width:396,height:704},deviceScaleFactor:2,hasTouch:true,isMobile:true})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||/coast fallback/.test(m.text())){errors.push(m.text().slice(-800));console.error(errors.at(-1))}})
 await p.goto('http://127.0.0.1:8021/?fleet=pilot&quality='+quality+(name==='before'?'&coast=off':'&coast=v3'))
 await p.waitForSelector('#stage[data-driver="0"]')
 await p.locator('#enter').tap()
 await p.waitForSelector('#world[data-lineup]',{state:'attached'})
 await p.evaluate(async()=>{
   const {RaceSimulation}=await import('./race.js'),step=RaceSimulation.prototype.step
   window.stopAt=3;window.historyMs=[]
   let last
   requestAnimationFrame(function frame(t){
     if(window.state&&!state.hold){
       if(last)historyMs.push(t-last)
       last=t
     }else last=0
     requestAnimationFrame(frame)
   })
   // Browser-only test driver, no teleport or camera overrides.
   RaceSimulation.prototype.step=function(dt,input){
     const c=this.player
     if(this.phase==='running'&&c.s>=window.stopAt){state.hold=true;return}
     const next=this.track.at(c.s+5).curve
     const steer=Math.max(-1,Math.min(1,-.16*c.lat-.16*c.latVel+next*11-c.yawRate*.15))
     const result=step.call(this,dt,{...input,throttle:c.vel<22?1:0,steer})
     window.state={s:c.s,lat:c.lat,time:this.elapsed,speed:c.vel,hits:c.hits,laps:c.laps,phase:this.phase,hold:false}
     return result
   }
 })
 await p.locator('#start').tap()
 const samples=[]
 for(const s of [3,19,34,49,65,78,96,112]){
   await p.evaluate(s=>window.stopAt=s,s)
   await p.waitForFunction(s=>window.state?.s>=s&&state.hold,s,{timeout:18000})
   await p.waitForTimeout(350)
   samples.push(await p.evaluate(()=>({...state})))
   await p.screenshot({path:file(name+s+'.jpg'),quality:94})
 }
 const data=await p.evaluate(()=>{
   const el=document.querySelector('#world'),gl=el.getContext('webgl2')
   return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),canvas:{...el.dataset},frames:historyMs.length,fps:1000*historyMs.length/historyMs.reduce((a,b)=>a+b,0)}
 })
 fs.writeFileSync(file(name+'.json'),JSON.stringify({...data,samples,errors},null,2))
 console.log(data,samples.at(-1),errors.length)
 assert(!errors.length)
 } finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
