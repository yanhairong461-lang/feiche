const {chromium}=require('playwright-core')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const file=n=>path.join(__dirname,n)
;(async()=>{
 const server=spawn(process.execPath,[file('../../web/server.mjs')],{windowsHide:true,env:{...process.env,LAN:'0',PORT:'0'}})
 const browser=await chromium.launch({channel:'chrome'})
 const errors=[],report={}
 try{
   const url=await new Promise((ok,no)=>{
     server.on('error',no);server.stdout.on('data',buf=>ok(buf.toString().match(/http:\/\/127.0.0.1:\d+/)[0]))
   })
   const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1.5})
   p.on('pageerror',e=>errors.push(e.message))
   p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
   await p.addInitScript(()=>localStorage.setItem('turbo-pedal','tap'))
   await p.goto(url+'/?fleet=pilot&quality=mobile')
   const tap=id=>p.locator('#'+id).tap()
   await p.locator('.racer').first().tap();await tap('enter')
   await p.waitForSelector('#world[data-lineup="111111"]',{state:'attached'})
   assert.equal(await p.locator('.gasMode,#steerDot').count(),0)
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
   await wait('log.at(-1).steer===-1&&log.at(-1).throttle')
   await send('touchMove',pt('drift',1),pt('right',2))
   await wait('log.filter(a=>a.drift).length>=35')
   await send('touchMove',pt('drift',1),{...pt('right',2),y:rect.right.y-16})
   await shot('drift')
   await wait('log.filter(a=>a.drift).length>=82')
   await lift()
   await start('throttle')
   await wait('sim.player.s>191')
   const rows=await p.evaluate(()=>log.slice())
   const slide=rows.filter(a=>a.drift),after=rows.filter(a=>a.t>slide.at(-1).t&&a.throttle)
   report.bend={first:slide[0],last:slide.at(-1),peak:Math.max(...slide.map(a=>Math.abs(a.beta))),next:after[0],exit:rows.at(-1)}
   console.log('bend',slide.length,...[slide[0].s,slide[0].v,slide.at(-1).v,after[0]?.drive,rows.at(-1).v,rows.at(-1).hits].map(x=>x?.toFixed(2)))
   assert(slide.every(a=>!a.throttle&&!a.brake&&!a.drive)&&slide.some(a=>a.steer<0))
   assert(rows.at(-1).hits===0&&after[0].drive>0&&rows.at(-1).v>after[0].v&&rows.at(-1).grip>.95)
   fs.writeFileSync(file('bend.json'),JSON.stringify(rows))
   await lift()
   await wait('!log.at(-1).throttle')
   await start('brake');await wait('log.at(-1).brake===1')
   report.brake=await snapshot();await lift()
   await tap('pause');await tap('restart')
   await wait('sim.phase==="running"&&sim.elapsed<.5')
   await start('left','drift')
   await wait('log.at(-1).drift&&log.at(-1).steer===1')
   await lift()
   await start('right','drift')
   await wait('log.at(-1).drift&&log.at(-1).steer===-1')
   await send('touchCancel')
   await wait('!log.at(-1).drift&&!log.at(-1).steer')
   await start('left','throttle')
   await wait('log.at(-1).steer===1&&log.at(-1).throttle===1')
   await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
   await wait('!log.at(-1).throttle&&!log.at(-1).steer')
   await lift();await p.evaluate(()=>window.dispatchEvent(new Event('focus')))
   await p.waitForTimeout(120);assert.equal((await snapshot()).throttle,0)
   await start('throttle');await wait('log.at(-1).throttle')
   await lift();await wait('!log.at(-1).throttle&&!log.at(-1).drive')
   await p.waitForTimeout(240)
   report.coast=await snapshot()
   assert(report.coast.load<.1)
   // HUD boundary only. Drift-earned charge is covered by the lab and V5 suite.
   for(const energy of [.49,.5]){
     await p.evaluate(v=>{sim.player.energy=v},energy)
     await start('boost');await p.waitForTimeout(80);await lift()
     report['charge'+energy]=await snapshot()
     assert.equal(report['charge'+energy].boostTime>0,energy===.5)
     if(energy===.5)assert.equal(report['charge'+energy].drive,0)
   }
   await tap('pause');await tap('restart')
   await p.setViewportSize({width:320,height:568})
   await p.waitForTimeout(250);report.small=await rects()
   await shot('compact')
   console.log(report.small)
   for(const [w,h,rects] of [[393,852,report.rect],[320,568,report.small]]){
     for(const b of Object.values(rects))assert(b.x>=0&&b.y+b.h<=h+.1&&b.x+b.w<=w+.1&&b.w>=44&&b.h>=44)
   }
   report.errors=errors
   assert(!errors.length)
   fs.writeFileSync(file('mobile.json'),JSON.stringify(report,null,2))
   console.log('PASS independent arrows, two contacts, roll, lift, brake, cancel, blur, half tank, layouts')
 }finally{server.kill();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
