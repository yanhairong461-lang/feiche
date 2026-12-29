const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true})
 const log={errors:[],changes:[]}
 p.on('pageerror',e=>log.errors.push(e.message))
 await p.addInitScript(()=>{
   const gpu=WebGL2RenderingContext.prototype
   const x=window.stageStats={draws:0,textures:0,buffers:0,changes:[]}
   for(const [name,k,v] of [['drawElements','draws',1],['createTexture','textures',1],['deleteTexture','textures',-1],['createBuffer','buffers',1],['deleteBuffer','buffers',-1]]){
     const call=gpu[name]
     gpu[name]=function(...args){if(this.canvas?.id==='stage'&&(v===1||args[0]))x[k]+=v;return call.apply(this,args)}
   }
   document.addEventListener('visibilitychange',()=>x.changes.push([document.visibilityState,x.draws]))
 })
 const state=()=>p.evaluate(()=>window.stageStats)
 const wait=i=>p.waitForFunction(i=>document.querySelector('#stage').dataset.driver===String(i),i)
 await p.goto('http://127.0.0.1:8021/?fleet=pilot&quality=mobile')
 await wait(0)
 await p.waitForTimeout(800);log.start=await state()
 await p.evaluate(()=>{window.stageGL=document.querySelector('#stage').getContext('webgl2')})
 const cd=await p.context().newCDPSession(p)
 await cd.send('Page.setWebLifecycleState',{state:'frozen'})
 await p.waitForTimeout(470)
 await cd.send('Page.setWebLifecycleState',{state:'active'})
 await p.waitForTimeout(560)
 log.resume=await state()
 assert(log.resume.draws>log.start.draws)
 // Headless Chrome may keep visibilityState visible during a lifecycle probe.
 // Also exercise the event handler explicitly and label this synthetic test.
 await p.evaluate(()=>{
   Object.defineProperty(document,'hidden',{configurable:true,get:()=>true})
   document.dispatchEvent(new Event('visibilitychange'))
 })
 const stopped=await state()
 await p.waitForTimeout(450)
 log.syntheticHiddenDraws=(await state()).draws-stopped.draws
 assert.equal(log.syntheticHiddenDraws,0)
 await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))})
 await p.waitForTimeout(460)
 assert((await state()).draws>stopped.draws)
 for(const i of [1,2,3,4,5,0]){
   await p.locator('.racer').nth(i).tap();await wait(i);await p.waitForTimeout(600);log.changes.push(await state())
 }
 await p.locator('#enter').tap()
 await p.waitForSelector('#world[data-lineup]')
 log.lost=await p.evaluate(()=>stageGL.isContextLost())
 assert(log.lost)
 log.released=await state();await p.waitForTimeout(430)
 assert.equal(log.released.draws,(await state()).draws)
 await p.locator('#previous').tap();await wait(0)
 await p.waitForTimeout(800);log.back=await state()
 assert(log.back.draws>log.released.draws)
 assert.deepEqual(log.errors,[])
 console.log(log.start,log.resume,log.released,log.back)
 fs.writeFileSync(path.join(__dirname,'lifecycle.json'),JSON.stringify(log,null,2))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
