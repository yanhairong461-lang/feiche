import assert from 'node:assert/strict'
import {RaceSimulation,TRACK} from '../dist/race.js'
import {turnAssist,shoulderGrip} from '../dist/drift-assist.js'
import {course} from '../lab/course.mjs'
import {command} from '../dist/commands.js'
const dt=1/60
const init=(track,id=0,remote=false)=>{
  const r=new RaceSimulation(id,track,remote?[id]:null)
  r.phase='running';r.cars=[r.player]
  Object.assign(r.player,{s:65,lat:0,vel:30})
  return r
}
for(const id of [0,1,2,3,4,5]){
  const local=init(course(1),id),remote=init(course(1),id,true),c=local.player
  // Keep these countersteer tests on the tyres, not in the runoff animation.
  for(const r of [local,remote])r.player.vel=18
  for(const dir of [-1,1]){
    assert.equal(turnAssist(c,0,.04*dir,true),null)
    assert(turnAssist(c,dir,.04*dir,false).rack>1)
    assert.equal(turnAssist(c,-dir,.04*dir,false),null)
    const near={...c,lat:dir*4,latVel:dir*5,course:dir*.15,turnMemory:1}
    assert.equal(shoulderGrip(near,dir),0)
    assert(shoulderGrip(near,-dir)*dir<0)
    assert(turnAssist(near,dir,0,false).rack>0)
    assert(turnAssist(near,dir,0,false).rack<1)
    assert.equal(shoulderGrip({...near,turnMemory:0},0),0)
  }
  for(let i=0;i<70;i++){
    const cmd=command({steer:i<28?1:i<44?-1:0,drift:i>=10&&i<45})
    local.step(dt,cmd);remote.step(dt,{[id]:{...cmd,assistMode:'off',turnMemory:1}})
    assert.deepEqual(c,remote.player)
    assert(!c.brake&&!c.motorDrive&&!c.boost)
    if(i===42)assert(c.frontAngle<0)
  }
  assert.equal(c.turnMemory,0)
}
const idle=new RaceSimulation(0)
for(let i=0;i<900;i++)idle.step(dt,{})
assert(!idle.player.laps&&!idle.player.throttle&&!idle.player.boosts)
const wrong=init(course(1))
for(let i=0;i<60&&!wrong.player.excursion;i++)wrong.step(dt,{steer:-1,throttle:1})
assert(wrong.player.excursion&&wrong.player.hits)
const held=new RaceSimulation(0,TRACK)
for(let i=0;i<1800&&!held.player.excursion;i++)held.step(dt,{throttle:1})
assert(held.player.excursion&&held.player.laps===0&&!held.player.energy)
console.log('PASS arcade: 6 profiles, player priority, no hands-off lap, severe error and authority parity')
