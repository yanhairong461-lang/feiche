const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs')
require('./local.cjs')(async url=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:390,height:692},isMobile:true,hasTouch:true})
 let release,count=0
 const gate=new Promise(ok=>release=ok)
 await p.route('**/windmill_mountain.glb*',async r=>{count++;await gate;await r.continue()})
 await p.goto(url+'/?fleet=pilot&quality=mobile&coast=v6')
 await p.waitForSelector('#stage[data-driver="0"]')
 const times=[]
 for(let i=0;i<4;i++){
  const ms=await p.evaluate(async()=>{
    const start=performance.now()
    document.getElementById('enter').click()
    const img=document.getElementById('coursePreview')
    await img.decode()
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
    return performance.now()-start
  })
  times.push(ms)
  assert(await p.locator('#start').isDisabled())
  if(!i)await p.screenshot({path:__dirname+'/preview.jpg'})
  if(i!==3)await p.locator('#previous').tap()
 }
 release()
 await p.waitForSelector('#start:enabled')
 await p.waitForTimeout(400)
 assert.equal(count,1)
 await p.screenshot({path:__dirname+'/ready.jpg'})
 console.log({count,times})
 fs.writeFileSync(__dirname+'/preview.json',JSON.stringify({count,times}))
 }finally{await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
