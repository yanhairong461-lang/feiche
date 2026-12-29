// Shared input boundary: only commands cross into the simulation.
const axis=(v,min=0)=>Number.isFinite(v)?Math.max(min,Math.min(v,1)):0;
export function command(input={}){
  const brake=axis(input.brake);
  return {steer:axis(input.steer,-1),throttle:brake?0:axis(input.throttle),brake,
    drift:input.drift===true,boost:input.boost===true};
}
export function readControls(keys,pointers,pulse=false){
  const pressed=new Set(pointers.values());
  let touch=0;
  for(const id of pointers.values()){
    if(id==='left')touch=-1;
    if(id==='right')touch=1;
  }
  const key=Number(keys.has('arrowright')||keys.has('d'))-Number(keys.has('arrowleft')||keys.has('a'));
  return command({
    steer:-(touch+key),
    drift:pressed.has('drift')||keys.has(' ')||keys.has('shift'),
    throttle:Number(pressed.has('throttle')||keys.has('w')||keys.has('arrowup')),
    brake:Number(pressed.has('brake')||keys.has('s')||keys.has('arrowdown')),
    boost:pressed.has('boost')||pulse||keys.has('b')
  });
}
