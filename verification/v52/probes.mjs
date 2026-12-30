import {RaceSimulation,TRACK} from '../../web/dist/race.js'
import {clearance} from '../../web/dist/contacts.js'
import {course} from '../../web/lab/course.mjs'
import {dt,Pad,radius,point} from '../../web/lab/plane.mjs'
import {tapes,run,inputAt} from '../v51/turns.mjs'
import fs from 'node:fs'
const rnd=x=>+x.toFixed(3)
function solo(track,state,id=0){
 const sim=new RaceSimulation(id,track)
 sim.phase='running';sim.cars=[sim.player]
 Object.assign(sim.player,{lat:0,s:0,...state})
 return sim
}
const result={turns:[],wall:[],pad:[],wind:[]}
for(let id=1;id<=4;id++){
 for(const change of ['base','early','late','long','short','weak','strong']){
   const tape=tapes[id].slice()
   if(change==='early')tape[0]-=5
   if(change==='late')tape[0]+=5
   if(change==='long')tape[1]+=7
   if(change==='short')tape[1]-=7
   if(change==='weak')tape[5]+=3
   if(change==='strong')tape[5]=0
   const {log,...r}=run(id,tape)
   result.turns.push({id,change,...r})
 }
}
for(const speed of [22,30,40,52])for(const steer of [.7,1]){
 const sim=new Pad(),c=sim.player
 c.vel=speed
 const p=[],radii=[]
 let exit,peak=0,recovered
 for(let j=0;j<135;j++){
   sim.step(dt,{drift:j<78,steer:j<78?steer:0,throttle:+(j>=78)})
   peak=Math.max(peak,Math.abs(c.slip)*180/Math.PI)
   p.push(point(c))
   if(j>=38&&j<78)radii.push(radius(p[j-12],p[j-6],p[j]))
   if(j===77)exit=c.vel
   if(j>=78&&Math.abs(c.slip)<.05)recovered??=(j-77)*dt
 }
 result.pad.push({speed,steer,r:rnd(radii.sort((a,b)=>a-b)[20]),peak:rnd(peak),exit:rnd(exit*3.6),time:rnd(recovered??9)})
}
for(const [type,v,x,press,away] of [['graze',24,1.6,0,0],['medium',28,6,0,0],['hard',48,13,0,0],['push',24,4,72,0],['escape',24,4,45,27],['second',27,5,30,18]]){
 for(const side of [-1,1]){
 const angle=Math.asin(side*x/v)
 const sim=solo(course(0),{vel:v,lat:side*4.85,latVel:side*x,yaw:angle,course:angle}),c=sim.player
 c.lat=side*(clearance(c)-.004)
 let atWall=0,bounces=0,prev=false,peak=0,impactSpeed,penetration=0,delay
 for(let i=0;i<153;i++){
   const steer=i<press?side:i<press+away?-side:type==='second'&&i>58&&i<105?side:0
   sim.step(dt,{throttle:Number(press>0),steer})
   if(i===0)impactSpeed=c.vel
   if(c.excursion)continue
   const d=Math.abs(c.lat)-clearance(c)
   const touching=d>=-1e-6
   atWall+=+touching
   if(touching&&!prev)bounces++
   prev=touching
   penetration=Math.max(penetration,d)
   peak=Math.max(peak,Math.abs(c.yawRate))
   if(i>=press&&side*c.lat<clearance(c)-.5)delay??=(i-press)*dt
 }
 result.wall.push({type,side,hits:c.hits,bounces,atWall,rescues:c.rescues,peak:rnd(peak),impactSpeed:rnd(impactSpeed),exit:rnd(c.vel),delay,penetration})
 }
}
for(const speed of [26,30,34])for(const start of [0,4,8])for(const hold of [30,35,40]){
 const sim=solo(TRACK,{s:134,vel:speed,gear:3}),c=sim.player
 let peak=0
 for(let j=0;j<155;j++){
   sim.step(dt,{steer:j>=start&&j<start+hold?-1:0,drift:j>=start&&j<start+82,throttle:+(j>=start+82)})
   peak=Math.max(peak,Math.abs(c.slip))
 }
 result.wind.push({speed,start,hold,hits:c.hits,peak,rescues:c.rescues,exit:c.vel})
}
const normal=[]
for(const [kind,cmd] of [['normal',{steer:.5,throttle:1}],['coast',{}],['switch',null]]){
 const r=new Pad(),c=r.player;c.vel=29
 for(let i=0;i<120;i++){
   const drift=i%30>=14
   r.step(dt,cmd??{steer:1,drift,throttle:+!drift})
   if(!cmd&&drift&&c.motorDrive)throw Error('hidden gas')
 }
 normal.push([kind,c.vel,c.s,c.lat,c.yaw,c.energy])
}
result.normal=normal
if(process.argv[2])fs.writeFileSync(new URL(process.argv[2]+'.json',import.meta.url),JSON.stringify(result,null,2))
console.log('track success',...[1,2,3,4].map(id=>result.turns.filter(v=>v.id===id&&!v.hits&&v.done).length),'wind',result.wind.filter(r=>!r.hits).length,'hits',result.wind.reduce((n,r)=>n+r.hits,0))
console.log(result.turns.filter(v=>v.change==='base').map(r=>[r.id,r.hits,rnd(r.R??0),rnd(r.loss),rnd(r.energy)]))
console.log('pad',result.pad.filter(r=>r.steer===1).map(r=>[r.speed,r.r,r.peak,r.exit,r.time]))
console.log('rail',result.wall.filter(v=>v.side===1).map(r=>[r.type,r.hits,r.bounces,r.atWall,r.peak,r.impactSpeed,r.exit,r.delay]))
