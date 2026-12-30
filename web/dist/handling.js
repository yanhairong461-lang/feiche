import {resistSpin,turnAssist,shoulderGrip} from './drift-assist.js';
// Track frame: +s is forward and +lat is driver left. Angles in radians.
// vel is signed road speed; latVel is its cross-track component, not an extra translation.
const limit=(v,m)=>Math.max(-m,Math.min(m,v));
const mix=(x,y,k)=>x+(y-x)*k;
const follow=(x,y,k,dt)=>mix(x,y,1-Math.exp(-k*dt));
const common={rack:.22,returnRate:12,turnRate:10,rear:.66,front:.91,loss:2.25,launch:1.08,mid:0,coast:1.12,drag:.0045};
// Isolated Huobao tune. Settings are scalar physical coefficients; the
// developer pad supplies a private copy, never a network command.
const fire=Object.freeze({...common,rack:.315,turnRate:15,returnRate:17,front:.94,rear:.69,
  coast:.75,drag:.00168,power:16.2,steerGain:1,yawGain:1.18,frontLoad:1,rearLoad:1,driftDrag:1,jet:14});
// Wheel power, drag and jet thrust vary independently of visual models.
const tunes=[fire,...[
  [15.3,.00151,14.8],[16.4,.00163,15.4],[15.35,.00156,18],
  [18.1,.00226,19],[16.6,.00154,15.6]
].map(([power,drag,jet])=>Object.freeze({...fire,power,drag,jet,coast:.85}))];
export function handling(id,player=true){return player||!id?tunes[id]:common}
// Longitudinal resistance per unit mass (m/s²). Keep the same aerodynamic
// coefficient under power and on lift. Disengaging drive unloads the gearbox.
export function coastForces(speed,cfg,mass){
  return {roll:cfg.coast*.32,air:cfg.drag*speed*speed/mass,
    engine:Math.min(1,Math.abs(speed)/4)*(.085+.00165*Math.abs(speed))};
}
export function engineForce(data,speed,cfg){
  if(cfg.power)return cfg.power/(1+.55*(speed/55)**2);
  const f=Math.abs(speed)/data.top;
  // Specific wheel force with a smooth power falloff. "top" is a gearing reference.
  return data.acc*(cfg.launch+cfg.mid*Math.exp(-((f-.54)**2)/.09))/(1+.72*f**3);
}
export const grip=[1,1.15,.96,.84,.94,1.08];
export function dynamics(){
  return {turnMemory:0,yaw:0,yawRate:0,course:0,slip:0,frontAngle:0,frontGrip:1,rearGrip:1,fyF:0,fyR:0,slide:0,
    phase:'grip',side:0,drift:false,driftAge:0,traction:0,contact:0,
    steeredSlide:false,validTime:0,energy:0,boost:0,prevBoost:false,boosts:0};
}
export function contact(c){
  c.contact=.38;
  c.validTime=0;
}
// Wrap angles, never clamp a car into the forward half of the track.
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const ease=x=>x*x*(3-2*x);
export function corner(c,cmd,data,point,dt,cfg=handling(c.id),assist=null){
  const speed=Math.abs(c.vel),v3=!!cfg.power;
  const stick=limit(Number(cmd.steer)||0,1);
  c.contact=Math.max(0,c.contact-dt);
  // Unpowered drift gives front tyres more bite on turn-in and reversal.
  // Wheel pressure and signed steering intent are separate from local grip.
  const loose=assist&&!c.throttle&&!c.boost;
  const blend=ease(Math.min(1,Math.max(0,(speed-7)/12)));
  c.freeSlide=follow(c.freeSlide||0,loose?blend:0,18,dt);
  const weight=assist?c.freeSlide:0;
  const counter=Math.min(1,Math.max(0,-stick*c.slip*4));
  const aid=cmd.drift&&!assist?null:turnAssist(c,stick,point.curve,!!assist);
  // Only the last touch of steering can leave a brief, fading edge response.
  c.turnMemory=Math.max(Math.abs(stick),c.turnMemory-dt/.38);
  const shoulderForce=shoulderGrip(c,stick);
  const rate=stick?cfg.turnRate*(1+(assist?.rise??0))/(1+(v3 ? .00028 : .00075)*speed*speed):cfg.returnRate;
  c.steer=follow(c.steer,stick,rate*(aid?.rate??1)*data.handling*(1+weight*(0.075+0.1*counter)),dt);
  const roadRack=v3?cfg.steerGain*.238/(1+.00083*speed*speed):cfg.rack/(1+.0016*speed*speed);
  const slideRack=v3?cfg.steerGain*cfg.rack/(1+.00030*speed*speed):cfg.rack/(1+.00046*speed*speed);
  const bendInput=c.steer*(.76+.24*Math.abs(c.steer));
  // Handbrake pressure builds and releases continuously. No timer, road or
  // collision event flips steering or instructs the driver to stop sliding.
  const pressed=!!cmd.drift;
  c.driftAge=pressed?c.driftAge+dt:0;
  c.steeredSlide=pressed&&(c.steeredSlide||Math.abs(stick)>.12);
  const lastPressure=c.slide;
  if(pressed)c.releaseRate=1/.46+c.freeSlide*.93;
  const entryRate=(1+(loose&&aid?aid.entry:0))/.31;
  c.slide=Math.max(0,Math.min(1,c.slide+dt*(pressed?entryRate:-(c.releaseRate||1/.46))));
  const sliding=ease(c.slide)*ease(Math.max(0,Math.min(1,(speed-7)/9)));
  const load=limit((c.vel-c.previousSpeed)/dt/16,1);
  // Downforce scales with dynamic pressure. Use it only for tyre loads,
  // never as a steering request.
  const g=grip[c.id]*(1+.00054*speed*speed);
  c.frontGrip=mix(1,cfg.front,sliding)*(1-.07*load);
  c.rearGrip=mix(1,cfg.rear,sliding)*(1+.08*load);
  // Restore rear grip under residual slip after lift, without steering.
  if(!pressed&&c.player&&sliding){
    const settle=ease(Math.min(1,Math.abs(c.slip)/.35));
    c.rearGrip+=.11*settle*sliding*(1-sliding)*4*c.freeSlide;
  }
  const axle=v3 ? .8775 : .87,halfTrack=.84;
  const n=Math.ceil(dt*120),h=dt/n;
  const sign=Math.sign(c.vel)||1;
  // Course is the direction of forward rolling velocity, even when backwards.
  // Keep the longitudinal quadrant through spins, braking and contact.
  let course=c.course;
  if((!course&&c.latVel)||Math.abs(c.latVel-c.previousSide)>.00001)
    course=Math.atan2(sign*c.latVel,Math.sqrt(Math.max(0,speed*speed-c.latVel*c.latVel)));
  // Engine impulse is longitudinal in the body frame, including a start facing backwards.
  const gain=Math.max(0,speed-Math.abs(c.previousSpeed));
  if(speed&&gain){
    const old=speed-gain;
    course=Math.atan2(old*Math.sin(course)+gain*Math.sin(c.yaw),old*Math.cos(course)+gain*Math.cos(c.yaw));
  }
  const v=Math.max(4,speed);
  const fast=ease(Math.max(0,Math.min(1,(speed-14)/10)));
  const cf=mix(83,38,sliding)*grip[c.id]*c.frontGrip,cr=mix(83,30,sliding)*grip[c.id]*c.rearGrip;
  const maxF=mix(17.5,8.9,sliding)*g*c.frontGrip,maxR=mix(17,16,sliding)*g*c.rearGrip;
  const dynamic=v3?Math.max(0,(speed-19)/30):0;
  const sideLoad=v3?1+.00078*speed*speed+sliding*.30:1;
  // Keep handbrake pressure and the nitro eligibility clock independent of assist.
  // Unload the extra cornering force during countersteer, before the slip flips.
  const inside=Math.max(0,Math.min(1,1+Math.min(0,c.steer*c.slip)*6));
  const force=sliding*c.steer*c.steer*inside;
  const shoulderLoad=ease(Math.max(0,Math.min(1,(Math.abs(c.slip)-.32)/.13)));
  const capacity=1+force*(assist?.corner??0)+weight*force*(.055+.045*shoulderLoad+.04*ease(Math.max(0,Math.min(1,(30-speed)/7))));
  const reserve=weight*sliding;
  const alignment=Math.max(0,c.steer*Math.sign(stick));
  const loadScale=1+(aid?.load??0)*alignment;
  const rack=(aid?.rack??1)*(1+Math.sqrt(sliding)*(assist?.rack??0))*mix(roadRack*c.steer,slideRack*bendInput,ease(c.slide))*data.handling;
  for(let k=0;k<n;k++){
    c.frontAngle=follow(c.frontAngle,rack,24,h);
    const beta=angle(c.yaw-course),spin=c.yawRate*axle/v;
    const lateral=Math.sin(beta)*c.vel/v;
    // Opposing lateral slip at contact patches; no target yaw or slip angle.
    const rear=lateral+spin;
    const driveAngle=Math.cos(beta)*c.vel/v*Math.sin(c.frontAngle);
    // The front contact patch still has a steering reserve when its shoulder saturates.
    const frontPatch=lateral*Math.cos(c.frontAngle)+driveAngle*(1-sliding*.66)-spin;
    const shoulder=maxF*Math.tanh(cf*frontPatch/maxF);
    c.fyF=shoulder+sliding*driveAngle*16*grip[c.id];
    c.fyR=maxR*Math.tanh(cr*rear/maxR);
    if(v3){
      c.fyF*=sideLoad*cfg.frontLoad;
      c.fyR*=sideLoad*cfg.rearLoad*(1+sliding*.31*dynamic);
    }
    // More load at both contact patches bends the velocity path, not just the mesh.
    c.fyF*=loadScale*capacity*(1+reserve*0.022*(1-Math.abs(c.steer)));
    c.fyR*=loadScale*capacity;
    c.fyR*=1+reserve*0.016;
    // Balance the patch forces about the axle so the extra lateral grip
    // contributes no steering torque of its own.
    if(aid||shoulderForce){
      const pair=limit((aid?.support??0)+shoulderForce,42)*.5*grip[c.id];
      c.fyF+=pair;
      c.fyR+=pair*Math.cos(c.frontAngle);
    }
    // Left/right rolling speed difference at the two sides of the axle.
    const scrub=halfTrack*c.yawRate;
    const longitudinalDrag=halfTrack*limit(4.85*scrub,6*g);
    const torque=axle*(c.fyF*Math.cos(c.frontAngle)-c.fyR)-longitudinalDrag;
    const yawResistance=v3?Math.sqrt(sideLoad):1;
    const damper=assist?resistSpin(beta,c.yawRate,sliding*assist.damping*(1+reserve*0.58)):0;
    c.yawRate+=h*(torque-longitudinalDrag*(yawResistance-1)-damper)*(v3?cfg.yawGain:1)/.62;
    const normal=c.fyF*Math.cos(beta+c.frontAngle)+c.fyR*Math.cos(beta);
    const ds=c.vel*Math.cos(course)/Math.hypot(1-point.curve*c.lat,point.grade);
    const rotation=point.curve*ds;
    c.yaw=angle(c.yaw+h*(c.yawRate-rotation));
    course=angle(course+h*(normal*sign/v-rotation));
    c.lat+=h*c.vel*Math.sin(course);
    c.s+=ds*h;
  }
  c.course=course;
  c.slip=angle(c.yaw-course);
  c.drift=pressed&&c.steeredSlide;
  c.side=Math.sign(c.slip);
  c.phase=c.drift?(c.steer*c.slip<-.02?'counter':Math.abs(c.slip)>.22?'hold':'entry'):c.slide>0?'recover':'grip';
  c.traction=Math.min(1,Math.abs(Math.sin(c.slip))*2.1)*sliding;
  // The handbrake does work as pressure rises. Releasing it gives no impulse.
  const transfer=Math.max(0,c.slide-lastPressure);
  // Unpowered rear wheels need less locking torque. At large slip the
  // full scrub returns. These terms only dissipate kinetic energy.
  const free=c.player&&!c.throttle&&!c.brake&&!c.boost;
  const severity=ease(Math.min(1,Math.max(0,(Math.abs(c.slip)-.44)/.29)));
  const entry=free?mix(.042-.006*weight,.165,severity):.165;
  const scrubScale=free?mix(.46-.09*weight,1,severity):1;
  const loss=v3?cfg.driftDrag*(Math.min(speed,42)*entry*transfer/dt+
    (c.traction*1.65+Math.sin(c.slip)**2*2.2+sliding*.44)*scrubScale):
    cfg.loss*c.traction+Math.sin(c.slip)**2*4+sliding*(.16+fast*2.3);
  // No added thrust. Keep most of the initial scrub at lower speeds.
  const relief=(assist?.loss??0)*Math.min(1,speed/36);
  c.vel=sign*Math.max(0,speed-dt*loss*(1-relief));
  c.latVel=c.vel*Math.sin(course);
}
