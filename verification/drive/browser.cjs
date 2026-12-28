const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const shot=(p,file)=>p.screenshot({path:path.join(process.env.RACE_CHECKS||__dirname,file+'.png')})
const finish=process.argv.includes('--finish')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:396,height:704},isMobile:true,hasTouch:true,deviceScaleFactor:1})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,120))})
  await p.addInitScript(()=>{
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(...args){
      if(this instanceof WaveShaperNode){
        window.meter=this.context.createAnalyser()
        connect.call(this,window.meter)
      }
      return connect.apply(this,args)
    }
  })
  const mika=process.argv.includes('--mika'),pilot=mika||process.argv.includes('--pilot')
  await p.goto(pilot?'http://127.0.0.1:8021/?fleet=pilot&bench=1':'http://127.0.0.1:8020/?bench=1')
  await p.waitForSelector('#loading',{state:'hidden'})
  await p.locator('output').evaluate(o=>o.style.visibility='hidden')
  await shot(p,'home')
  for(const i of (mika?[2,3,4,5,0,1]:[1,2,3,4,5,0]))await p.locator('.racer').nth(i).tap()
  await p.locator('#enter').tap()
  await p.waitForSelector('#world[data-lineup]',{state:'attached'})
  if(mika)assert.equal(await p.locator('#world').getAttribute('data-mika'),'pilot')
  if(pilot)assert.equal(await p.locator('#world').getAttribute('data-fleet'),'pilot')
  assert.equal(await p.locator('#world').getAttribute('data-lineup'),'111111')
  await shot(p,'garage')
  await p.locator('#start').waitFor()
  await shot(p,'course')
  await p.locator('#start').tap()
  const state=()=>p.evaluate(()=>{
    const samples=new Float32Array(meter.fftSize)
    meter.getFloatTimeDomainData(samples)
    return {speed:+speed.textContent,rpm:+rpm.textContent,gear:gear.textContent,
      audio:meter.context.state,rms:Math.sqrt(samples.reduce((s,v)=>s+v*v,0)/samples.length)}
  })
  const cdp=await p.context().newCDPSession(p)
  async function fingers(...keys){
    const touchPoints=[]
    for(const id of keys){
      const b=await p.locator('#'+id).boundingBox()
      touchPoints.push({x:b.x+b.width/2,y:b.y+b.height/2,id:touchPoints.length+1})
    }
    await cdp.send('Input.dispatchTouchEvent',{type:keys.length?'touchStart':'touchEnd',touchPoints})
  }
  await p.waitForTimeout(3700)
  const idle=await state()
  console.log({idle})
  assert(idle.speed===0&&idle.audio==='running'&&idle.rms>.001)
  await fingers('throttle')
  await p.waitForFunction(()=>+speed.textContent>44)
  const drive=await state()
  await fingers('throttle','right','drift','boost')
  await p.waitForFunction(()=>document.querySelectorAll('.controls .active').length===3&&parseFloat(steerDot.style.left)>60)
  await p.waitForTimeout(370)
  const burst=await state()
  await shot(p,'driving')
  await fingers()
  await p.waitForTimeout(2200)
  const coast=await state()
  await p.waitForTimeout(600)
  assert((await state()).speed<coast.speed)
  await fingers('brake')
  await p.waitForFunction(()=>gear.textContent==='R'&&+speed.textContent>9)
  const reverse=await state()
  await fingers()
  await p.locator('#audio').tap()
  await p.waitForFunction(()=>meter.context.state==='suspended')
  await p.locator('#audio').tap()
  await p.waitForFunction(()=>meter.context.state==='running')
  await p.locator('#pause').tap()
  await p.waitForTimeout(400)
  const paused=await state()
  assert(paused.rms<.001)
  await p.locator('#resume').tap()
  await p.keyboard.down('w')
  await p.waitForFunction(()=>gear.textContent!=='R'&&+speed.textContent>35)
  const resumed=await state()
  assert(resumed.rms>.001)
  await p.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true})
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await p.waitForFunction(()=>meter.context.state==='suspended')
  await p.keyboard.up('w')
  await p.evaluate(()=>{
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await p.locator('#resume').tap()
  await p.waitForFunction(()=>meter.context.state==='running'&&!document.querySelector('#throttle.active'))
  await p.keyboard.down('w')
  const report={visibilityRecovery:true,idle,drive,burst,coast,reverse,paused,resumed,errors}
  console.log(report)
  if(finish){
    await p.waitForSelector('#results .result',{timeout:200000})
    report.performance=await p.locator('output').evaluate(o=>JSON.parse(o.dataset.reading))
    report.finish=await p.locator('#modalText').textContent()
    assert.equal(await p.locator('#results .result').count(),6)
    await shot(p,'finish')
    console.log(report.finish)
  }
  await p.keyboard.up('w')
  if(!finish){
    await p.locator('#pause').tap()
    await p.locator('#back').tap()
    await p.locator('#enter').tap()
    if(!pilot)await p.locator('#pedalMode').tap()
    await p.locator('#start').waitFor()
    await p.locator('[data-kind=solo]').tap()
    await p.locator('#start').tap()
    assert.equal(await p.locator('#rank + b').innerText(),'/1')
    await p.waitForFunction(()=>+speed.textContent===0)
    if(pilot){
      await p.waitForTimeout(3800)
      assert.equal((await state()).speed,0)
      await fingers('throttle')
    }
    await p.waitForFunction(()=>+speed.textContent>30&&document.querySelector('#throttle.active'))
    report.practice=await state()
    assert(report.practice.speed>30&&report.practice.rms>.001)
  }
  assert.deepEqual(errors,[])
  fs.writeFileSync(path.join(process.env.RACE_CHECKS||__dirname,finish?'race.json':'controls.json'),JSON.stringify(report,null,2))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
