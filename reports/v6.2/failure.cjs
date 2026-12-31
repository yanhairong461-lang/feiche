const hold=Number(process.argv[2]||100),extended=hold!==100
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs')
require('./local.cjs')(async url=>{
 const b=await chromium.launch({channel:'chrome'})
 const p=await b.newPage({viewport:{width:390,height:712},isMobile:true,hasTouch:true})
 const errors=[],result={errors,hold},messages=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('websocket',s=>s.on('framesent',e=>messages.push(JSON.parse(e.payload).type)))
 try{
  let fail=true
  await p.route('**/windmill_mountain.glb*',r=>fail?r.fulfill({status:503,body:'down'}):r.continue())
  await p.goto(url+'/?quality=mobile&fleet=pilot&coast=v6')
  await p.locator('#online').tap();await p.locator('#createRoom').tap()
  await p.waitForFunction(()=>document.querySelector('#roomPeople').textContent.includes('网络异常'))
  assert(messages.includes('failed')&&!messages.includes('ready'))
  result.failClosed=true
  await p.locator('#leaveRoom').tap();await p.locator('#enter').tap()
  await p.waitForSelector('#start:enabled')
  assert((await p.locator('#start').innerText()).includes('重试'))
  fail=false;await p.locator('#start').tap()
  await p.waitForSelector('#world[data-renderer="p1"]',{state:'attached'})
  await p.waitForSelector('#start:enabled')
  await p.locator('#start').tap();await p.waitForSelector('#raceUI')
  result.retry=true
  const cdp=await p.context().newCDPSession(p)
  const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points})
  async function pos(id,n){
    const a=await p.locator('#'+id).boundingBox()
    return {id:n,x:Math.round(a.x+a.width/2),y:Math.round(a.y+a.height/2)}
  }
  const right=await pos('right',1),gas=await pos('throttle',2),drift=await pos('drift',2),boost=await pos('boost',2)
  await touch('touchStart',[gas])
  await p.waitForFunction(()=>+document.querySelector('#speed').textContent>75)
  await touch('touchStart',[right,gas]);await touch('touchMove',[right,drift])
  await p.waitForFunction(()=>document.querySelector('#drift').classList.contains('active'))
  result.input=await p.evaluate(()=>['right','drift','throttle'].map(k=>document.getElementById(k).classList.contains('active')))
  assert.deepEqual(result.input,[true,true,false])
  await p.waitForTimeout(hold)
  result.beforeReturn=await p.locator('#callout').innerText()
  await touch('touchMove',[right,gas])
  await p.waitForTimeout(150)
  result.afterReturn=await p.evaluate(()=>['callout','speed','right','drift','throttle'].map(k=>[k,document.getElementById(k).innerText,document.getElementById(k).className]))
  if(extended&&/冲出赛道|救援中/.test(result.beforeReturn)){
    assert(result.afterReturn.slice(2).every(r=>!r[2].includes('active')))
    result.rescueCleared=true
    await touch('touchEnd',[])
    await p.waitForFunction(()=>document.querySelector('#callout').textContent.includes('重新给油'),null,{timeout:6000})
    result.rescueComplete=await p.locator('#callout').innerText()
    await touch('touchStart',[gas])
    result.freshTouch=true
  }
  await p.waitForFunction(()=>document.querySelector('#throttle').classList.contains('active'),null,{timeout:1800})
  result.returned=!result.rescueCleared
  await touch('touchEnd',[]);await touch('touchStart',[boost]);await touch('touchEnd',[])
  await p.screenshot({path:__dirname+(extended?'/long.jpg':'/solo.jpg')})
  await p.locator('#pause').tap();await p.locator('#back').tap()
  await p.waitForSelector('#home[data-page="lobby"]')
  assert.deepEqual(errors,[]);console.log('PASS',result)
 }finally{fs.writeFileSync(__dirname+(extended?'/long.json':'/failure.json'),JSON.stringify(result,null,2));await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
