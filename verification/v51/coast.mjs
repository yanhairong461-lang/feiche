import {RaceSimulation,RACERS} from '../../web/dist/race.js'
import * as H from '../../web/dist/handling.js'
import {course} from '../../web/lab/course.mjs'
import {Pad} from '../../web/lab/plane.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const rows=[],dt=1/120
for(const speed of [100,150,200,245]){
 const r=new RaceSimulation(0,course(0)),c=r.player
 r.phase='running';r.cars=[c]
 Object.assign(c,{s:0,lat:0,vel:speed/3.6,gear:speed>=200?5:speed>=150?4:2,load:.86})
 for(let i=1;i<=360;i++){
   const v=c.vel,s=c.s
   r.step(dt,{})
   const f=H.coastForces?.(v,H.handling(0),RACERS[0].mass)
   assert(!c.throttle&&!c.brake&&!c.boost&&c.vel<v)
   assert(Math.abs((c.s-s)/dt-c.vel)<1e-7)
   if(f){
     assert.equal(c.motorDrive,0)
     assert(Math.abs((v-c.vel)/dt-f.roll-f.air-f.engine)<1e-7)
   }
   if(i%12===0)rows.push({speed,t:i/120,kmh:c.vel*3.6,m:c.s,motor:c.motorDrive,...f})
 }
}
const slide=[]
for(const kmh of [100,150,200]){
 const r=new Pad(),c=r.player
 Object.assign(c,{vel:kmh/3.6,gear:kmh>150?5:3})
 for(let i=0;i<120;i++){
   r.step(1/60,{drift:i<75,steer:i<75?1:0,throttle:i>=75?1:0})
   if(i<75&&H.coastForces)assert.equal(c.motorDrive,0)
   if(i===75&&H.coastForces)assert(c.motorDrive>0)
   if([0,18,59,74,75,104,119].includes(i))slide.push({kmh,i,v:c.vel*3.6,motor:c.motorDrive,load:c.load,slip:c.slip*180/Math.PI,grip:c.rearGrip})
 }
}
writeFileSync(new URL(H.coastForces?'coast.json':'before.json',import.meta.url),JSON.stringify({rows,slide},null,2))
console.log(rows.filter(v=>Number.isInteger(v.t)).map(v=>[v.speed,v.t,+v.kmh.toFixed(2),+v.m.toFixed(2)]))
console.log(slide.filter(v=>v.i===74).map(v=>[v.kmh,v.v,v.slip]))
