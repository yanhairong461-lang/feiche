const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('path'),fs=require('fs')
const base='http://127.0.0.1:8021/?fleet=pilot'
const target=file=>path.join(__dirname,file)
const log={errors:[],pairs:[],devices:[]}
const shot=(p,name)=>p.screenshot({path:target(name+'.jpg'),quality:95})
const wait=(p,id)=>p.waitForFunction(id=>document.querySelector('#stage').dataset.driver===String(id),id,{timeout:16000})
const tap=(p,id)=>p.locator('#'+id).tap()
async function open(b,quality='',width=432,height=768,dpr=2){
 const p=await b.newPage({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:true,isMobile:true})
 p.on('pageerror',e=>log.errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')log.errors.push(m.text().slice(-400))})
 await p.addInitScript(()=>{
   window.motors=[]
   const orig=OscillatorNode.prototype.start
   OscillatorNode.prototype.start=function(...args){
     if(this.type==='custom'&&args.length){
       const ctx=this.context,analyser=ctx.createAnalyser()
       this.connect(analyser)
       const a={start:args[0],state:ctx.state}
       motors.push(a)
       const sample=()=>{
         if(ctx.currentTime-a.start<.14)return setTimeout(sample,25)
         a.t=ctx.currentTime-a.start
         const samples=new Float32Array(512);analyser.getFloatTimeDomainData(samples)
         a.peak=Math.max(...samples.map(Math.abs));a.rev=this.frequency.value // The oscillator disconnects its entire graph on ended.
       };setTimeout(sample,145)
     }
     return orig.apply(this,args)
   }
 })
 await p.goto(base+quality)
 await wait(p,0)
 return p
}
async function metrics(p){
 return p.evaluate(async()=>{
   const c=document.querySelector('#stage'),gl=c.getContext('webgl2'),debug=gl.getExtension('WEBGL_debug_renderer_info')
   const gpu=debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)
   const samples=[]
   let start=performance.now(),last=start
   await new Promise(done=>requestAnimationFrame(function next(now){
     if(now>last)samples.push(now-last);last=now
     if(now-start<2500)requestAnimationFrame(next);else done()
   }))
   const files=performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.glb'))
   samples.sort((a,b)=>a-b)
   return {gpu,screen:[innerWidth,innerHeight],buffer:[c.width,c.height],sampleFPS:+(samples.length*1000/(last-start)).toFixed(1),
     p95ms:samples[Math.floor(samples.length*.95)],bytes:files.reduce((n,r)=>n+r.encodedBodySize,0),
     assets:files.map(e=>e.name.split('/assets/')[1]),...c.dataset}
 })
}
async function perf(b){
 const p=await open(b)
 await p.waitForTimeout(1500)
 for(let k=0;k<3;k++)log.devices.push(await metrics(p))
 await p.close()
 assert.deepEqual(log.errors,[])
}
async function check(b){
 const p=await open(b)
 const names=['火宝','米卡','闪闪','咕噜','石墩','泡泡']
 assert.equal(await p.locator('.racer').count(),6)
 await p.waitForTimeout(700)
 log.devices.push(await metrics(p))
 for(const [id,name] of names.entries()){
   const before=Date.now()
   await p.locator('.racer').nth(id).tap()
   await wait(p,id)
   const latency=Date.now()-before
   assert.equal(await p.locator('#driverName').textContent(),name)
   assert.equal(await p.locator('.racer.selected').count(),1)
   assert.equal(await p.locator('#stage').getAttribute('data-source'),id<3?'pilot':'v21')
   await p.waitForTimeout(id===0?550:1230)
   await shot(p,'final-'+id)
   log.pairs.push({id,name,car:await p.locator('#vehicleName').innerText(),latency,source:await p.locator('#stage').getAttribute('data-source')})
 }
 log.audio=await p.evaluate(()=>motors)
 assert(new Set(log.audio.map(m=>m.rev)).size===6&&log.audio.every(m=>m.peak>0))
 const cd=await p.context().newCDPSession(p)
 const drag=(type,x)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:305,id:1}]:[]})
 await drag('touchStart',367)
 for(let x=346;x>96;x-=31)await drag('touchMove',x)
 await drag('touchEnd')
 await p.waitForTimeout(590)
 log.angle=Number(await p.locator('#stage').getAttribute('data-angle'))
 assert(log.angle>.33&&log.angle<=.44)
 await shot(p,'rotated')
 await p.reload()
 await wait(p,5);assert.equal(await p.locator('#driverName').innerText(),'泡泡')
 for(const i of [2,0,4,1,5,0])await p.locator('.racer').nth(i).tap()
 await wait(p,0)
 await p.waitForTimeout(500)
 assert.equal(await p.locator('#showroom canvas').count(),1)
 await tap(p,'enter')
 await p.waitForSelector('#world[data-lineup]')
 assert(!await p.locator('#stage').getAttribute('data-driver'))
 await tap(p,'previous');await wait(p,0)
 await p.waitForTimeout(510)
 await p.locator('[aria-label^="选择米卡"]').tap();await wait(p,1)
 await tap(p,'enter')
 await p.locator('[data-kind=solo]').tap();await tap(p,'start')
 await tap(p,'throttle');await p.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>30)
 await shot(p,'mika-race')
 await tap(p,'pause');await tap(p,'back');await wait(p,1)
 await p.close()
 const mobile=await open(b,'&quality=mobile',393,852,3)
 await mobile.waitForTimeout(1100)
 log.devices.push(await metrics(mobile))
 await shot(mobile,'tall')
 await mobile.close()
 const low=await open(b,'&quality=low',375,667,2)
 await low.waitForTimeout(600)
 log.devices.push(await metrics(low))
 for(const i of [1,2,3,4,5,0]){await low.locator('.racer').nth(i).tap();await wait(low,i)}
 await low.close()
 assert.deepEqual(log.errors,[])
}
async function online(b){
 const a=await open(b,'&quality=mobile',375,667,1),p=await open(b,'&quality=mobile',375,667,1)
 const seats=[]
 for(const [j,page] of [a,p].entries()){
   page.on('websocket',ws=>ws.on('framereceived',e=>{
     const d=JSON.parse(e.payload)
     if(d.type==='snapshot'&&d.phase==='running')seats[j]=d.cars.filter(c=>c.player).map(c=>[c.id,c.s,c.vel])
   }))
   await page.locator('.racer').nth(j).tap();await wait(page,j);await tap(page,'online')
 }
 await tap(a,'createRoom')
 await a.waitForFunction(()=>document.querySelector('#roomCode').value.length===5)
 await p.fill('#roomCode',await a.locator('#roomCode').inputValue())
 await tap(p,'joinRoom');await a.waitForSelector('#roomPeople .result:nth-child(2)')
 await tap(a,'launchRoom')
 for(const page of [a,p]){await page.waitForSelector('#raceUI');await tap(page,'throttle')}
 await Promise.all([a,p].map(q=>q.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>28)))
 await shot(a,'room')
 log.seats=seats
 assert(seats.length===2&&seats.every(s=>s.length===2&&s.some(c=>c[0]===0)&&s.some(c=>c[0]===1)&&s.every(c=>c[2]>0)))
 assert.deepEqual(log.errors,[])
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 const mode=process.argv[2]||'check'
 try{if(mode==='online')await online(b);else if(mode==='perf')await perf(b);else await check(b);log.pass=true}
 finally{console.log(log);fs.writeFileSync(target(mode+'.json'),JSON.stringify(log,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
