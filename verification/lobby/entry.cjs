const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 const rows=[]
 try{
  for(const suffix of ['', '?fleet=legacy','?fleet=pilot']){
   const p=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.goto('http://127.0.0.1:8021/'+suffix)
   await p.waitForSelector('#stage[data-driver="0"]')
   const data=await p.evaluate(()=>({
    ...document.querySelector('#stage').dataset,
    faces:[...document.querySelectorAll('.racer img')].map(i=>i.naturalWidth),
    label:document.querySelector('#vehicleName').textContent,
    panels:['#gridCars','#enter','#online'].map(sel=>document.querySelector(sel).getBoundingClientRect().bottom)
   }))
   assert.equal(data.source,suffix==='?fleet=pilot'?'pilot':'v21')
   assert.equal(data.label,'赤焰号')
   assert(data.panels.every(y=>y>0&&y<=844)&&data.faces.length===6&&data.faces.every(w=>w===288))
   if(suffix==='?fleet=legacy'){
    await p.locator('#enter').tap()
    await p.waitForSelector('#world[data-renderer]',{state:'attached'})
    data.legacy=await p.locator('#world').evaluate(c=>({...c.dataset}))
    assert.equal(data.legacy.renderer,'p1')
    assert(!data.legacy.fleet)
   }
   assert.deepEqual(errors,[])
   rows.push({suffix,data,errors});await p.close()
  }
  fs.writeFileSync(path.join(__dirname,'entry.json'),JSON.stringify(rows,null,2))
  console.log('PASS entry',rows.map(r=>r.data.source),rows[1].data.legacy)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
