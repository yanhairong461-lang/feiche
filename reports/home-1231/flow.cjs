const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict')
require('../v6.2/local.cjs')(async base=>{
 const b=await chromium.launch({channel:'chrome'})
 const errors=[],r={errors},url=base+'/?fleet=pilot&quality=mobile&coast=v6'
 const click=(p,id)=>p.locator(id).tap({timeout:13000})
 const wait=(p,s)=>p.waitForSelector(s,{timeout:24000})
 const shot=(p,n)=>p.screenshot({path:__dirname+'/'+n+'.jpg',quality:92})
 const stage=p=>wait(p,'#stage[data-driver="0"]')
 const panel='island-loading:not([hidden])',exit='island-loading .exit'
 const race=async p=>{await wait(p,'#raceUI');await p.waitForFunction(()=>document.querySelector('island-loading').hidden)}
 async function page(w,h){
   const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:1.5,hasTouch:true,isMobile:true})
   p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
   p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('503'))errors.push(m.text().slice(0,300))})
   await p.addInitScript(()=>{
     window.sent=[];window.got=[]
     const send=WebSocket.prototype.send
     WebSocket.prototype.send=function(m){
       const d=JSON.parse(m)
       if(d.type!=='input')sent.push(d.type)
       return send.call(this,m)
     }
     window.WebSocket=class extends WebSocket{
       constructor(...args){super(...args);this.addEventListener('message',e=>{
         const d=JSON.parse(e.data)
         if(d.type==='snapshot'&&d.phase==='running'&&!window.go)window.go={time:Date.now(),start:d.startAt}
       })}
     }
     document.addEventListener('click',e=>{if(['enter','start'].includes(e.target.closest('button')?.id))window[e.target.closest('button').id+'Click']=performance.now()},true)
   })
   return p
 }
 const stamp=p=>p.evaluate(()=>({enter:Math.round(performance.now()-enterClick),start:Math.round(performance.now()-startClick),lineup:document.getElementById('world').dataset.lineup}))
 try{
   const p=await page(390,844)
   await p.goto(url);await stage(p)
   await click(p,'#enter');await wait(p,'#coursePreview.show')
   await click(p,'#start');await wait(p,panel);await shot(p,'loading')
   await race(p);r.cold=await stamp(p);await shot(p,'start')
   await click(p,'#pause');await click(p,'#back');await stage(p)
   await click(p,'#enter');await click(p,'#start');await race(p);r.warm=await stamp(p)
   console.log('timings',r.cold,r.warm);await p.close()
   const f=await page(320,568)
   await f.emulateMedia({reducedMotion:'reduce'})
   let fail=true
   await f.route('**/windmill_mountain.glb*',async route=>{
     if(!fail)return route.continue()
     await new Promise(ok=>setTimeout(ok,1250))
     return route.fulfill({status:503,body:'down'})
   })
   await f.goto(url);await stage(f);await click(f,'#enter');await click(f,'#start')
   await wait(f,panel);await click(f,exit);await stage(f)
   await f.waitForTimeout(1800)
   assert(await f.locator('island-loading').isHidden())
   r.canceled=true
   await click(f,'#enter');await click(f,'#start')
   await wait(f,'island-loading .line button:visible');await shot(f,'error')
   r.reduced=await f.evaluate(()=>document.querySelector('island-loading').shadowRoot.getAnimations().length===0)
   assert(r.reduced)
   fail=false;await click(f,'island-loading .line button')
   await race(f);r.retry=true;console.log('cancel, retry OK');await f.close()
   const host=await page(430,932),guest=await page(360,740)
   let unhold;const block=new Promise(ok=>unhold=ok)
   await guest.route('**/windmill_mountain.glb*',async route=>{await block;await route.continue()})
   await Promise.all([host,guest].map(async a=>{await a.goto(url);await stage(a);await click(a,'#online')}))
   await click(host,'#createRoom')
   await host.waitForFunction(()=>document.querySelector('#roomCode').value.length===5)
   const code=await host.inputValue('#roomCode')
   async function join(){
     await guest.locator('#roomCode').fill(code);await click(guest,'#joinRoom');await wait(guest,panel)
   }
   await join();await click(guest,exit);await stage(guest);r.leave=true
   await click(guest,'#online');await join()
   await host.waitForFunction(()=>document.querySelector('island-loading').shadowRoot.querySelector('span').textContent.includes('等待其他车手'))
   await shot(host,'waiting')
   assert(await host.locator('#launchRoom').isDisabled())
   assert(!(await guest.evaluate(()=>sent)).includes('ready'))
   await guest.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})))
   await host.waitForFunction(()=>document.querySelector('island-loading').shadowRoot.querySelector('span').textContent.includes('已断开'))
   await guest.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})))
   await host.waitForFunction(()=>document.querySelector('island-loading').shadowRoot.querySelector('span').textContent.includes('等待其他车手'))
   r.connectionRestored=true
   unhold()
   await wait(host,'#launchRoom:enabled');await click(host,'#launchRoom')
   await Promise.all([host,guest].map(async a=>{await race(a);await a.waitForFunction(()=>window.go)}))
   r.ends=await Promise.all([host,guest].map(a=>a.evaluate(()=>({go,sent}))))
   r.gap=Math.abs(r.ends[0].go.time-r.ends[1].go.time)
   assert.equal(r.ends[0].go.start,r.ends[1].go.start)
   assert(r.ends.every(e=>e.sent.filter(t=>t==='ready').length===1))
   console.log('online OK',r.gap);await shot(host,'friends')
   assert.deepEqual(errors,[])
 }finally{fs.writeFileSync(__dirname+'/flow.json',JSON.stringify(r,null,2));await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
