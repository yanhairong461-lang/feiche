const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage()
  await page.route('http://127.0.0.1:8020/',r=>r.fulfill({contentType:'text/html',body:'<button>sound</button>'}))
  await page.goto('http://127.0.0.1:8020/')
  const report=await page.evaluate(async()=>{
    const {createMixer}=await import('/engine-audio.js')
    const {RaceSimulation}=await import('/race.js')
    const rate=24000
    const rows=[]
    async function render(id,side=0){
      const ctx=new OfflineAudioContext(2,rate*4,rate)
      const mixer=createMixer(ctx)
      const race=new RaceSimulation(id)
      const player=race.player
      race.phase='running'
      race.cars=side?[player,race.cars[0]]:[player]
      if(side){
        player.lat=0
        Object.assign(race.cars[1],{s:player.s,lat:side,load:1,throttle:1,rpm:4800})
      }
      mixer.update(race)
      const steps=[]
      for(let frame=1;frame<120;frame++){
        steps.push(ctx.suspend(frame/30).then(()=>{
          if(!side){
            race.step(1/30,{throttle:Number(frame>=30),boost:frame===88})
            if(frame===106){player.hits++;player.impact=1}
          }
          mixer.update(race)
          return ctx.resume()
        }))
      }
      const audio=await ctx.startRendering()
      await Promise.all(steps)
      const a=audio.getChannelData(0),b=audio.getChannelData(1)
      function rms(data,start,end){
        const samples=data.slice(start*rate,end*rate)
        return +Math.sqrt(samples.reduce((s,x)=>s+x*x,0)/samples.length).toFixed(5)
      }
      if(side)return [rms(a,1,3),rms(b,1,3)]
      const peaks=[]
      for(const [start,end] of [[.55,.97],[2.4,2.8]]){
        const chunk=a.slice(start*rate,end*rate)
        let best=0,hz=0
        for(let f=10;f<=1300;f+=2){
          const c=2*Math.cos(2*Math.PI*f/rate)
          let u=0,v=0
          for(const x of chunk){const next=x+c*u-v;v=u;u=next}
          const energy=u*u+v*v-c*u*v
          if(energy>best){best=energy;hz=f}
        }
        peaks.push(hz)
      }
      rows.push({id,ignition:rms(a,2.95,3.08),sustain:rms(a,3.19,3.38),idle:rms(a,.55,.97),drive:rms(a,2.4,2.8),peaksHz:peaks,peak:a.reduce((s,x)=>Math.max(s,Math.abs(x)),0)})
    }
    for(let i=0;i<6;i++)await render(i)
    return {rows,left:await render(0,4),right:await render(0,-4)}
  })
  console.log(report)
  for(const r of report.rows){
    assert(r.ignition>.01&&r.sustain>.01)
    assert(r.peak<1&&r.idle>.001&&r.drive>r.idle)
    assert(r.peaksHz[1]>r.peaksHz[0])
  }
  assert(report.left[0]>report.left[1]&&report.right[1]>report.right[0])
  fs.writeFileSync(path.join(process.env.RACE_CHECKS||__dirname,'sound.json'),JSON.stringify(report,null,2))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
