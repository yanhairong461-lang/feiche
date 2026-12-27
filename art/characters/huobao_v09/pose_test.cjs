const {chromium}=require('playwright-core'),{spawn}=require('node:child_process')
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
 const srv=spawn(process.execPath,['web/server.mjs'],{cwd:path.join(__dirname,'../../..'),env:{...process.env,PORT:'0',LAN:'0'},windowsHide:true})
 const base=await new Promise(r=>srv.stdout.once('data',s=>r(s.toString().split(' ')[2])))
 let browser
 try{
  browser=await chromium.launch({channel:'chrome'})
  const p=await browser.newPage()
  await p.route(base+'/',r=>r.fulfill({contentType:'text/html',body:'<script type=importmap>{"imports":{"three":"/vendor/three/three.module.min.js"}}</script><canvas></canvas>'}))
  await p.goto(base)
  const output=await p.evaluate(async()=>{
    const T=await import('three'),{mountDragon}=await import('/huobao.js')
    const {GLTFLoader}=await import('/vendor/three/loaders/GLTFLoader.js')
    const loader=new GLTFLoader(),canvas=document.querySelector('canvas')
    const car={model:(await loader.loadAsync('/assets/huobao_p1.glb')).scene}
    await mountDragon(loader,car,canvas)
    const v=(...a)=>new T.Vector3(...a)
    let spikes=[];let t=0,overlap=0,handError=0,driftError=0,maxJump=0,first=null,won=0
    function tick(steer,drift,dist,win=false){
      t+=1/60
      car.dragon({steer,drift,boost:0},t,false,0,dist,win)
      car.model.updateMatrixWorld(true)
      const skinned=[]
      car.model.traverseVisible(n=>{if(n.isSkinnedMesh)skinned.push(n)})
      if(skinned.length!==1||car.model.getObjectByName('huobao').visible)overlap++
      const sk=skinned[0].skeleton
      for(const s of [-1,1]){
        const idx=sk.bones.findIndex(b=>b.name==='hand'+(s===1?'L':'R'))
        const rest=s===1?v(.541,1.596,.141):v(-.335,.995,.13)
        rest.addScaledVector((s===1?v(-.41,1,0):v(.96,-.28,0)).normalize(),.078);rest.z+=.062
        const hand=rest.applyMatrix4(sk.boneInverses[idx]).applyMatrix4(sk.bones[idx].matrixWorld)
        if(s>0){
          if(first){
            const distance=first.distanceTo(hand)
            if(distance>.07)spikes.push([t,distance,win,hand.toArray()])
            maxJump=Math.max(maxJump,distance)
          }
          first=hand.clone()
          if(win)won=Math.max(won,hand.y)
        }
        if(win)continue
        const local=hand.sub(v(0,1.19,.317)),up=v(0,.192,-.064)
        const y=local.dot(up)/up.lengthSq()
        const angle=Math.atan2(y,local.x/.218)
        const err=local.distanceTo(up.multiplyScalar(Math.sin(angle)).add(v(.218*Math.cos(angle),0,0)))
        if(drift)driftError=Math.max(driftError,err)
        else handError=Math.max(handError,err)
      }
      return canvas.dataset.huobao
    }
    for(let i=0;i<360;i++)tick(Math.sin(i/28),i>=180,8)
    const levels=[tick(0,false,8)]
    for(let i=0;i<100;i++){
      if(tick(0,false,24)==='v09-lod1')break
      await new Promise(r=>setTimeout(r,32))
    }
    for(const d of [24,11,8])levels.push(tick(0,false,d))
    for(let i=0;i<200;i++)tick(0,false,8,true)
    return {spikes:spikes.slice(0,4),levels,overlap,handError,driftError,maxJump,won}
  })
  console.log(output)
  assert.deepEqual(output.levels,['v09-lod0','v09-lod1','v09-lod1','v09-lod0'])
  assert.equal(output.overlap,0)
  assert(output.maxJump<.07)
  assert(output.won>1.7&&output.handError<.018&&output.driftError<.048)
  fs.writeFileSync(path.join(__dirname,'checks/poses.json'),JSON.stringify(output,null,2)+'\n')
  console.log('PASS runtime gestures')
 }finally{if(browser)await browser.close();srv.kill()}
})().catch(e=>{console.error(e);process.exitCode=1})
