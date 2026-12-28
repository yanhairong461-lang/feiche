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
 assert.equal(await p.locator('#pedalMode').count(),0)
 // Capture after each original step without injecting controls or touching game state.
 await p.evaluate(async()=>{
   const {RaceSimulation}=await import('./race.js')
   const fn=RaceSimulation.prototype.step
   window.trace=[]
   RaceSimulation.prototype.step=function(...args){
     const result=fn.apply(this,args),c=this.player
     window.run={...c,time:this.elapsed,status:this.phase}
     if(this.phase==='running'&&(!trace.length||this.elapsed-trace.at(-1).t>=.1)){
       trace.push({t:this.elapsed,s:c.s,lat:c.lat,speed:c.vel,slip:c.slip,yaw:c.yaw,course:c.course,
         wheel:c.frontAngle,phase:c.phase,energy:c.energy,boost:c.boost,hits:c.hits})
     }
     return result
   }
 })
 const shot=name=>p.screenshot({path:path.join(__dirname,name+'.jpg'),quality:92})
 const at=s=>p.waitForFunction(s=>window.run?.s>=s,s,{timeout:45000})
 const read=()=>p.evaluate(()=>window.run)
 return {p,shot,at,read,errors}
}
async function grid(b){
 const {p,shot,at,read,errors}=await open(b,'&bench=1')
 await p.locator('output').evaluate(el=>el.style.visibility='hidden')
 await p.locator('#start').tap()
 await p.waitForFunction(()=>window.run?.time>1.8)
 const idle=await read()
 assert.equal(idle.vel,0);assert.equal(idle.energy,0)
 await p.keyboard.down('w')
 await at(134)
 await p.keyboard.down('Shift');await p.keyboard.down('d')
 await at(151);await p.keyboard.up('d')
 await at(172);await shot('grid-drift')
 await at(207);await p.keyboard.up('Shift')
 await at(225)
 const charged=await read()
 console.log('grid',charged.energy,charged.hits,errors)
 if(charged.energy===1){
   await p.keyboard.press('b')
   await p.waitForFunction(()=>run.boost>0)
   await shot('grid-nitro')
 }
 await p.waitForSelector('#results .result',{timeout:195000})
 await p.keyboard.up('w')
 await shot('finish')
 const report=await p.evaluate(()=>({lap:lap.textContent,player:document.querySelector('.result.me').textContent,
  count:document.querySelectorAll('.result').length,finished:run.finished,boosts:run.boosts,
  distanceBeforeFinish:trace.at(-1).s,quality:world.dataset.quality,
  gpu:(gl=>gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL))(world.getContext('webgl2')),
  fps:JSON.parse(document.querySelector('output').dataset.reading)}))
 assert.equal(report.lap,'3/3');assert.equal(report.count,6);assert.match(report.player,/火宝/)
 assert.deepEqual(errors,[])
 save('grid',{...report,errors})
 console.log('PASS grid',report)
 await p.locator('#restart').tap()
 await p.waitForFunction(()=>run.status==='countdown')
 assert.equal((await read()).energy,0)
 await p.close()
}
module.exports={open,save,root}
if(require.main===module)(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{await grid(b)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
