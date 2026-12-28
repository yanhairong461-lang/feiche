// Track frame: +s is forward and +lat is driver left. Angles in radians.
// vel is signed road speed; latVel is its cross-track component, not an extra translation.
const limit=(v,m)=>Math.max(-m,Math.min(m,v));
const mix=(x,y,k)=>x+(y-x)*k;
const follow=(x,y,k,dt)=>mix(x,y,1-Math.exp(-k*dt));
const common={rack:.22,returnRate:12,turnRate:10,rearSlide:13,initiate:.19,loss:1.9,launch:1.08,mid:0,coast:1.12,drag:.0045};
const setups=[{...common,rack:.23,returnRate:14,turnRate:11,rearSlide:12.4,initiate:.198,loss:1.72,launch:1.04,mid:.088,coast:1.02,drag:.0047}];
export function handling(id){return setups[id]||common}
export function engineForce(data,speed,cfg){
  const f=Math.min(1,Math.abs(speed)/data.top);
  // Smooth pull through the middle gears, then fall off near the limiter.
  return data.acc*(cfg.launch+4*cfg.mid*f*(1-f)-.27*f*f);
}
export const grip=[1,1.15,.96,.84,.94,1.08];
export function dynamics(){
  return {yaw:0,yawRate:0,course:0,slip:0,frontAngle:0,rearGrip:1,slide:0,
    phase:'grip',side:0,drift:false,driftAge:0,traction:0,contact:0,
    counterTime:0,validTime:0,energy:0,boost:0,prevBoost:false,boosts:0};
}
export function contact(c){
  c.contact=.38;
  c.validTime=0;
}
function driftState(c,cmd,dt){
  const start=cmd.drift&&c.vel>10&&Math.abs(c.steer)>.24&&!cmd.brake&&c.contact<=0;
  const end=!cmd.drift||cmd.brake||c.vel<8||c.contact>0;
  if(c.drift&&end){
    c.phase='recover';
    c.drift=false;
  }else if(!c.drift&&start&&(c.phase==='grip'||Math.abs(c.slip)<.17)){
    c.drift=true;
    c.phase='entry';
    c.side=Math.sign(c.steer);
    c.driftAge=0;
  }
  if(!c.drift||c.steer*c.side>=-.27)c.counterTime=0;
  if(c.drift){
    c.driftAge+=dt;
    if(c.steer*c.side<-.27){
      c.phase='counter';
      c.counterTime+=dt;
      if(c.steer*c.side<-.55&&c.counterTime>.31&&c.driftAge>.45){
        c.counterTime=0;
        c.side=-c.side;
        c.driftAge=0;
        c.phase='entry';
        c.validTime=0;
      }
    }else c.phase=c.side*c.slip>.28?'hold':'entry';
  }else if(c.slide<.008||(Math.abs(c.slip)<.045&&c.slide<.1)){
    c.phase='grip';
    c.side=0;
  }
  c.slide=follow(c.slide,Number(c.drift),c.drift?14:5.6,dt);
}
export function corner(c,cmd,data,point,dt){
  const cfg=handling(c.id);
  const stick=limit(Number(cmd.steer)||0,1);
  c.contact=Math.max(0,c.contact-dt);
  c.steer=follow(c.steer,stick,(stick?cfg.turnRate:cfg.returnRate)*data.handling,dt);
  driftState(c,cmd,dt);
  const speed=Math.abs(c.vel);
  const load=limit((c.vel-c.previousSpeed)/dt/16,1);
  const axle=.87;
  // Short tyre-force steps keep the server (30 Hz) and local (60 Hz) stable at low speed.
  const steps=Math.ceil(dt*120),h=dt/steps;
  const gripScale=grip[c.id];
  const stiffness=83*gripScale;
  const rear=mix(stiffness,cfg.rearSlide,c.slide)*(1+.10*load);
  c.rearGrip=rear/stiffness;
  const forward=Math.sign(c.vel);
  const v=Math.max(5,speed);
  const curve=point.curve/Math.max(.62,1-point.curve*c.lat);
  let course=Math.asin(limit(c.latVel/v,.62));
  for(let i=0;i<steps;i++){
    const rate=curve*c.vel*Math.cos(course);
    const beta=c.yaw-course;
    const spin=c.yawRate*axle/v;
    // A partial road following bias at the rack only. No target lane or speed.
    const bias=curve*(2*axle+.7*(speed*speed/(2*stiffness)-axle))*.79;
    const normal=bias+cfg.rack*c.steer*data.handling-.7*c.yaw;
    // The front tyres self-align against the slide. Opposite lock unloads the rear progressively.
    const counter=-beta+spin*.4+c.side*cfg.initiate+.105*c.steer-.26*beta-.43*course+(c.phase==='counter' ? .075*c.steer : 0);
    const rack=limit(mix(normal,counter,c.slide),.68);
    c.frontAngle=follow(c.frontAngle,rack,24,h);
    const frontForce=limit(stiffness*(1-.09*load)*(beta+c.frontAngle-spin),17.5*gripScale);
    const rearForce=limit(rear*(beta+spin),mix(17,9,c.slide)*gripScale);
    const accel=frontForce+rearForce;
    const slideOff=Math.max(0,Math.abs(beta)-.31)*(1-c.slide);
    const rail=c.contact>0&&Math.abs(c.lat)>3.45;
    const align=rail?27*c.yaw:Math.sign(beta)*slideOff*24;
    const torque=(frontForce-rearForce)*axle-mix(5.4,9,c.slide)*(c.yawRate-rate)-align;
    if(c.vel>1){
      const mobility=Math.min(1,speed/5);
      c.yawRate=limit(c.yawRate+torque*h*mobility,3.25);
      c.yaw+=h*(c.yawRate-rate);
      course=limit(course+h*(accel/v*mobility-rate),.52);
    }else{
      c.yawRate=follow(c.yawRate,0,10,h);
      c.yaw=follow(c.yaw,c.steer*Math.min(.18,speed*.07),9,h);
      course=follow(course,forward*c.yaw,11,h);
    }
    if(Math.abs(c.yaw)>.92){
      c.yaw=limit(c.yaw,.92);
      if(c.yaw*c.yawRate>0)c.yawRate*=.72;
    }
  }
  c.course=course;
  c.slip=c.vel>1?c.yaw-course:0;
  c.traction=Math.min(1,Math.abs(c.slip)*1.85)*c.slide;
  if(c.vel>0)c.vel=Math.max(0,c.vel-dt*c.traction*(cfg.loss+11*Math.max(0,Math.abs(c.slip)-.61)));
  c.latVel=speed<.1?0:Math.abs(c.vel)*Math.sin(course);
  c.lat+=c.latVel*dt;
  c.s+=c.vel*Math.cos(course)*dt/Math.hypot(1-point.curve*c.lat,point.grade);
}
