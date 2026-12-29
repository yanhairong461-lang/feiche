import assert from 'node:assert/strict';
import {TRACK,RaceSimulation} from '../dist/race.js';
import {readControls} from '../dist/commands.js';
import {readFileSync} from 'node:fs';

const flat={...TRACK,at:(s,x=0)=>({x,z:s,y:0,curve:0,grade:0,dx:0,dz:1,nx:1,nz:0})};
const dt=1/60;
function solo(track=flat,init={}){
  const r=new RaceSimulation(0,track);
  const c=r.player;
  Object.assign(c,{s:0,lat:0},init);
  r.cars=[c];r.phase='running';
  return {r,c,run:(n,input)=>{for(let j=0;j<n;j++)r.step(dt,input)}};
}
const gas={throttle:1};
const keys=new Set(),press=new Map([[1,'left'],[2,'drift']]);
assert.deepEqual(readControls(keys,press),{throttle:0,brake:0,steer:1,drift:true,boost:false});
press.set(3,'right');
assert.equal(readControls(keys,press).steer,-1);
press.delete(3);press.set(2,'throttle');
assert.equal(readControls(keys,press).throttle,1);
press.set(3,'brake');
assert.equal(readControls(keys,press).throttle,0);
press.clear();
assert.equal(readControls(keys,press).throttle,0);
for(const [key,steer] of [['a',1],['arrowleft',1],['d',-1],['arrowright',-1]]){
  assert.equal(readControls(new Set([key]),press).steer,steer);
}

// With no nitro or pedal, both drift and ordinary rolling have zero
// longitudinal engine drive. Compare identical straight starts on all six.
for(let id=0;id<6;id++){
  const exercise=cmd=>{
    const sim=new RaceSimulation(id,flat),car=sim.player;
    sim.phase='running';sim.cars=[car];
    Object.assign(car,{s:0,lat:0,vel:30,gear:3,load:1});
    for(let step=0;step<30;step++){
      sim.step(dt,cmd);
      assert.equal(car.motorDrive,0);
      assert.equal(car.throttle,0);
      assert.equal(car.brake,cmd.brake??0);
    }
    assert(car.load<.01);
    const v=car.vel;
    sim.step(dt,{throttle:1});
    assert(car.motorDrive>0);
    return v;
  };
  const glide=exercise({}),slide=exercise({drift:true,steer:1}),stop=exercise({brake:1});
  assert(30>glide&&glide>slide&&slide>stop);
}

const {run,c}=solo();
run(300,gas);const five=c.vel;
run(300,gas);const ten=c.vel;
run(1200,gas);const terminal=c.vel;
assert(terminal>ten&&ten>200/3.6&&ten>five);
run(600,gas);assert(Math.abs(terminal-c.vel)<.005);
assert.equal(c.energy,0);
const downhill=solo({...flat,at:(s,x)=>({...flat.at(s,x),grade:-.1})});
downhill.run(1800,gas);
assert(downhill.c.vel>terminal+1);
function stop(vel){
  const {run,c}=solo(flat,{vel});
  for(let j=0;c.vel>0&&j<240;j++)run(1,{brake:1});
  assert.equal(c.vel,0);return c.s;
}
assert(stop(30)>stop(20)*1.7);
const rack=[15,30].map(vel=>{
  const {run,c}=solo(flat,{vel});run(22,{steer:1,throttle:1});return c.frontAngle;
});
assert(rack[1]<rack[0]*.75);
const straight=solo(TRACK,{s:135,vel:23});
straight.run(30,gas);
assert(Math.abs(straight.c.frontAngle)<1e-9&&Math.abs(straight.c.lat)>1);
console.log('PASS natural acceleration, turn-in and braking',{five,ten,terminal,downhill:downhill.c.vel,rack,stop20:stop(20),stop30:stop(30)});

// Same initial conditions and distance-based commands as the P0 high-speed switchback.
const {start}=JSON.parse(readFileSync(new URL('../../verification/p0/s-bend.json',import.meta.url)));
const replay=solo(TRACK,start);
let peak=0;
for(let j=0;j<220&&replay.c.s<798&&!replay.c.excursion;j++){
  const {s}=replay.c;
  replay.run(1,{throttle:1,drift:true,steer:s<752?-1:s>766&&s<781?1:0});
  peak=Math.max(peak,Math.abs(replay.c.slip)*180/Math.PI);
}
// A 6 m tap can no longer steer the entire bend on its own.
assert(peak<15&&replay.c.excursion&&replay.c.energy===start.energy);
console.log('Old high-speed line',{peak,station:replay.c.s,breach:!!replay.c.excursion});
// Retain the pre-assist steering trace, then take the same S at a higher speed.
for(const [mode,vel,gasLevel,begin,swap,turn] of [
  ['master',24,.8,748,772,1],['standard',29,1,746,771,.95]
]){
  const safe=solo(TRACK,{s:744,vel,lat:-1,gear:2});
  if(mode==='master')safe.r.assistFor=()=>null;
  let lo=0,hi=0;
  for(let j=0;j<340&&safe.c.s<815;j++){
    safe.run(1,{throttle:gasLevel,steer:safe.c.s<begin?0:safe.c.s<swap?-turn:1,drift:true});
    lo=Math.min(lo,safe.c.slip);hi=Math.max(hi,safe.c.slip);
  }
  assert(safe.c.s>=815&&!safe.c.hits&&lo<-.35&&hi>.35);
  console.log('PASS controlled switchback',mode,lo*180/Math.PI,hi*180/Math.PI,safe.c.energy);
}

const crash=solo(flat,{s:TRACK.checks[0]-.4,vel:29,lat:4.45,latVel:14,yaw:.51});
crash.run(1,gas);
assert(crash.c.excursion);
crash.run(70,{drift:true,throttle:1,steer:1});
assert(crash.c.drop>0&&crash.c.gate===0);
crash.run(35,{});
assert.equal(crash.c.rescues,1);
assert(crash.c.s<TRACK.checks[0]&&crash.c.energy===0&&crash.c.vel===0);
const rub=solo(flat,{vel:22,lat:4.96,latVel:3,yaw:.14});
rub.run(1,gas);
assert(rub.c.hits===1&&!rub.c.excursion&&rub.c.vel>18&&rub.c.vel<22);
rub.run(27,{throttle:1,steer:-.6});
// Steering takes the car off the rail before the post-contact nitro lock expires.
assert(rub.c.latVel<0&&rub.c.energy===0);
rub.run(12,{throttle:1,steer:-.6});assert(!rub.c.contact&&rub.c.latVel< -1.5&&rub.c.hits===1&&rub.c.vel>18);
function rear(id,other){
  const r=new RaceSimulation(id,flat,[id,other]);
  const a=r.player,b=r.cars.find(c=>c.id===other);
  r.cars=[a,b];r.phase='running';
  Object.assign(a,{s:0,lat:.64,vel:32});
  Object.assign(b,{s:3.26,lat:0,vel:12});
  r.step(.05,{});
  assert(a.hits&&b.hits&&b.vel>12&&a.vel<32&&b.s-a.s>3);
  assert(Math.abs(a.yawRate)>.1);
  return {v:a.vel,yaw:Math.abs(a.yawRate)};
}
const light=rear(1,4),heavy=rear(4,1);
assert(heavy.v>light.v&&light.yaw>heavy.yaw);
console.log('PASS breach, rescue without skip, glancing rail and mass-dependent off-centre contact',{light,heavy});
