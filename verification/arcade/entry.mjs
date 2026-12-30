import {RaceSimulation} from '../../web/dist/race.js'
import {course} from '../../web/lab/course.mjs'
import {radius} from '../../web/lab/plane.mjs'
import {touchSteer} from '../../web/dist/touch-steer.js'
import fs from 'node:fs'
const outcomes=[]
for(const speed of [72,108,144])for(const drift of [false,true]){
 const id=drift?2:1, track=course(id),r=new RaceSimulation(0,track),c=r.player
 r.phase='running';r.cars=[c]
 Object.assign(c,{s:drift?48:65,lat:0,vel:speed/3.6})
 const pts=[],rows=[]
 for(let i=0;i<60&&!c.hits;i++){
   const steer=touchSteer(drift?-1:1,i*1000/60,c.vel,drift,false)
   r.step(1/60,{steer,drift,throttle:0})
   pts.push(track.at(c.s,c.lat))
   if(c.hits)break
   const R=i>=12?radius(pts[i-12],pts[i-6],pts[i]):0
   rows.push([i,c.s,c.lat,c.vel*3.6,c.slip*180/Math.PI,R,c.slide,c.frontAngle*180/Math.PI,c.yawRate].map(x=>+x.toFixed(3)))
 }
 outcomes.push({speed,drift,hits:c.hits,rows})
 console.log(speed,drift,rows.length,rows[23]?.[5],rows[29]?.[5],rows.at(-1)[2])
}
if(process.argv[2])fs.writeFileSync(new URL('./'+process.argv[2]+'.json',import.meta.url),JSON.stringify(outcomes))
