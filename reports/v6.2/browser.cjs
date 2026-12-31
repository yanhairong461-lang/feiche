const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs')
require('./local.cjs')(async base=>{
 const b=await chromium.launch({channel:'chrome'}),errors=[],report={errors,loads:[],snapshots:[]}
 try{
 const pages=[]
 for(const id of [4,5]){
  const p=await b.newPage({viewport:{width:390,height:712},isMobile:true,hasTouch:true})
  pages.push(p)
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('异常'))console.log(m.text().slice(0,170))})
  await p.addInitScript(()=>{
   const log=console.error
   console.error=(...args)=>{if(String(args[0]).includes('GLTFLoader'))log('glTF stage',performance.timeOrigin,document.visibilityState,window.last?.elapsed);log(...args)}
   const Real=window.WebSocket
   window.state=[]
   window.WebSocket=class extends Real{
    constructor(...args){
     super(...args)
     window.conn=this
     this.addEventListener('message',event=>{
      const m=JSON.parse(event.data)
      if(m.type==='identity'){window.mine=m.peer;window.id=m.racer}
      if(m.type==='room')window.room=m
      if(m.type==='snapshot'){window.last=m;if(m.phase==='running')window.running??=Date.now()}
     })
    }
   }
  })
  await p.goto(base+'/?fleet=pilot&coast=v6&quality=mobile')
  await p.locator('.racer').nth(id).tap()
  await p.waitForSelector('#stage[data-driver="'+id+'"]')
  await p.locator('#online').tap()
 }
 const [a,c]=pages
 await a.locator('#createRoom').tap()
 await a.waitForFunction(()=>window.room)
 await c.locator('#roomCode').fill(await a.locator('#roomCode').inputValue())
 await c.locator('#joinRoom').tap()
 await a.waitForFunction(()=>window.room.players.length===2)
 await a.screenshot({path:__dirname+'/loading-room.jpg'})
 await a.waitForSelector('#launchRoom:enabled')
 await a.screenshot({path:__dirname+'/ready-room.jpg'})
 await a.locator('#launchRoom').tap()
 await Promise.all(pages.map(async p=>{
  await p.waitForSelector('#raceUI')
  await p.keyboard.down('w')
  await p.waitForFunction(()=>window.running&&+document.getElementById('speed').textContent>24)
  await p.keyboard.up('w')
  report.loads.push(await p.evaluate(()=>({driver:id,start:running,at:last.startAt,elapsed:last.elapsed,roster:document.querySelector('#world').dataset.lineup})))
 }))
 report.gap=Math.abs(report.loads[0].start-report.loads[1].start)
 console.log('GO',report.loads,report.gap)
 await c.screenshot({path:__dirname+'/online.jpg'})
 const read=p=>p.evaluate(()=>({peer:mine,id,elapsed:last.elapsed,s:last.cars.find(c=>c.id===id).s,people:room.players.length}))
 const prev=await read(c)
 report.snapshots.push(prev)
 await c.evaluate(()=>{dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))})
 await a.waitForFunction(()=>room.players.some(p=>p.status==='offline'))
 await c.waitForTimeout(3000)
 const now=Date.now()
 await c.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})))
 await c.waitForFunction(t=>last.elapsed>t+2.5,prev.elapsed)
 report.backMs=Date.now()-now
 report.snapshots.push(await read(c))
 console.log('Reloading',await c.evaluate(()=>performance.timeOrigin))
 await c.reload()
 await c.waitForFunction(()=>window.last?.phase==='running')
 report.snapshots.push(await read(c))
 report.loadedAfterRefresh=await c.locator('#world').evaluate(el=>({...el.dataset}))
 console.log('Restored',await c.evaluate(()=>performance.timeOrigin))
 assert(report.snapshots.every(v=>v.peer===prev.peer&&v.id===prev.id&&v.people===2))
 await a.locator('#pause').tap();await a.locator('#back').tap()
 await c.waitForFunction(()=>room.host===mine&&room.players.length===1&&last.cars.filter(c=>c.player).length===1)
 report.migration=true
 await c.locator('#pause').tap();await c.locator('#back').tap()
 await c.waitForSelector('#home[data-page="lobby"]')
 assert.deepEqual(errors,[])
 console.log('PASS',report)
 }finally{fs.writeFileSync(__dirname+'/browser.json',JSON.stringify(report,null,2));await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
