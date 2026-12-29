import {RaceSimulation} from '../../web/dist/race.js';
import {course} from '../../web/lab/course.mjs';
import {radius,dt} from '../../web/lab/plane.mjs';
// Pre-recorded 60 Hz commands. No course position, curvature or correction input.
// 60 Hz button presses: drift start/end, direction, reversal frame, new
// direction, then frames released per 24-frame turn pulse on each side.
export const tapes=[null,[172,243,1,0,0,11,0],[146,245,-1,0,0,0,0],
  [159,270,-1,209,1,0,0],[271,470,1,0,0,17,0]];
export const finishes=[0,136,130,150,322];
export function inputAt(t,[start,release,turn,swap,back,gap,rest]){
 const drift=t>=start&&t<release;
 const flipped=swap&&t>=swap;
 const age=t-(flipped?swap:start);
 const off=flipped?rest:gap;
 const steer=drift&&(!off||age%24<24-off)?(flipped?back:turn):0;
 return {throttle:Number(!drift),steer,drift};
}
export function run(id,tape){
 const track=course(id),sim=new RaceSimulation(0,track),c=sim.player;
 sim.cars=[c];sim.phase='running';Object.assign(c,{lat:0,s:0});
 const log=[],radii=[];
 let entry,exit,offset=0,min=0,max=0,peak=0,inside=0,first,low=Infinity;
 for(let i=0;i<740&&c.s<finishes[id]&&!c.hits;i++){
   if(i===tape[0])entry=c.vel*3.6;
   if(i===tape[1])exit=c.vel*3.6;
   const cmd=inputAt(i,tape);
   sim.step(dt,cmd);
   if(cmd.drift&&(c.throttle||c.motorDrive||c.brake))throw Error("pedal overlap");
   if(cmd.drift)low=Math.min(low,c.vel*3.6);
   min=Math.min(min,c.slip*180/Math.PI);max=Math.max(max,c.slip*180/Math.PI);
   peak=Math.max(peak,Math.abs(c.yawRate));
   offset=Math.max(offset,Math.abs(c.lat));
   if(c.energy>0)first??=i;
   const {x,z}=track.at(c.s,c.lat);
   const row={i,x,z,s:c.s,lat:c.lat,kmh:c.vel*3.6,slip:c.slip*180/Math.PI,yawRate:c.yawRate,front:c.frontGrip,rear:c.rearGrip,gas:cmd.throttle,motor:c.motorDrive,steer:cmd.steer,drift:cmd.drift,energy:c.energy};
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

if(import.meta.main){
  for(let id=1;id<=4;id++){
    const {log,...r}=run(id,tapes[id]);
    if(!r.done||r.hits||!r.R||!r.energy||!log.some(v=>v.i>=tapes[id][1]&&v.motor>0))throw Error('failed turn '+id);
    console.log(id,...['entry','exit','R','min','max','loss','energy','offset'].map(k=>r[k].toFixed(2)));
  }
}
