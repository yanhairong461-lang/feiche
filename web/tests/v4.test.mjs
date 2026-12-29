import assert from 'node:assert/strict';
import {RaceSimulation} from '../dist/race.js';
import {profiles,modeOf,modes,activeProfile} from '../dist/drift-assist.js';
import {command} from '../dist/commands.js';
import {Pad,dt} from '../lab/plane.mjs';
import {course} from '../lab/course.mjs';
import {run,tapes,inputAt} from '../../verification/v4/tracks.mjs';
import {arc} from '../../verification/v3/measure.mjs';
import {bend} from '../../verification/free/sweep.mjs';

assert.equal(new Pad().assistMode,'standard');
assert.equal(modeOf('invalid'),'standard');
assert.equal(new Set(profiles.map(p=>p.standard)).size,6);
const held={drift:true,throttle:1,steer:1};
assert.equal(activeProfile(0,'master',held,25,0,true),null);
for(const [cmd,v,hit] of [[{...held,drift:false},22,0],[{...held,brake:1},22,0],[held,25,.1],[held,-15,0],[held,7,0]]){
  assert.equal(activeProfile(0,'easy',cmd,v,hit,true),null);
}
assert.equal(activeProfile(0,'easy',{drift:true},25,0,false),null);
for(const v of [20,25,30,40,55]){
 const baseline=arc(v,'tight',null,'master'),std=arc(v,'tight');
 for(const mode of ['easy','standard']){
   const a=arc(v,'tight',null,mode);
   assert(a.R<baseline.R*.87&&a.loss<baseline.loss&&a.loss>0&&a.slip>=14&&a.slip<28);
   assert(arc(v,'counter',null,mode).R>a.R*1.5);
   assert(a.log[0].wheel<.03&&a.log[15].wheel>a.log[0].wheel);
 }
 assert(arc(v,'tight',null,'easy').slip<std.slip);
}
for(const mode of Object.keys(modes)){
 const r=new Pad(),base=new Pad();r.assistMode=mode;base.assistMode='master';
 for(let i=0;i<220;i++){
   const cmd={throttle:i<160?1:0,steer:Math.sin(i/25),brake:i>=200?1:0};
   for(const sim of [r,base])sim.step(dt,cmd);
   assert.deepEqual(r.player,base.player);
 }
 const p=new Pad(),c=p.player;p.assistMode=mode;c.vel=32;
 for(let i=0;i<64;i++){
   p.step(dt,held);
   assert(Math.abs(c.slide-Math.min(1,(i+1)*dt/.31))<1e-8);
   if(i<14)assert(c.slide<.78);
 }
 for(let i=0;i<36;i++)p.step(dt,{throttle:1});
 assert.equal(c.slide,0);assert(Math.abs(c.slip)<.04&&c.rearGrip>.95&&!c.boosts);

 // Held boost cannot be queued. Earn a full bar on alternating real slips.
 const pad=new Pad(),d=pad.player;pad.assistMode=mode;
 for(let i=0;i<850&&d.energy<1;i++){
   const was=d.energy;
   pad.step(dt,{throttle:1,drift:i>=140,steer:i>=140?Math.sign(Math.cos((i-140)*Math.PI/80)):0,boost:true});
   if(d.energy>was)assert(d.validTime>=.22&&d.vel>10&&Math.abs(d.slip)>.225&&Math.abs(d.slip)<.82&&!d.contact);
 }
 assert(d.energy===1&&d.boosts===0);
 pad.step(dt,{boost:true});assert.equal(d.energy,1);
 pad.step(dt,{});assert.equal(d.boosts,0);
 pad.step(dt,{boost:true});assert(d.boost>2&&d.boosts===1&&d.energy===0);
 for(let i=0;i<145;i++)pad.step(dt,held);
 assert(d.boost===0&&d.boosts===1&&!d.energy);

 // Same time-based commands through both assisted modes, without steering feedback.
 if(mode!=='master'){
   for(let id=1;id<=4;id++){
     const v=run(id,tapes[id],mode);
     assert(v.done&&!v.hits&&v.offset<2.3&&v.loss<12&&v.energy>.05);
     if(id===3)assert(v.min< -15&&v.max>15);
     if(id===4)assert(v.entry>170&&v.inside>1.5);
   }
   const releases=mode==='standard'?[[.9,21],[.7,24],[.9,23],[.9,24],[.9,24],[.8,23]]:
     [[.8,24],[.7,23],[.9,22],[.9,23],[.9,24],[.8,22]];
   for(const [id,[stick,release]] of releases.entries()){
     const b=bend(id?18:32,(_,car)=>car.s<135+release?-stick:0,'gas',id,mode);
     assert(b.s>=205&&!b.hits&&b.energy>0&&b.peak>15&&b.peak<30,mode+' car '+id);
   }
 }
 const miss=run(2,[999,1000,0],mode);
 assert(miss.hits&&!miss.energy);
 const server=new RaceSimulation(0,course(2),[0]),local=new RaceSimulation(0,course(2));
 for(const s of [server,local]){
   s.cars=[s.player];s.phase='running';Object.assign(s.player,{s:0,lat:0});
 }
 server.assistMode=mode;
 for(let i=0;i<270;i++){
   const cmd=inputAt(i,tapes[2]);
   server.step(dt,{0:command({...cmd,assistMode:mode,energy:1})});
   local.step(dt,cmd);
   assert.deepEqual(server.player,local.player);
 }
}
console.log('PASS V4 modes, physical radius, grip recovery, earned/edge boost, six drivers, four bends, misses and authoritative standard');
