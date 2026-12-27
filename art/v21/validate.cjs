const validator=require('gltf-validator')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const folder=path.join(__dirname,'../../web/dist/assets/v21')
const measurements=require('./dimensions.json')
;(async()=>{
  const results={},atlas=new Map()
  for(const name of Object.keys(measurements)){
    for(const kind of ['kart','driver']){
      let near
      for(const level of [0,1]){
        const file=name+'_'+kind+level+'.glb'
        const bytes=fs.readFileSync(path.join(folder,file))
        const {issues}=await validator.validateBytes(bytes)
        const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
        assert.equal(doc.images.length,3)
        for(const im of doc.images){
          const v=doc.bufferViews[im.bufferView],start=28+bytes.readUInt32LE(12)+(v.byteOffset||0)
          const png=bytes.subarray(start,start+v.byteLength)
          if(!atlas.has(im.name))atlas.set(im.name,png)
          assert(png.equals(atlas.get(im.name)),file+' '+im.name)
        }
        const slots={}
        let tris=0
        for(const n of doc.nodes){
          const mesh=doc.meshes[n.mesh]
          slots[n.name]=[n.translation,n.rotation,mesh.primitives.map(p=>doc.materials[p.material].name)]
          for(const p of mesh.primitives)tris+=doc.accessors[p.indices].count/3
        }
        const mat=doc.materials.find(m=>m.name==='v21_coach')
        assert(mat.normalTexture&&mat.pbrMetallicRoughness.baseColorTexture&&mat.occlusionTexture)
        assert(tris<(kind==='kart'?15000:10000)&&bytes.length<512000)
        if(kind==='kart'){
          assert.equal(Object.keys(slots).filter(n=>n.startsWith('wheel_')).length,4)
          assert(slots.wheel_front_l[0][2]>0&&slots.wheel_back_l[0][2]<0)
        }
        if(level)assert.deepEqual(slots,near)
        else near=slots
        results[file]={tris,size:bytes.length,errors:issues.numErrors,warnings:issues.numWarnings}
        if(issues.numErrors||issues.numWarnings)console.log(file,issues.messages.slice(0,2))
      }
    }
  }
  assert.equal(atlas.size,3)
  fs.writeFileSync(path.join(__dirname,'checks','gltf.json'),JSON.stringify(results,null,2))
  assert(Object.values(results).every(o=>o.errors+o.warnings===0))
  console.log('PASS',Object.keys(results).length,'GLB files')
})().catch(e=>{console.error(e);process.exitCode=1})
