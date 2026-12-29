// Metres, driver-left X, forward Z. Eight supporting planes per hull.
// Chamfers clip the empty corners outside the V2.1 wheel arches.
export const footprints=[[2.120,3.1084],[2.126,3.0841],[2.258,3.0986],[2.2724,2.9042],[2.324,3.238],[2.146,3.1276]];
const clip=(v,n)=>Math.max(-n,Math.min(n,v));
function hull(c,rotation=0){
  const [w,l]=footprints[c.id],a=rotation+(c.yaw||0);
  return {w:w/2,l:l/2,s:Math.sin(a),c:Math.cos(a)};
}
function radius(h,x,z){
  const u=Math.abs(x*h.c-z*h.s),v=Math.abs(x*h.s+z*h.c);
  return h.w*u+h.l*v-Math.min(.28*u,.39*v);
}
export function clearance(c){return 6.02-radius(hull(c),1,0)}
export function manifold(a,b,track,gap){
  const p=track.at(a.s,a.lat),q=track.at(b.s,b.lat);
  if(Math.abs(p.y-q.y)>1.65)return;
  const mid=track.at(a.s+.5*gap);
  const world=Number.isFinite(mid.nx);
  const angle=t=>world?Math.atan2(t.dx*mid.nx+t.dz*mid.nz,t.dx*mid.dx+t.dz*mid.dz):0;
  const x=world?(q.x-p.x)*mid.nx+(q.z-p.z)*mid.nz:b.lat-a.lat;
  const z=world?(q.x-p.x)*mid.dx+(q.z-p.z)*mid.dz:gap;
  const alpha=angle(p),beta=angle(q);
  const A=hull(a,alpha),B=hull(b,beta);
  let depth=Infinity,nx=0,nz=0;
  for(const h of [A,B]){
    for(const k of [0,Math.PI/2,.62268,-.62268]){
      const u=h.c*Math.cos(k)+h.s*Math.sin(k),v=-h.s*Math.cos(k)+h.c*Math.sin(k);
      const proj=x*u+z*v;
      const overlap=radius(A,u,v)+radius(B,u,v)-Math.abs(proj);
      if(overlap<.00001)return;
      if(overlap<depth){
        const sign=Math.sign(proj)||1;
        nx=u*sign;nz=v*sign;depth=overlap;
      }
    }
  }
  // Components in the local basis of each car, including metric on the inside of bends.
  function frame(car,angle,point,side){
    const u=nx*Math.cos(angle)-nz*Math.sin(angle),v=nx*Math.sin(angle)+nz*Math.cos(angle);
    const m=Math.max(.58,1-point.curve*car.lat);
    const vx=car.latVel,vz=Math.sign(car.vel)*Math.sign(Math.cos(car.course||0))*Math.sqrt(Math.max(0,car.vel**2-vx**2));
    const px=side*.5*(x*Math.cos(angle)-z*Math.sin(angle)),pz=side*.5*(x*Math.sin(angle)+z*Math.cos(angle));
    const arm=clip(pz*u-px*v,1.3);
    return {car,u,v,m,vx,vz,px,pz,arm,side,normal:vx*u+vz*v+(car.yawRate||0)*arm,tangent:vx*v-vz*u};
  }
  return {depth,A:frame(a,alpha,p,1),B:frame(b,beta,q,-1)};
}

export function separate({A,B,depth},data,impact){
  const ia=1/data[A.car.id].mass,ib=1/data[B.car.id].mass;
  const closing=A.normal-B.normal;
  const j=Math.max(0,1.115*closing)/(ia+ib+.48*(ia*A.arm**2+ib*B.arm**2));
  const friction=clip((A.tangent-B.tangent)/(ia+ib),.22*j);
  function move(f,dist){
    const {car:c,side,u,v,m}=f;
    const edge=clearance(c),x=c.lat-side*dist*u;
    c.lat=clip(x,edge);
    c.s-=side*dist*v/m;
    return Math.abs(x-c.lat)*Math.abs(u);
  }
  const da=depth*ia/(ia+ib);
  const missing=move(A,da)+move(B,depth-da);
  if(missing>.000001)move(A,move(B,missing));
  if(!j)return;
  for(const f of [A,B]){
    const {car:c,u,v,vx,vz,arm,side,px,pz}=f;
    const mass=data[c.id].mass;
    const dx=-side*(u*j+v*friction)/mass,dz=-side*(v*j-u*friction)/mass;
    const forward=vz+dz;
    c.latVel=vx+dx;
    const rolling=Math.sign(forward*Math.cos(c.yaw||0)+c.latVel*Math.sin(c.yaw||0))||1;
    c.vel=rolling*Math.hypot(c.latVel,forward);
    c.course=Math.atan2(rolling*c.latVel,rolling*forward);
    c.yawRate=clip((c.yawRate||0)-side*.48*j*arm/mass,2.6);
    impact(c,closing/Math.sqrt(mass),px,pz,{
      other:(f===A?B:A).car.id,closing,impulse:j,rub:Math.abs(A.tangent-B.tangent)
    });
  }
}
