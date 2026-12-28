const {chromium}=require('playwright-core')
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const tag=process.argv[2]||'after'
const out=path.join(process.env.RACE_CHECKS||__dirname,tag)
fs.mkdirSync(out,{recursive:true})
;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const p=await browser.newPage({viewport:{width:396,height:704},deviceScaleFactor:2,hasTouch:true,isMobile:true})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){console.log(m.text().slice(0,550));if(m.type()==='error')errors.push(m.text())}})
    await p.goto('http://127.0.0.1:8020/?bench=1&quality='+ (['mobile','high'].includes(tag)?tag:'auto'))
    await p.waitForSelector('#loading',{state:'hidden'})
    const gpu=await p.locator('#world').evaluate(c=>{
      const gl=c.getContext('webgl2')
      return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),...c.dataset}
    })
    console.log(gpu)
    assert.equal(gpu.lineup,'111111')
    await p.locator('output').evaluate(o=>o.style.visibility='hidden')
    const shot=n=>p.screenshot({path:path.join(out,n+'.png')})
    await p.locator('#enter').tap()
    for(const id of (tag==='race'?[0]:[1,2,3,4,5,0])){
      await p.locator('.racer').nth(id).tap()
      await p.waitForTimeout(260)
      await shot('garage'+id)
    }
    await p.locator('#choose').tap()
    await p.locator('#start').tap()
    await p.keyboard.down('w')
    await p.waitForFunction(()=>+speed.textContent>=56)
    await shot('grid')
    await p.locator('#boost').tap()
    await p.waitForTimeout(440)
    await shot('boost')
    for(const sec of (['mobile','high','race'].includes(tag)?[4,8,12]:[4,8,12,16,21,29,35])){
      await p.waitForFunction(n=>Number(timer.textContent.slice(3))>=n,sec)
      await shot('at'+sec)
    }
    await p.waitForFunction(()=>document.querySelector('output').dataset.reading)
    const report=await p.locator('output').evaluate(o=>JSON.parse(o.dataset.reading))
    console.log(report)
    if(process.argv.includes('--finish')){
      await p.waitForSelector('#results .result',{timeout:160000})
      report.finish=await p.locator('#modalText').innerText()
      await shot('finish')
      console.log(report.finish)
    }
    assert.deepEqual(errors,[])
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({...gpu,...report,errors},null,2))
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
