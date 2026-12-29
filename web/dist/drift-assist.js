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
// Deliberately accepts only pedal, wheel and vehicle state. No track sample.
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
