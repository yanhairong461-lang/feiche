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
  const pair=await buildPair(3,true),d=pair.driver
  const scene=new T.Scene();light(scene,false);scene.add(d)
  const cam=new T.OrthographicCamera(-.5,.5,.5,-.5,.1,30)
  d.position.set(0,0,0);d.rotation.y=.065;d.scale.setScalar(1)
  pair.update(.22)
  const target=new T.Vector3(.012,.533,.025)
  cam.position.set(target.x,target.y+.08,4);cam.lookAt(target)
  cam.zoom=1/.628;cam.updateProjectionMatrix()
  renderer.render(scene,cam)
  return renderer.domElement.toDataURL('image/webp',.94).split(',')[1]
 })
 fs.writeFileSync(path.join(__dirname,'../../web/dist/assets/lobby/gulu_pilot.webp'),Buffer.from(photos,'base64'))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
