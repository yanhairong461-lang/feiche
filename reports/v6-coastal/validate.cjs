const validate=require('gltf-validator'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
 const result={}
 for(const name of ['lite','full','near','low']){
  const bytes=fs.readFileSync(path.join(__dirname,'../../web/dist/assets/coast6',name+'.glb'))
  const {info,issues}=await validate.validateBytes(bytes,{uri:name+'.glb',maxIssues:12})
  result[name]={bytes:bytes.length,triangles:info.totalTriangleCount,vertices:info.totalVertexCount,meshes:info.drawCallCount,materials:info.materialCount,issues}
  console.log(name,bytes.length,info.totalTriangleCount,issues.numErrors,issues.numWarnings)
  assert.equal(issues.numErrors,0)
 }
 fs.writeFileSync(path.join(__dirname,'performance/models.json'),JSON.stringify(result,null,2))
})().catch(e=>{console.error(e);process.exitCode=1})
