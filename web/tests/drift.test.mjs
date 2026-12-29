import assert from 'node:assert/strict';
import {RaceSimulation,TRACK} from '../dist/race.js';
import {command} from '../dist/commands.js';
import {creditDrift} from '../dist/nitro.js';

const dt=1/60;
function solo(s=-3,vel=0,lat=0,mode){
  const r=new RaceSimulation(0),p=r.player;
  if(mode==='master')r.assistFor=()=>null;
  r.phase='running';
  r.cars=[p];
  Object.assign(p,{s,vel,lat});
  return {p,run(input,n=1){for(let j=0;j<n;j++)r.step(dt,typeof input==='function'?input(j):input)}};
}
assert.deepEqual(command({energy:1,boost:3,slip:1,drift:1,steer:Infinity}),command());
assert.equal(command({brake:1,throttle:1}).throttle,0);
const none=[
 ['idle or turning in place',0,()=>({steer:1,drift:true,boost:true})],
 ['ordinary racing',21,()=>({throttle:1,boost:true})],
 ['no lateral demand',21,()=>({throttle:1,drift:true})],
 ['steering only',20,()=>({throttle:1,steer:-.24})],
 ['low speed',8,()=>({drift:true,steer:-1})],
 ['button spam',21,i=>({throttle:1,drift:i%3!==0,steer:-.36,boost:i%2===0})]
];
for(const [test,speed,input] of none){
  const {p,run}=solo(135,speed);
  run(input,240);
  assert.equal(p.energy,0,test);assert.equal(p.boosts,0,test);
}
for(const pad of TRACK.pads){
  const {p,run}=solo(pad-.1,18);
  run({throttle:1},2);
  assert.equal(p.lastPad,pad);assert.equal(p.energy,0);assert.equal(p.boost,0);
}
const noCredit={steeredSlide:true,slide:1,frontGrip:.91,drift:true,side:1,slip:.5,yawRate:1,rearGrip:.15,vel:19,s:5,prevS:4.7,
  validTime:.6,energy:.25};
for(const bad of [{steeredSlide:false},{slide:.1},{slip:.01},{vel:9},{contact:.2},{brake:1},{boost:1},{yawRate:3.2},
  {s:4.7},{s:4.6},{slip:1.1},{rearGrip:1},{side:-1}]){
  const c={...noCredit,...bad};
  creditDrift(c,dt);assert.equal(c.energy,.25);assert.equal(c.validTime,0);
}
{
  const {p,run}=solo(135,20,-4.53);
  Object.assign(p,{latVel:-5,steer:-1,side:-1,slide:1,drift:true,slip:-.5,yaw:-.72,validTime:.5});
  run({throttle:1,drift:true,steer:-1});
  assert(p.contact>0&&p.hits===1);assert.equal(p.energy,0);
}
// Original V3 recorded steering sequences remain exact master-mode fixtures.
const corner=(ticks,counter=false,sBend=false)=>{
  const {p,run}=sBend?solo(744,24,-1,'master'):solo(135,30,-2,'master');p.gear=sBend?2:3;
  const rows=[];
  for(let j=0;j<ticks;j++){
    const steer=sBend?(p.s<748?0:p.s<772?-1:1):(counter&&j>61 ? .9 : -.7);
    run({throttle:sBend ? .8 : 1,steer,drift:true,boost:true});
    assert.equal(p.hits,0);
    const relativeVelocity=Math.atan2(p.latVel,p.vel*Math.cos(p.course));
    assert(Math.abs(p.slip-(p.yaw-relativeVelocity))<1e-6);
    rows.push({...p});
  }
  return {p,run,rows};
};
{
  const a=corner(87),b=corner(87,true);
  assert(a.p.energy>0&&a.p.energy<1);
  assert(b.p.phase==='counter'&&b.p.latVel>a.p.latVel+.3);
  assert(Math.abs(a.p.lat-b.p.lat)>.03);
  a.run({boost:false});
  const beta=a.p.slip;
  assert(a.p.phase==='recover'&&Math.abs(beta)>.2);
  a.run({boost:true},50);
  assert(!a.p.boost&&Math.abs(a.p.slip)<Math.abs(beta)*.5);
}
{
  const {p,run,rows}=corner(213,false,true);
  const apex=rows[75];
  assert(apex.slip<-.35&&apex.slip>-.7&&apex.frontAngle<0&&apex.rearGrip>.55&&apex.rearGrip<.75&&apex.frontGrip>.85&&apex.frontGrip<.95);
  assert.equal(p.energy,1);assert.equal(p.boosts,0,'held before full is not a fresh tap');
  run({throttle:1},8);
  assert.equal(p.energy,1);assert.equal(p.boosts,0,'drift exit cannot trigger boost');
  run({throttle:1,boost:true});
  assert(p.boost>2&&p.energy===0);
  run(i=>({throttle:1,boost:!!(i%2)}),142);
  assert.equal(p.boosts,1);assert.equal(p.boost,0);assert.equal(p.energy,0);
}
{
  const {p,run}=solo(744,24,-1,'master');p.gear=2;
  let min=0,max=0,turn=false;
  for(let j=0;j<340&&p.s<815;j++){
    run({throttle:.8,steer:p.s<748?0:p.s<772?-1:1,drift:true});
    turn||=p.phase==='counter';
    min=Math.min(min,p.slip);max=Math.max(max,p.slip);
    assert.equal(p.contact,0);
  }
  assert(p.s>=815&&turn&&min<-.35&&max>.35&&p.energy>.1);
}
{
  const sim=new RaceSimulation(0);
  let aiBoosts=0;
  for(let i=0;i<4800;i++){
    const before=sim.cars.map(c=>[c.energy,c.boosts]);
    sim.step(dt,{throttle:1});
    sim.cars.forEach((c,k)=>{
      if(c.energy>before[k][0])assert(c.drift&&c.validTime>=.22&&c.vel>10&&!c.contact);
      if(c.boosts>before[k][1]){
        assert(!c.player&&before[k][0]>=.5&&c.energy===0);
        aiBoosts++;
      }
    });
  }
  assert(aiBoosts>0);
  console.log('PASS physical slip, countersteer, S bend, drift-only charge, full-tank edge, anti-farming, AI releases',aiBoosts);
}
