// Shape only the touch arrow request. The steering rack in handling.js
// still determines the actual wheel angle, reversal and release.
function smooth(x){
  const t=Math.min(1,Math.max(0,x));
  return t*t*(3-2*t);
}
export function touchSteer(direction,heldMs,speed,drift,reversing){
  if(!direction)return 0;
  const v=Math.abs(speed);
  const fast=smooth((v-22)/35);
  if(drift){
    // Drift engagement is already progressive in the shared model.
    const start=reversing ? .96 : .88;
    return direction*(start+(1-start)*smooth(heldMs/45));
  }
  const town=1-smooth((v-10)/22);
  const start=reversing ? .56-.12*fast : .15+.19*town-.06*fast;
  const rise=reversing?100+30*fast:200-50*town+40*fast;
  const ceiling=1-.16*fast;
  return direction*(start+(ceiling-start)*smooth(heldMs/rise));
}
