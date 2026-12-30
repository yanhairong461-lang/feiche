const {chromium}=require('playwright-core')
const {open,file}=require('./web.cjs'),fs=require('node:fs'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const {p,errors}=await open(b)
 await p.evaluate(async()=>{
   const {RaceSimulation}=await import('./race.js')
   const orig=RaceSimulation.prototype.step
   window.frames=[];window.events=[]
   for(const name of ['pointerdown','pointermove','pointercancel','pointerup','lostpointercapture','gotpointercapture']){
     document.addEventListener(name,e=>events.push([name,e.pointerId,e.target.id,Math.round(e.clientX),frames.length]),true)
   }
   RaceSimulation.prototype.step=function(dt,cmd){
     window.raceTest=this
     const res=orig.call(this,dt,cmd),c=this.player
     if(this.phase==='running')frames.push({...cmd,drive:c.motorDrive,v:c.vel,slide:c.slide,time:this.elapsed})
     return res
   }
 })
 await p.locator('[data-kind=solo]').tap();await p.locator('#start').tap()
 const pad=await p.context().newCDPSession(p)
 const rects=await p.evaluate(()=>Object.fromEntries(['left','right','throttle','drift','boost','brake'].map(id=>{
   const {x,y,width:w,height:h}=document.getElementById(id).getBoundingClientRect();return [id,{x,y,w,h}]
 })))
 const pt=(name,id=2)=>{const r=rects[name];return {id,x:r.x+r.w/2,y:r.y+r.h/2}}
 assert(Math.abs(rects.throttle.x+rects.throttle.w-rects.drift.x)<.1)
 assert(Math.abs(rects.left.w-89.58)<.1)
 const gas=pt('throttle',1),drift=pt('drift',1),left=pt('left'),right=pt('right',3)
 const send=(type,...touchPoints)=>pad.send('Input.dispatchTouchEvent',{type,touchPoints})
 const down=(...a)=>send('touchStart',...a),move=(...a)=>send('touchMove',...a),end=()=>send('touchEnd')
 const wait=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(frames.at(-1))))))
 const checks=[]
 async function check(label,steer,throttle,slide){
   const r=await wait()
   checks.push({label,...r})
   assert(r.steer===steer&&r.throttle===throttle&&r.drift===slide&&!r.brake&&!r.boost,label+' '+JSON.stringify(r))
   if(!throttle)assert.equal(r.drive,0)
 }
 await p.waitForFunction(()=>frames.length>2)
 await down(gas,left)
 await check('hold',1,1,false)
 const from=await p.evaluate(()=>frames.length)
 const seam=x=>({...gas,x:rects.drift.x+x})
 for(const x of [-6,0,1,-1,2,4,1,-1,-2,-5,7,-6,8]){
   await move(seam(x),left)
   const inside=checks.length>1&&checks.at(-1).drift
   const slide=x>=3||(inside&&x>=-3)
   await check('boundary '+x,1,+!slide,slide)
 }
 const continuous=await p.evaluate(i=>frames.slice(i),from)
 assert(continuous.every(r=>r.steer===1&&Boolean(r.throttle)!==r.drift&&(!r.drift||!r.drive)))
 await move(drift,left)
 await p.screenshot({path:file('pair.jpg'),quality:91})
 await move(gas,left);await check('back',1,1,false)
 await move({...gas,y:gas.y-130},left);await check('outside',1,0,false)
 await end();await check('lift',0,0,false)
 // CDP ends all touches at once. Use a second independent mouse pointer
 // on the arrows for a lift and re-press with pedal touch still down.
 await down(drift)
 await p.mouse.move(left.x,left.y);await p.mouse.down()
 await check('turn',1,0,true)
 await p.mouse.up();await p.mouse.move(right.x,right.y);await p.mouse.down()
 await check('reverse',-1,0,true)
 await p.mouse.up();await end()

 await down(gas,left);await check('before cancel',1,1,false)
 await send('touchCancel');await check('system cancel',0,0,false)
 await down(gas);await move({...gas,x:gas.x+8});await check('capture',0,1,false)
 await p.evaluate(()=>document.querySelector('#drivePair').releasePointerCapture(events.findLast(x=>x[0]==='pointerdown')[1]))
 await move(drift);await check('lost capture',0,0,false);await end()
 await down(gas)
 await p.evaluate(()=>document.querySelector('#drivePair').releasePointerCapture(events.findLast(x=>x[0]==='pointerdown')[1]))
 await move(drift);await check('early capture loss',0,0,false);await end()
 await down(gas,left)
 await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
 await check('blur',0,0,false);await end()
 await p.evaluate(()=>window.dispatchEvent(new Event('focus')))
 await down(gas)
 await p.evaluate(()=>{
   Object.defineProperty(document,'hidden',{configurable:true,value:true})
   document.dispatchEvent(new Event('visibilitychange'))
   delete document.hidden
   document.dispatchEvent(new Event('visibilitychange'))
 })
 await end();await p.locator('#resume').tap()
 await check('visibility reset',0,0,false)
 const log=await p.evaluate(()=>({frames,events}))
 assert(!errors.length)
 fs.writeFileSync(file('touch.json'),JSON.stringify({rects,checks,continuous:continuous.length,...log}))
 console.log('PASS',checks.length,'states',continuous.length,'continuous ticks',rects)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
