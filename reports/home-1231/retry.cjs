const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
require('../v6.2/local.cjs')(async base=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
   const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   let fail=true
   await p.route('**/windmill_mountain.glb*',route=>fail?route.fulfill({status:503,body:'unavailable'}):route.continue())
   await p.goto(base+'/?fleet=pilot&quality=mobile&coast=v6')
   await p.waitForSelector('#stage[data-driver="0"]')
   await p.evaluate(()=>{for(const i of [2,3,4,0])document.querySelectorAll('.racer')[i].click()})
   await p.waitForTimeout(1400)
   assert.equal(await p.getAttribute('#stage','data-driver'),'0')
   const size=Number(await p.getAttribute('#stage','data-cached'))
   assert(size===3)
   await p.tap('#online');await p.tap('#createRoom')
   await p.waitForSelector('island-loading .line button:visible')
   const code=await p.inputValue('#roomCode')
   assert.equal(code.length,5)
   fail=false
   await p.tap('island-loading .line button')
   await p.waitForSelector('island-loading',{state:'hidden',timeout:25000})
   assert.equal(await p.inputValue('#roomCode'),code)
   const text=await p.textContent('#roomPeople')
   assert(text.includes('已准备'),text)
   await p.tap('#leaveRoom')
   await p.waitForSelector('#stage[data-driver="0"]')
   assert.deepEqual(errors,[])
   console.log('PASS cache after burst',size,'room 503 -> ready in same room -> home')
 }finally{await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
