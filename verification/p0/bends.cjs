const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {open,save}=require('./browser.cjs')
async function run(b,mode){
 const {p,at,shot,read,errors}=await open(b)
 await p.locator('[data-kind=solo]').tap()
 await p.locator('#start').tap()
 const short=mode==='short',link=mode==='s-link',entry=short?135:link?430:745
 const key=(button,down)=>down?p.keyboard.down(button):p.keyboard.up(button)
 await key('w',true)
 if(link){
   await at(414);await key('w',false);await key('s',true)
   await at(424);await key('s',false);await key('w',true)
 }
 await at(entry)
 const start=await read()
 if(link)await key('w',false)
 await key('Shift',true);await key('d',true)
 await at(entry+(short?11:link?17:7))
 await key('d',false)
 if(!short){
   if(link){await at(454);await key('w',true)}
   await at(link?469:766)
   await key('a',true)
   await at(link?483:781)
   await key('a',false)
 }
 await at(short?154:link?495:797)
 const exit=await read()
 await key('Shift',false)
 await shot(mode)
 await at(exit.s+20)
 const recovered=await read()
 const trace=await p.evaluate(s=>trace.filter(c=>c.s>=s),entry)
 save(mode,{start,exit,recovered,trace,errors})
 const phases=new Set(trace.map(c=>c.phase))
 const angles=trace.map(c=>c.slip*180/Math.PI)
 console.log(mode,start.s,exit.s,Math.min(...angles),Math.max(...angles),exit.energy,exit.hits-start.hits,[...phases])
 assert(phases.has('entry')&&phases.has('hold')&&phases.has('recover'))
 assert(Math.min(...angles)<-20)
 if(link)for(const dir of [-1,1])assert(trace.some(v=>v.phase==='hold'&&v.slip*dir>.35))
 if(!short)assert(phases.has('counter')&&Math.max(...angles)>20)
 assert(exit.energy>0&&exit.energy<1&&!exit.boost)
 assert.equal(exit.hits,start.hits)
 assert.deepEqual(errors,[])
 await p.close()
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{for(const mode of process.argv.length>2?process.argv.slice(2):['short','s-bend','s-link'])await run(b,mode)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
