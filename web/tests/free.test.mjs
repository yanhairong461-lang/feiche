import assert from 'node:assert/strict';
import {RaceSimulation,TRACK} from '../dist/race.js';
import {bend} from '../../verification/free/sweep.mjs';
const dt=1/60;
const near=(a,b,e=1e-8)=>assert(Math.abs(a-b)<e,[a,b].join(' vs '));
function frame(curve=0,state={}){
  const track={...TRACK,at:(s,x)=>({x,z:s,y:0,grade:0,curve}),pads:[]};
  const r=new RaceSimulation(0,track),c=r.player;
  r.cars=[c];r.phase='running';
  Object.assign(c,{s:0,lat:0,vel:20,gear:5},state);
  return {c,run:(cmd,n=1)=>{for(let i=0;i<n;i++)r.step(dt,cmd)}};
}
// The same driver in three road frames must experience identical tyre forces.
// Reconstruct world heading and velocity by undoing the local basis rotation.
const bends=[0,-.031,.032],runs=bends.map(k=>frame(k));
for(let i=0;i<38;i++){
  const input={steer:i<20?.58:0,drift:true,throttle:1};
  runs.forEach(v=>v.run(input));
  const base=runs[0].c;
  for(const [j,{c}] of runs.entries()){
    assert(!c.hits);
    for(const k of ['frontAngle','steer','vel','fyF','fyR','yawRate','slip','slide'])near(c[k],base[k]);
    near(c.yaw+c.s*bends[j],base.yaw);
    near(c.course+c.s*bends[j],base.course);
  }
}
for(const lat of [-2,2]){
  const {c,run}=frame(0,{lat});
  run({throttle:1,drift:true},100);
  near(c.lat,lat);near(c.yaw,0);near(c.frontAngle,0);near(c.energy,0);
}
{
  const {c,run}=frame(0,{yaw:Math.PI,course:Math.PI});
  run({throttle:1},60);
  assert(c.s< -18&&Math.cos(c.yaw)<-.999&&c.laps===0&&c.gate===0);
}
{
  // Free inertial rotation across the old +/-1.38 rad hard stop.
  const {c,run}=frame(0,{yaw:1.35,course:1.35,yawRate:7,vel:16});
  run({},10);
  assert(c.yaw>1.65&&c.course>1.38&&c.frontAngle===0);
}
{
  const {c,run}=frame(0,{lat:3});
  run({drift:true,steer:-1,throttle:1});
  assert(c.rearGrip>.97&&c.frontGrip>.95);
  run({drift:true,steer:-1,throttle:1},18);
  assert(c.slide===1&&c.rearGrip>.55&&c.rearGrip<.75);
  run({drift:true,throttle:1},15);
  assert(c.frontAngle<0&&Math.abs(c.frontAngle)<.025&&c.drift);
  run({throttle:1},12);
  assert(c.slide>.5&&c.slide<.7&&c.rearGrip>.7);
  run({throttle:1},16);
  assert(!c.slide&&c.rearGrip>.96&&!c.hits);
}
// V3 fixed turn timings in master mode. Each model receives the same driver-only controls with its own turn-in and release.
const inputs=[[1,157],[.8,159],[1,162],[1,164],[1,164],[1,157]];
for(const [id,[pressure,release]] of inputs.entries()){
  const a=bend(id===0?32:18,(_,c)=>c.s<release?-pressure:0,'gas',id,'master');
  assert(a.s>=205&&!a.hits&&a.peak>=15&&a.peak<30&&a.energy>0);
  console.log('PASS driver',id,'peak',a.peak.toFixed(2),'deg; closest rail',a.slack.toFixed(2),'m');
}
console.log('PASS curvature invariance, reverse travel, spin, neutral rack and progressive grip');
