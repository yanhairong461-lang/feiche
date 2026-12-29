import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Pad,dt} from '../lab/plane.mjs';
import {course} from '../lab/course.mjs';
import {RaceSimulation} from '../dist/race.js';
import {handling} from '../dist/handling.js';
import {arc,pull} from '../../verification/v3/measure.mjs';

// Historical coefficients and fixed inputs are the unassisted master contract.
const baseline=JSON.parse(readFileSync(new URL('../../verification/v3/before.json',import.meta.url)));
const {t100,t200,peak}=pull();
assert(t100>=1.8&&t100<=2.5&&t200>=5&&t200<=7&&peak>220&&peak<280);
for(const v of [20,25,30,40,55]){
  const {R,loss,slip}=arc(v,'tight',undefined,'master');
  const old=baseline.rows.find(r=>r.speed===v&&r.mode==='tight').R;
  assert(R<old*.75&&loss>7&&loss<16&&slip>15&&slip<35);
  assert(arc(v,'counter',undefined,'master').R>R*1.3);
}
const pad=new Pad(),c=pad.player;
pad.assistMode='master';
let launch,jetPeak=0,chargedAt,metres=0;
for(let i=0;i<1800;i++){
  const on=i>=140&&c.energy<1&&!launch;
  if(!launch&&c.vel>68&&c.energy===1)launch=i;
  const {s,lat,vel}=c;
  pad.step(dt,{throttle:1,drift:on,steer:on?Math.sign(Math.cos((i-140)*Math.PI/80)):0,boost:!!launch});
  if(c.energy===1)chargedAt??=i;
  if(!launch)assert(!c.boosts);
  if(c.boost)jetPeak=Math.max(jetPeak,c.vel*3.6);
  const moved=Math.hypot(c.s-s,c.lat-lat);
  if(i>600)assert(Math.abs(moved/dt-vel)<.45);
  metres+=moved;
}
assert(chargedAt<launch&&c.boosts===1&&!c.energy&&!c.boost&&jetPeak>300);
assert(Math.abs(metres-c.travel)/metres<.001);
for(let i=0;i<4;i++){
  const t=course(i);
  for(let s=0;s<t.end;s++){
    const a=t.at(s),b=t.at(s+1);
    assert(Math.abs(Math.hypot(b.x-a.x,b.z-a.z)-1)<.001);
  }
}
// Developer adjustments cannot influence authoritative network simulations.
function launchTest(remote,power){
  const r=new RaceSimulation(0,course(0),remote?[0]:null);
  r.cars=[r.player];r.phase='running';
  if(power)r.settings={...handling(0),power};
  for(let i=0;i<90;i++)r.step(dt,remote?{0:{throttle:1}}:{throttle:1});
  return r.player.vel;
}
assert.equal(launchTest(true,9),launchTest(false));
assert(launchTest(false,9)<launchTest(false));
console.log('PASS V3 distance, speed, radius, earned boost, isolated lab',{t100,t200,peak,jetPeak,chargedAt,launch,metres});

const held=new Pad();
for(let j=0;j<120;j++)held.step(dt,{throttle:1,drift:true});
assert(held.player.vel>12&&!held.player.energy&&!held.player.slip);

// Fixed station commands, no dynamic correction. Clear the entire bend and
// continue at least 20 m down the exit straight without hitting either side.
for(const [id,start,release,swap,steer,finish] of [
  [1,54,97,Infinity,.6,135],[2,37,96,Infinity,-1,130],[3,44,112,75,-.8,148]
]){
  const r=new RaceSimulation(0,course(id)),p=r.player;
  r.assistMode='master';
  r.phase='running';r.cars=[p];Object.assign(p,{s:0,lat:0});
  let lo=0,hi=0,offset=0,entry,exit;
  for(let j=0;j<600&&p.s<finish;j++){
    const drift=p.s>=start&&p.s<release;
    if(drift)entry??=p.vel;
    if(entry&&!drift)exit??=p.vel;
    r.step(dt,{throttle:1,steer:drift?(p.s<swap?steer:-steer):0,drift});
    lo=Math.min(lo,p.slip);hi=Math.max(hi,p.slip);
    offset=Math.max(offset,Math.abs(p.lat));
  }
  assert(p.s>=finish&&!p.hits&&p.energy>.05&&exit>entry*.8);
  if(id===3)assert(lo<-.3&&hi>.3);
  console.log('PASS lab bend',id,{entry,exit,lo,hi,offset,energy:p.energy});
}
