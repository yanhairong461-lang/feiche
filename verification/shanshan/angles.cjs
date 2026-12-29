// Instrument only this Playwright context. The regular chase test runs without interception.
const {chromium}=require('playwright-core')
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const root='http://127.0.0.1:8021/'
const probe=`
if(!home && selected===2){
  const {model,group,wheels}=cars[2]
  const local=window.viewPoint
  if(local){
    group.updateWorldMatrix(true,false)
    camera.position.copy(group.localToWorld(new T.Vector3(...local)))
    camera.up.set(0,1,0).applyQuaternion(group.quaternion)
    camera.lookAt(group.localToWorld(new T.Vector3(0,1.18,0)))
    camera.fov=39
    camera.updateProjectionMatrix()
  }
  window.sampleStorm={v:driver.vel,steer:driver.steer,wheels:wheels.map(w=>[w.name,...w.quaternion.toArray()]),
    wheel:model.getObjectByName('steering').rotation.z,arm:model.getObjectByName('arm_r').quaternion.toArray(),
    yaw:model.getObjectByName('helmet').rotation.y,view:local}
}
`
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const rows=process.argv.includes('pilot')?require('./steering.json'):{}
 for(const name of (process.argv.includes('pilot')?['pilot']:['v21','pilot'])){
   const p=await browser.newPage({viewport:{width:560,height:504},deviceScaleFactor:1.5})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.route('**/island.js',async route=>{
     const response=await route.fetch(),marker='present(scene,camera,driver,dt);'
     const body=await response.text()
     assert(body.includes(marker))
     await route.fulfill({response,body:body.replace(marker,probe+marker)})
   })
   await p.goto(root+(name==='pilot'?'?fleet=pilot':''))
   await p.locator('.racer').nth(2).click()
   await p.locator('#enter').click()
   await p.locator('[data-kind=solo]').click()
   await p.locator('#start').click()
   await p.addStyleTag({content:'#game{width:100vw!important}#raceUI{visibility:hidden}'})
   assert.equal(await p.locator('#world').getAttribute('data-shanshan'),name==='pilot'?'pilot':null)
   async function shot(key,vec){
     await p.evaluate(v=>window.viewPoint=v,vec)
     await p.waitForFunction(v=>JSON.stringify(window.sampleStorm?.view)===JSON.stringify(v),vec)
     await p.waitForTimeout(key==='drive'?45:160)
     await p.screenshot({path:path.join(__dirname,name+'_'+key+'.jpg'),quality:94})
   }
   await shot('front',[0,1.88,5.52])
   await shot('side',[5.52,1.88,0])
   await shot('rear',[0,1.88,-5.52])
   await shot('quarter',[-3.31,2.35,4.416])
   const rest=await p.evaluate(()=>window.sampleStorm)
   await p.keyboard.down('w')
   await p.waitForFunction(()=>window.sampleStorm.v>8)
   await p.keyboard.down('d')
   await p.waitForFunction(()=>Math.abs(window.sampleStorm.wheel)>.088)
   await shot('drive',[-2.52,2.38,3.52])
   const moving=await p.evaluate(()=>window.sampleStorm)
   assert(moving.v>0&&Math.abs(moving.wheel)>.068&&Math.abs(moving.steer)>.2)
   assert(moving.wheels.length===4&&moving.wheels.every((w,j)=>Math.abs(w[1]-rest.wheels[j][1])+Math.abs(w[3]-rest.wheels[j][3])>.002))
   assert.notDeepEqual(moving.arm,rest.arm)
   assert.deepEqual(errors,[])
   rows[name]={rest,moving,errors}
   console.log(name,'PASS steering & four wheels',moving.v,moving.wheel)
   await p.close()
 }
 fs.writeFileSync(path.join(__dirname,'steering.json'),JSON.stringify(rows,null,2))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
