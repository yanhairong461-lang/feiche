const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs')
const base='http://127.0.0.1:8021/?fleet=pilot'
;(async()=>{
 const {TRACK}=await import('../../web/dist/course.js')
 const browser=await chromium.launch({channel:'chrome',args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})
 const pages=[],errors=[],states=[[],[]],stamps=[[],[]]
 try{
 for(let i=0;i<2;i++){
   const p=await browser.newPage({viewport:{width:396,height:704},deviceScaleFactor:1,isMobile:true,hasTouch:true})
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
   p.on('websocket',ws=>ws.on('framereceived',({payload})=>{
     const d=JSON.parse(payload);if(d.type==='snapshot'){states[i].push(d);stamps[i].push(payload)}
   }))
   await p.goto(base)
   await p.locator('.racer').nth(i).tap()
   await p.locator('#online').tap()
   await p.waitForSelector('#world[data-lineup]',{state:'attached'})
   assert.equal(await p.locator('#world').getAttribute('data-mika'),'pilot')
   pages.push(p)
 }
 const [a,b]=pages
 await a.locator('#createRoom').tap()
 await a.waitForFunction(()=>document.querySelector('#roomCode').value.length===5)
 await b.locator('#roomCode').fill(await a.locator('#roomCode').inputValue())
 await b.locator('#joinRoom').tap()
 await a.locator('#launchRoom').tap()
 async function drive(p,i){
   await p.locator('#steer').waitFor()
   const box=await p.locator('#steer').boundingBox()
   const move=v=>p.mouse.move(box.x+box.width*(.5-.38*Math.max(-1,Math.min(1,v))),box.y+box.height/2)
   await move(0);await p.mouse.down()
   let pulse=-1,prior=-1,shot=false
   const end=Date.now()+330000
   while(Date.now()<end){
     await p.waitForTimeout(18)
     const d=states[i].at(-1)
     if(!d||d.phase==='countdown'||prior===d.elapsed)continue
     prior=d.elapsed
     const c=d.cars.find(x=>x.id===i)
     if(c.finished!=null)break
     if(c.excursion)continue
     if(!i&&c.s>126&&c.s<168){await p.keyboard.down('Shift')}else if(!i)await p.keyboard.up('Shift')
     const turn=TRACK.at(c.s+7).curve
     const target=(Math.abs(turn)>.043?15:18)+i*.5
     const lane=i?-.85:.85
     await move((lane-c.lat)*.133-c.latVel*.13+turn*8.4-c.yawRate*.16)
     if(c.s<3*TRACK.length-2&&d.elapsed>pulse+.43&&(c.vel<target-1&&!c.throttle||c.vel>target+1&&c.throttle)){
       try{await p.locator('#throttle').tap({timeout:10000})}
       catch(error){if(states[i].at(-1).cars.find(x=>x.id===i).finished!=null)break;throw error}
       pulse=d.elapsed
     }
     if(!shot&&d.elapsed>8){shot=true;await p.screenshot({path:__dirname+'/room'+i+'.jpg'})}
   }
   await p.mouse.up()
   await p.waitForSelector('#results .me',{timeout:12000})
   await p.screenshot({path:__dirname+'/finish'+i+'.jpg'})
 }
 const timer=setInterval(()=>console.log(states[0].at(-1)?.cars.filter(c=>c.player).map(c=>[c.id,Math.round(c.s),c.laps,c.hits,c.rescues,c.finished])),30000)
 try{await Promise.all(pages.map(drive))}finally{clearInterval(timer)}
 await a.waitForTimeout(350)
 const n=Math.min(...states.map(x=>x.length))
 const diff=stamps[0].slice(0,n).filter((s,i)=>s!==stamps[1][i]).length
 const finish=states[0].at(-1)
 const report={n,diff,errors,finish,slideFrames:states[0].filter(t=>t.cars.some(x=>x.id===0&&x.slide>.5)).length,trace:states[0].filter((_,j)=>j%15===0).map(d=>d.cars.map(c=>[c.id,c.s,c.lat,c.vel,c.hits,c.energy,c.rescues]))}
 fs.writeFileSync(__dirname+'/rooms.json',JSON.stringify(report))
 console.log(n,diff,errors,finish.phase,finish.cars.map(c=>[c.id,c.laps,c.hits,c.rescues,c.finished]))
 assert(n>1000&&!diff&&!errors.length)
 assert(finish.cars.filter(c=>c.player&&c.laps===3&&c.finished!==null).length===2)
 console.log('PASS two Chrome clients three laps')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
