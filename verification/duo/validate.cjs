const validator=require('gltf-validator'), fs=require('fs'),path=require('path'),assert=require('assert/strict')
const folder=path.join(__dirname,'../../web/dist/assets/pilot')
;(async()=>{
 const report={}
 for(const key of ['shidun','paopao'])for(const kind of ['kart','driver','standing']){
   let layout,atlas
   for(const lod of (kind==="standing"?[0]:[0,1])){
     const file=kind==='standing'?'../lobby/'+key+'.glb':key+'_'+kind+lod+'.glb',bytes=fs.readFileSync(path.join(folder,file))
     const {issues}=await validator.validateBytes(bytes)
     const end=20+bytes.readUInt32LE(12),doc=JSON.parse(bytes.toString('utf8',20,end))
     const images=doc.images.map(i=>{
       const v=doc.bufferViews[i.bufferView],start=end+8+v.byteOffset
       return require('crypto').createHash('sha256').update(bytes.subarray(start,start+v.byteLength)).digest('hex')
     })
     const nodes=doc.nodes.map(n=>[n.name,n.translation,n.rotation,n.scale,doc.meshes[n.mesh].primitives.map(p=>doc.materials[p.material].name)])
     if(lod){assert.deepEqual(layout,nodes);assert.deepEqual(atlas,images)}else{layout=nodes;atlas=images}
     assert.equal(images.length,3)
     const tris=doc.nodes.reduce((sum,n)=>sum+doc.meshes[n.mesh].primitives.reduce((s,p)=>s+doc.accessors[p.indices].count/3,0),0)
     if(kind==='driver')assert.deepEqual(nodes.map(n=>n[0]).sort(),['arm_l','arm_r','helmet','pilot',...(key==='paopao'?['tail']:[])])
     else if(kind==='kart')assert.equal(nodes.filter(n=>n[0].startsWith('wheel_')).length,4)

     if(kind!=='standing')assert(tris<(kind==='kart'?15000:10000)&&bytes.length<512000)
     report[file]={tris,bytes:bytes.length,errors:issues.numErrors,warnings:issues.numWarnings,info:issues.numInfos}
     if(issues.numErrors+issues.numWarnings)console.log(file,issues.messages.filter(m=>m.severity<2).slice(0,3))
   }
 }
 console.table(report)
 fs.writeFileSync(path.join(__dirname,'gltf.json'),JSON.stringify(report,null,2))
 assert(Object.values(report).every(s=>!s.errors&&!s.warnings))
})().catch(e=>{console.error(e);process.exitCode=1})
