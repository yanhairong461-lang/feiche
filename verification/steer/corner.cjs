const {chromium}=require('playwright-core')
const {open}=require('../v52/web.cjs'),fs=require('fs'),assert=require('node:assert/strict')
const file=name=>require('node:path').join(__dirname,process.argv.includes('--arcade')?'../arcade':'.',name)
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
   const {p,errors}=await open(browser),report={}
   const tap=id=>p.locator('#'+id).tap()
   await p.evaluate(async()=>{
     const {RaceSimulation}=await import('./race.js')
     const orig=RaceSimulation.prototype.step
     window.log=[]
     RaceSimulation.prototype.step=function(dt,input){
       window.sim=this
       const result=orig.call(this,dt,input)
       const c=this.player
       if(this.phase==='running')log.push({...input,t:this.elapsed,v:c.vel*3.6,s:c.s,lat:c.lat,load:c.load,
           drive:c.motorDrive,grip:c.rearGrip,beta:c.slip*180/Math.PI,energy:c.energy,hits:c.hits,boostTime:c.boost,angle:c.frontAngle})
       return result
     }
   })
   await p.locator('[data-kind=solo]').tap();await tap('start')
   const pad=await p.context().newCDPSession(p)
   const rects=async()=>p.evaluate(()=>Object.fromEntries(['left','right','throttle','drift','brake','boost'].map(id=>{
     const {x,y,width:w,height:h}=document.getElementById(id).getBoundingClientRect();return [id,{x,y,w,h}]
   })))
   const rect=report.rect=await rects()
   const pt=(k,id)=>({id,x:rect[k].x+rect[k].w/2,y:rect[k].y+rect[k].h/2})
   const send=(type,...touchPoints)=>pad.send('Input.dispatchTouchEvent',{type,touchPoints})
   const start=(...keys)=>send('touchStart',...keys.map((k,i)=>pt(k,i+1)))
   const lift=()=>send('touchEnd')
   const wait=js=>p.waitForFunction(js,null,{timeout:4800})
   const snapshot=()=>p.evaluate(()=>log.at(-1))
   const shot=n=>p.screenshot({path:file(n+'.jpg'),quality:88})
   await wait('log.length>3')
   assert.equal((await snapshot()).v,0)
   // Isolate the existing 135 m bend. Only the initial approach state is set.
   await p.evaluate(()=>{Object.assign(sim.player,{s:131,vel:29,gear:3,lat:0});log.length=0})
   await start('throttle')
   await wait('sim.player.s>=132.5')
   await send('touchStart',pt('throttle',1),pt('right',2))
   await wait('log.at(-1).steer<0&&log.at(-1).throttle')
   await send('touchMove',pt('drift',1),pt('right',2))
   await wait('log.filter(a=>a.drift).length>=35')
   await send('touchMove',pt('drift',1),{...pt('right',2),y:rect.right.y-16})
   await shot('corner')
   await wait('log.filter(a=>a.drift).length>=82')
   await send('touchMove',pt('throttle',1),{...pt('right',2),y:rect.right.y-16})
   await wait('sim.player.s>191')
   const rows=await p.evaluate(()=>log.slice())
   const slide=rows.filter(a=>a.drift),after=rows.filter(a=>a.t>slide.at(-1).t&&a.throttle)
   report.bend={first:slide[0],last:slide.at(-1),peak:Math.max(...slide.map(a=>Math.abs(a.beta))),next:after[0],exit:rows.at(-1)}
   console.log('bend',slide.length,...[slide[0].s,slide[0].v,slide.at(-1).v,after[0]?.drive,rows.at(-1).v,rows.at(-1).hits].map(x=>x?.toFixed(2)))
   assert(slide.every(a=>!a.throttle&&!a.brake&&!a.drive)&&slide.some(a=>a.steer<0))
   assert(after[0].drive>0&&rows.at(-1).grip>.95&&!errors.length)
   fs.writeFileSync(file('corner.json'),JSON.stringify({report,rows}))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
