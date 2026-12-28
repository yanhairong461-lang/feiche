const {chromium}=require('playwright-core')
const fs=require('fs'),assert=require('assert/strict'),path=require('path')
const root='http://127.0.0.1:8021/'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const results={}
  for(const name of ['v21','pilot']){
    const pilot=name==='pilot'
    const page=await browser.newPage({viewport:{width:396,height:704},deviceScaleFactor:2,isMobile:true,hasTouch:true})
    const errors=[],resources=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||m.text().includes('恢复')||m.text().includes('保留近景'))errors.push(m.text().slice(0,300))})
    page.on('response',r=>{if(!r.ok())errors.push(r.url());if(r.url().endsWith('.glb'))resources.push(new URL(r.url()).pathname)})
    const shot=n=>page.screenshot({path:path.join(__dirname,name+'_'+n+'.png')})
    await page.goto(root+(pilot?'?fleet=pilot':''))
    await page.waitForSelector('#loading',{state:'hidden'})
    const verify=async()=>{
      assert.equal(await page.locator('#world').getAttribute('data-huobao'),name)
      assert.equal(await page.locator('#world').getAttribute('data-lineup'),'111111')
      assert.equal(await page.locator('#world').getAttribute('data-mika'),pilot?'pilot':null)
      for(const k of ['driver','kart'])assert(resources.includes('/assets/'+name+'/mika_'+k+'0.glb'))
      for(const k of ['driver','kart'])assert(resources.includes('/assets/'+name+'/huobao_'+k+'0.glb'))
      assert.equal(resources.some(x=>x.includes('/pilot/')),pilot)
      assert.equal(resources.filter(x=>x.includes('/v21/')&&!x.includes('huobao')&&!x.includes('mika')&&x.endsWith('0.glb')).length,8)
    }

    await page.locator('.racer').nth(1).tap()
    await page.waitForFunction(()=>[...document.querySelectorAll('.racer img')].every(i=>i.naturalWidth))
    assert.equal(resources.length,0)
    assert.equal(await page.locator('.racer.selected img').evaluate(i=>i.src.split('/').pop()),pilot?'mika_pilot.webp':'mika.webp')
    if(!new URL(page.url()).searchParams.has('bench'))await shot('home')
    await page.locator('#enter').tap()
    await page.waitForTimeout(360)
    await shot('course')
    await page.waitForSelector('#world[data-lineup]',{state:'attached'})
    await verify()
    await page.locator('#start').tap()
    await page.keyboard.down('w')
    await page.waitForFunction(()=>+speed.textContent>=50)
    await shot('chase')
    await page.locator('#boost').tap()
    await page.waitForTimeout(340)
    await shot('nitro')
    await page.keyboard.up('w')
    const loads=[...resources];resources.length=0
    await page.goto(root+(pilot?'?fleet=pilot&bench=1':'?bench=1'))
    await page.waitForSelector('#loading',{state:'hidden'})

    await page.locator('.racer').nth(1).tap()
    await page.waitForFunction(()=>[...document.querySelectorAll('.racer img')].every(i=>i.naturalWidth))
    assert.equal(resources.length,0)
    assert.equal(await page.locator('.racer.selected img').evaluate(i=>i.src.split('/').pop()),pilot?'mika_pilot.webp':'mika.webp')
    if(!new URL(page.url()).searchParams.has('bench'))await shot('home')
    await page.locator('#enter').tap()
    await page.waitForSelector('#world[data-lineup]',{state:'attached'})
    await verify()
    await page.locator('#start').tap()
    await page.keyboard.down('w')
    await page.waitForFunction(()=>document.querySelector('output').dataset.reading)
    const report=await page.evaluate(()=>{
      const c=document.querySelector('#world'),gl=c.getContext('webgl2')
      return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),quality:c.dataset.quality,...JSON.parse(document.querySelector('output').dataset.reading)}
    })
    console.log(name,report,errors)
    assert.match(report.selected,/米卡/);assert.equal(report.driver,name);assert(report.sixFrames>0)
    assert.deepEqual(errors,[])
    results[name]={...report,loads,errors}
    fs.writeFileSync(path.join(__dirname,'comparison.json'),JSON.stringify(results,null,2))
    if(pilot&&process.argv.includes('--finish')){
      await page.waitForSelector('#results .result',{timeout:190000})
      assert.equal(await page.locator('#results .result').count(),6)
      const lap=await page.locator('#lap').textContent(),player=await page.locator('.result.me').innerText()
      assert.equal(lap,'3/3');assert.match(player,/米卡/)
      const finish=await page.locator('#modalText').innerText()
      await page.locator('output').evaluate(o=>o.style.visibility='hidden')
      await shot('finish')
      assert.deepEqual(errors,[])
      fs.writeFileSync(path.join(__dirname,'final.json'),JSON.stringify({finish,lap,player,errors,resources},null,2))
      console.log('PASS',finish)
    }
    await page.close()
  }
  for(const k of ['gpu','width','height','quality'])assert.equal(results.v21[k],results.pilot[k])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
