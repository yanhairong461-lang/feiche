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
 await p.locator('.racer').first().tap()
 await p.locator('#enter').tap()
 await p.waitForSelector('#world[data-lineup]',{state:'attached'})
 assert.equal(await p.locator('#world').getAttribute('data-huobao'),'pilot')
 assert.equal(await p.locator('#world').getAttribute('data-lineup'),'111111')
 assert.equal(await p.locator('#coursePanel .gasMode').getAttribute('aria-pressed'),'true')
 // Capture after each original step without injecting controls or touching game state.
 await p.evaluate(async()=>{
   const {RaceSimulation}=await import('./race.js')
   const fn=RaceSimulation.prototype.step
   window.trace=[]
   RaceSimulation.prototype.step=function(...args){
     const result=fn.apply(this,args),c=this.player
     if(window.run?.time>this.elapsed)trace.length=0
     window.run={...c,time:this.elapsed,status:this.phase,next:this.track.at(c.s+7).curve,rank:this.rank()}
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
async function main(b,mode){
 const {p,shot,read,at,errors}=await open(b)
 const tap=id=>p.locator('#'+id).tap()
 const wait=ms=>p.waitForTimeout(ms)
 const session=await p.context().newCDPSession(p)
 const down=(...touchPoints)=>session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints})
 const drag=(...touchPoints)=>session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints})
 const up=()=>session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await p.locator('[data-kind=solo]').tap()
 await tap('start')
 const box=await p.locator('#steer').boundingBox(),dr=await p.locator('#drift').boundingBox()
 const stick=v=>({id:1,x:box.x+box.width*(.5-.38*Math.max(-1,Math.min(1,v))),y:box.y+box.height/2})
 const drift={id:2,x:dr.x+dr.width/2,y:dr.y+dr.height/2}
 const button=mode==='button',lift=mode==='lift',coast=mode==='low'?80:mode==='mid'?95:0
 const turn=lift?125:mode==='fast'?129:135
 await tap('throttle')
 if(button){
   await down(drift)
   await at(18)
   await shot(mode)
   const c=await read()
   assert(!c.energy&&!c.steer&&!c.frontAngle&&Math.abs(c.slip)<.01)
   await up()
 }else{
   await down(stick(0))
   let released=false,resumed=false
   await p.waitForFunction(()=>window.run?.time>.1)
   const end=Date.now()+18000
   for(;;){
     const c=await read()
     if(c.s>=turn)break
     if(Date.now()>end)throw Error('approach timeout')
     if(coast&&((c.s>coast&&!released)||(c.s>122&&!resumed))){
       await up();await tap('throttle');await down(stick(0))
       if(!released)released=true;else resumed=true
     }
     await drag(stick(-c.lat*.155-c.latVel*.155+c.next*9-c.yawRate*.24))
     await wait(18)
   }
   if(turn<135){await drag(stick(-1));await at(135)}
   if(lift){
     const g=await p.locator('#throttle').boundingBox()
     await down(stick(-1),{id:2,x:g.x+g.width/2,y:g.y+g.height/2})
     await drag(stick(-1),drift)
   }else{await drag(stick(-1));await down(stick(-1),drift)}
   const cutoff=lift?145:mode==='low'?154:156
   await at(cutoff)
   await drag(stick(0),drift)
   await at(160)
   await shot(mode)
   await at(lift?167:185);await up()
   if(!lift)await at(205)
 }
 const rows=await p.evaluate(()=>trace)
 const samples=rows.filter(c=>button||c.s>=134.5)
 const peak=Math.max(...samples.map(x=>Math.abs(x.slip)))*180/Math.PI
 const start=samples.find(c=>c.pressed),exit=samples.at(-1)
 const report={mode,peak,start,exit,errors,rows}
 save(mode,report)
 console.log(mode,...[start?.v,peak,exit.v,exit.lat,exit.hits,exit.energy,exit.off].map(x=>x?.toFixed(3)),errors)
 assert(!errors.length&&start?.pressed&&samples.some(c=>c.gas===Number(!lift)&&c.pressed))
 await p.close()
}
module.exports={open,save}
if(require.main===module)(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{for(const mode of process.argv.length>2?process.argv.slice(2):['button','low','mid','fast','lift'])await main(b,mode)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
