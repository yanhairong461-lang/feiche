const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict')
require('../v6.2/local.cjs')(async base=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const errors=[],data=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(process.env.HUD_URL||base+'/?fleet=pilot&quality=mobile&coast=v6')
 await p.waitForSelector('#stage[data-source=pilot]')
 await p.tap('#enter');await p.tap('#start')
 await p.waitForSelector('#raceUI:not(.hidden)',{timeout:90000})
 await p.waitForFunction(()=>document.querySelector('island-loading').hidden)
 await p.evaluate(async()=>{
   const {RaceSimulation}=await import('./race.js')
   const orig=RaceSimulation.prototype.step
   RaceSimulation.prototype.step=function(dt,cmd){
    window.sim=this
    return orig.call(this,dt,cmd)
   }
 })
 await p.waitForFunction(()=>window.sim?.phase==='running')
 await p.evaluate(()=>{const step=sim.step.bind(sim);sim.step=(...args)=>window.holdHUD?undefined:step(...args);window.holdHUD=true})
 assert.equal(await p.getAttribute('#world','data-lineup'),'111111')
 await p.screenshot({path:__dirname+'/entry.jpg',quality:91})
 const old=require('child_process').execFileSync('git',['show','a05da61:web/dist/race-ui.css'],{encoding:'utf8'})
 const current=await p.evaluate(async()=>await (await fetch('./race-ui.css')).text())
 assert.equal(current.replaceAll('\r',''),fs.readFileSync(__dirname+'/../../web/dist/race-ui.css','utf8').replaceAll('\r',''))

 await p.evaluate(()=>{
   const link=document.querySelector('link[href="race-ui.css"]')
   const mock=document.createElement('style')
   mock.id='mock'
   link.replaceWith(mock)
 })
 const pad=await p.context().newCDPSession(p)
 const send=(type,...touchPoints)=>pad.send('Input.dispatchTouchEvent',{type,touchPoints})
 const errorsFound=[]
 for(const [width,height,bottom,top] of [[320,568,0,0],[375,667,0,0],[390,844,34,47],[430,932,34,59],[390,704,34,47],[390,633,0,0],[320,470,0,0],[375,521,34,44],[390,844,0,0]]){
  await p.setViewportSize({width,height})
  const tag=width+'x'+height+'-'+bottom
  const pair={}
  for(const mode of ['before','after']){
   await p.evaluate(([bottom,top,css])=>{
    document.querySelector('#mock').textContent=css.replaceAll('env(safe-area-inset-bottom)',bottom+'px').replaceAll('env(safe-area-inset-top)',top+'px')
    Object.assign(sim.player,{energy:.62,vel:6/3.6,rpm:1031,gear:1})
   },[bottom,top,mode==='before'?old:current])
   await p.waitForTimeout(180)
   const result=pair[mode]=await p.evaluate(()=>{
    const ids=['#left','#right','#brake','#boost','#throttle','#drift','#audio','.meter','#speed','#gear','.tach','.speedrow small','#drivePair']
    const rects={},miss=[],intersect=[]
    for(const id of ids){
     const e=document.querySelector(id),{x,y,width:w,height:h}=e.getBoundingClientRect()
     rects[id]={x,y,w,h}
     if(!w||!h||x<0||x+w>innerWidth+.1||y<0||y+h>innerHeight+.1)miss.push(id)
     if(id.startsWith('#')&&e.tagName==='BUTTON'){
       for(const u of [.25,.5,.75])for(const v of [.15,.5,.85])if(document.elementFromPoint(x+w*u,y+h*v)?.closest('button')!==e)miss.push(id+' hit')
     }
    }
    for(const id of ids.slice(6,12))for(const btn of [...ids.slice(0,6),'#drivePair']){
     const a=rects[id],b=rects[btn]
     if(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h)intersect.push([id,btn])
    }
    return {rects,miss,intersect,gap:rects['#left'].y-rects['.meter'].y-rects['.meter'].h,label:chargeLabel.textContent}
   })
   if(mode==='after'){
    await p.evaluate(()=>Object.assign(sim.player,{energy:.62,vel:6/3.6,rpm:1031,gear:1}))
   }
   await p.screenshot({path:__dirname+'/'+tag+'-'+mode+'.jpg',quality:92})
   if(mode==='after'&&(result.miss.length||result.intersect.length||result.gap<12))errorsFound.push(tag)
  }
  console.log(tag,pair.before.gap,pair.after.gap,pair.after.miss,pair.after.intersect)
  for(const id of ['#left','#right','#drift','#throttle','#boost','#brake']){
   for(const k of ['w','h','y','x'])if(Math.abs(pair.before.rects[id][k]-pair.after.rects[id][k])>.1)errorsFound.push([tag,id,k])
  }
  await p.evaluate(()=>Object.assign(sim.player,{vel:275/3.6,gear:6,rpm:9100}))
  await p.waitForFunction(()=>document.querySelector('#speed').innerText.length>=3)
  const wide=await p.evaluate(()=>{
    const r=['#speed','.speedrow small','#gear','.tach','#audio','.meter'].map(id=>document.querySelector(id).getBoundingClientRect())
    return r.every((a,i)=>r.slice(i+1).every(b=>a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom))
  })
  if(!wide)errorsFound.push([tag,'three-digit speed'])
  data.push({tag,...pair,wide})
 }
 await p.evaluate(()=>{
   const link=document.createElement('link')
   link.rel='stylesheet'
   link.href='./race-ui.css'
   document.querySelector('#mock').replaceWith(link)
   return new Promise(resolve=>link.onload=resolve)
 })
 const pt=(id,n)=>{const a=data.at(-1).after.rects['#'+id];return {id:n,x:a.x+a.w/2,y:a.y+a.h/2}}
 const active=async s=>p.waitForFunction(s,null,{timeout:3500})
 await p.evaluate(()=>{window.holdHUD=false;Object.assign(sim.player,{vel:17,energy:.5,lat:0})})
 await send('touchStart',pt('left',1),pt('throttle',2))
 await active('document.getElementById("left").classList.contains("active")&&throttle.classList.contains("active")')
 await send('touchMove',pt('left',1),pt('drift',2))
 await active('document.getElementById("left").classList.contains("active")&&drift.classList.contains("active")&&!throttle.classList.contains("active")')
 await send('touchMove',pt('left',1),pt('throttle',2))
 await active('throttle.classList.contains("active")&&!drift.classList.contains("active")')
 await send('touchEnd')
 await p.evaluate(()=>sim.player.energy=.5)
 await p.tap('#boost')
 await active('sim.player.boost>0')
 await p.tap('#brake')
 await active('sim.player.boost===0')
 await send('touchStart',pt('right',1),pt('throttle',2))
 await active('document.getElementById("right").classList.contains("active")&&throttle.classList.contains("active")')
 await send('touchMove',pt('right',1),pt('drift',2))
 await active('document.getElementById("right").classList.contains("active")&&drift.classList.contains("active")')
 await send('touchEnd')
 await active('!drift.classList.contains("active")&&!document.getElementById("right").classList.contains("active")')
 console.log('controls passed, differences',errorsFound.slice(0,4))
 fs.writeFileSync(__dirname+'/layout.json',JSON.stringify({data,errors,errorsFound},null,2))
 assert.deepEqual([...errors,...errorsFound],[])
 }finally{await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
