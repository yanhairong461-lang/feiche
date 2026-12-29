import fs from 'node:fs';
import {RaceSimulation,TRACK} from '../../web/dist/race.js';
import {clearance} from '../../web/dist/contacts.js';
const angle=180/Math.PI;
export function bend(speed,steer,mode='gas',id=0,assistMode){
 const race=new RaceSimulation(id),c=race.player;
 if(assistMode)race.assistMode=assistMode;
 race.phase='running';race.cars=[c];Object.assign(c,{s:135,lat:0,vel:speed,gear:speed>20?5:4});
 const trace=[];
 let peak=0,grip=1,slack=9;
 for(let i=0;i<400&&c.s<205&&!c.excursion;i++){
   const dir=typeof steer==='function'?steer(i,c):steer;
   const input={throttle:Number(mode!=='lift'||i<15||i>=60),steer:dir,drift:mode!=='turn'&&c.s<189};
   race.step(1/60,input);
   const state={t:(i+1)/60,s:c.s,v:c.vel,lat:c.lat,vx:c.latVel,course:c.course*angle,yaw:c.yaw*angle,rate:c.yawRate*angle,slip:c.slip*angle,wheel:c.frontAngle*angle,
      steer:dir,gas:input.throttle,drift:input.drift,front:c.frontGrip??1,rear:c.rearGrip,clear:clearance(c)-Math.abs(c.lat),hits:c.hits,nitro:c.energy,curve:TRACK.at(c.s).curve,fyF:c.fyF,fyR:c.fyR};
   if(!c.hits)peak=Math.max(peak,Math.abs(state.slip));
   grip=Math.min(grip,c.rearGrip);slack=Math.min(slack,state.clear);
   if(i%3===0||c.hits||c.s>=205)trace.push(state);
   if(c.hits)break;
 }
 return {speed,id,mode,steer:String(steer),peak,grip,slack,exit:c.vel,lat:c.lat,s:c.s,hits:c.hits,breach:!!c.excursion,energy:c.energy,trace};
}
if(import.meta.main&&process.argv[2]){
 const out=[];
 for(const speed of [14,20,25]){
   for(const [key,dir,mode] of [['button',0,'gas'],['full',-1,'gas'],['tap',i=>i<26?-1:0,'gas'],['half',-.55,'gas'],['lift',-.55,'lift'],['grip',-.55,'turn']]){
     const a=bend(speed,dir,mode);out.push({key,...a});
     console.log(speed,key,...[a.s,a.lat,a.exit,a.peak,a.grip,a.energy].map(x=>+x.toFixed(2)),a.breach?'OUT':a.hits?'RAIL':'clean')
   }
 }
 fs.writeFileSync(new URL(process.argv[2]+'.json',import.meta.url),JSON.stringify(out,(k,v)=>typeof v==='number'?+v.toFixed(5):v));
}
