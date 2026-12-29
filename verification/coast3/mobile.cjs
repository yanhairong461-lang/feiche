const {chromium}=require('playwright-core'),assert=require('assert'),fs=require('fs')
const {open}=require('../v3/touch.cjs')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
   const {p,errors,read,at}=await open(browser,'&coast=v3&quality=mobile')
   assert.equal(await p.locator('#world').getAttribute('data-coast'),'v3')
   await p.locator('#start').tap()
   await p.waitForFunction(()=>window.run?.time>0)
   await p.locator('#throttle').tap()
   await at(1)
   await p.screenshot({path:__dirname+'/touch.jpg',quality:94})
   const c=await p.context().newCDPSession(p)
   const pts=await Promise.all(['steer','drift','boost'].map(async(id,i)=>{
      const r=await p.locator('#'+id).boundingBox()
      return {id:i+1,x:r.x+r.width*(i===0?.25:.5),y:r.y+r.height*.5}
   }))
   await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pts})
   await p.waitForTimeout(220)
   const state=await read()
   await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
   const pressed=await p.evaluate(()=>trace.some(f=>f.pressed&&Math.abs(f.steer)>.05&&f.gas>0))
   assert(pressed&&state.vel>0&&!state.boosts&&!errors.length)
   const results={s:state.s,pressed,vel:state.vel,boosts:state.boosts,errors}
   await p.close()
   const fallback=await browser.newPage()
   await fallback.route('**/assets/coast3/*.glb',r=>r.abort())
   await fallback.goto('http://127.0.0.1:8021/?fleet=pilot&coast=v3')
   await fallback.locator('#enter').click()
   await fallback.waitForSelector('#world[data-coast="fallback"][data-lineup="111111"]',{state:'attached'})
   results.fallback=true
   console.log(results)
   fs.writeFileSync(__dirname+'/touch.json',JSON.stringify(results,null,2))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
