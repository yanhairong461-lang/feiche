// Test fixture only. Coarse digital decisions based on the apparent bend
// and lateral motion. Never imported by the game or authoritative server.
export function trial(period,touchSteer){
 let key=0,press=0,flip=false,drift=false,gas=false
 const laps=[],path=[]
 let prior=0,hits=0,rescues=0,rail=0,repeat=0,side=0,last=-1,frame=0
 return {laps,path,step(sim,step){
   const c=sim.player,t=frame++,v=c.vel
   if(c.excursion){key=0;drift=gas=false}
   else if(t%period===0){
     const bend=sim.track.at(c.s+Math.max(3,v*.25)).curve
     const pull=Math.round(bend*50)/50
     const cue=pull*Math.max(6,v*.44)-.07*c.lat-.66*c.course-.015*c.latVel-.11*c.yawRate
     const dir=Math.abs(cue)>.165?Math.sign(cue):0
     if(key!==dir){press=t;flip=c.steer*dir<-.12}
     key=dir
     drift=v>17&&Math.abs(pull)>=(drift?.02:.04)
     gas=!drift&&v<39
   }
   const steer=touchSteer(key,(t-press)*1000/60,v,drift,flip)
   const old=c.hits
   step({steer,drift,throttle:+gas})
   if(c.hits>old&&(c.excursion||c.railSide)){
     rail++
     if(side===Math.sign(c.lat)&&sim.elapsed-last<.55)repeat++
     side=Math.sign(c.lat);last=sim.elapsed
   }
   if(t%12===0||c.hits>old)path.push([t,c.s,c.lat,c.vel*3.6,key,steer,+drift,+gas,c.slip*180/Math.PI,c.hits,c.rescues].map(v=>Math.round(v*100)/100))
   if(c.laps>laps.length){
     laps.push({seconds:+(sim.elapsed-prior).toFixed(2),hits:c.hits-hits,rail,repeat,rescues:c.rescues-rescues})
     prior=sim.elapsed;hits=c.hits;rescues=c.rescues;repeat=rail=0
   }
 }}
}
