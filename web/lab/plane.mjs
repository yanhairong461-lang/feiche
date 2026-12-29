import {RaceSimulation} from '../dist/race.js';
// Flat, unlimited skid pad. X and Z are true metres, the paint never acts on tyres.
const plane={length:1e8,checks:[],pads:[],at:(s,x=0)=>({x,z:s,grade:0,curve:0,y:0,nx:1,nz:0,dx:0,dz:1})};
export class Pad extends RaceSimulation{
  constructor(settings){
    super(0,plane);
    this.phase='running';this.cars=[this.player];
    Object.assign(this.player,{s:0,lat:0});
    this.settings=settings;
  }
  boundary(){}
}
export function radius(a,b,c){
 const x=b.x-a.x,z=b.z-a.z,X=c.x-b.x,Z=c.z-b.z;
 const cross=Math.abs(x*Z-z*X);
 return cross<1e-8?Infinity:Math.hypot(x,z)*Math.hypot(X,Z)*Math.hypot(x+X,z+Z)/(2*cross);
}
export const point=c=>({x:c.lat,z:c.s});
export const dt=1/60;
