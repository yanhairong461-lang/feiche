const {chromium}=require('playwright-core'),{spawn}=require('child_process')
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const cwd=path.join(__dirname,'../..')
const out=process.env.RACE_CHECKS||path.join(__dirname,'checks')
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const srv=spawn(process.execPath,['web/server.mjs'],{cwd,env:{...process.env,PORT:'0',LAN:'0'},windowsHide:true})
 const base=await new Promise(r=>srv.stdout.once('data',s=>r(s.toString().split(' ')[2])))
 let browser
 try{
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  for(const mode of process.argv.slice(2)){
   const p=await browser.newPage({viewport:{width:396,height:704},deviceScaleFactor:mode==='high'?2:1,hasTouch:true,isMobile:true})
   const errors=[]
   p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)})
   p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.type(),m.text().slice(0,280))})
   const assets=new Set()
   p.on('response',r=>{if(r.ok()&&r.url().includes('/assets/v21/'))assets.add(r.url().split('/').pop())})
   const shot=name=>p.screenshot({path:path.join(out,'v21_'+mode+'_'+name+'.png')})
   if(mode==='fallback')await p.route('**/v21/mika_driver0.glb',r=>r.abort())
   await p.goto(base+'/?bench=1')
   await p.waitForSelector('#loading',{state:'hidden',timeout:95000})
   if(mode==='race'){
     for(let i of [1,2,3,4,5,0]){
       await p.locator('.racer').nth(i).tap()
       await p.waitForTimeout(200)
       await shot('select_'+i)
     }
   }
   if(mode==='fallback')await p.locator('.racer').nth(1).tap()
   await p.locator('#enter').tap()
   await p.waitForSelector('#world[data-lineup]',{state:'attached'})
   const data=await p.locator('#world').evaluate(c=>({...c.dataset}))
   console.log('renderer',mode,data)
   assert.equal(data.renderer,'p1')
   assert.equal(data.lineup,mode==='fallback'?'101111':'111111')
   assert.equal(data.car,'v21')
   await shot('garage')
   if(mode==='fallback'){await p.waitForTimeout(500);assert.deepEqual(errors,[]);await p.close();continue}
   await p.locator('#start').tap()
   await p.keyboard.down('w')
   await p.waitForFunction(()=>+document.querySelector('#speed').textContent>=58,null,{timeout:85000})
   if(mode==='race'){
    let cdp=await p.context().newCDPSession(p),points=[]
    for(const sel of ['#right','#drift','#boost']){
     const b=await p.locator(sel).boundingBox()
     points.push({x:b.x+b.width/2,y:b.y+b.height/2,id:points.length+1})
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
    }
    await p.waitForFunction(()=>document.querySelector('#drift.active')&&document.querySelector('#boost.active'))
    await shot('input')
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
   }
   if(mode==='high'){
     await p.waitForFunction(()=>document.querySelector('#world').dataset.six==='1',null,{timeout:15000})
     await p.locator('output').evaluate(o=>o.style.visibility='hidden')
   }
   await shot('driving')
   await p.waitForSelector('output[data-reading]',{state:'attached',timeout:120000})
   let info=await p.locator('output').evaluate(x=>JSON.parse(x.dataset.reading))
   info.gpu=await p.locator('#world').evaluate(c=>{const gl=c.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unavailable'})
   console.log(info)
   assert(info.sixFrames>0)
   if(mode==='race'){
     await p.locator('output').evaluate(o=>o.remove())
     await shot('clean')
     for(let l of [2,3]){
      await p.waitForFunction(l=>document.querySelector('#lap').textContent===l+'/3',l,{timeout:220000})
      console.log('lap',l,await p.locator('#timer').textContent())
     }
     await p.waitForSelector('#results .result',{timeout:220000})
     info.finish=await p.locator('#modalText').textContent()
     info.results=await p.locator('#results .result').count()
     assert.equal(info.results,6)
     await shot('finish')
     console.log(info.finish)
   }
   assert.deepEqual(errors,[])
   info.assets=[...assets].sort()
   assert.equal(info.assets.filter(n=>n.endsWith('0.glb')).length,12)
   fs.writeFileSync(path.join(out,'v21_'+mode+'.json'),JSON.stringify(info,null,2)+'\n')
   await p.close()
  }
  console.log('PASS WebGL')
 }finally{if(browser)await browser.close();srv.kill()}
})().catch(e=>{console.error(e);process.exitCode=1})
