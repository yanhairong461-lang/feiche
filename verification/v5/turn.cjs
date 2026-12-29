const {open}=require('../v3/touch.cjs')
const fs=require('fs'),path=require('path')
const save=(n,o)=>fs.writeFileSync(path.join(__dirname,n+'.json'),JSON.stringify(o,null,2))
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
async function run(b,goal){
 const {p,read,errors}=await open(b,'&quality=mobile')
 const shot=n=>p.screenshot({path:path.join(__dirname,n+'.jpg'),quality:94})
 const tap=id=>p.locator('#'+id).tap()
 await p.locator('[data-kind=solo]').tap()
 await tap('start')
 const box=await p.locator('#steer').boundingBox(),dr=await p.locator('#drift').boundingBox()
 const pad=await p.context().newCDPSession(p)
 const send=(type,...touchPoints)=>pad.send('Input.dispatchTouchEvent',{type,touchPoints})
 const stick=v=>({id:1,x:box.x+box.width*(.5-.38*Math.max(-1,Math.min(1,v*.945+Math.sign(v)*.055))),y:box.y+box.height/2})
 const drift={id:2,x:dr.x+dr.width/2,y:dr.y+dr.height/2}
 await tap('throttle')
 await p.waitForFunction(()=>window.run?.time>.05)
 await send('touchStart',stick(0))
 let off=false,on=false,hold=false,shotTaken=false,hud
 const end=Date.now()+35000
 for(;;){
   const c=await read()
   if(c.s>=205||c.excursion||Date.now()>end)break
   if((!off&&c.vel>=goal)||(off&&!on&&c.s>=126)){
     await send('touchEnd');await tap('throttle');await send('touchStart',stick(0))
     if(off)on=true
     off=true
   }
   const d=c.s>=135&&c.s<183
   const steer=d?(c.s<153?-.92:9*c.next-.16*c.lat-.15*c.latVel-.25*c.yawRate):11*c.next-.16*c.lat-.16*c.latVel-.15*c.yawRate
   if(d!==hold){
     hold=d
     if(hold)await send('touchStart',stick(steer),drift)
     else{await send('touchEnd');await send('touchStart',stick(steer))}
   }
   await send('touchMove',stick(steer),...(d?[drift]:[]))
   if(c.s>=158&&!shotTaken){
     shotTaken=true
     hud=await p.evaluate(()=>[Number(document.querySelector('#speed').textContent),Math.round(run.vel*3.6)])
     await shot('turn-'+goal)
   }
   await p.waitForTimeout(15)
 }
 const rows=await p.evaluate(()=>trace)
 const a=rows.filter(c=>c.pressed),first=a[0],exit=a.at(-1),last=rows.at(-1)
 const peak=Math.max(...a.map(c=>Math.abs(c.slip)))*180/Math.PI
 const report={goal,hud,peak,first,exit,last,errors,rows}
 save('turn-'+goal,report)
 console.log(goal,hud,...[first?.v,peak,exit?.v,last.s,last.lat,last.hits,last.energy,last.off].map(x=>x?.toFixed(3)),errors)
 assert(!errors.length&&a.some(c=>c.gas&&c.steer)&&hud[0]===hud[1]&&last.s>=204)
 await p.close()
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{for(const v of [32])await run(browser,v)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
