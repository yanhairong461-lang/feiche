import {RaceSimulation,RACERS} from '../../web/dist/race.js';
import {course} from '../../web/lab/course.mjs';
import assert from 'node:assert/strict';
export function check(){
 return RACERS.map(({name},id)=>{
  const sim=new RaceSimulation(id,course(0)),c=sim.player;
  sim.cars=[c];sim.phase='running';Object.assign(c,{lat:0,s:0});
  let t100,t200,peak=0,boosted=0;
  for(let i=0;i<1800;i++){
    sim.step(1/60,{throttle:1});
    if(c.vel*3.6>=100)t100??=sim.elapsed;
    if(c.vel*3.6>=200)t200??=sim.elapsed;
    peak=Math.max(peak,c.vel*3.6);
  }
  const before=c.s;
  // Isolate thrust at terminal speed. Earning the tank is tested separately.
  c.energy=1;
  for(let j=0;j<126;j++){
   sim.step(1/60,{throttle:1,boost:j===0});
   boosted=Math.max(boosted,c.vel*3.6)
  }
  assert((c.s-before)/2.1>peak/3.6);
  return {name,t100,t200,peak,boosted,metres:c.s-before};
 })
}
if(import.meta.main)console.table(check())
