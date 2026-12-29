const fs=require('fs'),path=require('path')
const {open}=require('../v3/touch.cjs')
const save=(file,rows)=>fs.writeFileSync(path.join(__dirname,file+'.json'),JSON.stringify(rows,null,2))
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
   const {p,read,errors}=await open(browser)
   const shot=name=>p.screenshot({path:path.join(__dirname,name+'.jpg'),quality:92})
   await p.waitForFunction(()=>document.querySelector('#stage').dataset.driver==='0'||document.querySelector('#home').dataset.page==='course')
   await p.waitForTimeout(500)
   await p.locator('#start').tap()
   await p.waitForFunction(()=>window.run?.time>.3)
   const r=await p.locator('#steer').boundingBox()
   const pad=await p.context().newCDPSession(p)
   const touch=(type,v)=>pad.send('Input.dispatchTouchEvent',{type,touchPoints:[{id:1,x:r.x+r.width*(.5-.38*Math.max(-1,Math.min(1,v))),y:r.y+r.height/2}]})
   await touch('touchStart',0)
   await p.keyboard.down('w')
   let sliding=false,shotTaken=false
   let braking=false,restart=false,gas=true,last=0,old=0
   let sample=0
   const end=Date.now()+245000
   while(Date.now()<end){
     const c=await read()
     if(c.status==='finished')break
     if(c.time>sample){sample+=20;console.log(c.time,c.s,c.hits,c.rescues)}
     const hold=c.s>=134&&c.s<174
     if(hold!==sliding){sliding=hold;if(hold)await p.keyboard.down('Shift');else await p.keyboard.up('Shift')}
     if(c.s>153&&hold&&!shotTaken){shotTaken=true;await shot('island')}
     if(c.excursion){restart=true;gas=false;sliding=false;braking=false;await p.keyboard.up("s");await p.keyboard.up("Shift");await p.keyboard.up('w');await p.waitForTimeout(100);continue}
     if(restart){
       await pad.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
       await touch('touchStart',0);restart=false
     }
     const goal=c.s>99&&c.s<180?30:20
     const brake=c.s>178&&c.vel>23
     if(brake!==braking){braking=brake;if(brake)await p.keyboard.down('s');else await p.keyboard.up('s')}
     if(c.laps!==old){old=c.laps;console.log(c.laps,c.time,c.hits,c.rescues)}
     if(gas&&c.vel>goal+1){await p.keyboard.up('w');gas=false}
     if(!gas&&c.vel<goal-1){await p.keyboard.down('w');gas=true}
     if(c.time!==last){
       await touch('touchMove',hold?(c.s<155?-.94:0):-.16*c.lat-.16*c.latVel+c.next*11-c.yawRate*.15)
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
