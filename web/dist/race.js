// Shared pure simulation: no DOM, no renderer. Units: metres, seconds.
// Inputs are serialized commands, suitable for a future authoritative server.
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const mod=(v,n)=>((v%n)+n)%n;
export const RACERS=[
 {name:'火宝',car:'赤焰号',color:'#f24a32',accent:'#ffd170',top:23.1,acc:7.3,handling:1.02,mass:1.0,desc:'极速 · 复古火焰跑车'},
 {name:'米卡',car:'青澜号',color:'#12bcae',accent:'#e9fff6',top:22.1,acc:7.8,handling:1.18,mass:.85,desc:'操控 · 三轮电动赛车'},
 {name:'闪闪',car:'雷鸣号',color:'#ffc024',accent:'#fff4bc',top:22.5,acc:8.4,handling:1.04,mass:.93,desc:'加速 · 沙地越野车'},
 {name:'咕噜',car:'月影号',color:'#ac63ef',accent:'#fbd5ff',top:22.8,acc:7.2,handling:1.12,mass:.90,desc:'漂移 · 飞碟造型赛车'},
 {name:'石墩',car:'林虎号',color:'#79a948',accent:'#d6bf84',top:21.9,acc:6.9,handling:.88,mass:1.38,desc:'稳定 · 重型越野皮卡'},
 {name:'泡泡',car:'深蓝号',color:'#278ce8',accent:'#aef0ff',top:23.0,acc:7.5,handling:1.06,mass:1,desc:'均衡 · 水翼式赛车'}
];
export function trackElevation(f){return 2.7+24*Math.pow((1-Math.cos(2*Math.PI*f))*.5,1.32);}
export function buildTrack(){
 const raw=[],cum=[0],rawN=2600;
 const f=t=>({x:57*Math.sin(t)+8*Math.sin(2*t)+6*Math.sin(3*t),z:67*Math.cos(t)+8*Math.cos(2*t)-5*Math.cos(3*t)});
 for(let i=0;i<=rawN;i++){raw.push(f(i/rawN*Math.PI*2));if(i){const a=raw[i-1],b=raw[i];cum[i]=cum[i-1]+Math.hypot(b.x-a.x,b.z-a.z)}}
 const length=cum[rawN],n=Math.ceil(length/0.7),ds=length/n,pts=[];let j=0;
 for(let i=0;i<n;i++){const s=i*ds;while(cum[j+1]<s)j++;let q=(s-cum[j])/(cum[j+1]-cum[j]);pts.push({x:raw[j].x+(raw[j+1].x-raw[j].x)*q,z:raw[j].z+(raw[j+1].z-raw[j].z)*q,y:trackElevation(s/length)});}
 pts.forEach((p,i)=>{let a=pts[mod(i-1,n)],b=pts[(i+1)%n],l=Math.hypot(b.x-a.x,b.z-a.z);p.dx=(b.x-a.x)/l;p.dz=(b.z-a.z)/l;p.nx=p.dz;p.nz=-p.dx;});
 pts.forEach((p,i)=>{let a=pts[mod(i-3,n)],b=pts[(i+3)%n];p.curve=Math.atan2(b.dx*a.dz-b.dz*a.dx,a.dx*b.dx+a.dz*b.dz)/(ds*6);});
 function at(s,lat=0){let x=mod(s,length)/ds,i=Math.floor(x),f=x-i,a=pts[i],b=pts[(i+1)%n],dx=a.dx+(b.dx-a.dx)*f,dz=a.dz+(b.dz-a.dz)*f,l=Math.hypot(dx,dz);dx/=l;dz/=l;return {x:a.x+(b.x-a.x)*f+dz*lat,z:a.z+(b.z-a.z)*f-dx*lat,dx,dz,nx:dz,nz:-dx,curve:a.curve+(b.curve-a.curve)*f,y:a.y+(b.y-a.y)*f,grade:(b.y-a.y)/ds};}
 return {pts,length,ds,at,half:5.5,pads:[length*.19,length*.48,length*.79]};
}
export const TRACK=buildTrack();
export class RaceSimulation{
 constructor(selected=0,track=TRACK,humans=null){this.track=track;this.selected=selected;this.humans=humans?new Set(humans):null;this.reset();}
 reset(){
 this.elapsed=0;this.countdown=3;this.phase='countdown';this.lastEvent='';this.eventUntil=0;this.finishedAt=null;
 const order=[...RACERS.keys()].filter(x=>x!==this.selected);order.push(this.selected);
 this.cars=order.map((id,i)=>({id,player:this.humans?this.humans.has(id):id===this.selected,s:-3-Math.floor(i/2)*4.9,lat:i%2===0?-2.1:2.1,vel:0,latVel:0,energy:0.55,boost:0,drift:false,finished:null,lastPad: -999,lastBump:-99,aiLane:i%2===0?-2.4:2.4,aiSpeed:20.0+(i%3)*.67,aiSeed:i*2.7,steer:0,prevBoost:false}));
 this.player=this.cars.find(c=>c.id===this.selected);this.input={steer:0,drift:false,boost:false};this.prevBoost=false;
 }
 event(message){this.lastEvent=message;this.eventUntil=this.elapsed+1.3;}
 ranking(){return [...this.cars].sort((a,b)=>{if(a.finished!==null&&b.finished!==null)return a.finished-b.finished;if(a.finished!==null)return -1;if(b.finished!==null)return 1;return b.s-a.s;});}
 rank(){return this.ranking().indexOf(this.player)+1;}
 lap(){return clamp(Math.floor(Math.max(0,this.player.s)/this.track.length)+1,1,3);}
 step(delta,input={}){
 let dt=clamp(delta,0,0.05);
 if(this.phase==='countdown'){this.countdown-=dt;if(this.countdown<=0){this.phase='running';this.event('GO!');}return;}
 if(this.phase!=='running')return;
 this.elapsed+=dt;
 const L=this.track.length;
 for(const c of this.cars){
  if(c.finished!==null){c.vel=Math.max(0,c.vel-8*dt);continue;}
  const data=RACERS[c.id],cur=this.track.at(c.s);
  let steer=0,boostNow=false,drift=false;
  if(c.player){
   const cmd=this.humans?(input[c.id]||{}):input;
   steer=clamp(Number(cmd.steer)||0,-1,1);
   drift=!!cmd.drift && Math.abs(steer)>.16 && c.vel>8;
   boostNow=!!cmd.boost && !c.prevBoost && c.energy>=.17;
   if(boostNow){c.energy-=.17;c.boost=1.65;this.event('氮气加速');}
   c.prevBoost=!!cmd.boost;
  }else{
   let desire=c.aiLane+0.8*Math.sin(c.s/22+c.aiSeed);
   for(const o of this.cars){if(o===c)continue;let gap=o.s-c.s;if(gap>0&&gap<9&&Math.abs(o.lat-c.lat)<1.8)desire=clamp(o.lat+(o.lat>0?-2.7:2.7),-4,4);}
   steer=clamp((desire-c.lat)*.42-c.latVel*.10,-.9,.9);
   drift=Math.abs(cur.curve)>.025&&Math.abs(steer)>.25&&c.vel>10;
   if(c.energy>.65&&Math.abs(cur.curve)<.02&&c.boost<=0){c.energy-=.25;c.boost=1.4;}
  }
  c.steer=steer;c.drift=drift;
  if(c.boost>0)c.boost=Math.max(0,c.boost-dt);
  const max=(c.player?data.top:c.aiSpeed)+(c.boost>0?8:0)-(drift?1.6:0);
  c.vel+= clamp((max-c.vel)*1.8,-10,data.acc)*dt;
  const curvePush=-cur.curve*c.vel*c.vel*.105;
  const target=steer*(drift?7.0:5.7)*data.handling+curvePush*(c.player?1:.35);
  c.latVel+=(target-c.latVel)*Math.min(1,dt*(drift?3:5.5));
  c.lat+=c.latVel*dt;
  if(Math.abs(c.lat)>4.65){c.lat=clamp(c.lat,-4.65,4.65);c.latVel*=.15;c.vel=Math.max(7,c.vel-12*dt);if(c.player&&this.elapsed-c.lastBump>1){this.event('擦碰护栏');c.lastBump=this.elapsed;}}
  if(drift)c.energy=clamp(c.energy+dt*.16,0,1);
  else c.energy=clamp(c.energy+dt*.021,0,1);
  c.s+=c.vel*dt;
  for(const pad of this.track.pads){const d=mod(c.s,L)-pad;const marker=Math.floor(c.s/L)*L+pad;if(Math.abs(d)<1.7&&Math.abs(c.lat)<2.5&&Math.abs(c.lastPad-marker)>5){c.lastPad=marker;c.energy=clamp(c.energy+.15,0,1);c.boost=Math.max(c.boost,.85);if(c.player)this.event('加速带！');}}
  if(c.s>=L*3){c.finished=this.elapsed;if(c.id===this.selected)this.finishedAt=this.elapsed;if(!this.humans&&c.player)this.phase='finished';}
 }
 if(this.humans&&this.cars.filter(c=>c.player).every(c=>c.finished!==null))this.phase='finished';
 // Elastic side contact; cap relative speed only, no lane snapping.
 for(let i=0;i<this.cars.length;i++)for(let j=i+1;j<this.cars.length;j++){
  const a=this.cars[i],b=this.cars[j];if(a.finished!==null||b.finished!==null)continue;
  if(Math.abs(a.s-b.s)<2.15&&Math.abs(a.lat-b.lat)<1.42){
   const dir=a.lat>=b.lat?1:-1,over=1.42-Math.abs(a.lat-b.lat);
   a.lat=clamp(a.lat+dir*over*.45,-4.65,4.65);b.lat=clamp(b.lat-dir*over*.45,-4.65,4.65);
   if(a.s>b.s)b.vel=Math.min(b.vel,a.vel+1.5);else a.vel=Math.min(a.vel,b.vel+1.5);
  }
 }
 }
}
export function timeString(t){const m=Math.floor(t/60),s=Math.floor(t%60),ms=Math.floor(t%1*100);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(ms).padStart(2,'0')}`;}
