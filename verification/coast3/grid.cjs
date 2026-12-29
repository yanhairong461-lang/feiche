const {open}=require('../v3/touch.cjs')
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
   const {p,read,errors}=await open(browser,'&coast=v3&quality=mobile',()=>{
     window.framesMs=[]
     let prev
     requestAnimationFrame(function frame(now){
       if(window.run?.status==='running'&&prev)framesMs.push([run.s,now-prev])
       prev=now;requestAnimationFrame(frame)
     })
   })
   const fs=require('fs'),path=require('path')
   const shot=name=>p.screenshot({path:path.join(__dirname,name+'.jpg'),quality:94})
   assert.equal(await p.locator('#world').getAttribute('data-coast'),'v3')
   await p.locator('#start').tap()
   await p.waitForFunction(()=>window.run?.time>.3)
   const r=await p.locator('#steer').boundingBox()
   const pad=await p.context().newCDPSession(p)
   const touch=(type,v)=>pad.send('Input.dispatchTouchEvent',{type,touchPoints:[{id:1,x:r.x+r.width*(.5-.38*Math.max(-1,Math.min(1,v))),y:r.y+r.height/2}]})
   await touch('touchStart',0)
   await p.keyboard.down('w')
   let sliding=false,shotTaken=false
   let braking=false,restart=false,gas=true,last=0,old=0
   let sample=0,first=false,exit=false,attempt=false
   const end=Date.now()+360000
   while(Date.now()<end){
     const c=await read()
     if(c.status==='finished')break
     if(c.time>sample){sample+=20;console.log(c.time,c.s,c.hits,c.rescues)}
     if(c.s>=18&&!first){first=true;await shot('live18')}
     if(c.s>=76&&!exit){exit=true;await shot('live76')}
     if(c.s>=58&&!attempt){attempt=true;await p.locator('#boost').tap()}
     const hold=c.s>=134&&c.s<160&&c.laps===0
     if(hold!==sliding){sliding=hold;if(hold)await p.keyboard.down('Shift');else await p.keyboard.up('Shift')}
     if(c.s>153&&hold&&!shotTaken){shotTaken=true;await shot('island')}
     if(c.excursion){restart=true;gas=false;sliding=false;braking=false;await p.keyboard.up("s");await p.keyboard.up("Shift");await p.keyboard.up('w');await p.waitForTimeout(100);continue}
     if(restart){
       await pad.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
       await touch('touchStart',0);restart=false
     }
     const goal=c.s>99&&c.s<180?24:20
     const brake=c.s>178&&c.vel>23
     if(brake!==braking){braking=brake;if(brake)await p.keyboard.down('s');else await p.keyboard.up('s')}
     if(c.laps!==old){old=c.laps;console.log(c.laps,c.time,c.hits,c.rescues)}
     if(gas&&c.vel>goal+1){await p.keyboard.up('w');gas=false}
     if(!gas&&c.vel<goal-1){await p.keyboard.down('w');gas=true}
     if(c.time!==last){
       await touch('touchMove',hold?(c.s<149?-.75:0):-.16*c.lat-.16*c.latVel+c.next*11-c.yawRate*.15)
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
   const fps=await p.evaluate(()=>{
     const res=rows=>({frames:rows.length,fps:rows.length*1000/rows.reduce((a,b)=>a+b[1],0)})
     const gl=document.querySelector('#world').getContext('webgl2')
     return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),total:res(framesMs),sample:res(framesMs.filter(([s])=>s>=0&&s<100))}
   })
   fs.writeFileSync(path.join(__dirname,'grid.json'),JSON.stringify({result,trace,errors,seats,fps}))
   console.log(fps)
   console.log('grid',result.laps,result.finished,result.hits,result.rescues,result.rank,seats,errors)
   assert(result.laps===3&&seats===6&&!errors.length)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
