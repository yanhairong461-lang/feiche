const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path')
const file=n=>path.join(__dirname,n)
async function open(b){
 const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true})
 p.setDefaultTimeout(16000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',async r=>{
   const u=new URL(r.request().url()),root=file('../../web/dist')
   const disk=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname))
   if(u.host!=='localhost'||!disk.startsWith(path.resolve(root)+path.sep))return r.abort()
   await r.fulfill({path:disk})
 })
 await p.goto('http://localhost/?fleet=pilot&quality=mobile')
 await p.locator('.racer').first().tap();await p.locator('#enter').tap()
 await p.waitForSelector('#world[data-lineup="111111"]',{state:'attached'})
 return {p,errors}
}
module.exports={open,file}
if(require.main===module)(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 const tag=process.argv[2]
 try{
 const {p,errors}=await open(b)
 await p.evaluate(async()=>{
  const {RaceSimulation}=await import('./race.js')
  const {clearance}=await import('./contacts.js')
  const step=RaceSimulation.prototype.step
  window.tests=[]
  // Advance a fixed 60 Hz input recording in batches between render frames.
  // Nested physics steps and all six cars use the original game.
  RaceSimulation.prototype.step=function(dt,cmd){
    if(this.busy||this.phase!=='running')return step.call(this,dt,cmd)
    this.busy=true
    if(!this.test){
      const t=this.test={laps:[],trace:[],turns:[],frames:0,counts:0,repeated:0,rescues:0}
      tests.push(t)
      let side=0,last=-5
      const orig=this.boundary.bind(this)
      this.boundary=c=>{
        const hits=c.hits
        orig(c)
        if(c!==this.player)return
        const touching=Math.abs(c.lat)>=clearance(c)-1e-6
        if(c.hits>hits){
          t.counts++
          if(side===Math.sign(c.lat)&&this.elapsed-last<.25)t.repeated++
        }
        if(touching){last=this.elapsed;side=Math.sign(c.lat)}
      }
    }
    const t=this.test,c=this.player
    for(let k=0;k<120&&this.phase==='running'&&t.frames<40000;k++){
      const i=t.frames++,n=i%480,late=tests.length===2?9:0
      const drift=n>=240+late&&n<302
      const input={throttle:Number(!drift),drift,steer:drift&&n<275+late*2?(i%960>470?1:-1):0}
      const lap=c.laps
      step.call(this,1/60,input)
      const v=Math.abs(c.vel)*3.6
      t.sum=(t.sum||0)+v
      if(!t.turn&&drift)t.turn={in:v,max:0,points:[],hits:c.hits}
      if(t.turn){
        const a=this.track.at(c.s,c.lat)
        t.turn.max=Math.max(t.turn.max,Math.abs(c.slip)*180/Math.PI)
        if(drift)t.turn.points.push([a.x,a.z])
        else{
          const turn=t.turn,P=turn.points,rs=[]
          for(let j=24;j<P.length;j++){
            const [x,z]=P[j-12],[x1,z1]=P[j-6],[x2,z2]=P[j]
            const u=x1-x,w=z1-z,U=x2-x1,W=z2-z1
            if(Math.abs(u*W-w*U)>1e-6)rs.push(Math.hypot(u,w)*Math.hypot(U,W)*Math.hypot(u+U,w+W)/(2*Math.abs(u*W-w*U)))
          }
          t.turns.push([i,turn.in,v,turn.max,rs.sort((a,b)=>a-b)[rs.length>>1]??null,c.hits-turn.hits])
          delete t.turn
        }
      }
      if(i%12===0)t.trace.push([i,+c.s.toFixed(2),+c.lat.toFixed(2),+v.toFixed(1),c.hits,c.rescues])
      if(c.laps>lap){
        const prev=t.laps.at(-1)
        t.laps.push({lap:c.laps,sec:this.elapsed-(prev?.time??0),time:this.elapsed,hits:c.hits-(t.oldHits||0),rail:t.counts,repeated:t.repeated,rescues:c.rescues-t.rescues,avg:t.sum/(t.frames-(t.start||0))})
        t.start=t.frames;t.oldHits=c.hits;t.rescues=c.rescues;t.repeated=t.counts=t.sum=0
      }
    }
    this.busy=false
  }
 })
 for(let j=0;j<2;j++){
   await p.locator(j?'#restart':'#start').tap()
   await p.waitForFunction(j=>tests[j]?.laps.length===3||tests[j]?.frames>=40000,j,{timeout:100000})
   const result=await p.evaluate(j=>tests[j],j)
   console.log(tag,j,result.laps.map(r=>[r.sec.toFixed(1),r.hits,r.rail,r.repeated,r.rescues,r.avg.toFixed(1)]))
   fs.writeFileSync(file(tag+'-race'+j+'.json'),JSON.stringify(result))
   await p.waitForSelector('#results .me')
   if(!j)await p.screenshot({path:file(tag+'-finish.jpg')})
 }
 if(errors.length)throw Error(errors.join())
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
