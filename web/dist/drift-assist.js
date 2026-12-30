import {clearance} from './contacts.js';
// Single player and authoritative rooms use the same six vehicle profiles.
// Retain the V4 wire value for older clients.
export const roomMode='standard';
function car(rise,rack,corner,damping,power,loss){
  return Object.freeze({rise,rack,corner,damping,power,loss});
}
export const profiles=Object.freeze([
  car(.26,.105,.34,1.10,.045,.285), // Huobao
  car(.22,.070,.28,1.12,.035,.30), // Mika
  car(.26,.090,.31,1.02,.040,.31), // Shanshan
  car(.29,.104,.35,1.20,.046,.33), // Gulu
  car(.21,.130,.32,1.08,.038,.29), // Shidun
  car(.25,.084,.30,1.12,.037,.30)  // Paopao
]);
// Drift eligibility remains independent of the local corner assistance.
export function activeProfile(id,cmd,speed,contact,steered){
  if(cmd.drift!==true||speed<=7||cmd.brake||contact>0||(!steered&&!(Math.abs(cmd.steer)>.12)))return null;
  return profiles[id];
}
export function resistSpin(slip,rate,amount){
  // Resist excess rotation progressively, never impose an angle or reverse a driver's correction.
  const extra=Math.max(0,Math.abs(rate)-1.45);
  const opening=Math.sign(rate)===Math.sign(slip)?Math.max(0,Math.abs(slip)-.395):0;
  return amount*rate*(extra*1.4+Math.min(2.8,opening*9));
}

const ramp=x=>{
  const t=Math.max(0,Math.min(1,x));
  return t*t*(3-2*t);
};
// Only the current contact section is available. Never choose a steering
// direction. The player's sign controls the rack and any extra tyre load.
export function turnAssist(c,stick,curve,drift){
  if(!c.player||!stick||c.vel<=7||c.brake||c.excursion||c.contact>0||Math.abs(c.yaw)>1.25)return null;
  const d=Math.sign(stick),v=c.vel;
  const gain=ramp((v-7)/12)*(1-ramp((Math.abs(c.yaw)-.85)/.4));
  const signedCurve=d*curve;
  const inside=ramp(signedCurve/.022);
  const edge=ramp(1-(clearance(c)-Math.abs(c.lat))/2.7);
  const outward=d*c.lat>0;
  const reversing=d*c.steer<-.08||d*c.slip<-.08;
  if(!inside&&!edge&&!reversing)return null;
  // A positive lead means the rolling direction already cuts into the turn.
  const lead=d*c.course+.06*(d*c.yawRate-v*signedCurve)+.035*d*c.lat;
  const late=ramp((-lead-.045)/.25);
  const ahead=ramp((lead-.035)/.24);
  const risk=outward?edge*ramp((d*c.course+.045)/.17):0;
  const relief=!outward?edge*ramp((.055-d*c.course)/.2):0;
  const pulse=drift?ramp((c.slide-.25)/.65):0;
  const response=gain*(inside*(.04*(1-pulse)+.27*late-.43*ahead)+.10*relief-.23*risk);
  const extra=inside*late;
  // A pair of tyre forces can arrest a developing outward slide even
  // before yaw has reversed. No force for neutral or an opposing command.
  const opening=ramp((-d*c.course-.09)/.28);
  const need=inside*opening*ramp((signedCurve-.034)/.022);
  const support=d*gain*Math.abs(stick)*need*Math.min(36,v*v*.029);
  return {
    rate:1+gain*((reversing ? .44 : 0)+inside*(.03*(1-pulse)+.24*late)),
    rack:1+response*(drift ? .63 : 1),
    entry:gain*inside*(.07+.14*late)*(1-ahead),
    support,
    load:gain*(extra*(drift ? .39 : .27)+.14*relief-.25*inside*ahead-.11*risk),
  };
}

// Only oppose outward lateral velocity while steering away or unloading
// the rack after a turn. Never follow a rail with hands off the controls.
export function shoulderGrip(c,stick){
  const side=Math.sign(c.lat),out=side*c.latVel;
  if(!c.player||c.brake||c.excursion||c.vel<8||out<=0||c.contact>0||stick*side>0||Math.abs(c.yaw)>1.25)return 0;
  const active=Math.max(Math.abs(stick),c.turnMemory||0);
  if(!active)return 0;
  const gap=clearance(c)-Math.abs(c.lat);
  return -side*active*ramp((3.35-gap)/2.7)*Math.min(out*5.8,37);
}
