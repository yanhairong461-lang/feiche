// Equal-size character-only comparison. The previous 9,790-triangle GLB was never a seat rig.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const {chromium}=require('playwright-core'),validator=require('gltf-validator')
const project=path.join(__dirname,'../../..'),vendor=path.join(project,'web/dist/vendor/three')
const files=['public/assets/characters/huobao.glb','web/dist/assets/characters/huobao_v09_lod0.glb','web/dist/assets/characters/huobao_v09_lod1.glb']
;(async()=>{
const summary=[]
for(const f of files){
 const data=fs.readFileSync(path.join(project,f))
 const result=await validator.validateBytes(data)
 const gltf=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)))
 const names=gltf.skins[0].joints.map(i=>gltf.nodes[i].name).sort()
 if(summary.length)assert.deepEqual(names,summary[0].names)
 console.log(f,result.issues)
 assert.equal(result.issues.numErrors+result.issues.numWarnings,0)
 summary.push({file:f,bytes:data.length,names,validation:result.issues})
}
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:804,height:1428}})
 await page.route('**/*',r=>{
   const url=new URL(r.request().url()),f=url.pathname.slice(1)
   if(url.origin!=='http://localhost')return r.abort()
   if(!f)return r.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><link rel="icon" href="data:,"><script type=importmap>{"imports":{"three":"/three.module.min.js"}}</script>'})
   if(/^[012]\.glb$/.test(f))return r.fulfill({contentType:'model/gltf-binary',path:path.join(project,files[Number(f[0])])})
   if(!['three.module.min.js','three.core.min.js','loaders/GLTFLoader.js','utils/BufferGeometryUtils.js'].includes(f))return r.abort()
   return r.fulfill({contentType:'text/javascript',path:path.join(vendor,f)})
 })
 await page.goto('http://localhost/')
 const samples=await page.evaluate(async()=>{
    const T=await import('three')
    const {GLTFLoader}=await import('/loaders/GLTFLoader.js')
    const renderer=new T.WebGLRenderer({antialias:true})
    renderer.setSize(804,1428)
    document.body.appendChild(renderer.domElement)
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-.91,.91,1.616,-1.616,.1,40)
    scene.add(new T.HemisphereLight(0xfffafa,0xb7b8da,1.75))
    const key=new T.DirectionalLight(0xffe2b9,2.01)
    key.position.set(-3,4,5)
    scene.add(key)
    cam.position.set(-4.3,1.65,6)
    cam.lookAt(-.05,.99,0)
    const loader=new GLTFLoader(),models=[]
    for(let i=0;i<3;i++){
      const gltf=await loader.loadAsync(i+'.glb')
      const mixer=new T.AnimationMixer(gltf.scene)
      mixer.clipAction(T.AnimationClip.findByName(gltf.animations,'huobao_standing_idle')).play()
      let mesh
      gltf.scene.traverse(o=>{if(o.isSkinnedMesh)mesh=o})
      models.push({mixer,root:gltf.scene,result:{joints:mesh.skeleton.bones.length,clips:gltf.animations.map(a=>a.name),
       pbr:['map','aoMap','roughnessMap','metalnessMap','normalMap'].every(k=>!!mesh.material[k]),runs:[]}})
    }
    for(const i of [0,1,2,2,1,0]){
      const model=models[i]
      scene.add(model.root)
      let start,n=0
      await new Promise(resolve=>{
        function tick(t){
          model.mixer.setTime(n/60);renderer.render(scene,cam)
          if(n===40)start=t
          if(n===280){
            model.result.runs.push(+(240000/(t-start)).toFixed(2))
            model.result.calls=renderer.info.render.calls
            model.result.triangles=renderer.info.render.triangles
            model.result.error=renderer.getContext().getError()
            resolve()
          }else{n++;requestAnimationFrame(tick)}
        }
        requestAnimationFrame(tick)
      })
      scene.remove(model.root)
    }
    return models.map(m=>m.result)
 })
 console.log(samples)
 samples.forEach((s,i)=>{
   assert(s.pbr&&s.calls===1&&s.error===0&&s.joints===37)
   assert.equal(s.triangles,[9790,16117,9327][i])
   Object.assign(summary[i],s)
 })
 fs.mkdirSync(path.join(__dirname,'checks'),{recursive:true})
 fs.writeFileSync(path.join(__dirname,'checks/compare.json'),JSON.stringify({chrome:browser.version(),validator:validator.version(),summary},null,2)+'\n')
 console.log('PASS comparison')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
