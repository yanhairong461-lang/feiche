const {chromium}=require('playwright-core')
require('../v6.2/local.cjs')(async base=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
   const p=await b.newPage({viewport:{width:430,height:932},hasTouch:true,isMobile:true,deviceScaleFactor:1.5})
   p.on('pageerror',console.log)
   await p.goto(base+'/?fleet=pilot&quality=mobile&coast=v6')
   await p.waitForSelector('#stage[data-driver="0"]')
   // Refresh only the waiting shot. The guest holds back its actual map fetch.
   const guest=await b.newPage({viewport:{width:360,height:740},hasTouch:true,isMobile:true})
   let done
   const stall=new Promise(resolve=>done=resolve)
   await guest.route('**/windmill_mountain.glb*',async route=>{await stall;await route.continue().catch(()=>{})})
   await guest.goto(base+'/?fleet=pilot&quality=mobile&coast=v6')
   await guest.waitForSelector('#stage[data-driver="0"]')
   await guest.tap('#online')

   await p.setViewportSize({width:430,height:932})
   await p.tap('#online');await p.tap('#createRoom')
   await p.waitForFunction(()=>document.querySelector('#roomCode').value.length===5)
   await guest.fill('#roomCode',await p.inputValue('#roomCode'));await guest.tap('#joinRoom')
   await p.waitForTimeout(8500)
   for(const page of [p,guest])console.log(await page.evaluate(()=>[document.querySelector('#roomStatus').textContent,document.querySelector('island-loading').shadowRoot.querySelector('span').textContent]))
   await p.waitForFunction(()=>document.querySelector('island-loading').shadowRoot.querySelector('span').textContent.includes('等待其他车手'))
   await p.screenshot({path:__dirname+'/waiting.jpg',quality:92})
   done()
 }finally{await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
