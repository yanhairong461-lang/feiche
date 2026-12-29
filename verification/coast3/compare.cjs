const {chromium}=require('playwright-core'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const before=require('./before.json'),after=require('./sample.json')
assert.deepEqual(before.samples,after.samples)
assert.equal(after.canvas.coast,'v3')
assert.equal(after.errors.length,0)
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try {
   const p=await b.newPage({viewport:{width:1360,height:1060}})
   await p.goto(pathToFileURL(__dirname+'/review.html').href)
   await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
   assert(await p.evaluate(()=>[...document.images].every(i=>i.naturalWidth>=792)))
   await p.locator('main').screenshot({path:__dirname+'/compare.jpg',quality:95})
   console.log('PASS',after.samples.length,'matched driving samples, three image sources')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
