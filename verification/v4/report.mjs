import {writeFileSync,readFileSync} from 'node:fs';
import {run,tapes} from './tracks.mjs';
import {arc} from '../v3/measure.mjs';
import {course,courses} from '../../web/lab/course.mjs';
import assert from 'node:assert/strict';
const file=name=>new URL(name,import.meta.url);
const before=JSON.parse(readFileSync(file('before.json')));
const modes=['master','standard','easy'],labels=['大师','标准','轻松'];
const round=n=>Number(n.toFixed(2));
let table='',cards='';
const pad=[],bends=[];
for(const speed of [20,25,30,40,55]){
 const rows=modes.map(mode=>{
   const {R,slip,loss,log}=arc(speed,'tight',null,mode);
   const counter=arc(speed,'counter',null,mode).R;
   const record={speed,mode,R,slip,loss,counter,track:log.filter((_,i)=>i%3===0).map(p=>[p.x,p.z])};
   pad.push(record);return record;
 });
 const old=before.rows.find(r=>r.mode==='tight'&&r.speed===speed);
 for(const key of ['R','loss','slip'])assert.equal(rows[0][key],old[key]);
 table+='<tr><td>'+Math.round(speed*3.6)+'</td>'+rows.map(r=>'<td>'+round(r.R)+'</td>').join('')+
    '<td>'+round(100*(1-rows[1].R/rows[0].R))+'%</td><td>'+round(rows[1].counter)+'</td><td>'+round(rows[1].slip)+'°</td><td>'+round(rows[1].loss)+'%</td></tr>';
}
for(let id=1;id<=4;id++){
 const road=course(id),results=modes.map(mode=>{
   const r=run(id,tapes[id],mode),{log,...metrics}=r;
   bends.push({id,mode,metrics,track:log.filter((_,i)=>i%3===0).map(p=>[p.x,p.z,p.kmh,p.slip,p.energy])});
   return r;
 });
 const r=results[1],t=Array.from({length:Math.floor(r.end)},(_,s)=>road.at(s));
 const x0=Math.min(...t.map(p=>p.x))-8,z0=Math.min(...t.map(p=>p.z))-8;
 const x1=Math.max(...t.map(p=>p.x))+8,z1=Math.max(...t.map(p=>p.z))+8;
 const scale=Math.min(302/(x1-x0),190/(z1-z0));
 const points=rows=>rows.map(p=>round(160-((p.x-(x0+x1)/2)*scale))+','+round(100-((p.z-(z0+z1)/2)*scale))).join(' ');
 const line=(list,color,w)=>'<polyline points="'+points(list)+'" stroke="'+color+'" fill="none" stroke-width="'+w+'" stroke-linejoin="round"/>';
 const svg='<svg viewBox="0 0 320 200">'+line(t,'#465e76',scale*11)+
  line(results[0].log,'#ff9673',1.7)+line(results[2].log,'#ffd467',2.8)+line(r.log,'#35efd3',1.5)+'</svg>';
 cards+='<article><h2>'+courses[id][0]+'</h2>'+svg+'<b>'+round(r.entry)+' → '+round(r.exit)+' km/h</b><p>半径 '+round(r.R)+' m　峰值 '+round(Math.max(-r.min,r.max))+'°<br>最大降速 '+round(r.loss)+'%　集气 '+round(100*r.energy)+'%</p><a href="lab-'+id+'.jpg">浏览器画面</a>　<a href="lab-'+id+'.csv">逐帧数据</a></article>';
}
writeFileSync(file('measure.json'),JSON.stringify({tapes,pad,bends},(key,v)=>typeof v==='number'?+v.toFixed(4):v));
writeFileSync(file('report.html'),`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>极速岛屿 · 漂移 V4</title>
<style>*{box-sizing:border-box}body{margin:0;background:#081b2a;color:#e7f3ff;font:15px/1.55 system-ui,"Microsoft YaHei",sans-serif}main{padding:22px 28px;margin:auto;max-width:1350px}h1,h2,p{margin:0 0 8px}h1{font-size:24px}h2{font-size:17px}section{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:18px 0}article{padding:16px;background:#102e44;border-radius:16px}svg{width:100%;display:block}p{color:#b2ccdf}a,b{color:#35efd3;text-decoration:none}table{width:100%;border-collapse:collapse;background:#102e44;margin-bottom:12px}td,th{text-align:center;padding:7px;border-bottom:1px solid #28465c;font-variant-numeric:tabular-nums}td:nth-child(3){color:#35efd3}th{color:#b2ccdf;font-weight:500}small{color:#a4bfd4}</style>
<main><h1>极速岛屿　/　火宝漂移 V4　·　调试场实测</h1>
<p>同一组定时操作，持续油门。<b>● 标准</b>　<span style="color:#ffd467">● 轻松</span>　<span style="color:#ff9673">● 大师（原 V3）</span>　灰色为路面。首次触栏即停止记录。各图独立等比缩放，数字为标准档。</p>
<section>${cards}</section>
<h2>同速满舵入漂　/　平地轨迹</h2>
<table><tr><th>入速 km/h</th>${labels.map(n=>'<th>'+n+'半径 m</th>').join('')}<th>标准缩小</th><th>标准反打 m</th><th>标准峰值</th><th>标准首秒降速</th></tr>${table}</table>
<small>弯道半径按实际路径三个点拟圆，取按漂移且侧滑超过 12.9°、压力超过 78% 时的中位值。最大降速按入漂至最低车速计算。<br>平地半径取 1.05–1.50 秒中位值。大师沿用原系数，弯道输入按标准档调校，并非各档最佳成绩。手机操作手感待实测。</small></main></html>`);
console.log('PASS master matches V3 for radius, slip and loss across all five speeds');
