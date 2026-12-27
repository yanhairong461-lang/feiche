// Standalone browser harness. Serve only local assets through intercepted Playwright requests.
const {chromium}=require('playwright-core')
const validator=require('gltf-validator')
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict')
const root=path.resolve(__dirname,'../../..')
const asset=path.join(root,'public/assets/characters/huobao.glb')
const vendor=path.join(root,'web/dist/vendor/three')
const data=fs.readFileSync(asset)
const prior=JSON.parse(fs.readFileSync(path.join(__dirname,'readback.json')))
async function main(){
 const sha256=require('node:crypto').createHash('sha256').update(data).digest('hex')
 assert.equal(sha256,prior.sha256)
 const result=await validator.validateBytes(data)
 console.log(result.issues)
 assert.equal(result.issues.numErrors+result.issues.numWarnings,0)
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
   const page=await browser.newPage({viewport:{width:520,height:624}})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   await page.route('**/*',route=>{
     const loc=new URL(route.request().url())
     if(loc.origin!=='http://localhost')return route.abort()
     const file=loc.pathname.slice(1)
     if(!file)return route.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/three.module.min.js"}}</script>'})
     if(file==='huobao.glb')return route.fulfill({path:asset,contentType:'model/gltf-binary'})
     if(!['three.module.min.js','three.core.min.js','loaders/GLTFLoader.js','utils/BufferGeometryUtils.js'].includes(file))return route.abort()
     return route.fulfill({path:path.join(vendor,file),contentType:'text/javascript'})
   })
   await page.goto('http://localhost/')
   const sample=await page.evaluate(async()=>{
     const T=await import('three')
     const {GLTFLoader}=await import('/loaders/GLTFLoader.js')
     const g=await new GLTFLoader().loadAsync('/huobao.glb')
     const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
     renderer.setSize(520,624)
     document.body.appendChild(renderer.domElement)
     const scene=new T.Scene(),cam=new T.OrthographicCamera(-.94,.94,1.128,-1.128,.1,20)
     scene.background=new T.Color(0x364452)
     scene.add(g.scene,new T.HemisphereLight(0xfffafa,0xb7b8da,1.75))
     const key=new T.DirectionalLight(0xffe2b9,2.01)
     key.position.set(-3,4,5)
     scene.add(key)
     cam.position.set(-4.3,1.65,6)
     cam.lookAt(0,.99,0)
     let meshes=[]
     g.scene.traverse(n=>{if(n.isSkinnedMesh)meshes.push(n)})
     const [o]=meshes,m=o.material
     const mixer=new T.AnimationMixer(g.scene)
     mixer.clipAction(g.animations[0]).play()
     const frames=[]
     for(const time of [0,31/30,1.5,2.6,3]){
       mixer.setTime(time)
       renderer.render(scene,cam)
       const gl=renderer.getContext(),pixels=new Uint8Array(520*624*4)
       gl.readPixels(0,0,520,624,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
       let red=0
       for(let i=0;i<pixels.length;i+=4)if(pixels[i]>110&&pixels[i]>pixels[i+1]*1.9)red++
       frames.push({time,red,glError:gl.getError(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles})
     }
     return {three:T.REVISION,skinned:meshes.length,joints:o.skeleton.bones.length,clip:g.animations[0].name,seconds:g.animations[0].duration,
       maps:['map','normalMap','roughnessMap','metalnessMap','aoMap'].filter(k=>m[k]),frames}
   })
   const output=path.join(__dirname,'proofs')
   fs.mkdirSync(output,{recursive:true})
   await page.screenshot({path:path.join(output,'web.png')})
   console.log(sample,errors)
   assert.equal(sample.skinned,1)
   assert.equal(sample.joints,prior.joints)
   assert.equal(sample.maps.length,5)
   assert.equal(sample.seconds,3)
   assert.ok(sample.frames.every(f=>f.red>5000&&f.glError===0&&f.calls===1&&f.triangles===prior.triangles))
   assert.ok(new Set(sample.frames.map(f=>f.red)).size>=4)
   assert.deepEqual(errors,[])
   fs.writeFileSync(path.join(__dirname,'web_check.json'),JSON.stringify({sha256,validator:result.validatorVersion,issues:result.issues,chrome:browser.version(),...sample},null,2)+'\n')
   console.log('PASS isolated WebGL')
 } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
