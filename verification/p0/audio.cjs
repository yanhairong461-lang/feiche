const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {open,save}=require('./browser.cjs')
function monitor(){
  const connect=AudioNode.prototype.connect
  window.taps={}
  window.edges=[]
  AudioNode.prototype.connect=function(node,...args){
    if(this instanceof BiquadFilterNode&&this.type==='bandpass'){
      if(this.frequency.value===1100)taps.tyre=node.gain
      if(this.frequency.value===1700)taps.jet=node.gain
    }
    if(this instanceof OscillatorNode&&this.type==='triangle')taps.low=node.gain
    if(this instanceof WaveShaperNode){
      taps.out=this.context.createAnalyser()
      connect.call(this,taps.out)
    }
    return connect.call(this,node,...args)
  }
  const ramp=AudioParam.prototype.exponentialRampToValueAtTime
  AudioParam.prototype.exponentialRampToValueAtTime=function(value,time){
    if(value===5200||value===210)edges.push(value)
    return ramp.call(this,value,time)
  }
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const {p,at,read,errors}=await open(b,'',monitor)
  const sample=()=>p.evaluate(()=>{
    const a=new Float32Array(taps.out.fftSize)
    taps.out.getFloatTimeDomainData(a)
    return {tyre:taps.tyre.value,jet:taps.jet.value,low:taps.low.value,
     rms:Math.sqrt(a.reduce((s,n)=>s+n*n,0)/a.length),peak:Math.max(...a.map(Math.abs)),boost:run.boost,edges:[...edges]}
  })
  await p.locator('[data-kind=solo]').tap()
  await p.locator('#start').tap()
  await p.keyboard.down('w')
  await at(90);const cruising=await sample()
  await at(135);await p.keyboard.down('Shift');await p.keyboard.down('d')
  await at(149);await p.keyboard.up('d')
  await at(174);const sliding=await sample()
  await at(207);await p.keyboard.up('Shift')
  await at(224);assert.equal((await read()).energy,1)
  await p.locator('#boost').tap()
  await p.waitForFunction(()=>run.boost>0&&run.boost<1.6)
  const firing=await sample()
  await p.waitForFunction(()=>run.boost===0)
  await p.waitForTimeout(650)
  const faded=await sample()
  const report={cruising,sliding,firing,faded,errors}
  console.log(report);save('sound',report)
  assert(sliding.tyre>cruising.tyre+.1)
  assert(firing.jet>.1&&firing.low>.06&&faded.jet<.01&&faded.low<.01)
  assert(faded.edges.includes(5200)&&faded.edges.includes(210))
  for(const q of [cruising,sliding,firing,faded])assert(q.rms>.001&&q.peak<1)
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
