const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path')
const url=process.env.DUO_URL+'?fleet=pilot&quality=mobile'
const file=x=>path.join(__dirname,x)
const tap=(p,id)=>p.locator('#'+id).tap()
const shot=(p,id)=>p.screenshot({path:file(id+'.jpg'),quality:95})
const keys=['huobao','mika','shanshan','gulu','shidun','paopao']
const info={errors:[],runs:[]}
async function choose(p,id){
 await p.locator('.racer').nth(id).tap()
 await p.waitForFunction(i=>document.querySelector('#stage').dataset.driver===String(i),id)
 const card=await p.locator('.racer img').nth(id).evaluate(i=>[i.naturalWidth,i.getAttribute('src')])
 return {card,driver:await p.locator('#driverName').innerText(),src:await p.locator('#stage').getAttribute('data-source')}
}
async function open(b){
 const p=await b.newPage({viewport:{width:393,height:852},deviceScaleFactor:1.5,hasTouch:true,isMobile:true})
 p.on('pageerror',e=>info.errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'&&m.text().includes('WebGL'))info.errors.push(m.text().slice(0,450))})
 p.setDefaultTimeout(24000)
 await p.goto(url)
 return p
}
async function measure(p,canvas,ms){
 return p.evaluate(async([id,span])=>{
  const el=document.querySelector('#'+id),gl=el.getContext('webgl2'),dbg=gl.getExtension('WEBGL_debug_renderer_info')
  const start=performance.now(),times=[];let last=start
  await new Promise(ok=>requestAnimationFrame(function sample(t){
    if(t>last)times.push(t-last)
    last=t
    if(t-start<span)requestAnimationFrame(sample);else ok()
  }))
  times.sort((a,b)=>a-b)
  return {...el.dataset,gpu:dbg&&gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL),buffer:[el.width,el.height],ms:last-start,frames:times.length,fps:+(times.length*1000/(last-start)).toFixed(2),p95ms:times[Math.floor(times.length*.95)]}
 },[canvas,ms])
}
async function race(b,id){
 const p=await open(b),key=keys[id],run={key}
 info.runs.push(run)
 if(id===4){
   info.cards=[]
   for(let j=0;j<6;j++){
     const c=await choose(p,j)
     assert(c.src==='pilot'&&c.card[0]>0)
     info.cards.push(c)
   }
 }
 const c=await choose(p,id)
 assert.equal(c.src,'pilot');assert.equal(c.card[0],288)
 await p.waitForTimeout(860)
 await shot(p,key+'_home')
 run.stage=await measure(p,'stage',1700)
 const cd=await p.context().newCDPSession(p)
 const drag=(type,x)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:301,id:1}]:[]})
 await drag('touchStart',350)
 for(let x=326;x>96;x-=29)await drag('touchMove',x)
 await drag('touchEnd')
 await p.waitForTimeout(480)
 run.angle=Number(await p.locator('#stage').getAttribute('data-angle'))
 assert(Math.abs(run.angle)>.27)
 await p.reload()
 await p.waitForSelector('#stage[data-driver="'+id+'"]')
 await tap(p,'enter')
 await p.waitForSelector('#world[data-lineup="111111"]',{state:'attached'})
 const roster=await p.locator('#world').evaluate(c=>({...c.dataset}))
 assert(keys.slice(1).every(k=>roster[k]==='pilot')&&roster.fleet==='pilot')
 await shot(p,key+'_garage')
 await p.route('**/fixture.mjs',r=>r.fulfill({path:file('../arcade/driver.mjs'),contentType:'text/javascript'}))
 await p.evaluate(async()=>{
   const {RaceSimulation}=await import('./race.js'),{touchSteer}=await import('./touch-steer.js')
   const {trial}=await import('./fixture.mjs'),step=RaceSimulation.prototype.step
   window.replay=trial(9,touchSteer)
   window.fast=false
   RaceSimulation.prototype.step=function(dt,input){
     if(this.busy||this.phase!=='running')return step.call(this,dt,input)
     window.car=this.player
     this.busy=true
     for(let j=0;j<(window.fast?45:1)&&this.phase==='running';j++)replay.step(this,cmd=>step.call(this,1/60,cmd))
     this.busy=false
   }
 })
 await tap(p,'start')
 await p.waitForFunction(()=>window.car?.vel>10)
 run.at=await p.evaluate(()=>[car.id,car.vel,car.s])
 assert.equal(run.at[0],id)
 await shot(p,key+'_chase')
 run.grid=await measure(p,'world',4100)
 console.log(key,'fps',run.stage.fps,run.grid.fps,run.grid.gpu)
 await p.evaluate(()=>window.fast=true)
 await p.waitForSelector('#results .me',{timeout:120000})
 run.laps=await p.evaluate(()=>replay.laps)
 assert.equal(run.laps.length,3)
 await shot(p,key+'_finish')
 console.log(key,run.laps)
 await p.close()
}
async function online(b){
 const pages=[await open(b),await open(b)],records=[[],[]]
 for(const [j,p] of pages.entries()){
  p.on('websocket',ws=>ws.on('framereceived',ev=>{
    const d=JSON.parse(ev.payload)
    if(d.type==='snapshot'&&d.phase==='running')records[j].push([d.elapsed,d.cars.filter(c=>c.player).map(c=>[c.id,c.vel,c.s])])
  }))
  await choose(p,4+j);await tap(p,'online')
 }
 const [a,bob]=pages
 await tap(a,'createRoom')
 await a.waitForFunction(()=>document.querySelector('#roomCode').value.length===5)
 await bob.fill('#roomCode',await a.locator('#roomCode').inputValue())
 await tap(bob,'joinRoom')
 await a.waitForSelector('#roomPeople .result:nth-child(2)')
 await tap(a,'launchRoom')
 for(const p of pages){
   await p.waitForSelector('#raceUI')
   assert(await p.locator('#world[data-shidun="pilot"][data-paopao="pilot"]').count())
   await p.keyboard.down('w')
 }
 await Promise.all(pages.map(p=>p.waitForFunction(()=>+document.querySelector('#speed').textContent>30)))
 const common=records[0].filter(([t,c])=>c.length===2&&c.every(([id,v])=>id>=4&&v>1)&&records[1].some(x=>x[0]===t&&JSON.stringify(x[1])===JSON.stringify(c)))
 assert(common.length)
 info.snapshots=common
 console.log('PASS shared',common.length,common.at(-1))
 await shot(a,'room')
}
async function fallback(b){
 const p=await b.newPage({hasTouch:true})
 await p.route('**/pilot/{shidun,paopao}_kart0.glb',r=>r.abort())
 await p.goto(url)
 for(const i of [4,5])assert.equal((await choose(p,i)).src,'v21')
 await tap(p,'enter')
 await p.waitForSelector('#world[data-lineup="111111"]',{state:'attached'})
 const d=await p.locator('#world').evaluate(c=>({...c.dataset}))
 assert(!d.shidun&&!d.paopao&&d.gulu==='pilot'&&d.fleet==='pilot')
 info.fallback=d
 console.log('PASS independent V2.1 fallback')
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 const task=process.argv[2]||'race'
 try{
   if(task==='home'){
     const p=await open(b)
     await choose(p,4);await p.waitForTimeout(1100)
     await shot(p,'shidun_home')
     info.stage=await measure(p,'stage',2000)
   }else if(task==='online')await online(b)
   else if(task==='fallback')await fallback(b)
   else for(const id of [4,5])await race(b,id)
   assert.deepEqual(info.errors,[])
   info.pass=true
 }finally{fs.writeFileSync(file(task+'.json'),JSON.stringify(info,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
