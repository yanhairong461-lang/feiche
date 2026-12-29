import {Pad,radius,point,dt} from '../../web/lab/plane.mjs';
import fs from 'node:fs';
const rnd=x=>Number(x.toFixed(3));
export function pull(){
 const p=new Pad(),c=p.player;
 let t100,t200,peak=0;
 const log=[];
 for(let i=0;i<2100;i++){
   p.step(dt,{throttle:1});
   if(c.vel>=100/3.6)t100??=p.elapsed;
   if(c.vel>=200/3.6)t200??=p.elapsed;
   peak=Math.max(peak,c.vel*3.6);
   if(i%30===29)log.push([rnd(p.elapsed),rnd(c.s),rnd(c.vel*3.6),c.gear,Math.round(c.rpm)]);
 }
 return {t100,t200,peak:rnd(peak),log};
}
export function arc(speed,mode,settings,assistMode){
 const sim=new Pad(settings),c=sim.player;
 if(assistMode==='master')sim.assistFor=()=>null;
 Object.assign(c,{vel:speed,gear:speed>40?4:speed>30?3:2});
 const log=[],rs=[];
 for(let i=0;i<150;i++){
   const steer=i<51||mode==='tight'?1:mode==='counter'?-.65:mode==='neutral'?0:.42;
   sim.step(dt,{throttle:1,steer,drift:true});
   const p=point(c);
   const R=i>=12?radius(log[i-12],log[i-6],p):Infinity;
   log.push({...p,v:c.vel,slip:c.slip*180/Math.PI,steer,wheel:c.frontAngle,R,energy:c.energy});
   if(i>=63&&i<90)rs.push(R);
 }
 return {speed,mode,R:rnd(rs.sort((a,b)=>a-b)[13]),loss:rnd(100*(1-log[59].v/speed)),slip:rnd(Math.max(...log.slice(0,90).map(t=>Math.abs(t.slip)))),energy:rnd(c.energy),log};
}
if(import.meta.main){
 const {log,...engine}=pull();
 console.log(engine);
 const rows=[18,20,25,30,40,55].flatMap(v=>['tight','neutral','counter'].map(k=>arc(v,k)));
 for(const r of rows)console.log(r.speed,r.mode,r.R,r.loss,r.slip,r.energy);
 if(process.argv[2])fs.writeFileSync(new URL(process.argv[2]+'.json',import.meta.url),JSON.stringify({engine,log,rows},(k,v)=>typeof v==='number'?rnd(v):v));
}
