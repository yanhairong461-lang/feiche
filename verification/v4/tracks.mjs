import {RaceSimulation} from '../../web/dist/race.js';
import {course} from '../../web/lab/course.mjs';
import {radius,dt} from '../../web/lab/plane.mjs';
// Pre-recorded 60 Hz commands. No course position, curvature or correction input.
export const tapes=[null,[169,242,.59],[144,245,-1],[154,275,-.74,213,.87],[275,464,.39]];
export const finishes=[0,136,130,150,322];
export function inputAt(t,[start,release,turn,swap=Infinity,back=-turn]){
 const drift=t>=start&&t<release;
 return {throttle:1,steer:drift?(t<swap?turn:back):0,drift};
}
export function run(id,tape,mode='standard'){
 const track=course(id),sim=new RaceSimulation(0,track),c=sim.player;
 sim.assistMode=mode;sim.cars=[c];sim.phase='running';Object.assign(c,{lat:0,s:0});
 const log=[],radii=[];
 let entry,exit,offset=0,min=0,max=0,peak=0,inside=0,first,low=Infinity;
 for(let i=0;i<740&&c.s<finishes[id]&&!c.hits;i++){
   if(i===tape[0])entry=c.vel*3.6;
   if(i===tape[1])exit=c.vel*3.6;
   const cmd=inputAt(i,tape);
   sim.step(dt,cmd);
   if(cmd.drift)low=Math.min(low,c.vel*3.6);
   min=Math.min(min,c.slip*180/Math.PI);max=Math.max(max,c.slip*180/Math.PI);
   peak=Math.max(peak,Math.abs(c.yawRate));
   offset=Math.max(offset,Math.abs(c.lat));
   if(c.energy>0)first??=i;
   const {x,z}=track.at(c.s,c.lat);
   const row={i,x,z,s:c.s,lat:c.lat,kmh:c.vel*3.6,slip:c.slip*180/Math.PI,yawRate:c.yawRate,front:c.frontGrip,rear:c.rearGrip,steer:cmd.steer,drift:cmd.drift,energy:c.energy};
   if(i>=12){
     const R=radius(log[i-12],log[i-6],row);
     row.R=R;
     if(cmd.drift&&Math.abs(c.slip)>.225&&c.slide>.78)radii.push(R);
   }
   if(c.validTime>0)inside+=dt;
   log.push(row);
 }
 const end=c.s,done=end>=finishes[id];
 return {done,end,offset,entry,exit,low,loss:100*(1-low/entry),min,max,peak,energy:c.energy,first,inside,
   R:radii.sort((a,b)=>a-b)[Math.floor(radii.length/2)],hits:c.hits,log};
}
