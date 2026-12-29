const {chromium}=require('playwright-core')
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path')
const root='http://127.0.0.1:8021/?fleet=pilot'
const save=(file,rows)=>fs.writeFileSync(path.join(__dirname,file+'.json'),JSON.stringify(rows,null,2))
async function open(b,extra='',observer){
 const p=await b.newPage({viewport:{width:396,height:704},hasTouch:true,isMobile:true,deviceScaleFactor:2})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||m.text().includes('恢复'))errors.push(m.text().slice(0,240))})
 await p.addInitScript(()=>localStorage.setItem('turbo-auto','1'))
 if(observer)await p.addInitScript(observer)
 await p.goto(root+extra)
 assert.equal(await p.locator('.racer').count(),6)
 await p.locator('.racer').nth(2).tap()
 await p.waitForSelector('#stage[data-driver="2"]')
 await p.locator('#enter').tap()
 await p.waitForSelector('#world[data-lineup]',{state:'attached'})
 assert.equal(await p.locator('#world').getAttribute('data-shanshan'),'pilot')
 assert.equal(await p.locator('#world').getAttribute('data-huobao'),'pilot')
 assert.equal(await p.locator('#world').getAttribute('data-lineup'),'111111')
 assert.equal(await p.locator('#coursePanel .gasMode').getAttribute('aria-pressed'),'true')
 // Capture after each original step without injecting controls or touching game state.
 await p.evaluate(async()=>{
   const {RaceSimulation}=await import('./race.js')
   const fn=RaceSimulation.prototype.step
   window.framesMs=[]
   let prev
   requestAnimationFrame(function frame(now){
     if(window.run?.status==='running'){
       if(prev)framesMs.push(now-prev)
       prev=now
     }
     requestAnimationFrame(frame)
   })
   window.trace=[]
   RaceSimulation.prototype.step=function(...args){
     const result=fn.apply(this,args),c=this.player
     if(window.run?.time>this.elapsed)trace.length=0
     window.run={...c,time:this.elapsed,status:this.phase,next:this.track.at(c.s+5).curve,rank:this.rank()}
     if(this.phase==='running'&&(!trace.length||this.elapsed-trace.at(-1).t>=.048)){
       trace.push({t:this.elapsed,s:c.s,lat:c.lat,v:c.vel,vx:c.latVel,steer:args[1].steer,gas:args[1].throttle,
         pressed:args[1].drift,yaw:c.yaw,course:c.course,rate:c.yawRate,slip:c.slip,front:c.frontGrip,rear:c.rearGrip,
         wheel:c.frontAngle,phase:c.phase,energy:c.energy,boost:c.boost,hits:c.hits,off:c.excursion})
     }
     return result
   }
 })
 const shot=name=>p.screenshot({path:path.join(__dirname,name+'.jpg'),quality:92})
 const at=s=>p.waitForFunction(s=>window.run?.s>=s,s,{timeout:45000})
 const read=()=>p.evaluate(()=>window.run)
 return {p,shot,at,read,errors}
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
   const {p,read,errors}=await open(browser)
   const shot=name=>p.screenshot({path:path.join(__dirname,name+'.jpg'),quality:92})
   await p.waitForFunction(()=>document.querySelector('#stage').dataset.driver==='2'||document.querySelector('#home').dataset.page==='course')
   await p.waitForTimeout(500)
   await p.locator('#start').tap()
   await p.waitForFunction(()=>window.run?.time>.3)
   const r=await p.locator('#steer').boundingBox()
   const pad=await p.context().newCDPSession(p)
   const touch=(type,v)=>pad.send('Input.dispatchTouchEvent',{type,touchPoints:[{id:1,x:r.x+r.width*(.5-.38*Math.max(-1,Math.min(1,v))),y:r.y+r.height/2}]})
   await touch('touchStart',0)
   await p.keyboard.down('w')
   let sampled=false,sliding=false,shotTaken=false
   let braking=false,restart=false,gas=true,last=0,old=0
   let sample=0
   const end=Date.now()+320000
   while(Date.now()<end){
     const c=await read()
     if(c.status==='finished')break
     if(c.time>sample){sample+=20;console.log(c.time,c.s,c.hits,c.rescues)}
     if(!sampled&&c.s>37){sampled=true;await shot('chase')}
     const hold=c.s>=134&&c.s<161&&c.laps===0
     if(hold!==sliding){sliding=hold;if(hold)await p.keyboard.down('Shift');else await p.keyboard.up('Shift')}
     if(c.s>153&&hold&&!shotTaken){shotTaken=true;await shot('island')}
     if(c.excursion){restart=true;gas=false;sliding=false;braking=false;await p.keyboard.up("s");await p.keyboard.up("Shift");await p.keyboard.up('w');await p.waitForTimeout(100);continue}
     if(restart){
       await pad.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
       await touch('touchStart',0);restart=false
     }
     const goal=c.s>99&&c.s<180?24:19
     const brake=c.s>178&&c.vel>23
     if(brake!==braking){braking=brake;if(brake)await p.keyboard.down('s');else await p.keyboard.up('s')}
     if(c.laps!==old){old=c.laps;console.log(c.laps,c.time,c.hits,c.rescues)}
     if(gas&&c.vel>goal+1){await p.keyboard.up('w');gas=false}
     if(!gas&&c.vel<goal-1){await p.keyboard.down('w');gas=true}
     if(c.time!==last){
       await touch('touchMove',hold?(c.s<151?-.82:0):-.16*c.lat-.16*c.latVel+c.next*11-c.yawRate*.15)
       last=c.time
     }
     await p.waitForTimeout(18)
   }
   await p.keyboard.up('w')
   await p.waitForSelector('#results .me',{timeout:5000})
   await shot('grid')
   const result=await read()
   const trace=await p.evaluate(()=>window.trace.filter((_,i)=>i%10===0))
   const seats=await p.locator('#results .result').count()
   const metrics=await p.evaluate(()=>{
     const gl=document.querySelector('#world').getContext('webgl2'),gpu=gl.getExtension('WEBGL_debug_renderer_info')
     return {gpu:gpu&&gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),frames:framesMs.length,
       fps:1000*framesMs.length/framesMs.reduce((a,b)=>a+b,0),p95:framesMs.sort((a,b)=>a-b)[Math.floor(framesMs.length*.95)]}
   })
   console.log(metrics)
   save('grid',{result,trace,errors,seats,metrics})
   console.log('grid',result.laps,result.finished,result.hits,result.rescues,result.rank,seats,errors)
   assert(result.id===2&&result.laps===3&&seats===6&&!errors.length)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
