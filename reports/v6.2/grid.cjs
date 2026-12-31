const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs')
require('./local.cjs')(async base=>{
 const b=await chromium.launch({channel:'chrome'})
 const pages=[],errors=[],result={errors}
 try{
  for(let id=0;id<6;id++){
   const p=await b.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true})
   pages.push(p)
   p.on('pageerror',e=>errors.push(e.message))
   p.setDefaultTimeout(45000)
   await p.addInitScript(i=>localStorage.setItem('turbo-selected',i),id)
   await p.goto(base+'/?quality=performance&fleet=pilot&coast=v6')
   await p.waitForSelector('#stage[data-driver="'+id+'"]')
   await p.evaluate(()=>{
    const watch=new MutationObserver(()=>{
      if(!window.go&&document.getElementById('callout').textContent==='GO!'){
        window.go=Date.now();requestAnimationFrame(()=>{window.shown=Date.now()})
      }
    })
    watch.observe(document.getElementById('callout'),{childList:true,subtree:true})
   })
   await p.locator('#online').tap()
   if(id===0){
    await p.locator('#createRoom').tap()
    await p.waitForFunction(()=>document.getElementById('roomCode').value.length===5)
   }else{
    await p.fill('#roomCode',await pages[0].locator('#roomCode').inputValue())
    await p.locator('#joinRoom').tap()
   }
   await pages[0].waitForFunction(n=>document.querySelectorAll('#roomPeople .result').length===n,id+1)
  }
  const host=pages[0]
  await host.waitForSelector('#launchRoom:enabled')
  await host.screenshot({path:__dirname+'/six-room.jpg'})
  await host.locator('#launchRoom').tap()
  await Promise.all(pages.map(async p=>{
    await p.waitForSelector('#raceUI')
    await p.keyboard.down('w')
    await p.waitForFunction(()=>window.shown&&Number(document.getElementById('speed').textContent)>5)
    await p.keyboard.up('w')
  }))
  result.pages=await Promise.all(pages.map(p=>p.evaluate(()=>({go,shown,driver:localStorage.getItem('turbo-selected'),lineup:document.getElementById('world').dataset.lineup}))))
  for(const k of ['go','shown'])result[k+'Gap']=Math.max(...result.pages.map(p=>p[k]))-Math.min(...result.pages.map(p=>p[k]))
  await host.screenshot({path:__dirname+'/grid.jpg'})
  assert.deepEqual(errors,[])
  assert(result.pages.every(p=>p.lineup==='111111'))
  console.log('PASS six pages',result)
 }finally{fs.writeFileSync(__dirname+'/grid.json',JSON.stringify(result,null,2));await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
