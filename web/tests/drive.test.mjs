import assert from 'node:assert/strict';
import {RACERS,RaceSimulation} from '../dist/race.js';

const report=[];
for(const [id,car] of RACERS.entries()){
  const sim=new RaceSimulation(id);
  const p=sim.player;
  sim.phase='running';
  sim.cars=[p];
  const step=(input={},frames=1)=>{
    for(let i=0;i<frames;i++)sim.step(1/60,input);
  };
  const start=p.s;
  step({steer:1},90);
  assert.equal(p.s,start);
  assert.equal(p.latVel,0);
  const idle=p.rpm;
  step({throttle:1},120);
  const launch=p.vel;
  assert(p.pitch<0&&p.rpm>idle&&([1,3].includes(id)?p.shifts===0:p.shifts>0));
  step({},40);
  assert(p.vel<launch&&p.vel>launch*.7&&p.pitch>0);
  Object.assign(p,{lat:0,latVel:0,yaw:0,yawRate:0,course:0,vel:14});
  step({throttle:1,steer:.75,drift:true},34);
  assert(p.drift&&p.skid>0&&p.roll>0);
  step({throttle:1,boost:true},30);
  assert(p.boost===0&&p.energy===0&&p.vel>14,'short tap cannot grant nitro');
  Object.assign(p,{vel:20,s:1,course:0,latVel:0,lat:0,yawRate:0,yaw:0});
  const brakeStart=p.s;
  let frames=0;
  while(p.vel>0&&frames++<150)step({brake:1,throttle:1});
  assert.equal(p.vel,0);
  assert.equal(p.boost,0);
  const distance=p.s-brakeStart;
  assert(distance>8&&distance<21);
  step({brake:1},20);
  assert.equal(p.vel,0);
  const stop=p.s;
  step({brake:1},90);
  assert(p.gear===-1&&p.vel<0&&p.vel>=-6.2&&p.s<stop);
  step({throttle:1},90);
  assert(p.gear>=1&&p.vel>0);
  report.push({car:car.name,kmhAt2s:(launch*3.6).toFixed(1),brakingFrom72m:distance.toFixed(2)});
}
console.table(report);
const sim=new RaceSimulation();
sim.phase='running';
const driver=sim.player;
const lead=sim.cars[0];
sim.cars=[driver,lead];
Object.assign(lead,{s:driver.s+3.12,lat:driver.lat,vel:8});
driver.vel=20;
sim.step(1/60,{throttle:1});
assert(driver.hits===1&&lead.hits===1&&driver.impact>0);
console.log('PASS pedals, idle, shift, grip, pitch, rollback, brakes, impact');

// Metres from the exported V2.1 bounds. Exercise both lateral orderings.
{
  const {resolveCars}=await import('../dist/race.js');
  const straight={length:900,at:s=>({curve:0,y:0})};
  const widths=[2.12,2.126,2.258,2.2724,2.324,2.146];
  function racer(id,s,lat,latVel,vel=20){
    return {id,s,prevS:s-vel/60,lat,latVel,vel,hits:0,hitTime:1,finished:null};
  }
  for(let i=0;i<6;i++)for(let j=0;j<6;j++){
    const touch=(widths[i]+widths[j])/2;
    for(const sign of [-1,1]){
      const a=racer(i,10,0,0),b=racer(j,10,sign*(touch+.012),0);
      resolveCars([a,b],straight);
      assert.equal(a.lat,0);
      b.lat=sign*(touch-.012);
      resolveCars([a,b],straight);
      assert(Math.abs(Math.abs(b.lat-a.lat)-touch)<.001);
      const c=racer(i,12,0,sign*1.2),d=racer(j,12,sign*(touch-.05),-sign*1.2);
      resolveCars([c,d],straight);
      assert(sign*(d.latVel-c.latVel)>0&&c.hits===1&&d.hits===1);
      const separation=d.lat-c.lat;
      resolveCars([c,d],straight);
      assert(Math.abs(d.lat-c.lat-separation)<.0001);
      const fast=racer(i,10,0,0,24),slow=racer(j,12.7,sign*(touch+.04),0,12);
      resolveCars([fast,slow],straight);
      assert.equal(fast.vel,24);
    }
  }
  const a=racer(0,12,0,0,-6),b=racer(1,9,0,0,15);
  resolveCars([a,b],straight);
  assert(a.vel>b.vel&&a.hits===1&&b.hits===1);
  const c=racer(0,11,4.96,0),d=racer(1,11,2.92,3);
  resolveCars([c,d],straight);
  assert(c.lat<=4.96&&c.lat-d.lat>=2.1229);
  console.log('PASS side clearance, rebound, grazing, pass, reverse and rail');
}
