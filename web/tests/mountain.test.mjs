import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RaceSimulation,TRACK,checkpoint,railLimit} from '../dist/race.js';

const source=JSON.parse(readFileSync(new URL('../../art/track.json',import.meta.url)));
assert.deepEqual(source.points,TRACK.pts);
assert.deepEqual(source.checks,TRACK.checks);
assert.deepEqual(source.pads,TRACK.pads);
assert.equal(source.id,TRACK.id);
assert.equal(source.length,TRACK.length);
assert.equal(source.spacing,TRACK.ds);
const {length:L,checks}=TRACK;
const station=TRACK.stations;
const low=TRACK.at(station[6]),high=TRACK.at(station[14]);
assert(Math.hypot(low.x-high.x,low.z-high.z)<3);
assert(high.y-low.y>20);
for(const p of TRACK.pts){
  assert(Math.abs(p.curve)*7.56<.65,'inside edge folds over');
  assert(Math.abs(p.grade)<.18);
}
const test={s:L+.1,gate:0,laps:0};
checkpoint(test,L-.1,TRACK);
assert.equal(test.laps,0,'cannot count a lap with missing checkpoints');
test.s=checks[2]+.1;
checkpoint(test,checks[2]-.1,TRACK);
assert.equal(test.gate,0,'cannot skip the first gate');
for(const s of [...checks,L]){
  test.s=s+.1;
  checkpoint(test,s-.1,TRACK);
  const state={...test};
  checkpoint(test,s-.1,TRACK);
  assert.deepEqual(state,test);
}
assert.equal(test.laps,1);
assert.equal(test.gate,0);

function pair(s,t){
  const sim=new RaceSimulation(0,TRACK,[0,1]);
  sim.phase='running';
  sim.cars=sim.cars.filter(c=>c.player);
  sim.cars.forEach((c,i)=>Object.assign(c,{s:i?t:s,lat:0,vel:12}));
  sim.step(1/30,{});
  return sim.cars;
}
const [a,b]=pair(station[6],station[14]);
assert(Math.abs((b.s-a.s)-(station[14]-station[6]))<.01,'false collision on overpass');
const [leader,follower]=pair(L+.5,2*L-2.3);
assert(leader.s+L-follower.s>3.07,'collision at lap boundary');
let finished=0,near=0;
for(let mode=0;mode<6;mode++){
  const sim=new RaceSimulation(mode,TRACK,mode<3?[0,1,2,3,4,5]:[mode]);
  const passed=new Set();
  for(let i=0;i<5600&&sim.phase!=='finished';i++){
    const cmds={};
    for(const c of sim.cars){
      const steer=mode===0?1:mode===1?-1:mode===2?Math.sin(i*.041+c.id*2.3):-c.lat*.34-c.latVel*.09;
      cmds[c.id]={throttle:1,steer,boost:i%272===0,drift:i%200<92};
    }
    sim.step(1/30,cmds);
    for(const a of sim.cars){
      assert(Math.abs(a.lat)<=railLimit+1e-6);
      if(a.lastPad>=0)passed.add(a.lastPad);
      if(a.finished!==null)continue;
      for(const b of sim.cars){
        if(b.id>=a.id||b.finished!==null)continue;
        const gap=Math.abs(a.s-b.s)%L;
        if(Math.min(gap,L-gap)>7)continue;
        const p=TRACK.at(a.s,a.lat),q=TRACK.at(b.s,b.lat);
        const longitudinal=Math.abs((p.x-q.x)*p.dx+(p.z-q.z)*p.dz);
        const sideways=Math.abs((p.x-q.x)*p.nx+(p.z-q.z)*p.nz);
        assert(longitudinal>=2.72||sideways>=2.08||longitudinal*.72+sideways>=3.41,'overlapping chassis cores');
        near++;
      }
    }
  }
  assert.equal(sim.player.laps,3);
  if(mode>=3)assert(passed.size>=9);
  if(mode<3)assert(sim.cars.every(c=>c.laps===3));
  finished+=sim.cars.filter(c=>c.laps===3).length;
}
console.log('PASS: shared mountain profile, deck isolation, gates, pads, barriers, lap seam.',{finished,near});
