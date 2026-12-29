// Capture face thumbnails from the real display meshes via Three.js.
const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage()
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(-750))})
 await p.route('**/portraits.html',r=>r.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"./vendor/three/three.module.min.js"}}</script>'}))
 await p.goto('http://127.0.0.1:8021/portraits.html')
 const photos=await p.evaluate(async()=>{
  const T=await import('three'),{buildPair}=await import('./lobby-cast.js'),{light}=await import('./lobby.js')
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
  renderer.setSize(288,288)
  const out=[]
  for(const id of [0,1,2,3,4,5,0,1]){
    const raw=out.length<2
    const pair=await buildPair(id,raw),d=pair.driver
    const scene=new T.Scene();light(scene,false);scene.add(d)
    const cam=new T.OrthographicCamera(-.5,.5,.5,-.5,.1,30)
    d.position.set(0,0,0);d.rotation.y=id===0?.38:.51;d.scale.setScalar(1)
    pair.update(.22)
    const target=raw?new T.Vector3(id===0?.057:0,id===0?.673:.786,.025):d.getObjectByName('helmet').position.clone()
    const span=raw?(id===0?.535:.72):[1.17,1.08,.93,1.14,1.11,.93][id]
    cam.position.set(target.x,target.y+.08,4);cam.lookAt(target)
    cam.zoom=1/span;cam.updateProjectionMatrix()
    renderer.render(scene,cam);out.push(renderer.domElement.toDataURL('image/webp',.94).split(',')[1])
  }
  return out
 })
 photos.forEach((s,i)=>fs.writeFileSync(path.join(__dirname,'../../web/dist/assets/lobby',['pilot','mika_pilot','shanshan','gulu','shidun','paopao','huobao','mika'][i]+'.webp'),Buffer.from(s,'base64')))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
