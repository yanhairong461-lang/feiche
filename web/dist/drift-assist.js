// Immutable arcade profiles. Mode is a simulation setting, never a steering command.
// Each row controls steering response, rack response, lateral capacity, spin damping,
// drive transfer and tyre losses. Master retains the unassisted V3 coefficients.
export const roomMode='standard';
export const modes=Object.freeze({easy:'轻松',standard:'标准',master:'大师'});
export const modeOf=value=>Object.hasOwn(modes,value)?value:roomMode;
function car(rise,rack,corner,damping,power,loss){
  // Easy damps spin more than it changes steering gain: full lock should
  // remain usable with the same braking and release points as standard.
  return Object.freeze({
    easy:Object.freeze({rise:rise*1.25,rack:rack*1.12,corner:corner*1.14,
      damping:damping*1.45,power:power*1.12,loss:loss*1.12}),
    standard:Object.freeze({rise,rack,corner,damping,power,loss}),
    master:null
  });
}
export const profiles=Object.freeze([
  car(.26,.105,.34,1.10,.045,.285), // Huobao
  car(.22,.070,.28,1.12,.035,.30), // Mika
  car(.26,.090,.31,1.02,.040,.31), // Shanshan
  car(.29,.104,.35,1.20,.046,.33), // Gulu
  car(.21,.130,.32,1.08,.038,.29), // Shidun
  car(.25,.084,.30,1.12,.037,.30)  // Paopao
]);
// Deliberately accepts only pedal, wheel and vehicle state. No track sample.
export function activeProfile(id,mode,cmd,speed,contact,steered){
  if(mode==='master'||cmd.drift!==true||speed<=7||cmd.brake||contact>0||(!steered&&!(Math.abs(cmd.steer)>.12)))return null;
  return profiles[id][modeOf(mode)];
}
export function resistSpin(slip,rate,amount){
  // Resist excess rotation progressively, never impose an angle or reverse a driver's correction.
  const extra=Math.max(0,Math.abs(rate)-1.45);
  const opening=Math.sign(rate)===Math.sign(slip)?Math.max(0,Math.abs(slip)-.395):0;
  return amount*rate*(extra*1.4+Math.min(2.8,opening*9));
}
