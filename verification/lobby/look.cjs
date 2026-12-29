const {chromium}=require('playwright-core'),path=require('path')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:+process.env.W||432,height:+process.env.H||768},deviceScaleFactor:+process.env.D||1,hasTouch:true,isMobile:true})
 p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text().slice(-850))})
 p.on('pageerror',e=>console.log(e.message))
 await p.goto('http://127.0.0.1:8021/?fleet=pilot'+(process.env.EXTRA||''))
 for(const i of process.argv.slice(2)){
  if(+i)await p.locator('.racer').nth(+i).tap()
  await p.waitForFunction(i=>document.querySelector('#stage').dataset.driver===i,i,{timeout:7000})
  await p.waitForTimeout(+process.env.T||1520)
  console.log(i,await p.locator('#stage').evaluate(e=>({...e.dataset})))
  await p.screenshot({path:path.join(__dirname,'gesture-'+i+'.jpg'),quality:94})
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
