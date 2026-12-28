const {chromium}=require('playwright-core'),{spawn}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
;(async()=>{
 const mika=process.argv.includes('--mika'),pilot=mika||process.argv.includes('--pilot')
 const srv=spawn(process.execPath,['web/server.mjs'],{cwd:path.join(__dirname,'../..'),env:{...process.env,PORT:'0',LAN:'0'},windowsHide:true})
 let browser
 try{
  const base=await new Promise(r=>srv.stdout.once('data',s=>r(s.toString().split(' ')[2])))
  browser=await chromium.launch({channel:'chrome'})
  const p=await browser.newPage()
  await p.route(base+'/',r=>r.fulfill({contentType:'text/html',body:'<script type=importmap>{"imports":{"three":"/vendor/three/three.module.min.js"}}</script>'}))
  await p.goto(base)
  const rows=await p.evaluate(async ({pilot,mika})=>{
    const T=await import('three'),{GLTFLoader}=await import('/vendor/three/loaders/GLTFLoader.js')
    const {names,loadPair,seatDriver}=await import('/lineup.js')
    const {roadSampler,chassisHeading,groundRoadster}=await import('/road-contact.js')
    const {TRACK}=await import('/race.js')
    const loader=new GLTFLoader()
    const load=async n=>(await loader.loadAsync('/assets/'+n+'.glb')).scene
    const sample=roadSampler((await load('windmill_mountain')).getObjectByName('Road_Surface_and_Markings'))
    const rows=[],textures=new Set()
    for(const [id,name] of names.entries()){
      if(pilot&&id!==Number(mika))continue
      const model=await loadPair(load,id,pilot),find=n=>model.getObjectByName(n)
      model.traverse(o=>{
        if(o.isMesh&&o.material.name==='v21_coach'){
          const m=o.material
          for(const t of [m.map,m.normalMap,m.aoMap,m.roughnessMap,m.metalnessMap]){
            if(t?.image?.width!==256)throw Error('Atlas missing')
            textures.add(t)
          }
        }
      })
      const wheels=model.children.filter(o=>o.name.startsWith('wheel_'))
      for(const w of wheels){w.userData.rest=w.position.clone();w.userData.radius=w.position.y}
      const a=find('wheel_front_l').position,b=find('wheel_back_l').position
      const car={model,wheels,group:new T.Group(),axles:new T.Vector4(a.x,a.z,b.x,b.z)}
      const rig=seatDriver(model,id)
      let maxError=0,travel=0,contacts=0,handError=0
      const foot=new T.Vector3()
      let blink=0,open=1
      for(let i=0;i<TRACK.pts.length;i++)for(const lat of [-4.65,-4.52,-4.4,-4.12,-2,0,2,4.12,4.4,4.52,4.65]){
        const q=TRACK.at(i*TRACK.ds,lat)
        for(const slip of [-.34,0,.34]){
          groundRoadster(car,q,chassisHeading(q,lat,slip),sample)
          for(const w of wheels){
            foot.copy(w.position)
            foot.y-=w.userData.radius
            foot.applyQuaternion(car.group.quaternion).add(car.group.position)
            maxError=Math.max(maxError,Math.abs(foot.y-sample(foot.x,foot.z,NaN,q.y)))
            travel=Math.max(travel,w.position.distanceTo(w.userData.rest))
            contacts++
          }
        }
      }
      const rim=find('steering'),near=find('coachwork').geometry
      const arms=['l','r'].map((s,i)=>{
        const arm=find('arm_'+s),grip=new T.Vector3(i?-.223:.223,0,0)
        return {arm,grip,rest:grip.clone().add(rim.position).sub(arm.position).applyQuaternion(arm.quaternion.clone().invert()).divide(arm.scale)}
      })
      for(let j=0;j<180;j++){
        rig({vel:22,steer:Math.sin(j/15),drift:j>60,boost:j>125?1:0},j/60,false,.4,9,false)
        if(pilot&&!mika){
          const value=find('helmet').morphTargetInfluences[0]
          blink=Math.max(blink,value);open=Math.min(open,value)
        }
        model.updateMatrixWorld(true)
        for(const {arm,grip,rest} of arms)
          handError=Math.max(handError,arm.localToWorld(rest.clone()).distanceTo(rim.localToWorld(grip.clone())))
      }
      rig({vel:10},3,false,0,25,false)
      const bright=find('brake_lights').material.emissiveIntensity
      for(let j=1;j<=120&&find('coachwork').geometry===near;j++){
        await new Promise(r=>setTimeout(r,25))
        rig({vel:10},3+j/40,false,0,25,false)
      }
      const distant=find('coachwork').geometry
      rig({vel:10},7,false,0,10,false)
      const brake=bright>find('brake_lights').material.emissiveIntensity
      if(pilot&&!mika&&!(blink>.95&&open<.01&&find('helmet').morphTargetDictionary.Blink===0))throw Error('Blink')
      rows.push({name,...(pilot&&!mika?{blink,open}:{}),contacts,maxError,travel,handError,brake,switched:distant!==near&&find('coachwork').geometry===near})
    }
    if(!pilot&&textures.size!==3)throw Error('Atlas count '+textures.size)
    return rows
  },{pilot,mika})
  console.table(rows)
  for(const r of rows)assert(r.contacts>0&&r.maxError<.0001&&r.handError<.0001&&r.switched&&r.brake)
  fs.writeFileSync(path.join(pilot?path.resolve(__dirname,mika?'../../verification/mika':'../../verification/pilot'):path.join(__dirname,'checks'),'road.json'),JSON.stringify(rows,null,2))
  console.log('PASS contact, steering, braking, LOD')
 }finally{if(browser)await browser.close();srv.kill()}
})().catch(e=>{console.error(e);process.exitCode=1})
