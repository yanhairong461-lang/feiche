const {chromium}=require('playwright-core'),{spawn}=require('child_process')
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const root=path.join(__dirname,'../..'),out=process.env.RACE_CHECKS||path.join(__dirname,'checks')
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const srv=process.env.P0_BASE?null:spawn(process.execPath,['web/server.mjs'],{cwd:root,env:{...process.env,PORT:'0',LAN:'0'},windowsHide:true})
 const base=process.env.P0_BASE||await new Promise(r=>srv.stdout.once('data',s=>r(s.toString().split(' ')[2])))
 let browser
 try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const errors=[],pages=[],ticks=[0,0],gates=[0,0],boosted=[false,false]
  const samples=[[],[]]
  for(let i=0;i<2;i++){
    const p=await browser.newPage({viewport:{width:396,height:704},deviceScaleFactor:i?1:2,isMobile:true,hasTouch:true})
    p.on('pageerror',e=>errors.push(e.message))
    p.on('websocket',sock=>sock.on('framereceived',({payload})=>{
      const ev=JSON.parse(payload)
      if(ev.type!=='snapshot')return
      const dragon=ev.cars.find(c=>c.id===0)
      if(ev.phase==='running')samples[i].push({time:ev.elapsed,s:dragon.s,angle:dragon.slip,wheel:dragon.frontAngle,
        energy:dragon.energy,boost:dragon.boost,count:dragon.boosts,phase:dragon.phase})
      if(ev.phase==='running'&&dragon.player&&ev.cars.filter(c=>c.player).length===2){ticks[i]++;gates[i]=dragon.gate;if(dragon.boost>0&&dragon.throttle===1&&dragon.rpm>1000)boosted[i]=true}
    }))
    const pilot=process.argv.includes('--pilot')
    await p.goto(pilot?base+'/?fleet=pilot':base)
    await p.waitForSelector('#loading',{state:'hidden',timeout:90000})
    await p.locator('.racer').nth(i).tap()
    await p.locator('#enter').tap()
    await p.waitForSelector('#world[data-lineup]',{state:'attached'})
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
  async function until(predicate){
    for(let i=0;i<520;i++){
      if(samples[0].length&&predicate(samples[0].at(-1)))return
      await a.waitForTimeout(35)
    }
    throw Error('no expected snapshot '+JSON.stringify(samples[0].at(-1)))
  }
  await b.keyboard.down('w')
  await until(t=>t.time>1.85)
  await a.locator('#boost').tap()
  await a.keyboard.down('w')
  await until(t=>t.s>134)
  assert(samples[0].every(t=>t.energy===0&&t.boost===0))
  await a.keyboard.down('Shift')
  await a.keyboard.down('d')
  await until(t=>t.s>150)
  await a.keyboard.up('d')
  await until(t=>t.s>204)
  await a.keyboard.up('Shift')
  await until(t=>t.s>224)
  assert.equal(samples[0].at(-1).energy,1)
  assert(samples[0].every(v=>v.boost===0))
  await a.locator('#boost').tap()
  await until(t=>t.boost>0)
  await a.screenshot({path:path.join(out,'online_host.png')})
  await b.screenshot({path:path.join(out,'online_guest.png')})
  for(let k=0;k<90&&!gates.every(v=>v>0);k++)await a.waitForTimeout(260)
  await until(t=>t.count===1&&t.boost===0)
  await a.keyboard.up('w')
  await b.keyboard.up('w')
  const n=Math.min(...samples.map(a=>a.length))
  assert.deepEqual(samples[0].slice(0,n),samples[1].slice(0,n))
  assert(samples[0].every(v=>v.boost===0||v.energy===0))
  const drift=samples[0].filter(v=>Math.abs(v.angle)>.35&&v.angle*v.wheel<0)
  assert(drift.length>5)
  const started=samples[0].find(v=>v.boost>0)
  const peak=Math.max(...drift.map(v=>Math.abs(v.angle)*180/Math.PI))
  console.log('CHECK rooms',ticks,gates,errors)
  assert.deepEqual(errors,[])
  assert(boosted.every(Boolean))
  assert(ticks.every(n=>n>50)&&gates.every(v=>v>0))
  fs.writeFileSync(path.join(out,'rooms.json'),JSON.stringify({ticks,gates,boosted,matched:n,started,peak,ended:samples[0].at(-1),errors},null,2)+'\n')
  console.log('PASS 2 Chrome clients')
 }finally{if(browser)await browser.close();srv?.kill()}
})().catch(e=>{console.error(e);process.exitCode=1})
