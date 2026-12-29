const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:393,height:852}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto('http://127.0.0.1:8021/?fleet=pilot&quality=mobile')
  await p.waitForSelector('#stage[data-driver="0"]')
  await p.locator('.racer').first().tap()
  await p.locator('#enter').tap()
  await p.locator('[data-kind=solo]').tap()
  await p.locator('#start').tap()
  const cd=await p.context().newCDPSession(p)
  const points=await p.evaluate(()=>['steer','throttle','drift','boost'].map((id,j)=>{
    const r=document.getElementById(id).getBoundingClientRect()
    return {x:r.x+r.width*(j?.5:.21),y:r.y+.5*r.height,id:j+1}
  }))
  await p.waitForFunction(()=>document.querySelector('#callout').textContent==='GO!')
  await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
  await p.waitForTimeout(650)
  const held=await p.evaluate(()=>({pressed:[...document.querySelectorAll('.controls .active')].map(n=>n.id),v:+document.querySelector('#speed').textContent,energy:document.querySelector('#nitro').style.width}))
  await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await p.locator('#brake').tap()
  const lock=await p.locator('#throttle').getAttribute('aria-pressed')
  console.log(held,lock,errors)
  assert(held.v>0&&parseFloat(held.energy)===0&&['left','throttle','drift','boost'].every(id=>held.pressed.includes(id))&&lock==='false'&&!errors.length)
  fs.writeFileSync(path.join(__dirname,'touch.json'),JSON.stringify({held,lock,errors},null,2))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
