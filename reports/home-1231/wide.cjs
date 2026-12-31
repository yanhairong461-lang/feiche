const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
require('../v6.2/local.cjs')(async base=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
   const p=await b.newPage({viewport:{width:1366,height:768}})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   let release
   const gate=new Promise(done=>release=done)
   await p.route('**/windmill_mountain.glb*',async route=>{
     await gate
     await route.continue().catch(()=>{})
   })
   await p.goto(base+'/?fleet=pilot&quality=mobile&coast=v6')
   await p.locator('.racer').nth(1).click()
   await p.waitForSelector('#stage[data-driver="1"][data-motion="arrival"]')
   await p.click('#enter');await p.click('#start')
   await p.waitForSelector('island-loading .exit')
   await p.evaluate(()=>document.querySelector('island-loading').shadowRoot.querySelector('img').decode())
   for(const selector of ['.exit','footer','header']){
     const box=await p.locator('island-loading '+selector).boundingBox()
     assert(box.x>=0&&box.y>=0&&box.x+box.width<=1366&&box.y+box.height<=768)
   }
   await p.screenshot({path:__dirname+'/wide.jpg',quality:90})
   await p.locator('island-loading .exit').click()
   await p.waitForSelector('#stage[data-driver="1"]')
   assert(await p.evaluate(()=>!document.querySelector('#game').inert))
   release()
   await p.close()
   const classic=await b.newPage()
   classic.on('pageerror',e=>errors.push(e.message))
   await classic.goto(base+'/')
   await classic.waitForSelector('#stage[data-driver="0"][data-source=v21]')
   await classic.locator('.racer').nth(1).click()
   await classic.waitForSelector('#stage[data-driver="1"][data-source=v21]')
   assert.deepEqual(errors,[])
   console.log('PASS 1366x768, return to Mika, V2.1 0/1')
 }finally{await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
