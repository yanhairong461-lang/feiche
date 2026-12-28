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
// Test actual rotated chamfered polygons, independent of the solver's support functions.
import {footprints} from '../dist/contacts.js';
function polygon(c){
  const p=TRACK.at(c.s,c.lat),t=Math.atan2(p.dx,p.dz)+c.yaw;
  const [w,l]=footprints[c.id].map(x=>x/2);
  const X=Math.cos(t),Z=Math.sin(t);
  return [[w,l-.39],[w-.28,l],[.28-w,l],[-w,l-.39],[-w,.39-l],[.28-w,-l],[w-.28,-l],[w,.39-l]]
    .map(([x,z])=>[p.x+x*X+z*Z,p.z-x*Z+z*X]);
}
function overlap(a,b){
  let depth=Infinity;
  for(const poly of [a,b])for(let i=0;i<4;i++){
    const x=poly[i][1]-poly[i+1][1],z=poly[i+1][0]-poly[i][0];
    const project=([u,v])=>(u*x+v*z)/Math.hypot(x,z);
    const A=a.map(project),B=b.map(project);
    depth=Math.min(depth,Math.max(...A)-Math.min(...B),Math.max(...B)-Math.min(...A));
  }
  return depth;
}
let finished=0,near=0,worst=0;
for(let mode=0;mode<6;mode++){
  const sim=new RaceSimulation(mode,TRACK,mode<3?[0,1,2,3,4,5]:[mode]);
  const passed=new Set();
  for(let i=0;i<7400&&sim.phase!=='finished';i++){
    const cmds={};
    for(const c of sim.cars){
      const steer=i<180&&mode<3?(mode===0?1:mode===1?-1:Math.sin(i*.041+c.id*2.3)):
        -c.lat*.155-c.latVel*.15+TRACK.at(c.s+7).curve*9-c.yawRate*.24;
      cmds[c.id]={throttle:c.vel<18?1:.55,steer,boost:i%272===0,drift:i<180&&i%200<92};
    }
    sim.step(1/30,cmds);
    for(const a of sim.cars){
      if(a.excursion){assert(Math.abs(a.lat)<=10.4);continue}
      assert(Math.abs(a.lat)<=railLimit+1e-6);
      if(a.lastPad>=0)passed.add(a.lastPad);
      if(a.finished!==null)continue;
      for(const b of sim.cars){
        if(b.excursion||b.id>=a.id||b.finished!==null)continue;
        const gap=Math.abs(a.s-b.s)%L;
        if(Math.min(gap,L-gap)>7)continue;
        const penetration=overlap(polygon(a),polygon(b));
        worst=Math.max(worst,penetration);
        assert(penetration<.015,'overlapping hulls '+JSON.stringify([penetration,i,mode,a.id,b.id,a.lat,b.lat,a.s,b.s]));
        near++;
      }
    }
  }
  assert.equal(sim.player.laps,3);
  if(mode>=3)assert(passed.size>=9);
  if(mode<3)assert(sim.cars.every(c=>c.laps===3));
  finished+=sim.cars.filter(c=>c.laps===3).length;
}
console.log('PASS: shared mountain profile, deck isolation, gates, pads, barriers, lap seam.',{finished,near,worst});
