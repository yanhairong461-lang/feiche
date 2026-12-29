// Directly exercise the game's real GLTF loader and distance switch in Chrome.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const fs=require('fs'),path=require('path')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage()
 await p.route('**/inspect.html',r=>r.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"./vendor/three/three.module.min.js"}}</script>'}))
 await p.goto('http://127.0.0.1:8021/inspect.html')
 const data=await p.evaluate(async()=>{
   const {GLTFLoader}=await import('./vendor/three/loaders/GLTFLoader.js')
   const {loadPair,seatDriver}=await import('./lineup.js')
   const loader=new GLTFLoader()
   const load=name=>loader.loadAsync('./assets/'+name+'.glb').then(g=>g.scene)
   const model=await loadPair(load,3,true),animate=seatDriver(model,3)
   const get=name=>model.getObjectByName(name)
   const sample=(t,d,brake)=>{
     animate({frontAngle:.35,vel:23,brake},t,false,.2,d,false)
     model.updateMatrixWorld(true)
     let tris=0
     model.traverse(o=>{if(o.isMesh)tris+=o.geometry.index.count/3})
     function bounds(name){
       const g=get(name).geometry;g.computeBoundingBox()
       return [g.boundingBox.min.z,g.boundingBox.max.z]
     }
     return {tris,front:bounds('running_lights'),rear:bounds('brake_lights'),
        brake:get('brake_lights').material.emissiveIntensity,head:get('helmet').rotation.y,
        feel:get('feel_l').rotation.x,steer:get('steering').rotation.z}
   }
   const near=sample(0,4,0)
   let far=sample(.1,36,1)
   for(let i=0;i<100&&far.tris===near.tris;i++){
     await new Promise(done=>setTimeout(done,50))
     far=sample(.2+i*.05,36,1)
   }
   return [near,far,sample(6.2,4,0)]
 })
 const [n,f,r]=data
 assert(n.tris>f.tris&&r.tris===n.tris)
 assert(data.every(row=>row.front[0]>0&&row.rear[1]<0))
 assert(f.brake>n.brake&&f.brake>r.brake&&f.feel!==n.feel&&Math.abs(f.steer)>.1)
 fs.writeFileSync(path.join(__dirname,'lod.json'),JSON.stringify(data,null,2))
 console.log('PASS',n.tris,f.tris,r.tris)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
