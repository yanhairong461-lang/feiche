const {chromium}=require('playwright-core'),{spawn}=require('child_process')
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const root=path.join(__dirname,'../..'),out=process.env.RACE_CHECKS||path.join(__dirname,'checks')
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const srv=spawn(process.execPath,['web/server.mjs'],{cwd:root,env:{...process.env,PORT:'0',LAN:'0'},windowsHide:true})
 const base=await new Promise(r=>srv.stdout.once('data',s=>r(s.toString().split(' ')[2])))
 let browser
 try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const errors=[],pages=[],ticks=[0,0],gates=[0,0],boosted=[false,false]
  for(let i=0;i<2;i++){
    const p=await browser.newPage({viewport:{width:396,height:704},deviceScaleFactor:i?1:2,isMobile:true,hasTouch:true})
    p.on('pageerror',e=>errors.push(e.message))
    p.on('websocket',sock=>sock.on('framereceived',({payload})=>{
      const ev=JSON.parse(payload)
      if(ev.type!=='snapshot')return
      const dragon=ev.cars.find(c=>c.id===0)
      if(ev.phase==='running'&&dragon.player&&ev.cars.filter(c=>c.player).length===2){ticks[i]++;gates[i]=dragon.gate;if(dragon.boost>0&&dragon.throttle===1&&dragon.rpm>1000)boosted[i]=true}
    }))
    const pilot=process.argv.includes('--pilot')
    await p.goto(pilot?base+'/?fleet=pilot':base)
    await p.waitForSelector('#loading',{state:'hidden',timeout:90000})
    await p.locator('.racer').nth(i).tap()
    await p.locator('#enter').tap()
    await p.waitForSelector('#world[data-lineup]',{state:'attached'})
    await p.locator('#pedalMode[aria-pressed="false"]').tap()
    if(pilot)assert.equal(await p.locator('#world').getAttribute('data-mika'),'pilot')
    if(pilot)assert.equal(await p.locator('#world').getAttribute('data-fleet'),'pilot')
    await p.waitForTimeout(450)
    assert.equal(await p.locator('#world').getAttribute('data-huobao'),pilot?'pilot':'v21')
    assert.equal(await p.locator('#world').getAttribute('data-car'),pilot?'pilot':'v21')
    if(!i)await p.screenshot({path:path.join(out,'garage.png')})
    pages.push(p)
  }
  for(const page of pages)await page.locator('#previous').tap()
  const [a,b]=pages
  await a.locator('#online').tap()
  await a.locator('#createRoom').tap()
  await a.waitForFunction(()=>document.querySelector('#roomCode').value.length===5)
  await b.locator('#online').tap()
  await b.locator('#roomCode').fill(await a.locator('#roomCode').inputValue())
  await b.locator('#joinRoom').tap()
  await a.locator('#launchRoom').tap()
  for(const p of pages)await p.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>60,null,{timeout:55000})
  await a.locator('#boost').tap()
  await a.waitForTimeout(460)
  await a.screenshot({path:path.join(out,'online_host.png')})
  await b.screenshot({path:path.join(out,'online_guest.png')})
  for(let k=0;k<90&&!gates.every(v=>v>0);k++)await a.waitForTimeout(260)
  console.log('CHECK rooms',ticks,gates,errors)
  assert.deepEqual(errors,[])
  assert(boosted.every(Boolean))
  assert(ticks.every(n=>n>50)&&gates.every(v=>v>0))
  fs.writeFileSync(path.join(out,'rooms.json'),JSON.stringify({ticks,gates,boosted,errors},null,2)+'\n')
  console.log('PASS 2 Chrome clients')
 }finally{if(browser)await browser.close();srv.kill()}
})().catch(e=>{console.error(e);process.exitCode=1})
