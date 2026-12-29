// Replay time-based driver commands in the existing lab. The extra entry
// point is injected only in this Playwright context, never shipped in dist.
const {chromium}=require('playwright-core'),{spawn}=require('child_process'),assert=require('node:assert/strict')
const fs=require('fs'),path=require('path')
const file=n=>path.join(__dirname,n)
;(async()=>{
 const {tapes,run,inputAt}=await import('./tracks.mjs')
 const server=spawn(process.execPath,[file('../../web/lab/server.mjs')],{windowsHide:true})
 const errors=[],out=[]
 const url=await new Promise((ok,no)=>{
   server.once('error',no);server.stdout.once('data',d=>ok(d.toString().trim()));server.stderr.once('data',d=>no(Error(d)))
 })
 const browser=await chromium.launch({channel:'chrome'})
 try{
   const p=await browser.newPage({viewport:{width:1040,height:625}})
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-200))})
   await p.route('**/lab/drive.mjs',async route=>{
     const res=await route.fetch()
     const code=(await res.text()).replace('advance(input);bank-=dt;','if(!window.playTape)advance(input);bank-=dt;')
     await route.fulfill({response:res,body:code+'\nwindow.playTape=cmds=>{for(const cmd of cmds)advance(cmd);return {s:c.s,hits:c.hits,energy:c.energy,lines:history.length,mode:run.assistMode}}'})
   })
   await p.goto(url)
   await p.waitForFunction(()=>window.playTape!=null)
   assert.equal(await p.locator('#assist').inputValue(),'standard')
   for(const id of [1,2,3,4]){
     await p.selectOption('#road',String(id))
     for(const mode of ['easy','standard']){
       await p.selectOption('#assist',mode)
       const r=run(id,tapes[id],mode)
       const tape=r.log.map(row=>inputAt(row.i,tapes[id]))
       const mid=[0,231,219,264,405][id]
       await p.evaluate(a=>playTape(a),tape.slice(0,mid))
       if(mode==='standard'){
         await p.waitForTimeout(120)
         await p.screenshot({path:file('lab-'+id+'.jpg'),quality:93})
       }
       const result=await p.evaluate(a=>playTape(a),tape.slice(mid))
       assert(result.mode===mode&&!result.hits&&Math.abs(result.s-r.end)<1e-5&&Math.abs(result.energy-r.energy)<1e-6)
       if(mode==='standard'){
          const download=p.waitForEvent('download')
          await p.click('#csv');await (await download).saveAs(file('lab-'+id+'.csv'))
       }
       out.push({id,...result})
     }
   }
   assert(!errors.length)
   fs.writeFileSync(file('lab.json'),JSON.stringify({out,errors},null,2))
   console.log('PASS 8 lab replays and 4 CSV tracks',out.length)
 } finally{console.log(errors);server.kill();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
