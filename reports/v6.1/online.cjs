const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path')
const url=process.env.DUO_URL+'?fleet=pilot&quality=mobile&coast=v6'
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
   assert(await p.locator('#world[data-coast="v6"][data-shidun="pilot"][data-paopao="pilot"]').count())
   await p.keyboard.down('w')
 }
 await Promise.all(pages.map(p=>p.waitForFunction(()=>+document.querySelector('#speed').textContent>30)))
 const common=records[0].filter(([t,c])=>c.length===2&&c.every(([id,v])=>id>=4&&v>1)&&records[1].some(x=>x[0]===t&&JSON.stringify(x[1])===JSON.stringify(c)))
 assert(common.length)
 info.snapshots=common
 console.log('PASS shared',common.length,common.at(-1))
 await shot(a,'room')
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
   await online(b)
   assert.deepEqual(info.errors,[])
   fs.writeFileSync(file('camera-presets/online.json'),JSON.stringify(info,null,2))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
