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
module.exports={open,save}
