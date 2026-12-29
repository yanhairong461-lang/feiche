import assert from 'node:assert/strict';
import {RaceSimulation} from '../dist/race.js';
import {profiles,roomMode,activeProfile} from '../dist/drift-assist.js';
import {command} from '../dist/commands.js';
import {Pad,dt} from '../lab/plane.mjs';
import {course} from '../lab/course.mjs';
import {run,tapes,inputAt} from '../../verification/v4/tracks.mjs';
import {arc} from '../../verification/v3/measure.mjs';


assert.equal(roomMode,'standard');
assert.equal(new Pad().assistMode,undefined);
assert.equal(new Set(profiles).size,6);
const held={drift:true,throttle:1,steer:1};
assert.equal(activeProfile(0,held,25,0,true),profiles[0]);
for(const [cmd,v,hit] of [[{...held,drift:false},22,0],[{...held,brake:1},22,0],[held,25,.1],[held,-15,0],[held,7,0]]){
  assert.equal(activeProfile(0,cmd,v,hit,true),null);
}
assert.equal(activeProfile(0,{drift:true},25,0,false),null);
for(const v of [20,25,30,40,55]){
 const baseline=arc(v,'tight',null,'master');
 const a=arc(v,'tight');
 assert(a.R<baseline.R*.87&&a.loss<baseline.loss&&a.loss>0&&a.slip>=14&&a.slip<28);
 assert(arc(v,'counter').R>a.R*1.5);
 assert(a.log[0].wheel<.03&&a.log[15].wheel>a.log[0].wheel);
}
{
 const r=new Pad(),base=new Pad();base.assistFor=()=>null;
 for(let i=0;i<220;i++){
   const cmd={throttle:i<160?1:0,steer:Math.sin(i/25),brake:i>=200?1:0};
   for(const sim of [r,base])sim.step(dt,cmd);
   assert.deepEqual(r.player,base.player);
 }
 const p=new Pad(),c=p.player;c.vel=32;
 for(let i=0;i<64;i++){
   p.step(dt,held);
   assert(Math.abs(c.slide-Math.min(1,(i+1)*dt/.31))<1e-8);
   if(i<14)assert(c.slide<.78);
 }
 for(let i=0;i<36;i++)p.step(dt,{throttle:1});
 assert.equal(c.slide,0);assert(Math.abs(c.slip)<.04&&c.rearGrip>.95&&!c.boosts);

 // Held boost cannot be queued. Earn a full bar on alternating real slips.
 const pad=new Pad(),d=pad.player;
 for(let i=0;i<850&&d.energy<1;i++){
   const was=d.energy;
   pad.step(dt,{throttle:1,drift:i>=140,steer:i>=140?Math.sign(Math.cos((i-140)*Math.PI/80)):0,boost:true});
   if(d.energy>was)assert(d.validTime>=.22&&d.vel>10&&Math.abs(d.slip)>.225&&Math.abs(d.slip)<.82&&!d.contact);
 }
 assert(d.energy===1&&d.boosts===0);
 pad.step(dt,{boost:true});assert.equal(d.energy,1);
 pad.step(dt,{});assert.equal(d.boosts,0);
 pad.step(dt,{boost:true});assert(d.boost>2&&d.boosts===1&&d.energy===0);
 for(let i=0;i<145;i++){pad.step(dt,i<120?held:{});if(d.boost)assert.equal(d.energy,0)}
 assert(d.boost===0&&d.boosts===1&&!d.energy);

 // Same time-based controls, no steering feedback.
 for(let id=1;id<=4;id++){
   const v=run(id,tapes[id]);
   assert(v.done&&!v.hits&&v.offset<2.3&&v.loss<12&&v.energy>.05);
   if(id===3)assert(v.min< -15&&v.max>15);
   if(id===4)assert(v.entry>170&&v.inside>1.5);
 }
 const miss=run(2,[999,1000,0]);
 assert(miss.hits&&!miss.energy);
 const server=new RaceSimulation(0,course(2),[0]),local=new RaceSimulation(0,course(2));
 for(const s of [server,local]){
   s.cars=[s.player];s.phase='running';Object.assign(s.player,{s:0,lat:0});
 }
 server.assistMode='easy'; // ignored obsolete property
 for(let i=0;i<270;i++){
   const cmd=inputAt(i,tapes[2]);
   server.step(dt,{0:command({...cmd,assistMode:"master",energy:1})});
   local.step(dt,cmd);
   assert.deepEqual(server.player,local.player);
 }
}
// Server command sanitization must never alter the half-tank boundary.
for(const charge of [.49,.5,.75,1]){
 for(const remote of [true,false]){
   const sim=new RaceSimulation(0,course(0),remote?[0]:null),c=sim.player;
   sim.cars=[c];sim.phase='running';
   Object.assign(c,{energy:charge,vel:35,s:0,lat:0});
   const press=command({boost:true,energy:1,throttle:1});
   sim.step(dt,remote?{0:press}:press);
   assert.equal(c.boost,charge>=.5?charge*2.05:0);
   assert.equal(c.energy,charge>=.5?0:charge);
   for(let j=0;j<140;j++)sim.step(dt,remote?{0:press}:press);
   assert.equal(c.boosts,Number(charge>=.5));
   assert.equal(c.boost,0);
 }
}
console.log('PASS V5 unified assist, physical radius, grip recovery, earned/edge boost, four bends, misses and authoritative standard');
