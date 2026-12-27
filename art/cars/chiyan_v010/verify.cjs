const {chromium}=require('playwright-core'),{spawn}=require('node:child_process')
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
 const glb=[]
 for(const level of [0,1]){
   const bytes=fs.readFileSync(path.join(__dirname,'../../../web/dist/assets/cars/chiyan_fit_lod'+level+'.glb'))
   const {issues}=await require('gltf-validator').validateBytes(bytes)
   assert.equal(issues.numErrors+issues.numWarnings,0)
   assert(bytes.length<512000)
   glb.push({bytes:bytes.length,issues})
 }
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
    const {rigChiyan,loadChiyan}=await import('/chiyan.js')
    const {roadSampler,chassisHeading,groundRoadster}=await import('/road-contact.js')
    const {TRACK}=await import('/race.js')
    const sample=roadSampler((await loader.loadAsync('/assets/windmill_mountain.glb')).scene.getObjectByName('Road_Surface_and_Markings'))
    const model=await loadChiyan(loader,()=>{throw Error('asset fallback')})
    const find=name=>model.getObjectByName(name)
    const wheels=model.children.filter(o=>o.name.startsWith('wheel_'))
    for(const w of wheels){w.userData.rest=w.position.clone();w.userData.radius=w.position.y}
    const front=find('wheel_front_l').position,rear=find('wheel_back_l').position
    const car={model,wheels,group:new T.Group(),axles:new T.Vector4(front.x,front.z,rear.x,rear.z)}
    const rig=rigChiyan(car,loader,canvas)
    const finish=find('scarlet_body').material
    if(![finish.map,finish.roughnessMap,finish.metalnessMap,finish.aoMap,finish.normalMap].every(t=>t?.image?.width===512))throw Error('missing maps')
    let travel=0,swing=0,maxError=0,contacts=0
    const foot=new T.Vector3()
    for(let i=0;i<TRACK.pts.length;i++)for(const lat of [-4.65,-4.52,-4.4,-4.12,-2,0,2,4.12,4.4,4.52,4.65]){
      const q=TRACK.at(i*TRACK.ds,lat)
      for(const slip of [-.34,0,.34]){
        groundRoadster(car,q,chassisHeading(q,lat,slip),sample)
        rig({vel:22},0,false,8)
        for(const w of wheels){
          foot.copy(w.position)
          foot.y-=w.userData.radius
          foot.applyQuaternion(car.group.quaternion).add(car.group.position)
          maxError=Math.max(maxError,Math.abs(foot.y-sample(foot.x,foot.z,NaN,q.y)))
          travel=Math.max(travel,w.position.distanceTo(w.userData.rest))
          contacts++
        }
        swing=Math.max(swing,Math.abs(find('link_front_l').rotation.z))
      }
    }
    rig({vel:16},.1,false,8)
    const brake=find('brake_lights').material.emissiveIntensity
    rig({vel:16},.32,false,8)
    const cruise=find('brake_lights').material.emissiveIntensity
    await mountDragon(loader,car,canvas)
    const triangles=()=>model.children.reduce((s,n)=>s+(n.geometry?.index.count||0)/3,0)
    const switchLog=[]
    let gripOffset=0,driftOffset=0
    const v=(...a)=>new T.Vector3(...a)
    let spikes=[];let t=0,overlap=0,handError=0,driftError=0,maxJump=0,first=null,won=0
    function tick(steer,drift,dist,win=false){
      t+=1/60
      car.dragon({steer,drift,boost:0},t,false,0,dist,win)
      rig({vel:22,drift},t,false,dist)
      if(canvas.dataset.car!==switchLog.at(-1)?.level)switchLog.push({level:canvas.dataset.car,triangles:triangles()})
      car.model.updateMatrixWorld(true)
      const skinned=[]
      car.model.traverseVisible(n=>{if(n.isSkinnedMesh)skinned.push(n)})
      if(skinned.length!==1)overlap++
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
        const scale=model.userData.redline.pilotScale
        const angle0=.107*Math.PI
        const socket=find('steering').localToWorld(v(s*.215*Math.cos(angle0),.192*Math.sin(angle0),-.064*Math.sin(angle0)).multiplyScalar(scale))
        if(drift)driftOffset=Math.max(driftOffset,socket.distanceTo(hand))
        else gripOffset=Math.max(gripOffset,socket.distanceTo(hand))
        const local=hand.clone().sub(v(0,-.042*(scale-1),0)).divideScalar(scale).sub(v(0,1.19,.317)),up=v(0,.192,-.064)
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
    return {travel,swing,maxError,contacts,brake,cruise,switchLog,gripOffset,driftOffset,spikes:spikes.slice(0,4),levels,overlap,handError,driftError,maxJump,won}
  })
  output.glb=glb
  console.log(output)
  assert(output.maxError<.0001&&output.swing>0&&output.travel>0)
  assert(output.brake>output.cruise)
  assert(output.gripOffset<.022&&output.driftOffset<.026)
  assert.deepEqual(output.switchLog.map(x=>x.triangles),[14000,8278,14000])
  assert.deepEqual(output.levels,['v09-lod0','v09-lod1','v09-lod1','v09-lod0'])
  assert.equal(output.overlap,0)
  assert(output.maxJump<.07)
  assert(output.won>1.7&&output.handError<.018&&output.driftError<.048)
  fs.writeFileSync(path.join(__dirname,'checks/fit_verify.json'),JSON.stringify(output,null,2)+'\n')
  console.log('PASS runtime gestures')
 }finally{if(browser)await browser.close();srv.kill()}
})().catch(e=>{console.error(e);process.exitCode=1})
