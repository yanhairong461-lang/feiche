// Periodic cubic B-spline. Coordinates are [east, south, elevation] in metres.
// Station is horizontal arc length. The same samples are exported to Blender.
const knots=[
 [0,70,2.7],[21,70,2.7],[41,65,3.2],[56,57,4.2],[73,56,5.6],[92,55,7],
 [113,52,9],[137,62,11.5],[147,86,14],[137,110,17],[113,120,20.5],
 [89,110,24],[79,86,27],[89,62,30],[113,52,33.5],
 [137,50,36],[152,33,37],[141,14,36],[116,8,32],[88,11,28],
 [66,-3,25],[70,-25,23],[91,-44,22],[80,-66,21],[54,-72,19],
 [36,-55,16],[21,-31,13],[0,-33,12],[-19,-60,14],[-48,-66,16],
 [-71,-44,15],[-69,-13,12],[-47,6,8],[-35,26,6],[-57,49,4],[-46,69,3],[-23,70,2.7]
];
const wrap=(x,n)=>((x%n)+n)%n;
const knot=i=>knots[wrap(i,knots.length)];
function spline(i,t){
  const a=knot(i-1),b=knot(i),c=knot(i+1),d=knot(i+2);
  const v=1-t;
  const coord=k=>(v**3*a[k]+(4-6*t*t+3*t**3)*b[k]+(4-6*v*v+3*v**3)*c[k]+t**3*d[k])/6;
  return {x:coord(0),z:coord(1),y:coord(2)};
}
export function buildTrack(){
  const raw=[],stations=[];
  let length=0;
  for(let i=0;i<=knots.length*96;i++){
    const p=spline(Math.floor(i/96),(i%96)/96),prev=raw.at(-1);
    if(prev)length+=Math.hypot(p.x-prev.x,p.z-prev.z);
    if(i%96===0)stations.push(length);
    raw.push({...p,s:length});
  }
  const n=Math.ceil(length/.52),ds=length/n,pts=[];
  let j=0;
  for(let i=0;i<n;i++){
    const s=i*ds;
    while(raw[j+1].s<s)j++;
    const a=raw[j],b=raw[j+1],t=(s-a.s)/(b.s-a.s);
    pts.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:a.y+(b.y-a.y)*t});
  }
  pts.forEach((p,i)=>{
    const a=pts[wrap(i-1,n)],b=pts[(i+1)%n],l=Math.hypot(b.x-a.x,b.z-a.z);
    p.dx=(b.x-a.x)/l;p.dz=(b.z-a.z)/l;p.nx=p.dz;p.nz=-p.dx;
    p.grade=(b.y-a.y)/l;
  });
  pts.forEach((p,i)=>{
    const a=pts[wrap(i-3,n)],b=pts[(i+3)%n];
    p.curve=Math.atan2(b.dx*a.dz-b.dz*a.dx,a.dx*b.dx+a.dz*b.dz)/(ds*6);
  });
  function at(s,lat=0){
    const pos=wrap(s,length)/ds,i=Math.floor(pos),u=pos-i,a=pts[i%n],b=pts[(i+1)%n];
    let dx=a.dx+(b.dx-a.dx)*u,dz=a.dz+(b.dz-a.dz)*u;
    const l=Math.hypot(dx,dz);
    dx/=l;dz/=l;
    const curve=a.curve+(b.curve-a.curve)*u;
    return {x:a.x+(b.x-a.x)*u+dz*lat,z:a.z+(b.z-a.z)*u-dx*lat,
      dx,dz,nx:dz,nz:-dx,curve,y:a.y+(b.y-a.y)*u,
      grade:(a.grade+(b.grade-a.grade)*u)/(1-curve*lat)};
  }
  const markers=ids=>ids.map(i=>stations[i]);
  const pads=markers([2,6,10,14,18,24,28,31,36]);
  const checks=markers([4,7,10,13,16,19,22,25,28,31,34]);
  return {id:'windmill-mountain-1',pts,length,ds,at,half:5.5,pads,checks,stations};
}
export const TRACK=buildTrack();
export const trackElevation=f=>TRACK.at(TRACK.length*f).y;
