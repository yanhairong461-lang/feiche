// The only nitro ledger. Never accept a client energy, timer or drift assessment.
export const minimum=.5;
export const duration=2.05;
export function requestBoost(c,cmd,dt){
  c.boost=cmd.brake?0:Math.max(0,c.boost-dt);
  const pressed=cmd.boost===true;
  const trigger=pressed&&!c.prevBoost&&c.energy>=minimum&&!cmd.brake&&c.vel>=0&&!c.boost;
  c.prevBoost=pressed;
  if(trigger){
    c.boost=duration*c.energy;
    c.energy=0;
    c.boosts++;
  }
  return trigger;
}
export function creditDrift(c,dt){
  const angle=Math.abs(c.slip);
  const valid=c.drift&&c.steeredSlide&&c.vel>10&&c.side*c.slip>.225&&angle<.82&&
    c.slide>.78&&c.rearGrip<.8&&c.rearGrip<c.frontGrip&&c.s-c.prevS>dt*7&&Math.abs(c.yawRate)<2.95&&
    !c.brake&&!c.contact&&!c.boost&&c.energy<1;
  c.validTime=valid?c.validTime+dt:0;
  if(c.validTime<.22)return;
  const quality=Math.min(1,(c.vel-9)/10)*Math.min(1,(angle-.16)/.19);
  c.energy=Math.min(1,c.energy+dt*quality*.61);
}
