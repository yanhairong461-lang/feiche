import {clamp,TRACK,RACERS} from './race.js'
import {engineForce,handling} from './handling.js'
const lerp=(a,b,k)=>a+(b-a)*k
const angle=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k
const breakAt=(a,b)=>!a||a.id!==b.id||a.rescues!==b.rescues||a.hits!==b.hits||
  !!a.excursion!==!!b.excursion||b.excursion||b.finished!==null

// Presentation only. No checkpoint, energy, race result or collision prediction.
export class Playback{
 reset(){this.buffer=[];this.last=null}
 constructor(){this.reset()}
 push(d){
   if(this.buffer.at(-1)?.seq>=d.seq)return
   this.buffer.push(d)
   if(this.buffer.length>6)this.buffer.shift()
 }
 paint(race,now,dt,cmd){
   const data=this.buffer.at(-1)
   if(!data||data.phase!=='running')return
   const age=clamp((now-data.now)*.001,0,.16)
   const me=data.cars.find(c=>c.id===race.selected)
   race.elapsed=data.elapsed+age
   race.cars=data.cars.map((c,i)=>{
     const delay=90*clamp((Math.abs(c.s-me.s)-6)/12,0,1)
     const time=now-delay
     const next=this.buffer.find(x=>x.now>=time)||data
     const prev=this.buffer[Math.max(0,this.buffer.indexOf(next)-1)]
     const interpolant=clamp((time-prev.now)/Math.max(1,next.now-prev.now),0,1)
     const out={...c},a=prev.cars[i],b=next.cars[i],last=this.last?.[i]
     const local=c===me
     const near=!delay
     if(c.finished!==null||c.excursion||c.hitTime<.12)return out
     if(!local&&!near&&!breakAt(a,b)&&!breakAt(b,c)&&prev!==next&&time<next.now){
       for(const key of ['s','lat','travel','vel','frontAngle','pitch','roll'])out[key]=lerp(a[key],b[key],interpolant)
       for(const key of ['yaw','course','slip'])out[key]=angle(a[key],b[key],interpolant)
       return out
     }
     const t=local||near?age:clamp((time-data.now)*.001,0,.075)
     const q=TRACK.at(c.s,c.lat)
     const scale=Math.max(.55,Math.hypot(1-c.lat*q.curve,q.grade))
     const cfg=handling(c.id,true)
     const pull=local?cmd.brake?-15:cmd.throttle*engineForce(RACERS[c.id],c.vel,cfg):0
     const ds=(c.vel+.5*t*pull)*Math.cos(c.course)/scale
     out.s+=ds*t;out.lat+=c.latVel*t;out.travel+=c.vel*t
     // Never predict crossing a barrier. Wait for a real impact or excursion.
     if(Math.abs(out.lat)>TRACK.half-.45)return {...c}
     out.yaw+=(c.yawRate-q.curve*ds)*t
     if(local){
       const aim=cfg.steerGain*cmd.steer*(cmd.drift?cfg.rack:.238)/(1+(cmd.drift?.0003:.00083)*c.vel*c.vel)
       out.frontAngle=lerp(last?.frontAngle??c.frontAngle,aim,1-Math.exp(-dt*21))
     }
     if(!breakAt(last,c)&&dt<.125&&Math.abs(last.s-out.s)<5){
       const k=now-data.now>160?1:1-Math.exp(-dt*23)
       out.s=lerp(last.s+ds*dt,out.s,k)
       out.lat=lerp(last.lat+c.latVel*dt,out.lat,k)
       out.yaw=angle(last.yaw+(c.yawRate-q.curve*ds)*dt,out.yaw,k)
     }
     return out
   })
   race.player=race.cars.find(c=>c.id===race.selected)
   this.last=race.cars
 }
}
