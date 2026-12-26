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
import {TRACK} from './course.js';
export {TRACK,buildTrack,trackElevation} from './course.js';
// The playable corridor is inset from the posts by the widest car plus its yaw envelope.
export const railLimit=4.32;
const wrapGap=(s,L)=>mod(s+L/2,L)-L/2;
export function checkpoint(car,previous,track){
  const base=car.laps*track.length;
  const target=base+(track.checks[car.gate]??track.length);
  if(previous>=target||car.s<target)return;
  if(car.gate<track.checks.length)car.gate++;
  else{car.gate=0;car.laps++;}
}

// Compare distance along the ribbon, not XZ distance: superposed decks must never collide.
function resolveCars(cars,track){
  const L=track.length;
  for(let pass=0;pass<14;pass++){
    let changed=false;
    for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){
      const a=cars[i],b=cars[j];
      if(a.finished!==null||b.finished!==null)continue;
      const gap=wrapGap(b.s-a.s,L);
      const lateral=b.lat-a.lat;
      if(Math.abs(gap)>8||Math.abs(lateral)>3.69)continue;
      const curve=track.at(a.s+gap*.5).curve;
      const scale=clamp(1-curve*(a.lat+b.lat)*.5,.6,1.4);
      const width=2.84+.38*(Number(a.drift)+Number(b.drift))+.04;
      const dx=width-Math.abs(lateral);
      const dz=4.32/scale-Math.abs(gap);
      if(dx<=.00001||dz<=.00001)continue;
      const front=gap>0?b:a,back=gap>0?a:b;
      const left=lateral>0?b:a,right=left===a?b:a;
      if(dx<dz && Math.abs(lateral)>.55){
        const push=Math.min(railLimit-left.lat,dx/2+Math.max(0,dx/2-railLimit-right.lat));
        left.lat+=push;
        right.lat=Math.max(-railLimit,right.lat-(dx-push));
        const closing=Math.max(0,right.latVel-left.latVel);
        left.latVel+=closing*.55;
        right.latVel-=closing*.55;
      }else{
        // Avoid pushing a leader through a gate, or bouncing a follower into the next lap.
        const push=Math.min(dz,Math.max(0,back.s-back.prevS));
        back.s-=push;
        front.s+=dz-push;
        if(back.vel>front.vel){
          const impulse=(back.vel-front.vel)*.15;
          back.vel=front.vel;
          front.vel+=impulse;
        }
      }
      changed=true;
    }
    if(!changed)break;
  }
}

function racingLine(c,cars,track){
  const near=track.at(c.s+7),far=track.at(c.s+19);
  const sharp=Math.max(Math.abs(near.curve),Math.abs(far.curve));
  const apex=clamp(near.curve*32-far.curve*14,-1.44,1.44);
  const pad=track.pads.some(s=>mod(s-c.s,track.length)<25);
  let lane=apex+c.aiLane*(pad ? .29:.72)+.52*Math.sin(c.s/25+c.aiSeed);
  for(const o of cars){
    const gap=wrapGap(o.s-c.s,track.length);
    if(o!==c&&o.finished===null&&gap>0&&gap<12&&Math.abs(o.lat-lane)<3.1){
      lane=clamp(o.lat+(o.lat>0?-3.36:3.36),-3.68,3.68);
    }
  }
  const steer=clamp((lane-c.lat)*.45-c.latVel*.097+near.curve*2.65,-1,1);
  return {steer,sharp};
}

export class RaceSimulation{
 constructor(selected=0,track=TRACK,humans=null){this.track=track;this.selected=selected;this.humans=humans?new Set(humans):null;this.reset();}
 reset(){
 this.elapsed=0;this.countdown=3;this.phase='countdown';this.lastEvent='';this.eventUntil=0;this.finishedAt=null;
 const order=[...RACERS.keys()].filter(x=>x!==this.selected);order.push(this.selected);
 this.cars=order.map((id,i)=>({id,player:this.humans?this.humans.has(id):id===this.selected,s:-3-Math.floor(i/2)*4.9,lat:i%2===0?-2.1:2.1,vel:0,latVel:0,energy:0.55,boost:0,drift:false,finished:null,lastPad:-999,lastBump:-99,aiLane:i%2===0?-2.4:2.4,aiSpeed:20.0+(i%3)*.67,aiSeed:i*2.7,steer:0,prevBoost:false,gate:0,laps:0}));
 this.player=this.cars.find(c=>c.id===this.selected);this.input={steer:0,drift:false,boost:false};this.prevBoost=false;
 }
 event(message){this.lastEvent=message;this.eventUntil=this.elapsed+1.3;}
 ranking(){return [...this.cars].sort((a,b)=>{if(a.finished!==null&&b.finished!==null)return a.finished-b.finished;if(a.finished!==null)return -1;if(b.finished!==null)return 1;return b.s-a.s;});}
 rank(){return this.ranking().indexOf(this.player)+1;}
 lap(){return Math.min(3,this.player.laps+1);}
 step(delta,input={}){
  const dt=clamp(delta,0,.05);
  if(this.phase==='countdown'){this.countdown-=dt;if(this.countdown<=0){this.phase='running';this.event('GO!');}return;}
  if(this.phase!=='running')return;
  this.elapsed+=dt;
  const L=this.track.length;
  for(const c of this.cars){
   if(c.finished!==null){c.vel=0;continue;}
   c.prevS=c.s;
   const data=RACERS[c.id],cur=this.track.at(c.s,c.lat);
   let steer,drift,sharp=0;
   if(c.player){
     const cmd=this.humans?(input[c.id]||{}):input;
     steer=clamp(Number(cmd.steer)||0,-1,1);
     drift=!!cmd.drift&&Math.abs(steer)>.16&&c.vel>8;
     if(cmd.boost&&!c.prevBoost&&c.energy>=.17){
       c.energy-=.17;c.boost=1.65;this.event('氮气加速');
     }
     c.prevBoost=!!cmd.boost;
   }else{
     ({steer,sharp}=racingLine(c,this.cars,this.track));
     drift=sharp>.042&&Math.abs(steer)>.24&&c.vel>12;
     if(c.energy>.65&&sharp<.022&&c.boost<=0){c.energy-=.25;c.boost=1.4;}
   }
   c.steer=steer;c.drift=drift;
   c.boost=Math.max(0,c.boost-dt);
   const cruise=c.player?data.top:Math.min(c.aiSpeed,Math.sqrt(17.5/Math.max(.01,sharp)));
   const max=cruise+(c.boost>0?8:0)-(drift?1.6:0)-cur.grade*8;
   c.vel+=clamp((max-c.vel)*1.8,-12,data.acc)*dt;
   const push=-cur.curve*c.vel*c.vel*(drift ? .041:.067);
   const guide=c.player&&Math.abs(steer)<.08&&Math.abs(c.lat)>3?-c.lat*.45:0;
   const target=steer*(drift?7:5.7)*data.handling+push*(c.player?1:.35)+guide;
   c.latVel+=(target-c.latVel)*Math.min(1,dt*(drift?3:5.5));
   c.lat+=c.latVel*dt;
   if(Math.abs(c.lat)>railLimit){
     c.lat=clamp(c.lat,-railLimit,railLimit);
     c.latVel=-Math.sign(c.lat)*Math.max(.72,Math.abs(c.latVel)*.34);
     if(this.elapsed-c.lastBump>.78){
       c.vel*=.86;c.lastBump=this.elapsed;
       if(c.player)this.event('擦碰护栏');
     }
   }
   if(drift)c.energy=clamp(c.energy+dt*.16,0,1);
   else c.energy=clamp(c.energy+dt*.021,0,1);
   c.s+=c.vel*dt/Math.hypot(1,cur.grade);
  }
  resolveCars(this.cars,this.track);
  for(const c of this.cars){
    if(c.finished!==null)continue;
    for(const pad of this.track.pads){
      const marker=Math.round((c.s-pad)/L)*L+pad;
      if(c.prevS<marker&&c.s>=marker&&Math.abs(c.lat)<2.49&&c.lastPad!==marker){
        c.lastPad=marker;c.energy=clamp(c.energy+.15,0,1);c.boost=Math.max(c.boost,.85);
        if(c.player)this.event('加速带！');
      }
    }
    checkpoint(c,c.prevS,this.track);
    if(c.laps===3){
      c.finished=this.elapsed;c.vel=0;
      if(c.id===this.selected)this.finishedAt=this.elapsed;
      if(!this.humans&&c.player)this.phase='finished';
    }
  }
  if(this.humans&&this.cars.filter(c=>c.player).every(c=>c.finished!==null))this.phase='finished';
 }
}
export function timeString(t){const m=Math.floor(t/60),s=Math.floor(t%60),ms=Math.floor(t%1*100);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(ms).padStart(2,'0')}`;}
