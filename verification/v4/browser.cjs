const {chromium}=require('playwright-core'),assert=require('assert/strict'),fs=require('fs'),path=require('path')
const root='http://127.0.0.1:8021/?fleet=pilot&quality=mobile'
const file=name=>path.join(__dirname,name)
const log={errors:[],snapshots:0}
const tap=(p,id)=>p.locator('#'+id).tap()
const shot=(p,n)=>p.screenshot({path:file(n+'.jpg'),quality:92})
async function page(browser,i=0){
 const p=await browser.newPage({viewport:{width:375,height:667},isMobile:true,hasTouch:true,deviceScaleFactor:1.5})
 p.on('pageerror',e=>log.errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')log.errors.push(m.text().slice(-180))})
 await p.goto(root)
 await p.waitForSelector('#stage[data-driver="0"]')
 if(i){await p.locator('.racer').nth(i).tap();await p.waitForSelector('#stage[data-driver="'+i+'"]')}
 return p
}
const mode=(p,id)=>p.locator('#'+id+' [data-assist][aria-pressed=true]').getAttribute('data-assist')
const pick=(p,id,m)=>p.locator('#'+id+' [data-assist='+m+']').tap()
async function offline(p){
 await tap(p,'enter')
 await p.waitForSelector('#world[data-lineup="111111"]',{state:'attached'})
 assert.equal(await mode(p,'coursePanel'),'standard')
 await shot(p,'settings')
 await pick(p,'coursePanel','easy')
 await p.reload()
 await p.waitForSelector('#stage[data-driver="0"]')
 await tap(p,'enter')
 await p.waitForSelector('#world[data-lineup="111111"]',{state:'attached'})
 assert.equal(await mode(p,'coursePanel'),'easy')
 await p.evaluate(async()=>{
   const {RaceSimulation}=await import('./race.js')
   const original=RaceSimulation.prototype.step
   window.inputs=[]
   RaceSimulation.prototype.step=function(...args){
     const r=original.apply(this,args),c=this.player
     window.current={s:c.s,phase:this.phase,mode:this.assistMode,vel:c.vel,slip:c.slip,gas:c.throttle,energy:c.energy,hits:c.hits}
     if(this.phase==='running')inputs.push({...current,...args[1]})
     return r
   }
 })
 await p.locator('[data-kind=solo]').tap()
 await tap(p,'start')
 await p.waitForFunction(()=>window.current?.phase==='running')
 assert.equal(await p.evaluate(()=>current.mode),'easy')
 await tap(p,'throttle')
 await p.waitForFunction(()=>current.vel>=17)
 const cdp=await p.context().newCDPSession(p)
 const pts=await Promise.all(['steer','drift','boost'].map(async(id,i)=>{
   const r=await p.locator('#'+id).boundingBox()
   return {id:i+1,x:r.x+r.width*(i===0?.27:.5),y:r.y+r.height*.5}
 }))
 const event=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 await event('touchStart',pts.slice(0,2))
 await p.waitForFunction(()=>inputs.some(f=>f.drift&&f.throttle>0&&Math.abs(f.steer)>.2&&Math.abs(f.slip)>.13),null,{timeout:2500})
 await shot(p,'thumbs')
 await event('touchStart',pts)
 await p.waitForTimeout(100)
 await event('touchEnd',[])
 await tap(p,'pause')
 await pick(p,'modal','master')
 await shot(p,'pause')
 await tap(p,'resume')
 await p.waitForFunction(()=>current.mode==='master'&&current.gas===0)
 log.session=await p.evaluate(()=>({mode:current.mode,peak:Math.max(...inputs.map(f=>Math.abs(f.slip)*180/Math.PI)),two:inputs.filter(f=>f.drift&&f.throttle&&f.steer).length,emptyBoost:inputs.some(f=>f.boost&&!f.energy),gas:current.gas,hits:current.hits,cleanPeak:Math.max(...inputs.filter(f=>!f.hits).map(f=>Math.abs(f.slip)*180/Math.PI))}))
 assert(log.session.two>0&&log.session.emptyBoost)
 await tap(p,'pause');await tap(p,'back')
 await p.waitForSelector('#stage[data-driver="0"]')
}
async function online(a,b){
 const states=[new Map(),new Map()],rules=[]
 for(const [i,p] of [a,b].entries()){
   p.on('websocket',ws=>ws.on('framereceived',e=>{
     const msg=JSON.parse(e.payload)
     if(msg.type==='start')rules[i]=msg.assistMode
     if(msg.type==='snapshot'&&msg.phase==='running')states[i].set(msg.elapsed,msg.cars)
   }))
   await tap(p,'online')
 }
 await tap(a,'createRoom')
 await a.waitForFunction(()=>document.querySelector('#roomCode').value.length===5)
 await b.fill('#roomCode',await a.locator('#roomCode').inputValue())
 await tap(b,'joinRoom');await a.waitForSelector('#roomPeople .result:nth-child(2)')
 await tap(a,'launchRoom')
 for(const p of [a,b]){await p.waitForSelector('#raceUI');await tap(p,'throttle')}
 await Promise.all([a,b].map(p=>p.waitForFunction(()=>+document.querySelector('#speed').textContent>50)))
 await a.keyboard.down('a');await a.keyboard.down('Shift')
 await a.waitForTimeout(590)
 await a.keyboard.up('a');await a.keyboard.up('Shift')
 await tap(a,'pause')
 assert.equal(await mode(a,'modal'),'standard')
 assert.equal(await a.locator('#modal [data-assist]:disabled').count(),3)
 await shot(a,'room')
 assert.deepEqual(rules,['standard','standard'])
 for(const [key,row] of states[0]){
   if(!states[1].has(key))continue
   assert.deepEqual(row,states[1].get(key));log.snapshots++
   const car=row.find(c=>c.id===0)
   if(car.drift)log.drift=true
 }
 log.rules=rules
 assert(log.snapshots>4&&log.drift)
 await tap(a,'back');await a.waitForSelector('#stage[data-driver="0"]');await tap(a,'enter')
 assert.equal(await mode(a,'coursePanel'),'master')
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
   const a=await page(b)
   await offline(a)
   if(process.argv[2]!=='touch')await online(a,await page(b,1))
   assert(!log.errors.length)
   fs.writeFileSync(file(process.argv[2]==='touch'?'contact.json':'browser.json'),JSON.stringify(log,null,2))
 }finally{console.log(log);await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
