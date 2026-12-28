// Shared pure simulation: no DOM, no renderer. Units: metres, seconds.
// Inputs are serialized commands, suitable for a future authoritative server.
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const mod=(v,n)=>((v%n)+n)%n;
export const RACERS=[
 {name:'火宝',car:'赤焰号',color:'#f24a32',accent:'#ffd170',top:23.1,acc:7.3,handling:1.02,mass:1.0,desc:'极速 · 复古火焰跑车'},
 {name:'米卡',car:'青澜号',color:'#12bcae',accent:'#e9fff6',top:22.1,acc:7.8,handling:1.18,mass:.85,desc:'操控 · 四轮科技赛车'},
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

// Speeds at the top of each virtual gear, as a fraction of the rated top speed.
const ratios=[.32,.52,.71,.89,1.13];
const idle=[950,1100,1300,860,720,1050];
const redline=[7400,9300,8700,6800,5400,8100];
const grip=[1,1.15,.96,.84,.94,1.08];

function impact(c,strength){
  if(strength<.9||c.hitTime<.14)return;
  c.hitTime=0;
  c.impact=clamp(strength/9,.17,1);
  c.hits++;
}

function drive(c,cmd,data,grade,dt){
  const brake=clamp(Number(cmd.brake)||0,0,1);
  const gas=brake?0:clamp(Number(cmd.throttle)||0,0,1);
  c.brake=brake;
  if(brake)c.boost=0;
  c.throttle=gas;
  const before=c.vel;
  const braking=13.8/Math.sqrt(data.mass);
  const drag=1.12+.0045*before*before;
  const slope=grade*6;
  c.reverseHold=brake&&before<=0?c.reverseHold+dt:0;
  if(brake&&before>0){
    c.vel=Math.max(0,before-(braking*brake+drag+slope)*dt);
  }else if(brake&&(c.reverseHold>=.42||before<0)){
    c.vel=Math.max(-6.2,before-(data.acc*.6*brake+slope*.4)*dt);
    c.throttle=brake*.64;
  }else if(before<0&&gas){
    c.vel=Math.min(0,before+braking*dt);
  }else if(gas||c.boost>0){
    const cap=data.top+(c.boost>0?8:0)-(c.drift?1.6:0)-grade*8;
    const torque=data.acc*(1.08-.27*Math.min(1,before/data.top)**2);
    const power=gas*torque*(c.shift>0 ? .34 : 1)+(c.boost>0?9:0);
    const accel=power-(1-gas)*drag-slope;
    c.vel=Math.max(0,before+clamp(Math.min(accel,(cap-before)*2.4),-11,16)*dt);
  }else{
    // A stopped car holds position on a slope.
    c.vel=Math.sign(before)*Math.max(0,Math.abs(before)-Math.max(.42,drag+slope*Math.sign(before))*dt);
  }
}

function drivetrain(c,data,grade,dt){
  const speed=Math.abs(c.vel);
  const fraction=speed/data.top;
  const old=c.gear;
  c.shift=Math.max(0,c.shift-dt);
  c.pop=Math.max(0,c.pop-dt);
  if(c.vel<0)c.gear=-1;
  else if(old<1)c.gear=1;
  else if(!c.shift){
    if(old<5&&fraction>ratios[old-1]*.94)c.gear++;
    else if(old>1&&fraction<ratios[old-2]*.73)c.gear--;
  }
  if(old>0&&c.gear>0&&c.gear!==old){
    c.shift=.115;
    c.shifts++;
    if(c.gear>old&&c.load>.52)c.pop=.094;
  }
  if(c.load>.72&&c.throttle===0&&fraction>.6&&!c.brake&&!c.pop)c.pop=.09;
  const load=clamp(c.throttle*(.98-.25*fraction)+grade*1.2+(c.boost>0 ? .45 : 0),0,1);
  c.load+=(load-c.load)*(1-Math.exp(-dt*17));
  const ratio=c.gear<0?.38:ratios[c.gear-1];
  const revs=clamp(fraction/ratio+.12*c.load*(1-Math.min(1,fraction/ratio)),0,1);
  const target=idle[c.id]+(redline[c.id]-idle[c.id])*revs;
  c.rpm+=(target-c.rpm)*(1-Math.exp(-dt*19));
  const accel=clamp((c.vel-c.previousSpeed)/dt,-16,16);
  const lateral=clamp((c.latVel-c.previousSide)/dt+c.curve*speed*speed,-19,19);
  const follow=1-Math.exp(-dt*9);
  c.pitch+=(-accel*.0028-c.pitch)*follow;
  c.roll+=((lateral*.0026+c.steer*(c.drift ? .055 : .011)*Math.min(speed/9,1))/grip[c.id]-c.roll)*follow;
  c.skid=clamp((c.drift ? .55 : 0)+Math.abs(lateral)/32+(c.vel>0?c.brake*.52:0)-.18,0,1)*Math.min(1,speed/8);
  c.travel+=c.vel*dt;
}

// V2.1 export dimensions, metres. Clip the bumper corners beyond the wheel arches.
const footprints=[[2.120,3.1084],[2.126,3.0841],[2.258,3.0986],[2.2724,2.9042],[2.324,3.238],[2.146,3.1276]];
function contactShape(c,angle){
  const [width,length]=footprints[c.id];
  const slip=Math.atan2(c.latVel||0,Math.max(9,c.vel||0));
  const yaw=angle+clamp(.65*slip+(c.steer||0)*(c.drift ? .16:.046),-.34,.34);
  return {x:width*.5,z:length*.5,s:Math.sin(yaw),c:Math.cos(yaw)};
}
function reach(shape,x,z){
  const across=Math.abs(x*shape.c-z*shape.s),along=Math.abs(z*shape.c+x*shape.s);
  return shape.x*across+shape.z*along-Math.min(.28*across,.39*along);
}
// Compare distance along the ribbon, not XZ distance: superposed decks must never collide.
export function resolveCars(cars,track){
  const L=track.length;
  for(let pass=0;pass<14;pass++){
    let changed=false;
    for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){
      const a=cars[i],b=cars[j];
      if(a.finished!==null||b.finished!==null)continue;
      const gap=wrapGap(b.s-a.s,L);
      const lateral=b.lat-a.lat;
      if(Math.abs(gap)>7||Math.abs(lateral)>4.2)continue;
      const mid=track.at(a.s+gap*.5);
      const curve=mid.curve;
      const pa=track.at(a.s,a.lat),pb=track.at(b.s,b.lat);
      if(Math.abs(pa.y-pb.y)>1.65)continue;
      const scale=clamp(1-curve*(a.lat+b.lat)*.5,.6,1.4);
      const sa=contactShape(a,-curve*gap*.5),sb=contactShape(b,curve*gap*.5);
      const side=Math.sign(lateral)||1,dir=Math.sign(gap)||1;
      const extent=(x,z)=>reach(sa,x,z)+reach(sb,x,z);
      const along=Math.abs(gap)*scale;
      const corner=extent(side,dir*.72)-Math.abs(lateral)-.72*along;
      const dx=Math.min(extent(1,0)-Math.abs(lateral),corner);
      const dz=Math.min(extent(0,1)-along,corner/.72)/scale;
      if(dx<=.00001||dz<=.00001)continue;
      const front=gap>0?b:a,back=gap>0?a:b;
      const left=lateral>0?b:a,right=left===a?b:a;
      if(dx<dz && Math.abs(lateral)>.55){
        const push=Math.min(railLimit-left.lat,dx/2+Math.max(0,dx/2-railLimit-right.lat));
        left.lat+=push;
        right.lat=Math.max(-railLimit,right.lat-(dx-push));
        const closing=Math.max(0,right.latVel-left.latVel);
        impact(a,closing);impact(b,closing);
        const share=RACERS[right.id].mass/(RACERS[left.id].mass+RACERS[right.id].mass);
        const impulse=closing*(1+clamp(closing*.029,.035,.21));
        left.latVel+=impulse*share;
        right.latVel-=impulse*(1-share);
      }else{
        // Avoid pushing a leader through a gate, or bouncing a follower into the next lap.
        const reversePush=Math.min(dz,Math.max(0,front.prevS-front.s));
        const push=Math.min(dz-reversePush,Math.max(0,back.s-back.prevS));
        back.s-=push;
        front.s+=dz-push;
        if(back.vel>front.vel){
          const closing=back.vel-front.vel;
          impact(front,closing);impact(back,closing);
          const share=RACERS[back.id].mass/(RACERS[front.id].mass+RACERS[back.id].mass);
          const common=front.vel+closing*share;
          back.vel=common-.12*closing*(1-share);
          front.vel=common+.12*closing*share;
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
 this.cars=order.map((id,i)=>({id,player:this.humans?this.humans.has(id):id===this.selected,s:-3-Math.floor(i/2)*4.9,lat:i%2===0?-2.1:2.1,vel:0,latVel:0,energy:0.55,boost:0,drift:false,finished:null,lastPad:-999,lastBump:-99,aiLane:i%2===0?-2.4:2.4,aiSpeed:20.0+(i%3)*.67,aiSeed:i*2.7,steer:0,prevBoost:false,gate:0,laps:0,
   throttle:0,brake:0,reverseHold:0,rpm:idle[id],gear:1,shift:0,shifts:0,load:0,pop:0,
   hits:0,impact:0,hitTime:1,pitch:0,roll:0,skid:0,travel:0}));
 this.player=this.cars.find(c=>c.id===this.selected);this.input={steer:0,drift:false,boost:false};this.prevBoost=false;
 }
 event(message){this.lastEvent=message;this.eventUntil=this.elapsed+1.3;}
 ranking(){return [...this.cars].sort((a,b)=>{if(a.finished!==null&&b.finished!==null)return a.finished-b.finished;if(a.finished!==null)return -1;if(b.finished!==null)return 1;return b.s-a.s;});}
 rank(){return this.ranking().indexOf(this.player)+1;}
 lap(){return Math.min(3,this.player.laps+1);}
 step(delta,input={}){
  const dt=clamp(delta,0,.05);
  if(this.phase==='countdown'){this.countdown-=dt;if(this.countdown<=0){this.phase='running';this.event('GO!');}return;}
  if(this.phase!=='running'||dt<=0)return;
  this.elapsed+=dt;
  const L=this.track.length;
  for(const c of this.cars){
   if(c.finished!==null){c.vel=0;continue;}
   c.prevS=c.s;
   const data=RACERS[c.id],cur=this.track.at(c.s,c.lat);
   c.hitTime+=dt;
   c.previousSpeed=c.vel;
   c.previousSide=c.latVel;
   c.curve=cur.curve;
   let steer,drift,cmd,sharp=0;
   if(c.player){
     cmd=this.humans?(input[c.id]||{throttle:0}):input;
     steer=clamp(Number(cmd.steer)||0,-1,1);
     drift=!!cmd.drift&&Math.abs(steer)>.16&&c.vel>8;
     if(cmd.boost&&!cmd.brake&&c.vel>=0&&!c.prevBoost&&c.energy>=.17&&c.boost<=0){
       c.energy-=.17;c.boost=1.65;this.event('氮气加速');
     }
     c.prevBoost=!!cmd.boost;
   }else{
     ({steer,sharp}=racingLine(c,this.cars,this.track));
     drift=sharp>.042&&Math.abs(steer)>.24&&c.vel>12;
     if(c.energy>.65&&sharp<.022&&c.boost<=0){c.energy-=.25;c.boost=1.4;}
   }
   c.steer+=(steer-c.steer)*(1-Math.exp(-dt*14*data.handling));
   c.drift=drift;
   c.boost=Math.max(0,c.boost-dt);
   if(c.player)drive(c,cmd,data,cur.grade,dt);
   else{
     const cruise=Math.min(c.aiSpeed,Math.sqrt(17.5/Math.max(.01,sharp)));
     const max=cruise+(c.boost>0?8:0)-(drift?1.6:0)-cur.grade*8;
     c.brake=Number(max<c.vel-2);
     c.throttle=clamp(.72+(max-c.vel)*.2,0,1);
     c.vel+=clamp((max-c.vel)*1.8,-12,data.acc)*dt;
   }
   const push=-cur.curve*c.vel*c.vel*(drift ? .041:.067);
   const guide=c.player&&Math.abs(steer)<.08&&Math.abs(c.lat)>3?-c.lat*.45:0;
   const steeringSpeed=c.steer*(drift?7:5.7)*data.handling;
   const sideForce=push*(c.player?1:.35)+guide;
   const response=(drift?3:6.2)*grip[c.id];
   const motion=clamp(c.vel/6,-1,1);
   c.latVel+=(steeringSpeed*motion+sideForce*Math.abs(motion)-c.latVel)*(1-Math.exp(-dt*response));
   if(Math.abs(c.vel)<.1)c.latVel=0;
   c.lat+=c.latVel*dt;
   if(Math.abs(c.lat)>railLimit){
     c.lat=clamp(c.lat,-railLimit,railLimit);
     impact(c,Math.abs(c.latVel));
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
      if(c.vel>0&&!c.brake&&c.prevS<marker&&c.s>=marker&&Math.abs(c.lat)<2.49&&c.lastPad!==marker){
        c.lastPad=marker;c.energy=clamp(c.energy+.15,0,1);c.boost=Math.max(c.boost,.85);
        if(c.player)this.event('加速带！');
      }
    }
    drivetrain(c,RACERS[c.id],this.track.at(c.s).grade,dt);
    checkpoint(c,c.prevS,this.track);
    if(c.laps===3){
      c.finished=this.elapsed;c.vel=0;c.boost=0;c.drift=false;c.throttle=0;
      if(c.id===this.selected)this.finishedAt=this.elapsed;
      if(!this.humans&&c.player)this.phase='finished';
    }
  }
  if(this.humans&&this.cars.filter(c=>c.player).every(c=>c.finished!==null))this.phase='finished';
 }
}
export function timeString(t){const m=Math.floor(t/60),s=Math.floor(t%60),ms=Math.floor(t%1*100);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(ms).padStart(2,'0')}`;}
