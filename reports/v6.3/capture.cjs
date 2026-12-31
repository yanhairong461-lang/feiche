const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const [name='after',quality='mobile',...stops]=process.argv.slice(2)
fs.mkdirSync(path.join(__dirname,name,quality),{recursive:true})
const file=n=>path.join(__dirname,n),test=stops.length>0
const local=process.env.V62_BASE?require('../../../TurboIsland_V62/reports/v6.2/local.cjs'):require('../v6.2/local.cjs')
local(async base=>{
const url=base+'/'+'?fleet=pilot&bench=1&quality='+quality+'&coast='+'v6'+(process.env.EXTRA||'')

 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:396,height:704},deviceScaleFactor:2,hasTouch:true,isMobile:true})
 await p.addInitScript(()=>{let seed=613;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})
 if(process.env.TRACE)await p.addInitScript(()=>{
   window.compiles=[]
   for(const name of ['compileShader','linkProgram']){
     const proto=WebGL2RenderingContext.prototype,fn=proto[name]
     proto[name]=function(...args){
       const now=performance.now(),result=fn.apply(this,args)
       if(this.canvas.id==='world')compiles.push([name,window.state?.s??-1,performance.now()-now])
       return result
     }
   }
 })
 // Test clock only. Use simulation seconds for water, foliage and propeller phase.
 await p.route('**/island.js',async route=>{
   const res=await route.fetch()
   const body=(await res.text()).replace('time.value=t;', 't=window.shotClock??t;time.value=t;').replace('rotor.rotateX(dt*.74)','{rotor.userData.q0??=rotor.quaternion.clone();rotor.quaternion.copy(rotor.userData.q0);rotor.rotateX(t*.74)}')
   await route.fulfill({response:res,body})
 })
 const errors=[],stats={name,quality,errors,points:[]}
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});p.on('console',m=>{if(m.text().includes('高清'))console.log(m.text())})
 p.on('console',m=>{if(m.type()==='error'||/coast fallback/.test(m.text())){errors.push(m.text().slice(-750));console.log(errors.at(-1))}})
 async function enter(){
  await p.goto(url)
  await p.waitForSelector('#stage[data-driver="0"]')
  await p.evaluate(async()=>{
    const T=await import('three')
    const cb=T.Scene.prototype.onAfterRender
    T.Scene.prototype.onAfterRender=function(r,s,c,...args){
      cb?.call(this,r,s,c,...args)
      if(r.getRenderTarget()?.width===160&&c.isPerspectiveCamera)window.mirrorCount=(window.mirrorCount||0)+1,window.mirrorCalls=r.info.render.calls
      if(c.isPerspectiveCamera&&c.far===425){
        const info=r.info
        if(!window.mats){
          const m={},seen=new Set()
          this.traverse(o=>{
            const a=o.material;if(!a||!a.isMaterial||seen.has(a))return
            seen.add(a)
            m[(o.name||'item')+'/'+a.name+'/'+seen.size]=[a.type,a.roughness,a.metalness,...['map','normalMap','roughnessMap','aoMap'].map(k=>a[k]?[a[k].image?.width,a[k].colorSpace,a[k].generateMipmaps]:null)]
          })
          window.mats=m
        }
        window.lastDraw={...info.render,textures:info.memory.textures,programs:info.programs.length,cam:[...c.position,...c.quaternion,c.fov].map(v=>+v.toFixed(4))}
      }
    }
    window.entered=performance.now()
  })
  await p.locator('#enter').tap()
  await p.waitForSelector('#world[data-lineup][data-renderer]',{state:'attached'})
  return p.evaluate(()=>{
   const e=document.getElementById('world'),gl=e.getContext('webgl2')
   const list=performance.getEntriesByType('resource').filter(r=>r.name.includes('/assets/'))
   const files=list.map(r=>[new URL(r.name).pathname,r.encodedBodySize,r.transferSize])
   return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),canvas:{...e.dataset},init:Math.round(+e.dataset.readyMs-entered),files,bytes:files.reduce((s,x)=>s+x[1],0),transfer:files.reduce((s,x)=>s+x[2],0)}
  })
 }
 stats.cold=await enter()
 assert.equal(stats.cold.canvas.lineup,'111111')
 assert.equal(stats.cold.canvas.coast,'v6')
 const pts=test?stops.map(Number):[765,771,776,781,788,802]
 await p.evaluate(start=>{
   window.stopAt=start
   window.stepReady=import('./race.js').then(({RaceSimulation})=>{
     const step=RaceSimulation.prototype.step
     RaceSimulation.prototype.step=function(dt,input){
       let result
       for(let i=0;i<(this.player.s<start-8&&this.phase==="running"?42:1);i++){
       const c=this.player
       if(this.phase==='running'&&c.s>=window.stopAt){state.hold=true;return}
       const next=this.track.at(c.s+5).curve
       const steer=Math.max(-1,Math.min(1,-.16*c.lat-.16*c.latVel+next*11-c.yawRate*.15))
       result=step.call(this,dt,{...input,throttle:c.vel<(c.s<785?22:47)?1:0,steer})
       window.state={s:c.s,lat:c.lat,time:this.elapsed,speed:c.vel,course:c.course,hits:c.hits,hold:false}
       }return result
     }
   })
   return stepReady
 },pts[0])
 await p.locator('#start').tap()
 for(const s of pts){
   await p.evaluate(s=>{delete window.shotClock;window.stopAt=s},s)
   await p.waitForFunction(s=>window.state?.s>=s&&state.hold,s,{timeout:20000})
   await p.waitForTimeout(test?730:1300)
   const sample=await p.evaluate(async span=>{
     const el=document.querySelector('#world'),t=[],start=performance.now(),begin=window.mirrorCount||0;let last=0
     await new Promise(ok=>requestAnimationFrame(function tick(now){if(last)t.push(now-last);last=now;if(now-start<span)requestAnimationFrame(tick);else ok()}))
     return {updates:(window.mirrorCount||0)-begin,mirrorCount:window.mirrorCount,mirrorCalls:window.mirrorCalls,...state,...window.lastDraw,buffer:[el.width,el.height],six:el.dataset.six,t}
   },process.env.TRACE?1300:test?150:950)
   stats.points.push(sample)
   console.log(s,sample.calls,sample.triangles,sample.six,sample.cam?.at(-1))
   await p.evaluate(()=>{window.shotClock=state.time})
   await p.waitForTimeout(550)
   sample.shot=await p.evaluate(()=>window.lastDraw)
   console.log('actual',sample.s,sample.speed,sample.hits)
   await p.screenshot({path:file(name+'/'+quality+'/'+s+'.jpg'),quality:95})
 }
 if(test)fs.writeFileSync(file('camera-presets/'+name+'-'+quality+'-extra.json'),JSON.stringify(stats))
 if(process.env.TRACE){
   stats.events=await p.evaluate(()=>compiles)
   stats.extra=process.env.EXTRA||''
   fs.writeFileSync(file('camera-presets/'+name+'-'+quality+'.json'),JSON.stringify(stats))
 }
 if(!test){
   stats.materials=await p.evaluate(()=>window.mats)
   stats.warm={}
   const t=stats.points.flatMap(x=>x.t).sort((a,b)=>a-b)
   stats.fps=t.length*1000/t.reduce((s,n)=>s+n,0);stats.p95=t[Math.floor(t.length*.95)]
   fs.writeFileSync(file('camera-presets/'+name+'-'+quality+'.json'),JSON.stringify(stats,null,2))
   console.log(stats.cold.gpu,stats.fps,stats.p95,stats.cold.init,stats.points.map(q=>q.shot.calls))
   assert(stats.points.every(q=>q.calls>0))
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
