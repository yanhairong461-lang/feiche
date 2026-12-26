import assert from 'node:assert/strict';import {TRACK} from '../dist/race.js';import {environment,makeCar} from '../dist/render.js';
const h=TRACK.pts.map(p=>p.y);assert(Math.max(...h)-Math.min(...h)>22);assert(Math.abs(TRACK.at(0).y-TRACK.at(TRACK.length).y)<1e-5);
for(let p of TRACK.pts)assert(Number.isFinite(p.y));for(let s=0;s<TRACK.length;s+=1)assert(Math.abs(TRACK.at(s).grade)<.35);
const w=environment(null);assert(w.vertices.length%27===0);assert(w.groups.length>=7);assert(w.groups.some(g=>g.name==='Multi_Level_Landmark_Islands'));assert(w.groups.some(g=>g.name==='Road_Surface_and_Markings'));
for(let i=0;i<6;i++){const m=makeCar(null,i);assert(m.vertices.length>5000);assert(m.vertices.length%27===0);}
console.log('PASS: closed mountain circuit, seven named world groups, six genuine mesh models.',{metres:TRACK.length,elevation:Math.max(...h)-Math.min(...h),vertices:w.vertices.length/9,groups:w.groups.length});
