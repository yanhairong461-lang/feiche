const fs=require('fs'),assert=require('node:assert/strict'),{chromium}=require('playwright-core')
const name=process.argv[2]||'after'
require('./local.cjs')(async base=>{
 const b=await chromium.launch({channel:'chrome'})
 const p=await b.newPage({viewport:{width:396,height:704},deviceScaleFactor:2,hasTouch:true,isMobile:true})
 const runs=[],err=[]
 p.on('pageerror',e=>{err.push(e.message);console.error(e)})
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(-240))})
 try{
 await p.addInitScript(()=>{
  window.events=[]
  const now=()=>performance.now(),log=(name,t=now(),file='')=>events.push([name,t,now(),file])
  window.stamp=log
  performance.setResourceTimingBufferSize(2000)
  for(const key of ['texImage2D','texSubImage2D','texStorage2D','compileShader','linkProgram','getProgramParameter','finish']){
   const gl=WebGL2RenderingContext.prototype,prior=gl[key]
   gl[key]=function(...args){const t=now(),v=prior.apply(this,args);if(this.canvas.id==='world')log(key,t);return v}
  }
  const bitmap=window.createImageBitmap
  window.createImageBitmap=async(...a)=>{const t=now(),v=await bitmap(...a);log('bitmap',t);return v}
  for(const key of ['enter','start']){
   document.addEventListener('click',e=>{if(e.target.closest('#'+key)){
     log(key)
     requestAnimationFrame(()=>requestAnimationFrame(()=>log(key+'Paint')))
   }},true)
  }
 })
 for(const mode of ['cold','same','warm']){
  if(mode!=='same'){
   await p.goto(base+'/?fleet=pilot&quality=mobile&coast=v6')
   await p.waitForSelector('#stage[data-driver="0"]')
   await p.evaluate(async()=>{
    const T=await import('three'),{GLTFLoader}=await import('./vendor/three/loaders/GLTFLoader.js')
    const parse=GLTFLoader.prototype.parse
    GLTFLoader.prototype.parse=function(a,b,done,fail){
     const t=performance.now()
     return parse.call(this,a,b,(...rest)=>{stamp('parse',t,a.byteLength);done(...rest)},fail)
    }
    const end=T.Scene.prototype.onAfterRender
    T.Scene.prototype.onAfterRender=function(r,s,c,...args){
     end?.call(this,r,s,c,...args)
     if(c.far===425&&c.isPerspectiveCamera){
      window.mem={...r.info.memory,programs:r.info.programs.length}
      if(window.shot===true){window.shot=r.domElement.toDataURL('image/webp',.89)}
      if(!window.firstPaint){stamp('draw');window.firstPaint=true;requestAnimationFrame(()=>stamp('frame'))}
     }
    }
   })
  }
  await p.waitForTimeout(650)
  await p.evaluate(()=>{window.firstPaint=false;if(document.getElementById('world').dataset.renderer){window.events=[];performance.clearResourceTimings()}})
  await p.locator('#enter').tap()
  await p.waitForFunction(()=>document.querySelector('#world').dataset.lineup==='111111'&&!document.querySelector('#start').disabled)
  await p.evaluate(()=>stamp('enabled'))
  await p.locator('#start').tap()
  await p.keyboard.down('w')
  await p.waitForFunction(()=>+document.querySelector('#speed').textContent>0)
  await p.keyboard.up('w')
  const data=await p.evaluate(()=>{
   stamp('drive')
   const t=events.find(x=>x[0]==='enter')[1],summary={}
   for(const [k,a,b] of events){
    const m=summary[k]??={from:Math.round(a-t),to:0,calls:0,total:0}
    m.from=Math.min(m.from,Math.round(a-t));m.to=Math.round(b-t);m.calls++;m.total+=b-a
   }
   const files=performance.getEntriesByType('resource').filter(r=>r.name.startsWith(location.origin)).map(r=>[r.name.slice(location.origin.length),Math.round(r.startTime-t),Math.round(r.responseEnd-t),r.transferSize,r.encodedBodySize])
   return {summary,files,mem,marks:performance.getEntriesByType('mark').filter(x=>x.startTime>=t).map(x=>[x.name,Math.round(x.startTime-t)]),dataset:{...document.querySelector('#world').dataset},parse:events.filter(e=>e[0]==='parse').map(e=>[e[3],Math.round(e[1]-t),Math.round(e[2]-t)])}
  })
  runs.push({mode,...data})
  console.log(mode,JSON.stringify(Object.fromEntries(Object.entries(data.summary).map(([k,v])=>[k,[v.from,v.to,Math.round(v.total)]]))),data.mem)
  await p.locator('#pause').tap();await p.locator('#back').tap()
  fs.writeFileSync(__dirname+'/'+name+'.json',JSON.stringify(runs,null,2))
 }
 if(name==='before'){
  await p.locator('#enter').tap()
  await p.waitForTimeout(1250)
  const shot=await p.evaluate(()=>new Promise(ok=>{window.shot=true;requestAnimationFrame(()=>requestAnimationFrame(()=>ok(window.shot)))}))
  assert(shot.startsWith('data:image/webp'))
  fs.writeFileSync(__dirname+'/windmill.webp',Buffer.from(shot.split(',')[1],'base64'))
 }
 assert.deepEqual(err,[])
 }finally{await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
