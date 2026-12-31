const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict')
require('../v6.2/local.cjs')(async base=>{
 const b=await chromium.launch({channel:'chrome'})
 const report=[]
 try{
   const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:1.5,hasTouch:true,isMobile:true})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   let resume
   const gate=new Promise(done=>resume=done)
   await p.route('**/windmill_mountain.glb*',async route=>{
     await gate;await route.fulfill({status:503,body:'unavailable'}).catch(()=>{})
   })
   await p.goto(base+'/?fleet=pilot&quality=mobile&coast=v6')
   await p.waitForSelector('#stage[data-driver="0"]')
   await p.tap('#enter');await p.tap('#start')
   await p.waitForSelector('island-loading:not([hidden]) .scene:not(.pending)')
   for(const [w,h,name] of [[390,844,'loading'],[320,568,'small'],[430,932,'large'],[1366,768,'wide'],[844,390,'landscape']]){
     await p.setViewportSize({width:w,height:h})
     await p.waitForTimeout(220)
     const check=await p.evaluate(()=>{
       const root=document.querySelector('island-loading').shadowRoot
       const rect=s=>root.querySelector(s).getBoundingClientRect()
       const img=rect('img'),foot=rect('footer'),header=rect('header')
       return {width:innerWidth,height:innerHeight,x:img.left,y:img.top,w:img.width,h:img.height,
         ratioError:Math.abs(img.width*1536/787-img.height),
         footerGap:foot.top-(img.y+img.height*1280/1536),logoGap:img.top+img.height*280/1536-header.bottom,exitRight:rect('.exit').right,
         jets:[...root.querySelectorAll('.flare')].map(el=>{const f=el.getBoundingClientRect();return [Math.round((f.x+f.width/2-img.x)*787/img.width),Math.round((f.y+f.height/2-img.y)*1536/img.height)]})}
     })
     report.push(check)
     console.log(name,check)
     await p.screenshot({path:__dirname+'/'+name+'.jpg',quality:92})
     assert(check.footerGap>0&&check.ratioError<.2&&check.y>=0&&check.x>=0&&check.y+check.h<=check.height&&check.w+check.x<=check.width+.1)
   }
   resume()
   await p.setViewportSize({width:320,height:568})
   await p.waitForSelector('island-loading .line button:visible')
   await p.screenshot({path:__dirname+'/error.jpg',quality:92})
   await p.locator('island-loading .exit').tap()
   await p.waitForSelector('#stage[data-driver="0"]')
   assert.deepEqual(errors,[])
   fs.writeFileSync(__dirname+'/poster.json',JSON.stringify(report,null,2))
 }finally{await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
