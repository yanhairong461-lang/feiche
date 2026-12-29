const {chromium}=require('playwright-core')
const assert=require('node:assert/strict'),path=require('path'),fs=require('fs')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const rows=[]
  for(const fault of [false,true]){
   const p=await browser.newPage({viewport:{width:396,height:852},deviceScaleFactor:3,isMobile:true,hasTouch:true})
   const loads=[],errors=[]
   if(fault)await p.route('**/pilot/shanshan_driver0.glb',r=>r.abort())
   p.on('pageerror',e=>errors.push(e.message))
   p.on('response',r=>{if(r.ok()&&r.url().endsWith('.glb'))loads.push(new URL(r.url()).pathname)})
   await p.goto('http://127.0.0.1:8021/?fleet=pilot&quality=mobile')
   await p.locator('.racer').nth(2).tap()
   await p.locator('#enter').tap()
   await p.waitForSelector('#world[data-lineup]',{state:'attached'})
   const scene=await p.locator('#world').evaluate(c=>({...c.dataset}))
   assert.equal(scene.lineup,'111111')
   assert.equal(scene.huobao,'pilot')
   assert.equal(scene.quality,'mobile')
   assert.equal(scene.shanshan,fault?undefined:'pilot')
   for(const k of ['driver','kart'])assert(loads.includes('/assets/'+(fault?'v21':'pilot')+'/shanshan_'+k+'0.glb'))
   await p.locator('#start').tap()
   await p.keyboard.down('w')
   await p.waitForFunction(()=>+speed.textContent>=41)
   const speed=await p.locator('#speed').textContent()
   await p.screenshot({path:path.join(__dirname,fault?'recovery.jpg':'mobile.jpg'),quality:90})
   assert.deepEqual(errors,[])
   rows.push({fault,scene,loads,speed,errors})
   await p.close()
  }
  fs.writeFileSync(path.join(__dirname,'fallback.json'),JSON.stringify(rows,null,2))
  console.log('PASS mobile quality and isolated fallback')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
