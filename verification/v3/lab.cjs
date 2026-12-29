const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('path')
;(async()=>{
 const base=process.argv[2],b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:1280,height:760}}),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,150))})
  for(const url of ['http://127.0.0.1:8021/lab/','http://127.0.0.1:8022/lab/',base+'server.mjs']){
    const res=await p.request.get(url)
    assert.equal(res.status(),404)
  }
  await p.goto(base)
  await p.waitForFunction(()=>document.getElementById('metric').textContent.length>0,null,{timeout:12000}).catch(e=>{console.log(errors);throw e})
  assert.equal(await p.locator('input').count(),7)
  await p.keyboard.down('w')
  await p.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>=212)
  await p.screenshot({path:path.join(__dirname,'lab.jpg'),quality:90})
  await p.keyboard.up('w')
  console.log(await p.locator('#metric').innerText())
  const dl=p.waitForEvent('download')
  await p.locator('#csv').click()
  const file=await (await dl).path()
  const records=require('fs').readFileSync(file,'utf8').trim().split('\n')
  assert(records.length>300&&records[0].includes('R_m'))
  for(const i of ['1','2','3']){
    await p.selectOption('#road',i)
    await p.locator('#power').press('ArrowRight')
    assert.equal(await p.locator('#power').inputValue(),'16.3')
    await p.locator('#restore').click()
    await p.keyboard.down('w')
    await p.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>100)
    const gate=({'1':54,'2':39,'3':45})[i]
    await p.waitForFunction(s=>parseInt(document.querySelector('#tip').textContent)>=s,gate)
    await p.keyboard.down('Shift')
    await p.keyboard.down(i==='1'?'a':'d')
    await p.waitForTimeout(800)
    await p.keyboard.up('Shift');await p.keyboard.up('a');await p.keyboard.up('d');await p.keyboard.up('w')
    await p.waitForTimeout(120)
    console.log(i,await p.locator('#metric').innerText(),await p.locator('#tip').innerText())
    assert(!(await p.locator('#metric').innerText()).includes('入 / 出漂　—'))
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
