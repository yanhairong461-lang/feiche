const {chromium}=require('playwright-core'),{spawn}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.join(__dirname,'../..'),out=process.env.RACE_CHECKS||path.join(__dirname,'checks')
;(async()=>{
 const srv=spawn(process.execPath,['web/server.mjs'],{cwd:root,env:{...process.env,PORT:'0',LAN:'0'},windowsHide:true})
 let browser
 try{
  const base=await new Promise(r=>srv.stdout.once('data',s=>r(s.toString().split(' ')[2])))
  browser=await chromium.launch({channel:'chrome'})
  const checks=[],errors=[]
  for(let i=0;i<=6;i++){
    const p=await browser.newPage({viewport:{width:396,height:704},deviceScaleFactor:1,hasTouch:true,isMobile:true})
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
    await p.goto(base+(i===6?'/?fleet=legacy':'/'))
    await p.waitForSelector('#loading',{state:'hidden',timeout:90000})
    await p.locator('.racer').nth(i%6).tap()
    await p.locator('#enter').tap()
    await p.waitForSelector('#world[data-lineup]',{state:'attached'})
    const lineup=await p.locator('#world').getAttribute('data-lineup')
    assert.equal(lineup,i===6?'000000':'111111')
    await p.locator('#start').tap()
    await p.keyboard.down('w')
    await p.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>63,null,{timeout:65000})
    const speed=await p.locator('#speed').textContent()
    await p.screenshot({path:path.join(out,'chase_'+i+'.png')})
    checks.push({id:i%6,lineup,speed})
    await p.close()
  }
  assert.deepEqual(errors,[])
  fs.writeFileSync(path.join(out,'chase.json'),JSON.stringify(checks,null,2))
  console.log('PASS six on-track cameras and legacy')
 }finally{if(browser)await browser.close();srv.kill()}
})().catch(e=>{console.error(e);process.exitCode=1})
