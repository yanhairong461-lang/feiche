const {chromium}=require('playwright-core'),path=require('node:path'),{pathToFileURL}=require('node:url')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
   const p=await b.newPage({viewport:{width:1360,height:960}})
   for(const s of [718,740,760,779,804]){
     await p.goto(pathToFileURL(path.join(__dirname,'comparison/index.html')).href+'#'+s)
     await p.waitForFunction(s=>document.getElementById('next').src.endsWith('/'+s+'.jpg'),s)
     await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
     await p.screenshot({path:path.join(__dirname,'comparison',s+'.jpg'),quality:95,fullPage:true})
   }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
