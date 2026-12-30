// Local diagnostics only. Track WebGL2 storage on the race canvas, not the lobby.
const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict')
const base=process.env.DUO_URL
async function check(browser,label){
 const p=await browser.newPage({viewport:{width:396,height:704},deviceScaleFactor:2,isMobile:true,hasTouch:true})
 const errors=[],samples=[],audio=[]
 p.on('pageerror',e=>errors.push(e.message))
 if(label==='before'){
  const {execFileSync}=require('child_process')
  await p.route(/\/(island|road-contact|sunlight|coast3|coast6|verge6|tide6)\.js$/,r=>{
   const filename=new URL(r.request().url()).pathname.split('/').pop()
   return r.fulfill({contentType:'application/javascript',body:execFileSync('git',['show','7a678ef:web/dist/'+filename],{encoding:'utf8'})})
  })
 }
 await p.addInitScript(()=>{
  const live=new Map(),bound=new Map(),gl=WebGL2RenderingContext.prototype
  let bytes=0,peak=0,unknown=0
  for(const op of ['bindTexture','deleteTexture','texStorage2D','texImage2D']){
    const orig=gl[op]
    gl[op]=function(...a){
     const result=orig.apply(this,a)
     if(this.canvas.id!=='world')return result
     if(op==='bindTexture')bound.set(a[0],a[1])
     else if(op==='deleteTexture'){
       bytes-=live.get(a[0])||0;live.delete(a[0])
     }else{
       let [type,levels,format,w,h]=a
       const face=type>=this.TEXTURE_CUBE_MAP_POSITIVE_X&&type<=this.TEXTURE_CUBE_MAP_NEGATIVE_Z
       if(face)type=this.TEXTURE_CUBE_MAP
       const t=bound.get(type)
       if(!t||op==='texImage2D'&&levels!==0)return result
       if(op==='texImage2D'){
        levels=1
        if(a.length===6){w=a[5]?.width;h=a[5]?.height}
       }
       if(!(w>0&&h>0)){unknown++;return result}
       const bpp=format===this.RGBA16F?8:format===this.RGBA32F?16:format===this.R8?1:format===this.RG8?2:4
       const size=Math.round(w*h*bpp*(type===this.TEXTURE_CUBE_MAP?6:1)*(1-4**-levels)*4/3)
       bytes+=size-(live.get(t)||0);peak=Math.max(peak,bytes);live.set(t,size)
     }
     return result
    }
  }
  window.alloc=()=>({live:live.size,bytes,peak,unknown})
  const connect=AudioNode.prototype.connect
  window.level=0
  AudioNode.prototype.connect=function(...args){
    if(args[0]===this.context.destination){
      const m=this.context.createAnalyser()
      connect.call(this,m)
      const data=new Float32Array(512),end=performance.now()+1100
      requestAnimationFrame(function check(){
        m.getFloatTimeDomainData(data)
        for(const v of data)window.level=Math.max(level,Math.abs(v))
        if(performance.now()<end)requestAnimationFrame(check)
      })
    }
    return connect.apply(this,args)
  }
 })
 await p.goto(base+'?fleet=pilot&quality=mobile&coast=v6')
 await p.waitForSelector('#stage[data-driver="0"]')
 if(label==='after'){
  for(const id of [1,2,3,4,5,0]){
   await p.evaluate(()=>window.level=0)
   await p.locator('.racer').nth(id).tap()
   await p.waitForFunction(i=>document.querySelector('#stage').dataset.driver===String(i),id)
   await p.waitForTimeout(420)
   audio.push([id,await p.evaluate(()=>window.level)])
   await p.waitForTimeout(530)
  }
 }
 await p.evaluate(async()=>{
  const T=await import('three'),cb=T.Scene.prototype.onAfterRender
  T.Scene.prototype.onAfterRender=function(r,s,c,...args){
   cb?.call(this,r,s,c,...args)
   if(c.far===425&&c.isPerspectiveCamera)window.mem={...r.info.memory,programs:r.info.programs.length}
  }
 })
 for(let i=0;i<2;i++){
  await p.locator('#enter').tap()
  await p.waitForSelector('#world[data-lineup="111111"]',{state:'attached'})
  await p.locator('#start').tap()
  await p.keyboard.down('w')
  await p.waitForFunction(()=>+document.querySelector('#speed').textContent>40)
  await p.keyboard.up('w')
  samples.push(await p.evaluate(()=>({...alloc(),...mem})))
  await p.locator('#pause').tap()
  await p.locator('#back').tap()
  await p.waitForSelector('#home[data-page="lobby"]')
 }
 console.log(label,samples,audio,errors)
 fs.writeFileSync(__dirname+'/camera-presets/'+label+'-lifetime.json',JSON.stringify({samples,audio,errors},null,2))
 assert(!errors.length&&audio.every(([,v])=>v>0))
 await p.close()
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{for(const label of process.argv.slice(2))await check(b,label)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
