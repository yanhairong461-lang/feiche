// Directly exercise the game's real GLTF loader and distance switch in Chrome.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const fs=require('fs'),path=require('path')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage()
 await p.route('**/inspect.html',r=>r.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"./vendor/three/three.module.min.js"}}</script>'}))
 await p.goto(process.env.DUO_URL+'inspect.html')
 const report={}
 for(const id of [4,5]){
 const data=await p.evaluate(async id=>{
   const T=await import('three')
   const {footprints}=await import('./contacts.js')
   const {GLTFLoader}=await import('./vendor/three/loaders/GLTFLoader.js')
   const {loadPair,seatDriver}=await import('./lineup.js')
   const loader=new GLTFLoader()
   const load=name=>loader.loadAsync('./assets/'+name+'.glb').then(g=>g.scene)
   const model=await loadPair(load,id,true),animate=seatDriver(model,id)
   const get=name=>model.getObjectByName(name)
   const sample=(t,d,brake)=>{
     animate({frontAngle:t>7?-.38:.35,vel:23,brake},t,false,.2,d,false)
     model.updateMatrixWorld(true)
     let tris=0
     model.traverse(o=>{if(o.isMesh)tris+=o.geometry.index.count/3})
     function bounds(name){
       const g=get(name).geometry;g.computeBoundingBox()
       return [g.boundingBox.min.z,g.boundingBox.max.z]
     }
     const hull=new T.Box3(),pt=new T.Vector3()
     let ground=0,gap=0,contact=0
     for(const side of ['l','r']){
       const grip=new T.Vector3(side==='l'?.223:-.223,0,0)
       get('steering').localToWorld(grip)
       const arm=get('arm_'+side),pos=arm.geometry.attributes.position
       let nearest=Infinity
       for(let j=0;j<pos.count;j++)nearest=Math.min(nearest,pt.fromBufferAttribute(pos,j).applyMatrix4(arm.matrixWorld).distanceTo(grip))
       gap=Math.max(gap,nearest)
       // Find a rim surface sample touching each hand, not the hand's pivot.
       const wheel=get('steering'),rim=wheel.geometry.attributes.position
       let delta=Infinity
       const triangle=new T.Triangle(),index=arm.geometry.index
       for(let j=0;j<rim.count;j++){
         const target=new T.Vector3().fromBufferAttribute(rim,j).applyMatrix4(wheel.matrixWorld)
         if(target.distanceTo(grip)>.105)continue
         for(let k=0;k<index.count;k+=3){
           triangle.a.fromBufferAttribute(pos,index.getX(k)).applyMatrix4(arm.matrixWorld)
           triangle.b.fromBufferAttribute(pos,index.getX(k+1)).applyMatrix4(arm.matrixWorld)
           triangle.c.fromBufferAttribute(pos,index.getX(k+2)).applyMatrix4(arm.matrixWorld)
           delta=Math.min(delta,triangle.closestPointToPoint(target,pt).distanceTo(target))
         }
       }
       contact=Math.max(contact,delta)
       for(const row of ['front','back']){
         const tire=get('wheel_'+row+'_'+side),p=tire.geometry.attributes.position
         hull.expandByObject(tire,true)
         for(let i=0;i<72;i++){
           const a=i*Math.PI/36
           let down=0
           for(let j=0;j<p.count;j++)down=Math.max(down,p.getY(j)*Math.cos(a)+p.getZ(j)*Math.sin(a))
           ground=Math.max(ground,Math.abs(tire.position.y-down))
         }
       }
     }
     hull.expandByObject(get('coachwork'),true)
     const size=hull.getSize(new T.Vector3())
     return {tris,ground,contact,gap,width:size.x,length:size.z,footprint:footprints[id],front:bounds('running_lights'),rear:bounds('brake_lights'),
        brake:get('brake_lights').material.emissiveIntensity,head:get('helmet').rotation.y,
        tail:get('tail')?.rotation.y,steer:get('steering').rotation.z}
   }
   const near=sample(0,4,0)
   let far=sample(.1,36,1)
   for(let i=0;i<100&&far.tris===near.tris;i++){
     await new Promise(done=>setTimeout(done,50))
     far=sample(.2+i*.05,36,1)
   }
   const all=[near,far,sample(6.2,4,0)]
   for(let i=0;i<15;i++)all.push(sample(7.01+i*.06,i%2?34:4,0))
   return all
 },id)
 const [n,f,r]=data
 assert(n.tris>f.tris&&r.tris===n.tris)
 assert(data.every(row=>row.front[0]>0&&row.rear[1]<0))
 assert(f.brake>n.brake&&f.brake>r.brake&&Math.abs(f.steer)>.1)
 {
   // Real camera-distance switching measured above.
   assert(data.every(row=>row.contact<.008&&row.ground<.005&&Math.abs(row.width-row.footprint[0])<.025&&Math.abs(row.length-row.footprint[1])<.025))
 }
 report[id]=data
 console.log(id,n.tris,f.tris,r.tris,'wheel',n.ground,f.ground,'rim',Math.max(...data.map(row=>row.contact)),'hull',n.width,n.length,n.footprint)
 }
 fs.writeFileSync(path.join(__dirname,'lod.json'),JSON.stringify(report,null,2))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
