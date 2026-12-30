import assert from 'node:assert/strict';
import {clearance} from '../dist/contacts.js';
import { TRACK, RaceSimulation } from '../dist/race.js';
assert(TRACK.length > 300);
assert(Math.hypot(TRACK.at(0).x-TRACK.at(TRACK.length).x,TRACK.at(0).z-TRACK.at(TRACK.length).z)<1e-6);
const sim=new RaceSimulation(2);
assert.equal(sim.cars.length,6);assert.equal(sim.player.id,2);
for(let i=0;i<200;i++)sim.step(1/60,{});
assert.equal(sim.phase,'running');
let start=sim.player.energy,lat=sim.player.lat;
for(let i=0;i<100;i++)sim.step(1/60,{throttle:1,steer:-.5});
assert(sim.player.lat<lat);assert(sim.player.vel>6);
for(let i=0;i<180;i++)sim.step(1/60,{throttle:1,steer:.5,drift:true});
assert.equal(start,0);assert(sim.player.energy<1);
sim.step(1/60,{throttle:1,boost:true});
assert.equal(sim.player.boost,0,'partial charge cannot boost');
for(let i=0;i<19000&&sim.phase!=='finished';i++){
 const p=sim.player;sim.step(1/60,{throttle:1,steer:Math.max(-1,Math.min(1,-p.lat*.3-p.latVel*.08)),boost:i%600===0});
}
assert.equal(sim.phase,'finished');assert(sim.finishedAt>0);assert.equal(sim.lap(),3);assert(sim.rank()>=1&&sim.rank()<=6);
// The legal centre offset depends on the car footprint and yaw. Check
// the whole hull against the actual rail, including cars still racing.
for(const car of sim.cars)assert(Number.isFinite(car.s)&&!car.excursion&&Math.abs(car.lat)<=clearance(car)+1e-6);
console.log('PASS: six cars, countdown, steering, drift, boost lock, 3 laps, rank and finish.',{trackLength:TRACK.length.toFixed(2),rank:sim.rank(),finish:sim.finishedAt.toFixed(2)});
