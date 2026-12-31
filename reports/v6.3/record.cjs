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
       result=step.call(this,dt,{...input,throttle:c.vel<(c.s<515?22:c.s<730?16:11)?1:0,steer})
       window.state={s:c.s,lat:c.lat,time:this.elapsed,speed:c.vel,course:c.course,hits:c.hits,hold:false}
       }return result
     }
   })
   return stepReady
 },716)
 await p.locator('#start').tap()
 await p.waitForFunction(()=>window.state?.hold)
 await p.waitForTimeout(1800)
 // Timestamped compositor capture includes the live HUD and the 3D canvas.
 const cdp=await p.context().newCDPSession(p),frames=[]
 cdp.on('Page.screencastFrame',e=>{
   cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{})
   frames.push([e.metadata.timestamp,e.data])
 })
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:92,everyNthFrame:1})
 await p.evaluate(()=>window.record=performance.now())
 await p.waitForFunction(()=>state.s>=820||performance.now()-record>29000,null,{timeout:35000})
 const info=await p.evaluate(()=>({...state,ms:performance.now()-record}))
 await cdp.send('Page.stopScreencast')
 const tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'west63-'))
 const list=[],times=[]
 for(const [i,[t,data]] of frames.entries()){
   fs.writeFileSync(path.join(tmp,i+'.jpg'),Buffer.from(data,'base64'))
   times.push(Math.round((t-frames[0][0])*1000))
   list.push('file '+i+'.jpg','option framerate 1000')
   if(frames[i+1])list.push('duration '+Math.max(.001,frames[i+1][0]-t).toFixed(6))
 }
 fs.writeFileSync(path.join(tmp,'frames.txt'),list.join('\n'))
 fs.writeFileSync(file('recordings/'+name+'.json'),JSON.stringify({info,errors,quality,times}))
 console.log(info,errors,times.length,Math.max(...times.slice(1).map((v,i)=>v-times[i])))
 assert(info.s>=820&&!errors.length)
 require('child_process').execFileSync('python',[file('encode.py'),path.join(tmp,'frames.txt')],{stdio:'inherit'})
 for(const i of frames.keys())fs.unlinkSync(path.join(tmp,i+'.jpg'))
 fs.unlinkSync(path.join(tmp,'frames.txt'));fs.rmdirSync(tmp)
 }finally{await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
