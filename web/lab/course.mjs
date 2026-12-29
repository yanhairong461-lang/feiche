// Positive curvature bends left in the driver's coordinate frame.
export const courses=[
  ['长直道 · 2 km',[[2000,0]]],
  ['直角弯 · R30',[[65,0],[15*Math.PI,1/30],[300,0]]],
  ['发卡弯 · R18',[[48,0],[18*Math.PI,-1/18],[300,0]]],
  ['连续 S · R25',[[55,0],[35,-1/25],[35,1/25],[300,0]]],
  ['高速长漂 · R45',[[155,0],[45*Math.PI,1/45],[300,0]]]
];
export function course(id){
  let x=0,z=0,a=0,end=0;
  const legs=courses[id][1].map(([length,k])=>{
    const start=end,head=a,X=x,Z=z;
    end+=length;
    const at=(s,l=0)=>{
      const d=s-start,b=head+k*d,dx=Math.sin(b),dz=Math.cos(b);
      return {x:X+(k?(Math.cos(head)-dz)/k:d*dx)+l*dz,
        z:Z+(k?(dx-Math.sin(head))/k:d*dz)-l*dx,
        y:0,grade:0,curve:k,dx,dz,nx:dz,nz:-dx};
    };
    ({x,z}=at(end));a+=length*k;
    return {end,at};
  });
  return {end,length:1e8,checks:[],pads:[],at(s,l=0){
    return (legs.find(t=>s<t.end)||legs.at(-1)).at(s,l)
  }};
}
