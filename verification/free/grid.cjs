const {open,save}=require('./touch.cjs')
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
   const {p,read,shot,errors}=await open(browser)
   await p.locator('#start').tap()
   await p.waitForFunction(()=>window.run?.time>.3)
   const r=await p.locator('#steer').boundingBox()
   const pad=await p.context().newCDPSession(p)
   const touch=(type,v)=>pad.send('Input.dispatchTouchEvent',{type,touchPoints:[{id:1,x:r.x+r.width*(.5-.38*Math.max(-1,Math.min(1,v))),y:r.y+r.height/2}]})
   await touch('touchStart',0)
   await p.keyboard.down('w')
   let sliding=false
   let gas=true,last=0,old=0
   const end=Date.now()+290000
   while(Date.now()<end){
     const c=await read()
     if(c.status==='finished')break
     const hold=c.s>=134&&c.s<168
     if(hold!==sliding){sliding=hold;if(hold)await p.keyboard.down('Shift');else await p.keyboard.up('Shift')}
     if(c.excursion){gas=false;await p.keyboard.up('w');await p.waitForTimeout(100);continue}
     if(c.laps!==old){old=c.laps;console.log(c.laps,c.time,c.hits,c.rescues)}
     if(gas&&c.vel>20){await p.keyboard.up('w');gas=false}
     if(!gas&&c.vel<18){await p.keyboard.down('w');gas=true}
     if(c.time!==last){
       await touch('touchMove',-.16*c.lat-.16*c.latVel+c.next*9-c.yawRate*.24)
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
   save('grid',{result,trace,errors,seats})
   console.log('grid',result.laps,result.finished,result.hits,result.rescues,result.rank,seats,errors)
   assert(result.laps===3&&seats===6&&!errors.length)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
