import fs from 'node:fs'
import assert from 'node:assert/strict'
import {RaceSimulation} from '../../web/dist/race.js'
import {course} from '../../web/lab/course.mjs'
import {Pad,dt,radius,point} from '../../web/lab/plane.mjs'
import {tapes,finishes,inputAt} from '../v51/turns.mjs'
const baseline=process.argv[2]==='baseline'
const steer=baseline?direction=>direction:(await import('../../web/dist/touch-steer.js')).touchSteer
const round=x=>Math.round(x*1000)/1000
function drive(name,speed,road,n,controls,at=0,until=Infinity){
 const r=road===null?new Pad():new RaceSimulation(0,course(road)),c=r.player
 r.cars=[c];r.phase='running'
 Object.assign(c,{vel:speed/3.6,s:at,lat:0})
 let last=0,press=0,reverse=false,peak=0,yaw=0,maxLat=0,slip=0,hit=null,flip=null
 const path=[],points=[],radii=[]
 for(let i=0;i<n&&c.s<until;i++){
   const cmd=controls(i),direction=cmd.steer||0
   if(last!==direction){press=i;reverse=c.steer*direction<-.12;last=direction}
   const input=steer(direction,(i-press)*1000*dt,c.vel,!!cmd.drift,reverse)
   const prev=c.vel
   r.step(dt,{...cmd,steer:input})
   if(c.hits&&!hit)hit=i
   if(!hit){
     peak=Math.max(peak,Math.abs(c.frontAngle)*180/Math.PI)
     yaw=Math.max(yaw,Math.abs(c.yawRate)*180/Math.PI)
     maxLat=Math.max(maxLat,Math.abs(c.lat))
     slip=Math.max(slip,Math.abs(c.slip)*180/Math.PI)
   }
   if(name==='flip'&&i>=12&&c.frontAngle<0)flip??=round((i-11)*1000*dt)
   const pos=road===null?point(c):r.track.at(c.s,c.lat)
   points.push(pos)
   if(i>=12&&cmd.drift&&c.slide>.78&&Math.abs(c.slip)>.225&&!hit)radii.push(radius(points[i-12],points[i-6],pos))
   path.push([i,direction,input,c.frontAngle*180/Math.PI,c.yawRate*180/Math.PI,c.s,c.lat,c.vel*3.6,c.hits,c.excursion,pos.x,pos.z,prev*3.6].map(round))
 }
 const R=radii.sort((a,b)=>a-b)[radii.length>>1]
 return {name,speed,peak:round(peak),yaw:round(yaw),maxLat:round(maxLat),slip:round(slip),flip,firstHit:hit,hits:c.hits,off:path.some(row=>row[9]>0),R:R?round(R):null,v:round(c.vel*3.6),path}
}
const rows=[]
for(const v of [50,110,200]){
 for(const ms of [50,100,200,1000]){
   const cmd=i=>({steer:+(i<ms*.06)})
   rows.push(drive('pad'+ms,v,null,60,cmd),drive('line'+ms,v,0,120,cmd))
 }
 rows.push(drive('flip',v,null,60,i=>({steer:i<48?(Math.floor(i/12)%2?-1:1):0})))
 rows.push(drive('drift',v,null,84,i=>({steer:1,drift:true})))
 rows.push(drive('turn',v,1,Math.ceil(60*47/(v/3.6))+25,i=>({steer:1}),65,112))
}
for(let id=1;id<=4;id++){
 rows.push(drive('lab'+id,0,id,740,i=>inputAt(i,tapes[id]),0,finishes[id]))
}
if(process.argv[2])fs.writeFileSync(new URL('./'+process.argv[2]+'.json',import.meta.url),JSON.stringify(rows))
for(const r of rows)if(!r.name.startsWith('line'))console.log(r.name,r.speed,r.peak,r.yaw,r.maxLat,r.flip??'',r.R??'',r.hits,+r.off)
console.log('straight',rows.filter(r=>r.name.startsWith('line')).map(r=>r.hits+'/'+Number(r.off)))
if(!baseline&&process.argv[2]==='final'){
 const old=JSON.parse(fs.readFileSync(new URL('./baseline.json',import.meta.url)))
 for(const [i,r] of rows.entries()){
   if(r.name.startsWith('pad')&&r.name!=='pad1000')assert(r.maxLat<old[i].maxLat&&r.peak<old[i].peak)
   if(r.name.startsWith('pad')||['flip','drift'].includes(r.name))assert(r.path[0][2]>0&&r.path[0][2]<1)
   // Same longitudinal model. Existing lateral tyre scrub varies slightly
   // with the actual front angle. No speed loss versus the baseline.
   if(r.name.startsWith('pad'))assert(r.path.every((x,k)=>x[7]>=old[i].path[k][7]&&x[7]-old[i].path[k][7]<.01))
   if(r.name.startsWith('lab'))assert(!r.hits&&r.R)
 }
}
