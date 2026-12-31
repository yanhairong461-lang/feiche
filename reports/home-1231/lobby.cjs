const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict')
require('../v6.2/local.cjs')(async base=>{
 const b=await chromium.launch({channel:'chrome',args:['--autoplay-policy=user-gesture-required']})
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2})
 const errors=[],report={errors,drivers:[]}
 p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
 p.on('console',e=>{if(e.type()==='error'||/回退|失败|Missing/.test(e.text())){errors.push(e.text().slice(0,480));console.log(errors.at(-1))}})
 await p.addInitScript(()=>{
   window.levels=[]
   const connect=AudioNode.prototype.connect
   AudioNode.prototype.connect=function(dst,...args){
     if(this instanceof WaveShaperNode&&dst===this.context.destination){
       const meter=this.context.createAnalyser(),d=new Float32Array(2048)
       connect.call(this,meter)
       setInterval(()=>{
         meter.getFloatTimeDomainData(d)
         let peak=0,sum=0
         for(const x of d){peak=Math.max(peak,Math.abs(x));sum+=x*x}
         levels.push({t:performance.now(),peak,rms:Math.sqrt(sum/d.length)})
       },50)
     }
     return connect.call(this,dst,...args)
   }
 })
 try{
 await p.goto(base+'/?fleet=pilot&quality=mobile&coast=v6')
 await p.locator('#stage').tap()
 const select=i=>p.locator('.racer').nth(i).tap()
 for(let i=0;i<6;i++){
   if(i)await select(i)
   await p.waitForSelector('#stage[data-driver="'+i+'"][data-motion=arrival]',{timeout:13000})
   await p.evaluate(()=>{window.levels=[];window.sample={start:performance.now(),times:[],rack:0,rpm:0};requestAnimationFrame(function step(t){
     const d=document.getElementById('stage').dataset
     sample.times.push(t)
     sample.rack=Math.max(sample.rack,Math.abs(+d.steer||0));sample.rpm=Math.max(sample.rpm,+d.rpm||0)
     if(d.motion==='idle'){sample.finish=performance.now();return}
     requestAnimationFrame(step)
   })})
   if(i===0){await p.waitForTimeout(2250);await p.screenshot({path:__dirname+'/turn.jpg'})}
   await p.waitForFunction(()=>sample.finish,null,{timeout:14000})
   await p.waitForTimeout(580)
   await p.screenshot({path:__dirname+'/park-'+i+'.jpg',quality:92})
   const result=await p.evaluate(()=>{
     const {start,finish,times,rpm,rack}=sample,at=(lo,hi)=>levels.filter(v=>v.t>lo&&v.t<hi)
     const avg=a=>+(a.reduce((n,v)=>n+v.rms,0)/Math.max(1,a.length)).toFixed(5)
     const {driver,source,draws,textures,tris,travel,cached}=document.getElementById('stage').dataset
     return {driver,source,ms:Math.round(finish-start),fps:+(1000*(times.length-1)/(times.at(-1)-times[0])).toFixed(2),rpm,rack,travel,draws,textures,tris,cached,
       peak:+Math.max(...levels.map(v=>v.peak)).toFixed(4),start:avg(at(start,start+800)),power:avg(at(start+1250,finish-1300)),idle:avg(at(finish+300,Infinity)),audible:at(start,finish).filter(v=>v.rms>.0001).length}
   })
   console.log(i,JSON.stringify(result));report.drivers.push(result)
 }
 const probe=async type=>{await p.evaluate(t=>dispatchEvent(new Event(t)),type);await p.waitForTimeout(450);return p.evaluate(()=>levels.at(-1).rms)}
 report.blur=await probe('blur');report.focus=await probe('focus')
 await p.evaluate(()=>{for(const i of [1,4,2,1,3,5,0,1,2,4,0])document.querySelectorAll('.racer')[i].click()})
 await p.waitForSelector('#stage[data-driver="0"]')
 await p.waitForTimeout(1400)
 report.final=await p.locator('#stage').getAttribute('data-driver')
 report.afterBurst=Number(await p.locator('#stage').getAttribute('data-cached'))
 assert(report.afterBurst<=3)
 report.tracks=await p.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('.wav')).map(r=>r.name.split('/').at(-1)))
 assert(report.drivers.every(v=>v.peak<1&&v.power>v.idle&&v.travel>5&&v.source==='pilot'))
 assert.equal(report.final,'0');assert.deepEqual(errors,[])
 }finally{fs.writeFileSync(__dirname+'/lobby.json',JSON.stringify(report,null,2));await b.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
