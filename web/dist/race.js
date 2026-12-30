import {activeProfile} from './drift-assist.js';
// Shared pure simulation: no DOM, no renderer. Units: metres, seconds.
// Inputs are serialized commands, suitable for a future authoritative server.
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const mod=(v,n)=>((v%n)+n)%n;
export const RACERS=[
 {name:'火宝',car:'赤焰号',color:'#f24a32',accent:'#ffd170',top:71.5,acc:7.3,handling:1.02,mass:1.0,desc:'极速 · 复古火焰跑车'},
 {name:'米卡',car:'青澜号',color:'#12bcae',accent:'#e9fff6',top:22.1,acc:7.8,handling:1.18,mass:.85,desc:'操控 · 四轮科技赛车'},
 {name:'闪闪',car:'雷鸣号',color:'#ffc024',accent:'#fff4bc',top:22.5,acc:8.4,handling:1.04,mass:.93,desc:'加速 · 沙地越野车'},
 {name:'咕噜',car:'月影号',color:'#ac63ef',accent:'#fbd5ff',top:22.8,acc:7.2,handling:1.12,mass:.90,desc:'漂移 · 飞碟造型赛车'},
 {name:'石墩',car:'林虎号',color:'#79a948',accent:'#d6bf84',top:21.9,acc:6.9,handling:.88,mass:1.38,desc:'稳定 · 重型越野皮卡'},
 {name:'泡泡',car:'深蓝号',color:'#278ce8',accent:'#aef0ff',top:23.0,acc:7.5,handling:1.06,mass:1,desc:'均衡 · 水翼式赛车'}
];
import {corner,dynamics,grip,contact,handling,coastForces,engineForce} from './handling.js';
import {requestBoost,creditDrift,minimum} from './nitro.js';
import {TRACK} from './course.js';
export {TRACK,buildTrack,trackElevation} from './course.js';
// The playable corridor is inset from the posts by the widest car plus its yaw envelope.
export const railLimit=5.0;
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


function impact(c,strength,x=0,z=0,event=null){
  if(strength>0){
    c.scrapeTime=0;
    c.scrapeSpeed=event?.rub??Math.abs(c.vel);
  }

  if(strength<.9||c.hitTime<.14)return;
  c.hitTime=0;c.hitX=x;c.hitZ=z;
  c.impact=clamp(strength/9,.17,1);
  c.soundHit=event;
  c.hits++;
}

function drive(c,cmd,data,grade,dt,cfg,assist){
  const brake=clamp(Number(cmd.brake)||0,0,1);
  const gas=brake?0:clamp(Number(cmd.throttle)||0,0,1);
  c.brake=brake;
  c.throttle=gas;
  c.motorDrive=0;
  const before=c.vel;
  // Light cars are tyre-limited too. Do not amplify braking below nominal mass.
  const braking=cfg.power?(22+.005*before*before)/Math.sqrt(Math.max(1,data.mass)):13.8/Math.sqrt(data.mass);
  const drag=cfg.coast+cfg.drag*before*before/data.mass;
  const slope=grade*8;
  c.reverseHold=brake&&before<=0?c.reverseHold+dt:0;
  if(brake&&before>0){
    c.vel=Math.max(0,before-(braking*brake+drag+slope)*dt);
  }else if(brake&&(c.reverseHold>=.42||before<0)){
    const reverse=data.acc*.6;
    c.vel=Math.min(0,before+(reverse*((before/5.7)**2-brake)-slope*.32)*dt);
    c.throttle=brake*.64;
    c.motorDrive=-reverse*brake;
  }else if(before<0&&gas){
    c.vel=Math.min(0,before+braking*dt);
  }else if(gas||c.boost>0){
    const torque=engineForce(data,before,cfg);
    const fire=!!cfg.power;
    // Engage the handbrake progressively over the same speed range as tyre slip.
    // Holding drift from a standstill must not cut launch torque to 14%.
    const engagement=clamp((before-7)/9,0,1);
    const pressure=fire ? Math.max(c.slide,cmd.drift ? .72 : 0)*engagement*(2-engagement) : 0;
    const coupling=cmd.drift?pressure:pressure*pressure;
    const transfer=1-coupling*(.86-.54*Math.min(1,(before/64)**2));
    const motor=gas*torque*(transfer+(assist?.power??0)*c.slide*engagement)*(c.shift>0 ? .34 : 1);
    const power=motor+(c.boost>0?(cfg.jet??9):0);
    const gripBudget=(fire?24:22)*grip[c.id]*Math.sqrt(Math.max(.19,1-c.traction**2));
    const force=Math.min(gripBudget,power/Math.sqrt(data.mass));
    c.motorDrive=Math.min(gripBudget,motor/Math.sqrt(data.mass));
    c.vel=Math.max(0,before+(force-drag-slope)*dt);
  }else if(c.player&&before>0){
    const {roll,air,engine}=coastForces(before,cfg,data.mass);
    c.vel=Math.max(0,before-(roll+air+engine+slope)*dt);
  }else{
    // A stopped car holds position on a slope.
    c.vel=Math.sign(before)*Math.max(0,Math.abs(before)-Math.max(.42,drag+slope*Math.sign(before))*dt);
  }
}

function drivetrain(c,data,grade,dt){
  const speed=Math.abs(c.vel);
  const fraction=speed/(c.id===0?data.top:67);
  const old=c.gear;
  c.shift=Math.max(0,c.shift-dt);
  c.pop=Math.max(0,c.pop-dt);
  if(c.vel<0)c.gear=-1;
  else if(c.id===1||c.id===3)c.gear=1;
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
  if(c.id!==1&&c.id!==3&&c.load>.72&&c.throttle===0&&fraction>.6&&!c.brake&&!c.pop)c.pop=.09;
  const load=clamp(c.throttle*(.98-.25*fraction+grade*1.2)+(c.boost>0 ? .45 : 0),0,1);
  c.load+=(load-c.load)*(1-Math.exp(-dt*17));
  const ratio=c.gear<0?.38:(c.id===1||c.id===3)?1:ratios[c.gear-1];
  const revs=clamp(fraction/ratio+.12*c.load*(1-Math.min(1,fraction/ratio)),0,1);
  const target=idle[c.id]+(redline[c.id]-idle[c.id])*revs;
  c.rpm+=(target-c.rpm)*(1-Math.exp(-dt*19));
  const accel=clamp((c.vel-c.previousSpeed)/dt,-16,16);
  const lateral=clamp((c.latVel-c.previousSide)/dt+c.curve*speed*speed,-19,19);
  const follow=1-Math.exp(-dt*9);
  c.pitch+=(-accel*.0028-c.pitch)*follow;
  c.roll+=((lateral*.0026+(c.steer*.011+c.side*c.traction*.058)*Math.min(speed/9,1))/grip[c.id]-c.roll)*follow;
  c.skid=clamp(c.traction*.76+Math.abs(lateral)/32+(c.vel>0?c.brake*.52:0)-.18,0,1)*Math.min(1,speed/8);
  c.travel+=c.vel*dt;
}

import {clearance,manifold,separate} from './contacts.js';
export function resolveCars(cars,track){
  for(let pass=0;pass<16;pass++){
    let changed=false;
    for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){
      const a=cars[i],b=cars[j];
      if(a.finished!==null||b.finished!==null||a.excursion||b.excursion)continue;
      const gap=wrapGap(b.s-a.s,track.length);
      if(Math.abs(gap)>7||Math.abs(a.lat-b.lat)>4.2)continue;
      const hit=manifold(a,b,track,gap);
      if(!hit)continue;
      contact(a);contact(b);
      separate(hit,RACERS,impact);
      changed=true;
    }
    if(!changed)break;
  }
}

function rail(c,sim){
  const edge=clearance(c),side=Math.sign(c.lat),gap=edge-Math.abs(c.lat);
  // A new impact needs actual separation. Centimetres of hull rocking
  // between substeps remain one contact, including scrape audio.
  if(gap>.10||side!==c.railSide)c.railSide=0;
  if(gap>=0)return;
  const continuing=c.railSide===side;
  const outward=side*c.latVel,mass=RACERS[c.id].mass;
  const breach=outward*Math.sqrt(mass)>9.4&&c.vel>19;
  // A rotating corner may still overlap on exit. Resolve geometry, but
  // don't restart the same hit's lockout while the centre is separating.
  if(!continuing||outward>0)contact(c);
  if(!continuing||breach)impact(c,outward,side*(6.1-edge),Math.sin(c.yaw)*side);
  else if(outward>0){c.scrapeTime=0;c.scrapeSpeed=Math.abs(c.vel)}
  if(breach){
    c.railSide=0;
    c.excursion=.001;c.breach=c.s;c.drop=0;c.down=0;
    c.vel*=.58;c.latVel*=.53;c.boost=0;c.drift=false;c.throttle=0;c.motorDrive=0;
    return;
  }
  c.lat=side*edge;
  if(outward<=0)return;
  c.railSide=side;
  const vz=Math.sqrt(Math.max(0,c.vel*c.vel-outward*outward));
  // Unilateral normal impulse. No restitution for resting contacts and no
  // impulse on separation. Tangential friction cannot reverse wheel travel.
  const hard=clamp((outward-6)/3,0,1);
  const bounce=continuing?0:(.08+.08*hard)*clamp((outward-1.8)/5,0,1);
  const normal=(1+bounce)*outward;
  const friction=continuing ? .14 : .125+.050*clamp(outward/6,0,1);
  const tangent=Math.max(0,vz-normal*friction/mass);
  const rolling=Math.sign(c.vel)||1;
  c.latVel=-side*bounce*outward;
  c.vel=rolling*Math.hypot(c.latVel,tangent);
  // Resting pressure is distributed across the sidewall. Oppose spin at
  // the contact patch through its moment arm only while the rail is loaded.
  const arm=Math.sin(2*c.yaw);
  c.yawRate-=arm*(continuing ? .235 : .205+.095*hard)*normal/mass;
  if(c.vel)c.course=Math.atan2(c.latVel*rolling,tangent*Math.sign(Math.cos(c.course)));
  if(sim.elapsed-c.lastBump>.78&&outward>1){
    c.lastBump=sim.elapsed;
    if(c.id===sim.selected)sim.event('擦碰护栏');
  }
}
function runoff(c,sim,dt){
  c.excursion+=dt;
  const side=Math.sign(c.lat);
  // Bounded projection beyond the edge; no progress or gate credit while out.
  c.lat=side*Math.min(10.4,Math.abs(c.lat)+dt*Math.abs(c.latVel));
  c.s+=Math.sign(c.vel*Math.cos(c.course))*Math.sqrt(Math.max(0,c.vel**2-c.latVel**2))*dt;
  if(Math.abs(c.lat)>7.56){
    c.down+=dt;
    c.drop=Math.min(6.2,7*c.down*c.down);
  }else{
    const drag=Math.exp(-dt*1.55);
    c.vel*=drag;c.latVel*=drag;
  }
  if(c.excursion<1.55)return;
  // Find a clear point behind impact, never cross the previous checkpoint forward.
  const L=sim.track.length;
  let s=c.breach-4;
  while(sim.cars.some(o=>o!==c&&!o.excursion&&o.finished===null&&Math.abs(wrapGap(s-o.s,L))<4.5))s-=5;
  Object.assign(c,dynamics(),{s,prevS:s,lat:0,vel:0,latVel:0,steer:0,pitch:0,roll:0,skid:0,
    excursion:0,drop:0,brake:0,throttle:0,reverseHold:0,rescues:c.rescues+1,energy:c.energy,boosts:c.boosts});
  if(c.id===sim.selected)sim.event('已救援 · 重新给油');
}

function racingLine(c,cars,track){
  const near=track.at(c.s+7),far=track.at(c.s+19);
  const sharp=Math.max(Math.abs(near.curve),Math.abs(far.curve));
  const apex=clamp(near.curve*32-far.curve*14,-1.44,1.44);

  let lane=apex*.56+c.aiLane*.84+.32*Math.sin(c.s/25+c.aiSeed);
  for(const o of cars){
    const gap=wrapGap(o.s-c.s,track.length);
    if(o!==c&&o.finished===null&&gap>0&&gap<10&&Math.abs(o.lat-lane)<2.6&&c.vel>o.vel-.25){
      lane=clamp(o.lat+Math.sign(c.lat-o.lat||c.aiLane)*3.12,-3.45,3.45);
    }
  }
  const steer=clamp((lane-c.lat)*.16-c.latVel*.16+near.curve*8-c.yawRate*.24,-1,1);
  const bend=track.at(c.s+5).curve;
  const initiate=Math.abs(bend)>.028&&c.vel>15&&Math.abs(c.lat)<1.95&&c.contact<=0&&Math.abs(c.latVel)<2.6&&bend*far.curve>.0007;
  const keep=c.drift&&bend*c.side>.022&&Math.abs(c.lat)<3.2;
  const drift=keep||initiate;
  const aim=keep?clamp((lane-c.lat)*.16-c.latVel*.10+bend*5,-.8,.8):drift?Math.sign(bend)*.52:steer;
  const boost=!drift&&c.energy>=minimum&&sharp<.022;
  return {steer:aim,sharp,drift,boost};
}

export class RaceSimulation{
 constructor(selected=0,track=TRACK,humans=null){this.track=track;this.selected=selected;this.humans=humans?new Set(humans):null;this.reset();}
 reset(){
 this.elapsed=0;this.countdown=3;this.phase='countdown';this.lastEvent='';this.eventUntil=0;this.finishedAt=null;
 const order=[...RACERS.keys()].filter(x=>x!==this.selected);order.push(this.selected);
 this.cars=order.map((id,i)=>({id,player:this.humans?this.humans.has(id):id===this.selected,s:-3-Math.floor(i/2)*4.9,lat:i%2===0?-2.1:2.1,vel:0,latVel:0,...dynamics(),finished:null,lastPad:-999,lastBump:-99,aiLane:i%2===0?-2.4:2.4,aiSpeed:20.0+(i%3)*.67,aiSeed:i*2.7,steer:0,gate:0,laps:0,
   throttle:0,brake:0,reverseHold:0,rpm:idle[id],gear:1,shift:0,shifts:0,load:0,pop:0,
   excursion:0,drop:0,rescues:0,hitX:0,hitZ:0,hits:0,impact:0,hitTime:1,pitch:0,roll:0,skid:0,travel:0}));
 this.player=this.cars.find(c=>c.id===this.selected);this.input={steer:0,drift:false,boost:false};this.prevBoost=false;
 }
 event(message){this.lastEvent=message;this.eventUntil=this.elapsed+1.3;}
 ranking(){return [...this.cars].sort((a,b)=>{if(a.finished!==null&&b.finished!==null)return a.finished-b.finished;if(a.finished!==null)return -1;if(b.finished!==null)return 1;return b.s-a.s;});}
 rank(){return this.ranking().indexOf(this.player)+1;}
 lap(){return Math.min(3,this.player.laps+1);}
 boundary(c){rail(c,this)}
 assistFor(c,cmd){
   return c.player?activeProfile(c.id,cmd,c.vel,c.contact,c.steeredSlide):null;
 }
 step(delta,input={}){
  const dt=Number.isFinite(delta)?clamp(delta,0,.05):0;
  // At boost speed keep relative motion below one chassis length per solve.
  const hz=this.cars.some(c=>Math.abs(c.vel)>42)?120:60;
  if(dt>1/hz){
    const n=Math.ceil(dt*hz);
    for(let i=0;i<n;i++)this.step(dt/n,input);
    return;
  }
  if(this.phase==='countdown'){this.countdown-=dt;if(this.countdown<=0){this.phase='running';this.event('GO!');}return;}
  if(this.phase!=='running'||dt<=0)return;
  this.elapsed+=dt;
  const L=this.track.length;
  for(const c of this.cars){
   if(c.finished!==null){c.vel=0;continue;}
   c.prevS=c.s;
   c.scrapeTime=Math.min(1,(c.scrapeTime??1)+dt);
   if(c.excursion){c.hitTime+=dt;runoff(c,this,dt);continue;}
   const data=RACERS[c.id],cur=this.track.at(c.s,c.lat);
   c.hitTime+=dt;
   c.previousSpeed=c.vel;
   c.previousSide=c.latVel;
   c.curve=cur.curve;
   const cmd=c.player?(this.humans?(input[c.id]||{}):input):racingLine(c,this.cars,this.track);
   if(requestBoost(c,cmd,dt)&&c.id===this.selected)this.event('氮气加速');
   const cfg=c.id===0&&this.settings&&!this.humans?this.settings:handling(c.id,c.player);
   const assist=this.assistFor(c,cmd);
   if(c.player)drive(c,cmd,data,cur.grade,dt,cfg,assist);
   else{
     const cruise=Math.min(c.aiSpeed,Math.sqrt(17.5/Math.max(.01,cmd.sharp)));
     const target=cruise+(c.boost>0?9:0)-c.traction*1.6;
     cmd.brake=clamp((c.vel-target-1.2)*.21,0,1);
     cmd.throttle=clamp((c.id===0 ? .14 : .73)+(target-c.vel)*.23,0,1);
     drive(c,cmd,data,cur.grade,dt,cfg);
   }
   corner(c,cmd,data,cur,dt,cfg,assist);
   this.boundary(c);
  }
  resolveCars(this.cars,this.track);
  for(const c of this.cars){
    if(c.finished!==null||c.excursion)continue;
    for(const pad of this.track.pads){
      const marker=Math.round((c.s-pad)/L)*L+pad;
      if(c.vel>0&&!c.brake&&c.prevS<marker&&c.s>=marker&&Math.abs(c.lat)<2.49&&c.lastPad!==marker){
        c.lastPad=marker;
      }
    }
    creditDrift(c,dt);
    drivetrain(c,RACERS[c.id],this.track.at(c.s).grade,dt);
    checkpoint(c,c.prevS,this.track);
    if(c.laps===3){
      c.finished=this.elapsed;c.vel=0;c.boost=0;c.drift=false;c.throttle=0;c.motorDrive=0;
      if(c.id===this.selected)this.finishedAt=this.elapsed;
      if(!this.humans&&c.player)this.phase='finished';
    }
  }
  if(this.humans&&this.cars.filter(c=>c.player).every(c=>c.finished!==null))this.phase='finished';
 }
}
export function timeString(t){const m=Math.floor(t/60),s=Math.floor(t%60),ms=Math.floor(t%1*100);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(ms).padStart(2,'0')}`;}
