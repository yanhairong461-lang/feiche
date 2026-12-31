const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const [name='after',quality='mobile',...stops]=process.argv.slice(2)
fs.mkdirSync(path.join(__dirname,name,quality),{recursive:true})
const file=n=>path.join(__dirname,n),test=stops.length>0
require('../v6.2/local.cjs')(async base=>{
const url=base+'/?fleet=pilot&quality='+quality+'&coast='+'v6'+(process.env.EXTRA||'')

 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:396,height:704},deviceScaleFactor:2,hasTouch:true,isMobile:true})
 const stats={},errors=[]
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
        window.lastDraw={...info.render,textures:info.memory.textures,cam:[...c.position,...c.quaternion,c.fov].map(v=>+v.toFixed(4))}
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
 await p.evaluate(start=>{
   window.stopAt=start
   window.stepReady=import('./race.js').then(({RaceSimulation})=>{
     const step=RaceSimulation.prototype.step
     RaceSimulation.prototype.step=function(dt,input){
       let result
       for(let i=0;i<(this.player.s<start-8&&this.phase==="running"?42:1);i++){
       const c=this.player
       if(this.phase==='running'&&c.s>=window.stopAt&&!window.record){
         state.hold=true;return
       }
       const next=this.track.at(c.s+5).curve
       const steer=Math.max(-1,Math.min(1,-.16*c.lat-.16*c.latVel+next*11-c.yawRate*.15))
       result=step.call(this,dt,{...input,throttle:c.vel<(c.s<515?22:c.s<730?16:14)?1:0,steer})
       window.state={s:c.s,lat:c.lat,time:this.elapsed,speed:c.vel,course:c.course,hits:c.hits,hold:false}
       }return result
     }
   })
   return stepReady
 },691)
 await p.locator('#start').tap()
 await p.waitForFunction(()=>window.state?.hold)
 await p.evaluate(()=>{
   const stream=document.querySelector('#world').captureStream(30)
   const chunks=[]
   window.video=new Promise(resolve=>{
     const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:8000000})
     rec.ondataavailable=e=>chunks.push(e.data)
     rec.onstop=()=>{stream.getTracks().forEach(t=>t.stop());const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob(chunks))}
     window.rec=rec;rec.start();window.record=performance.now()
   })
 })
 await p.waitForFunction(()=>state.s>=829||performance.now()-record>29000,null,{timeout:35000})
 const info=await p.evaluate(()=>{rec.stop();return {...state,ms:performance.now()-record}})
 fs.writeFileSync(file('recordings/'+name+'.webm'),Buffer.from(await p.evaluate(()=>video),'base64'))
 fs.writeFileSync(file('recordings/'+name+'.json'),JSON.stringify({info,errors,quality}))
 console.log(info,errors)
 assert(info.s>=829&&!errors.length)
 }finally{await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
