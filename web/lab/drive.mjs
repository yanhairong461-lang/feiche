import {modes} from '../dist/drift-assist.js';
import * as T from 'three';
import {GLTFLoader} from '../dist/vendor/three/loaders/GLTFLoader.js';
import {loadPair,seatDriver} from '../dist/lineup.js';
import {RaceSimulation} from '../dist/race.js';
import {handling} from '../dist/handling.js';
import {readControls} from '../dist/commands.js';
import {courses,course} from './course.mjs';
import {radius,dt} from './plane.mjs';

const $=id=>document.getElementById(id);
const tune={...handling(0)},keys=new Set(),touch=new Map();
const settings=[
 ['power','发动机动力',8,25,.1],['steerGain','转向角倍率',.5,1.6,.01],
 ['yawGain','偏航响应',.65,1.7,.01],['frontLoad','前轮抓地',.75,1.25,.01],
 ['rearLoad','后轮抓地',.75,1.25,.01],['driftDrag','漂移阻力',.2,1.8,.01],['jet','氮气推力',7,24,.1]
];
for(const [key,name,min,max,step] of settings){
  const label=document.createElement('label');
  label.innerHTML=name+'<output></output><input type="range">';
  const input=label.querySelector('input');
  Object.assign(input,{min,max,step,id:key,value:tune[key]});
  input.oninput=()=>label.querySelector('output').value=(tune[key]=Number(input.value)).toFixed(2);
  input.oninput();$('sliders').append(label);
}
$('restore').onclick=()=>settings.forEach(([k])=>{$(k).value=handling(0)[k];$(k).oninput()});
if(innerWidth<680)document.querySelector('details').open=false;
courses.forEach(([title],id)=>$('road').add(new Option(title,id)));
for(const [id,label] of Object.entries(modes))$('assist').add(new Option(label,id));
$('assist').value='standard';
const view=new T.WebGLRenderer({antialias:true});
document.body.append(view.domElement);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(56,1,.1,650);
function resize(){
  view.setPixelRatio(Math.min(devicePixelRatio,1.6));
  view.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
}
resize();addEventListener('resize',resize);
scene.background=new T.Color(0x98daf9);scene.fog=new T.FogExp2(0xbedfed,.0065);
const sun=new T.DirectionalLight(0xffebca,2.5);
scene.add(sun,sun.target,new T.HemisphereLight(0xfffaff,0xa2bbc7,2.1));
sun.castShadow=view.shadowMap.enabled=true;
view.shadowMap.type=T.PCFSoftShadowMap;
Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:1,far:50});
sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.014;
const turf=new T.Mesh(new T.PlaneGeometry(5000,5000),new T.MeshLambertMaterial({color:0x529485}));
turf.rotation.x=-Math.PI/2;turf.position.y=-.1;scene.add(turf);
const roadMesh=new T.Mesh(undefined,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
roadMesh.receiveShadow=true;scene.add(roadMesh);
function paint(track){
  const pts=[],rgb=[],tint=new T.Color();
  function band(s,a,b,color,y=0){
    tint.setHex(color);
    const left=track.at(s,a),right=track.at(s,b),endL=track.at(s+1,a),endR=track.at(s+1,b);
    for(const p of [left,right,endL,endL,right,endR]){
      pts.push(p.x,y,p.z);rgb.push(tint.r,tint.g,tint.b);
    }
  }
  for(let s=-60;s<track.end+30;s++){
    band(s,-6,6,s%25===0?0x455773:0x40516b);
    if(s%6===0||s%6===1)band(s,-.062,.062,0xeef4ff,.014);
    if(!s||s===Math.floor(track.end))band(s,-5.8,5.8,0xffcd5a,.022);
    for(const sign of [-1,1]){
      band(s,5.45*sign,5.59*sign,0xffcd56,.016);
      band(s,5.8*sign,6.3*sign,s&2?0xff4d46:0xfffdf2,.018);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals();
  roadMesh.geometry.dispose();roadMesh.geometry=g;
}
const loader=new GLTFLoader();
const model=await loadPair(name=>loader.loadAsync('../dist/assets/'+name+'.glb').then(g=>g.scene),0,true);
const pose=seatDriver(model,0),wheels=[];
model.traverse(o=>{
  if(o.isMesh)o.castShadow=true;
  if(o.name.startsWith('wheel_'))wheels.push(o);
});
scene.add(model);
let run,c,history,marks,t0,t100,t200,R,entry,exit,sliding,over,last,bank;
function clear(){keys.clear();touch.clear()}
function restart(){
  clear();
  const path=course(Number($('road').value));
  run=new RaceSimulation(0,path);run.settings=tune;run.assistMode=$('assist').value;run.phase='running';c=run.player;
  run.cars=[c];Object.assign(c,{lat:0,s:0});paint(path);
  marks=[];history=[];over=false;sliding=false;
  t0=t100=t200=entry=exit=R=undefined;bank=0;last=performance.now();
}
$('assist').onchange=$('road').onchange=$('reset').onclick=restart;
addEventListener('blur',clear);
document.addEventListener('visibilitychange',clear);
addEventListener('keydown',e=>{
  if(e.target.matches('select,input')&&e.key.startsWith('Arrow'))return;
  if(e.key.toLowerCase()==='r'&&!e.repeat)restart();
  else if(!e.repeat)keys.add(e.key.toLowerCase());
});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
for(const b of document.querySelectorAll('[data-key]')){
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touch.set(e.pointerId,b.dataset.key)};
  b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>touch.delete(e.pointerId);
}
$('csv').onclick=()=>{
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([history.join('\n')],{type:'text/csv'}));
  link.download='huobao-'+$('road').value+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
const fixed=(x,d=1)=>Number.isFinite(x)?x.toFixed(d):'—';
function advance(input){
  if(over||(!input.throttle&&!input.brake&&t0==null))return;
  t0??=run.elapsed;
  const prior=c.rescues,pre=c.vel;
  run.step(dt,input);
  if(prior!==c.rescues){clear();marks.length=0}
  const t=run.elapsed-t0,v=c.vel*3.6;
  if(v>=100)t100??=t;if(v>=200)t200??=t;
  const active=c.drift&&!c.excursion;
  if(active&&!sliding){entry=pre*3.6;exit=undefined}
  if(!active&&sliding)exit=v;
  sliding=active;
  const p=run.track.at(c.s,c.lat);
  marks.push(p);if(marks.length>13)marks.shift();
  R=marks.length===13?radius(marks[0],marks[6],p):Infinity;
  if(!history.length)history.push('assist,t_s,x_m,z_m,s_m,kmh,R_m,slip_deg,steer,gas,brake,drift,energy,boost,hits,entry_kmh,exit_kmh,t100,t200,'+settings.map(([key])=>key));
  history.push(run.assistMode+','+[t,p.x,p.z,c.s,v,R,c.slip*180/Math.PI,input.steer,input.throttle,input.brake,+active,c.energy,c.boost,c.hits,entry,exit,t100,t200,...settings.map(([key])=>tune[key])].map(n=>Number.isFinite(n)?+n.toFixed(5):'').join(','));
  over=c.s>=run.track.end||c.s< -45||t>=300;
}
function render(now){
  const held=new Set([...keys,...touch.values()]);
  let input=readControls(held,new Map(),0,false);
  document.querySelectorAll('[data-key]').forEach(b=>b.classList.toggle('active',held.has(b.dataset.key)));
  bank+=Math.min(.16,(now-last)/1000);last=now;
  while(bank>=dt){
    advance(input);bank-=dt;
    if(!keys.size&&!touch.size)input={};
  }
  const p=run.track.at(c.s,c.lat),axis=Math.atan2(p.dx,p.dz);
  model.position.set(p.x,-c.drop,p.z);model.rotation.set(c.pitch,axis+c.yaw,c.roll,'YXZ');
  pose(c,run.elapsed,false,0,8,false);
  for(const w of wheels){
    const right=w.name.endsWith('_r');
    w.rotation.set((right?-1:1)*c.travel/w.position.y,(right?Math.PI:0)+(w.name.includes('front')?c.frontAngle:0),0,'YXZ');
  }
  sun.target.position.copy(model.position);
  sun.position.copy(model.position).add(new T.Vector3(9,16,7));
  const heading=axis+c.course+.16*c.slip,x=Math.sin(heading),z=Math.cos(heading);
  cam.position.set(p.x-7*x,3.65,p.z-7*z);
  cam.lookAt(p.x+x*5,.55,p.z+z*5);
  cam.fov=54+11*T.MathUtils.smoothstep(c.vel,6,65)+(c.boost?3:0);cam.updateProjectionMatrix();
  view.render(scene,cam);
  $('speed').textContent=Math.round(Math.abs(c.vel)*3.6);
  $('metric').textContent=[
    '0–100　'+fixed(t100,2)+' s','0–200　'+fixed(t200,2)+' s',
    '轨迹半径　'+(R>999?'直线':fixed(R)+' m'),'侧滑角　'+fixed(c.slip*180/Math.PI)+'°',
    '入 / 出漂　'+fixed(entry,0)+' / '+fixed(exit,0),
    '氮气　'+Math.round(c.energy*100)+'%　'+(c.boost?'喷射中':c.phase)
  ].join('\n');
  $('tip').textContent=over?'本段结束 · R 重新起步':fixed(c.s,0)+' m　/　'+fixed(run.track.end,0)+' m　碰撞 '+c.hits;
  requestAnimationFrame(render);
}
restart();requestAnimationFrame(render);
