import {RaceSimulation} from '../../web/dist/race.js'
import {touchSteer} from '../../web/dist/touch-steer.js'
import {run,tapes} from '../v51/turns.mjs'
import {trial} from './driver.mjs'
import fs from 'node:fs'
const turns=[]
for(let id=1;id<=4;id++)for(const late of [0,6]){
 const tape=[...tapes[id]];tape[0]+=late
 const {log,...data}=run(id,tape)
 turns.push({id,late,...data,path:log.filter((_,i)=>i%6===0).map(r=>[r.i,r.x,r.z,r.lat,r.kmh,r.slip,r.front,r.rear,r.energy].map(v=>+v.toFixed(3)))})
 console.log(id,late,...[data.R,data.offset,data.energy,data.end].map(v=>v?.toFixed(2)),data.hits)
}
const races=[]
for(const n of [9,12]){
 const r=new RaceSimulation(0),test=trial(n,touchSteer)
 r.phase='running'
 for(let t=0;t<18000&&r.phase==='running';t++)test.step(r,cmd=>r.step(1/60,cmd))
 races.push({n,...test})
 console.log(n,r.phase,r.elapsed.toFixed(2),r.player.hits,r.player.rescues,JSON.stringify(test.laps))
}
if(process.argv[2])fs.writeFileSync(new URL('./'+process.argv[2]+'.json',import.meta.url),JSON.stringify({turns,races}))
