import assert from 'node:assert/strict'
import fs from 'node:fs'
import {RaceSimulation,resolveCars,RACERS} from '../../web/dist/race.js'
import {course} from '../../web/lab/course.mjs'
import {footprints,manifold} from '../../web/dist/contacts.js'
const tests=[]
for(const [id,other] of [[4,5],[5,4]])for(const sign of [-1,1])for(const amount of [-.02,.02]){
 const track=course(0),sim=new RaceSimulation(id,track,[4,5]),a=sim.player,b=sim.cars.find(c=>c.id===other)
 const spacing=(footprints[id][0]+footprints[other][0])/2-amount
 Object.assign(a,{s:8,lat:0,vel:28,latVel:4*sign})
 Object.assign(b,{s:8,lat:sign*spacing,vel:28,latVel:0})
 resolveCars([a,b],track)
 assert.equal(a.hits,Number(amount>0));assert.equal(b.hits,a.hits)
 assert(!manifold(a,b,track,0))
 tests.push({id,other,sign,spacing,hits:a.hits,dv:Math.abs(4*sign-a.latVel),dvOther:Math.abs(b.latVel)})
}
assert(tests.filter(r=>r.hits&&r.id===4).every(r=>r.dv<r.dvOther))
console.log('PASS mirrored contact / separation, mass response',RACERS[4].mass,RACERS[5].mass)
fs.writeFileSync(new URL('./contact.json',import.meta.url),JSON.stringify(tests,null,2))
