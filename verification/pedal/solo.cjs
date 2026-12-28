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
     if(this.phase==='running'&&(!trace.length||this.elapsed-trace.at(-1).t>=.1)){
       trace.push({t:this.elapsed,s:c.s,lat:c.lat,speed:c.vel,slip:c.slip,yaw:c.yaw,course:c.course,
         wheel:c.frontAngle,phase:c.phase,energy:c.energy,boost:c.boost,hits:c.hits,gas:c.throttle,rescues:c.rescues,drop:c.drop})
     }
     return result
   }
 })
 const shot=name=>p.screenshot({path:path.join(__dirname,name+'.jpg'),quality:92})
 const at=s=>p.waitForFunction(s=>window.run?.s>=s,s,{timeout:45000})
 const read=()=>p.evaluate(()=>window.run)
 return {p,shot,at,read,errors}
}
async function main(b){
 const {p,shot,read,at,errors}=await open(b)
 const tap=id=>p.locator('#'+id).tap()
 const wait=ms=>p.waitForTimeout(ms)
 const session=await p.context().newCDPSession(p)
 const down=(...touchPoints)=>session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints})
 const drag=(...touchPoints)=>session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints})
 const up=()=>session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 if(!process.argv.includes('--drift'))await shot('mode')
 await p.locator('[data-kind=solo]').tap()
 await tap('start')
 const point=async(name,id=2)=>{
   const r=await p.locator('#'+name).boundingBox()
   return {id,x:r.x+r.width/2,y:r.y+r.height/2}
 }
 const r=await p.locator('#steer').boundingBox()
 const steer=v=>({id:1,x:r.x+r.width*(.5-.38*Math.min(1,Math.max(-1,v))),y:r.y+r.height/2})
 const drift=await point('drift'),gas=await point('throttle'),brake=await point('brake'),boost=await point('boost')
 const status=async()=>p.locator('#throttle').getAttribute('aria-pressed')
 const check=async()=>{
   await wait(180)
   assert.equal(await status(),'false')
   assert.equal((await read()).throttle,0)
 }
 const results={}
 if(!process.argv.includes('--drift')){
 await p.waitForFunction(()=>window.run?.time>.25)
 await check()
 await tap('throttle');await wait(840)
 assert.equal(await status(),'true')
 results.on=await read()
 await tap('throttle');await check()
 const coast=await read();await wait(480)
 results.off=await read()
 assert(results.off.vel<coast.vel)
 await tap('throttle')
 await down(drift,steer(.8));await wait(160)
 await drag(brake,steer(-.8));await wait(140)
 results.brake=await read()
 assert.equal(results.brake.brake,1);assert(results.brake.steer<-.2)
 await up();await check()
 await tap('throttle');await tap('pause');await tap('resume');await check()
 await tap('throttle');await p.evaluate(()=>{window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('focus'))});await check()
 await tap('throttle');await p.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'))});await check()
 await tap('throttle');await down(drift,steer(.6))
 await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await check()
 await tap('pause');await p.locator('#modal .gasMode').tap();await tap('resume')
 await down(gas);await wait(550);results.hold=await read()
 assert.equal(results.hold.throttle,1);await up();await check()
 await tap('pause');await p.locator('#modal .gasMode').tap();await tap('resume')
 await tap('throttle');await tap('pause');await tap('restart')
 await p.waitForFunction(()=>window.run?.time>.12);await check()
 assert.equal((await read()).vel,0)
 console.log('PASS lock, release, brake, slide, cancel, focus, hide, restart, hold')
 await tap('throttle');await at(75);await down(steer(-1))
 await p.waitForFunction(()=>window.run.excursion>0,null,{timeout:9000})
 results.out=await read()
 await shot('runoff')
 await up()
 await p.waitForFunction(()=>window.run.rescues===1)
 await check()
 results.rescue=await read()
 assert.equal(results.rescue.vel,0)
 assert(results.rescue.s<results.out.s)
 save('controls',{results,trace:await p.evaluate(()=>trace),errors})
 console.log('PASS rescue',results.out.s,results.rescue.s,errors)
 await tap('pause');await tap('restart')
 }
 await tap('throttle')
 await down(steer(0))
 const lift=process.argv.includes('--lift')
 let released=false,resumed=false
 let c=await read()
 const now=Date.now()
 while(c.s<135&&Date.now()-now<25000){
   if(lift&&((c.s>108&&!released)||(c.s>124&&!resumed))){
     if(!released)released=true;else resumed=true
     await up();await tap('throttle');await down(steer(0))
   }
   const v=-c.lat*.155-c.latVel*.155+c.next*9-c.yawRate*.24
   await drag(steer(v))
   await wait(25)
   c=await read()
 }
 const entry=c
 console.log('entry',c.s,c.lat,c.vel,c.hits)
 await drag(steer(-1))
 await down(steer(-1),drift)
 await at(143)
 await drag(steer(0),drift)
 await at(167)
 const apex=await read()
 await shot(lift?'lift':'thumbs')
 await at(203)
 const exit=await read()
 await drag(steer(0),boost);await wait(140)
 const jet=await read()
 await up()
 const trace=await p.evaluate(()=>window.trace.filter(c=>c.s>130))
 save(lift?'lift':'drift',{entry,apex,exit,jet,trace,errors})
 console.log('drift',apex.slip,exit.energy,exit.hits,jet.boost,errors)
 assert(apex.throttle===1&&apex.drift&&apex.slip<-.35)
 assert(exit.energy===1&&jet.boost>0&&jet.energy===0&&!errors.length)
 console.log('PASS two thumbs')
}
module.exports={open,save}
if(require.main===module)(async()=>{const b=await chromium.launch({channel:'chrome'})
 try{await main(b)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
