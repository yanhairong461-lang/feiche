import {TRACK,RACERS,mod,clamp} from './race.js';
const PI=Math.PI,TAU=2*PI;
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),scale=(a,s)=>a.map(x=>x*s);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
const norm=a=>scale(a,1/(Math.hypot(...a)||1));
function rgb(hex){if(Array.isArray(hex))return hex;let h=hex.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255);}
function mix(a,b,t){a=rgb(a);b=rgb(b);return a.map((v,i)=>v*(1-t)+b[i]*t);}
function mat4mul(a,b){let m=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)m[c*4+r]+=a[k*4+r]*b[c*4+k];return m;}
function frustum(vp){const rows=[0,1,2,3].map(r=>[vp[r],vp[4+r],vp[8+r],vp[12+r]]),out=[];for(let i=0;i<3;i++)for(let sign of [-1,1]){let p=rows[3].map((v,j)=>v+sign*rows[i][j]),n=Math.hypot(...p.slice(0,3));out.push(p.map(v=>v/n));}return out;}
function sphereVisible(p,c,r){return p.every(v=>v[0]*c[0]+v[1]*c[1]+v[2]*c[2]+v[3]>=-r);}
function perspective(fov,aspect,near,far){let f=1/Math.tan(fov/2),nf=1/(near-far);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0]);}
function view(eye,target){let f=norm(sub(target,eye)),s=norm(cross(f,[0,1,0])),u=cross(s,f);return new Float32Array([s[0],u[0],-f[0],0,s[1],u[1],-f[1],0,s[2],u[2],-f[2],0,-dot(s,eye),-dot(u,eye),dot(f,eye),1]);}
function model(x=0,y=0,z=0,yaw=0,pitch=0){let c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);return new Float32Array([c,0,-s,0,-s*sp,cp,-c*sp,0,s*cp,sp,c*cp,0,x,y,z,1]);}
class Builder{
 constructor(detail=1){this.detail=detail;this.v=[];this.tx=null;this.groups=[];this.mark=0;}
 group(name){if(this.v.length>this.mark)this.groups.push({name:this.groupName||"terrain",start:this.mark/9,count:(this.v.length-this.mark)/9});this.mark=this.v.length;this.groupName=name;}
 place(x,y,z,yaw,fn){let old=this.tx,c=Math.cos(yaw),q=Math.sin(yaw);this.tx=old?{x:old.x+old.c*x+old.s*z,y:old.y+y,z:old.z-old.s*x+old.c*z,c:old.c*c-old.s*q,s:old.s*c+old.c*q}:{x,y,z,c,s:q};fn();this.tx=old;}
 tri(a,b,c,col,normals){let n=norm(cross(sub(b,a),sub(c,a))),p=rgb(col);for(let i=0;i<3;i++){let v=[a,b,c][i],nn=normals?.[i]||n;if(this.tx){let {x,y,z,c,s}=this.tx;v=[x+c*v[0]+s*v[2],y+v[1],z-s*v[0]+c*v[2]];nn=[c*nn[0]+s*nn[2],nn[1],-s*nn[0]+c*nn[2]];}this.v.push(...v,...nn,...p);}}
 quad(a,b,c,d,col){this.tri(a,b,c,col);this.tri(a,c,d,col);}
 box(x,y,z,w,h,d,col,yaw=0){let c=Math.cos(yaw),s=Math.sin(yaw),p=[];for(let i=0;i<8;i++){let a=((i&1)?1:-1)*w/2,b=((i&2)?1:-1)*h/2,e=((i&4)?1:-1)*d/2;p.push([x+a*c+e*s,y+b,z-a*s+e*c]);}for(let f of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[2,6,7,3],[0,1,5,4]])this.quad(...f.map(i=>p[i]),col);}
 ellipsoid(x,y,z,rx,ry,rz,col,nu=12,nv=7,yaw=0){nu=Math.max(7,Math.round(nu*this.detail));nv=Math.max(4,Math.round(nv*this.detail));let c=Math.cos(yaw),s=Math.sin(yaw);const point=(u,v)=>{let a=Math.cos(u)*Math.sin(v),b=Math.cos(v),d=Math.sin(u)*Math.sin(v),xx=a*rx,zz=d*rz;return[[x+c*xx+s*zz,y+b*ry,z-s*xx+c*zz],norm([c*a/rx+s*d/rz,b/ry,-s*a/rx+c*d/rz])];};for(let j=0;j<nv;j++){for(let i=0;i<nu;i++){let a=point(i/nu*TAU,j/nv*PI),b=point((i+1)/nu*TAU,j/nv*PI),c=point((i+1)/nu*TAU,(j+1)/nv*PI),d=point(i/nu*TAU,(j+1)/nv*PI);this.tri(a[0],b[0],c[0],col,[a[1],b[1],c[1]]);this.tri(a[0],c[0],d[0],col,[a[1],c[1],d[1]]);}}}
 rod(a,b,r1,r2,col,n=12){n=Math.max(6,Math.round(n*this.detail));let dir=norm(sub(b,a)),ref=Math.abs(dir[1])>.9?[1,0,0]:[0,1,0],u=norm(cross(dir,ref)),v=cross(dir,u);const ring=(p,r,i)=>add(p,scale(add(scale(u,Math.cos(i/n*TAU)),scale(v,Math.sin(i/n*TAU))),r));for(let i=0;i<n;i++){let p=ring(a,r1,i),q=ring(a,r1,i+1),s=ring(b,r2,i+1),t=ring(b,r2,i);this.quad(p,q,s,t,col);this.tri(a,q,p,col);this.tri(b,t,s,col);}}
 disc(x,y,z,rx,rz,col,n=32){for(let i=0;i<n;i++){let a=i/n*TAU,b=(i+1)/n*TAU;this.tri([x,y,z],[x+rx*Math.cos(b),y,z+rz*Math.sin(b)],[x+rx*Math.cos(a),y,z+rz*Math.sin(a)],col);}}
 mesh(gl){this.group("end");if(!gl)return {vertices:new Float32Array(this.v),groups:this.groups};const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.v),gl.STATIC_DRAW);return{b,count:this.v.length/9};}
}
const C={asphalt:'#596177',edge:'#f8eac9',grass:'#82c956',grass2:'#6ac348',sand:'#ffe0a0',sea:'#47d6e8',wood:'#d7a670',white:'#fff7df',dark:'#273644'};
let randSeed=821;const rand=()=>{randSeed=(randSeed*1664525+1013904223)>>>0;return randSeed/4294967296;};
function roadPoint(p,l,y=.105){return[p.x+p.nx*l,(p.y||0)+y,p.z+p.nz*l];}
function roadStrip(b,tr,left,right,y,c,step=1){let n=tr.pts.length;for(let i=0;i<n;i+=step){let p=tr.pts[i],q=tr.pts[(i+step)%n];b.quad(roadPoint(p,left,y),roadPoint(q,left,y),roadPoint(q,right,y),roadPoint(p,right,y),c);if(i+step>=n)break;}}
function pathDistance(x,z){let d=1e9;for(let i=0;i<TRACK.pts.length;i+=6){let p=TRACK.pts[i];d=Math.min(d,Math.hypot(x-p.x,z-p.z));}return d;}
function nearRoad(s,side,dist){let p=TRACK.at(s);return [p.x+p.nx*side*dist,p.z+p.nz*side*dist];}
function palm(b,x,z,s=1){let y=.15,h=4.7*s; b.disc(x,.035,z,1.5*s,.8*s,'#579e47',10);b.rod([x,y,z],[x+.30*s,y+h*.55,z],.24*s,.16*s,'#b48a54',9);b.rod([x+.30*s,y+h*.55,z],[x+.85*s,y+h,z+.12*s],.17*s,.13*s,'#c69c60',9);let cx=x+.85*s,cy=y+h,cz=z+.12*s;for(let i=0;i<7;i++){let a=i/7*TAU+rand()*.4,r=2.35*s,dx=Math.cos(a),dz=Math.sin(a);b.ellipsoid(cx+dx*r*.52,cy-.14*s,cz+dz*r*.52,r*.64,.24*s,.48*s,i%2?'#20a65c':'#40bf67',9,5,Math.atan2(-dz,dx));b.ellipsoid(cx+dx*r*.92,cy-.42*s,cz+dz*r*.92,.48*s,.21*s,.25*s,'#259e52',8,4,Math.atan2(-dz,dx));}b.ellipsoid(cx,cy,cz,.38*s,.32*s,.38*s,'#70bd51',8,5);}
function tree(b,x,z,s=1){b.rod([x,0,z],[x,2.6*s,z],.25*s,.15*s,'#b58250',8);b.ellipsoid(x,3.0*s,z,1.7*s,1.7*s,1.7*s,'#34b963',12,7);b.ellipsoid(x-.55*s,3.5*s,z-.2*s,.98*s,1.0*s,1.02*s,'#64ce69',10,6);}
function house(b,x,z,w,h,yaw,col,roof){let d=w*.84; b.box(x,h*.5,z,w,h,d,col,yaw);const c=Math.cos(yaw),s=Math.sin(yaw),P=(lx,y,lz)=>[x+lx*c+lz*s,y,z-lx*s+lz*c];let r=w*.4;let a=P(-w*.60,h,d*.64),bb=P(w*.60,h,d*.64),cc=P(0,h+r,d*.64),aa=P(-w*.60,h,-d*.64),b2=P(w*.60,h,-d*.64),c2=P(0,h+r,-d*.64);b.tri(a,bb,cc,roof);b.tri(aa,c2,b2,roof);b.quad(a,cc,c2,aa,roof);b.quad(bb,b2,c2,cc,mix(roof,'#fff5cb',.15));for(let i of [-1,1]){let p=P(i*w*.27,h*.59,d/2+.035);b.box(p[0],p[1],p[2],w*.21,h*.26,.10,'#f5ecd2',yaw);b.box(p[0]+s*.065,p[1],p[2]+c*.065,w*.15,h*.19,.05,'#75c5da',yaw);}let p=P(0,h*.22,d/2+.04);b.box(...p,w*.2,h*.43,.1,'#d59b6d',yaw);}
function flower(b,x,z,s=1,col='#f578a2'){b.rod([x,.02,z],[x,.55*s,z],.04*s,.04*s,'#398c43',6);for(let k=0;k<5;k++){let a=k/5*TAU;b.ellipsoid(x+Math.cos(a)*.23*s,.56*s,z+Math.sin(a)*.23*s,.18*s,.10*s,.18*s,col,7,4);}b.ellipsoid(x,.64*s,z,.14*s,.14*s,.14*s,'#ffcc53',8,5);}
function windmill(b,x,z,scaleFactor=1,angle=0){let s=scaleFactor,h=8.1*s;b.rod([x,0,z],[x,h,z],1.8*s,1.1*s,'#f3b581',18);b.rod([x,h,z],[x,h+2.1*s,z],1.55*s,0,'#ec7890',16);b.box(x,.8*s,z+1.6*s,1*s,1.55*s,.13*s,'#8f6b6a');b.box(x,h*.68,z+1.36*s,.76*s,1*s,.15*s,'#5ab9d6');let hub=[x,h*.88,z+1.55*s];b.rod([x,h*.88,z+1.1*s],[x,h*.88,z+2.1*s],.2*s,.2*s,'#e9ad57',10);for(let i=0;i<4;i++){let a=i*PI/2+angle,u=[Math.cos(a),Math.sin(a),0],v=[-Math.sin(a),Math.cos(a),0];let p=add(hub,scale(u,.4*s)),q=add(hub,scale(u,4.2*s));b.rod(p,q,.09*s,.09*s,'#a86244',6);let a1=add(p,scale(v,.15*s)),a2=add(q,scale(v,.95*s)),a3=add(q,scale(v,-.17*s)),a4=add(p,scale(v,-.14*s));b.quad(a1,a2,a3,a4,i%2?'#ffcf66':'#fb84a2');}b.ellipsoid(...hub,.45*s,.45*s,.3*s,'#ffd074',10,5);}
function flag(b,p,side,col){let x=p.x+p.nx*side*7.4,z=p.z+p.nz*side*7.4; b.rod([x,0,z],[x,3.3,z],.075,.075,'#d8b27a',7);let a=[x,3.18,z],q=[x+p.dx*1.52,2.79,z+p.dz*1.52],c=[x,2.41,z];b.tri(a,q,c,col);}
// Sunlit terraced coastal world. All geometry shares the simulated track coordinates.
function cliff(b,x,z,rx,rz,low,high,seed=0){
 const n=26,ring=[];for(let i=0;i<n;i++){let a=TAU*i/n,rr=1+.10*Math.sin(i*2.73+seed)+.05*Math.cos(i*1.33);ring.push([Math.cos(a)*rx*rr,Math.sin(a)*rz*rr]);}
 for(let i=0;i<n;i++){const j=(i+1)%n,[ax,az]=ring[i],[bx,bz]=ring[j],f=.86+.08*Math.sin(i*2.3+seed);
 let a=[x+ax*.79,low,z+az*.79],d=[x+bx*.79,low,z+bz*.79],m=[x+ax*f,low+(high-low)*.43,z+az*f],q=[x+bx*(.83+.06*Math.sin(j*2.3+seed)),low+(high-low)*.43,z+bz*(.83+.06*Math.sin(j*2.3+seed))],c=[x+ax,high-.7,z+az],e=[x+bx,high-.7,z+bz];let col=['#a4a4a2','#b6a99a','#908d91','#aaa5a2','#bfb4a6'][Math.abs(i+seed)%5|0];b.quad(a,d,q,m,mix(col,'#676d80',.24));b.quad(m,q,e,c,col);
 const top=[x+ax*.97,high,z+az*.97],t2=[x+bx*.97,high,z+bz*.97];b.quad(c,e,t2,top,i%2?'#6ab93b':'#87ca42');b.tri([x,high,z],t2,top,i%3?'#8dcb47':'#7abb3d');
 // Vertical buttress rocks: smooth, varying, brighter edges.
 if(i%2===0)b.ellipsoid(x+ax*.94,low+(high-low)*.50,z+az*.94,Math.max(.8,rx*.125),Math.max(.7,(high-low)*.46),Math.max(.8,rz*.13),mix(col,'#86838b',.23),8,5,i*.36);
 }
}
function turret(b,s=1,roof='#f08a9e'){
 b.rod([0,0,0],[0,.38*s,0],2.0*s,2.0*s,'#dfc5a0',24);
 b.rod([0,.38*s,0],[0,4.0*s,0],1.65*s,1.65*s,'#fac89b',28);b.rod([0,1.1*s,0],[0,1.27*s,0],1.72*s,1.72*s,'#fff0c9',28);
 for(let k=0;k<4;k++){let a=k*PI/2;let x=1.62*s*Math.sin(a),z=1.62*s*Math.cos(a);const win=(dx,y,dz,w,h,d,col)=>b.box(x+dx,y,z+dz,w,h,d,col,a);
 win(0,2.37*s,0,.85*s,1.43*s,.20*s,'#f6e4b6');win(.095*s*Math.sin(a),2.37*s,.095*s*Math.cos(a),.66*s,1.18*s,.19*s,'#277bbb');b.ellipsoid(x*1.043,3.0*s,z*1.043,.35*s,.39*s,.17*s,'#378fc9',12,7,a);win(.19*s*Math.sin(a),2.36*s,.19*s*Math.cos(a),.065*s,1.12*s,.04*s,'#dce9cc');}
 b.rod([0,3.72*s,0],[0,4.02*s,0],1.93*s,1.93*s,'#f4dbaf',28);b.ellipsoid(0,4.05*s,0,1.71*s,1.28*s,1.71*s,roof,28,13);b.disc(0,3.96*s,0,1.73*s,1.73*s,'#e5ad8e',28);
 for(let k=0;k<8;k++){let a=k*TAU/8;b.rod([Math.sin(a)*1.62*s,4.16*s,Math.cos(a)*1.62*s],[Math.sin(a)*.59*s,5.04*s,Math.cos(a)*.59*s],.045*s,.035*s,'#fbd7a0',6);}
 b.rod([0,5.05*s,0],[0,5.7*s,0],.15*s,.02*s,'#dfac5c',12);b.ellipsoid(0,5.25*s,0,.25*s,.29*s,.25*s,'#efbf68',12,7);
}
function flowerWind(b,s=1){
 b.rod([0,0,0],[0,4.0*s,0],1.04*s,.65*s,'#f5b681',24);b.rod([0,.18*s,0],[0,.43*s,0],1.18*s,1.18*s,'#fee0ae',24);b.rod([0,2.75*s,0],[0,3.12*s,0],.93*s,.93*s,'#ffe0a6',24);b.box(0,1.28*s,1.0*s,.50*s,1.10*s,.14*s,'#418cc5');b.ellipsoid(0,3.45*s,.88*s,.49*s,.49*s,.28*s,'#f8be64',18,9);
 for(let i=0;i<5;i++){let a=i*TAU/5+.3,c=[0,3.45*s,.99*s],col=i%2?'#ffc83b':'#ed6b9c';for(let j=0;j<5;j++){let f=j/4,r=(.48+f*2.35)*s,t=a+f*.62;b.ellipsoid(c[0]+Math.cos(t)*r,c[1]+Math.sin(t)*r,c[2],(.37+.18*Math.sin(PI*f))*s,(.32+.15*Math.sin(PI*f))*s,.16*s,col,14,8);}b.ellipsoid(Math.cos(a+.57)*2.84*s,c[1]+Math.sin(a+.57)*2.84*s,c[2],.48*s,.38*s,.18*s,col,13,7);}
 b.ellipsoid(0,3.45*s,1.18*s,.36*s,.36*s,.20*s,'#ffdd78',16,9);
}
function cascade(b,x,z,high,low,width,yaw=0){b.place(x,0,z,yaw,()=>{for(let i=0;i<16;i++){let a=-width/2+i*width/16,bb=a+width/16,col=i%3===0?'#d9faff':i%3===1?'#70d8ed':'#3bbde4';b.quad([a,high-.2,.00],[bb,high-.2,.00],[bb,low+.20,.70+Math.sin(i)*.08],[a,low+.20,.70+Math.sin(i)*.08],col);}for(let k=0;k<14;k++){let x=(k/13-.5)*width*1.6;b.ellipsoid(x,low+.1,.8+.28*Math.cos(k),.45,.22,.55,'#e8faff',9,5);}});}
function archSpan(b,x,y,z,s=1,yaw=0){b.place(x,y,z,yaw,()=>{let r=3.0*s,th=.78*s,d=.85*s;for(let side of [-1,1]){b.box(side*(r+th*.4),2.0*s,0,th*1.25,4*s,d*2,'#cbbfa5');b.box(side*(r+th*.4),.35*s,0,th*1.7,.7*s,d*2.28,'#e3d3b1');}for(let k=0;k<18;k++){let a=k*PI/18,t=(k+1)*PI/18;let p=(R,A,D)=>[R*Math.cos(A),4*s+R*Math.sin(A),D];let col=k%2?'#d5cab4':'#c6bda8';b.quad(p(r,a,d),p(r,t,d),p(r+th,t,d),p(r+th,a,d),col);b.quad(p(r,a,-d),p(r+th,a,-d),p(r+th,t,-d),p(r,t,-d),col);b.quad(p(r+th,a,-d),p(r+th,a,d),p(r+th,t,d),p(r+th,t,-d),col);b.quad(p(r,a,-d),p(r,t,-d),p(r,t,d),p(r,a,d),'#a49684');}b.box(0,7.73*s,0,7.8*s,.41*s,2.2*s,'#eee1bf');});}
function wheelLandmark(b,s=1){let r=4.8*s,h=6.1*s;for(let side of [-1,1])b.rod([side*2.7*s,0,0],[0,h,0],.27*s,.14*s,'#dbac66',11);for(let k=0;k<28;k++){let a=k*TAU/28,q=(k+1)*TAU/28,p=[r*Math.cos(a),h+r*Math.sin(a),0],n=[r*Math.cos(q),h+r*Math.sin(q),0];b.rod(p,n,.10*s,.10*s,'#f6c358',7);if(k%4===0){b.rod([0,h,0],p,.06*s,.06*s,'#f0ae62',6);b.ellipsoid(p[0],p[1]-.19*s,0,.41*s,.31*s,.36*s,['#f4929b','#78cbe9','#ffdb69'][k%3],10,6);}}b.ellipsoid(0,h,0,.6*s,.6*s,.24*s,'#f8d97f',12,7);}
export function environment(gl){
 const b=new Builder(.70),tr=TRACK;randSeed=821;const n=tr.pts.length;
 b.group('Ocean_and_foam');
 b.box(0,-.30,0,720,.18,720,'#20b8d5');
 // Low rocky islets, coves and sea foam. Water is animated in the fragment shader.
 for(let i=0;i<15;i++){let a=i/15*TAU,r=120+rand()*90,x=Math.cos(a)*r,z=Math.sin(a)*r;cliff(b,x,z,5+rand()*9,5+rand()*9,-.4,2.2+rand()*5,i);for(let j=0;j<6;j++){let aa=j/6*TAU;b.ellipsoid(x+Math.cos(aa)*9,.015,z+Math.sin(aa)*9,1.8,.025,.48,'#b8f6f5',9,3,aa);}}
 b.group('Clifftop_Coastal_Road_Support');
 // The playable circuit is a continuous 3D ribbon carved into a rising cliff.
 // Road height is shared by render, track, vehicles, camera and Blender export.
 for(let i=0;i<n;i++){let p=tr.pts[i],q=tr.pts[(i+1)%n];for(let side of [-1,1]){
 const o=8.8+.65*Math.sin(i*.093),oo=8.8+.65*Math.sin((i+1)*.093);
 let a=roadPoint(p,side*5.7,.05),c=roadPoint(q,side*5.7,.05),d=roadPoint(q,side*oo,-.30),e=roadPoint(p,side*o,-.30);b.quad(a,c,d,e,side===1?'#7dbb42':'#8bd048');
 let bottomA=[e[0]+p.nx*side*1.6,-.3,e[2]+p.nz*side*1.6],bottomB=[d[0]+q.nx*side*1.6,-.3,d[2]+q.nz*side*1.6],midA=[e[0]+p.nx*side*.40,(p.y-.2)*.42,e[2]+p.nz*side*.4],midB=[d[0]+q.nx*side*.4,(q.y-.2)*.42,d[2]+q.nz*side*.4];let col=['#a6a0a0','#9c9b9e','#b3a89c','#b9b1a8'][Math.floor(i/4)%4];b.quad(e,d,midB,midA,col);b.quad(midA,midB,bottomB,bottomA,mix(col,'#68778b',.25));
 if(i%7===0&&p.y>4){b.ellipsoid(e[0]+p.nx*side*.45,p.y*.49,e[2]+p.nz*side*.45,1.35,p.y*.48,1.65,mix(col,'#c2b7a9',.25),9,5);}
 if(i%9===0&&p.y<11)b.ellipsoid(bottomA[0],.09,bottomA[2],1.5,.045,.75,'#a5eef2',11,3);
 }}
 // Render road, markings, boost pad, safety kerbs.
 b.group('Road_Surface_and_Markings');roadStrip(b,tr,-5.65,5.65,.12,'#424c5c');roadStrip(b,tr,-5.25,5.25,.126,'#555b68');
 roadStrip(b,tr,-4.96,-4.83,.14,'#f9d95e');roadStrip(b,tr,4.83,4.96,.14,'#f9d95e');
 for(let i=0;i<n;i++){let p=tr.pts[i],q=tr.pts[(i+1)%n];for(let side of [-1,1]){let col=Math.floor(i/3)%2?'#f47b68':'#fff5dd';b.quad(roadPoint(p,side*5.10,.175),roadPoint(q,side*5.10,.175),roadPoint(q,side*5.74,.175),roadPoint(p,side*5.74,.175),col);}
 if(Math.floor(i/5)%3===0)b.quad(roadPoint(p,-.11,.145),roadPoint(q,-.11,.145),roadPoint(q,.11,.145),roadPoint(p,.11,.145),'#fcf9ef');}
 for(let r=0;r<2;r++)for(let c=0;c<14;c++){let p=tr.at(-.68+r*.58),q=tr.at(-.10+r*.58),l=-5.05+c*.72;b.quad(roadPoint(p,l,.155),roadPoint(q,l,.155),roadPoint(q,l+.72,.155),roadPoint(p,l+.72,.155),(r+c)%2?'#fffaf0':'#353b49');}
 // Three cyan arrow strips at each boost trigger, synchronized with simulation.
 for(const pad of tr.pads){for(let k=0;k<3;k++){let s=pad-2+k*1.22,p=tr.at(s),m=tr.at(s+.68),q=tr.at(s+1.0);b.quad(roadPoint(p,-2.15,.166),roadPoint(m,0,.166),roadPoint(p,2.15,.166),roadPoint(tr.at(s-.25),0,.166),'#12aceb');b.quad(roadPoint(p,-1.72,.173),roadPoint(m,0,.173),roadPoint(p,1.72,.173),roadPoint(tr.at(s-.15),0,.173),'#9bf8ff');}}
 b.group('Timber_Rails_and_Bunting');
 for(let i=0;i<n;i+=5){let p=tr.pts[i],q=tr.pts[(i+5)%n];for(let side of [-1,1]){let a=roadPoint(p,side*6.23,.15),c=roadPoint(q,side*6.23,.15);b.rod(a,[a[0],a[1]+1.16,a[2]],.16,.15,'#bc8b50',10);b.rod([a[0],a[1]+1.16,a[2]],[a[0],a[1]+1.24,a[2]],.17,.17,'#ffe6a9',10);b.rod([a[0],a[1]+.98,a[2]],[c[0],c[1]+.98,c[2]],.11,.11,'#e1b36e',8);b.rod([a[0],a[1]+.38,a[2]],[c[0],c[1]+.38,c[2]],.084,.084,'#c89250',8);}
 if(i%20===0){let side=i%40===0?1:-1,a=roadPoint(p,side*7.40,.05),q2=tr.pts[(i+15)%n],c=roadPoint(q2,side*7.40,.05);b.rod(a,[a[0],a[1]+3.6,a[2]],.095,.075,'#c38b4c',9);b.rod(c,[c[0],c[1]+3.6,c[2]],.095,.075,'#c38b4c',9);
 for(let k=0;k<9;k++){let f=k/9,g=(k+1)/9,A=a.map((v,j)=>v+(c[j]-v)*f),B=a.map((v,j)=>v+(c[j]-v)*g);A[1]+=3.55-Math.sin(PI*f)*.5;B[1]+=3.55-Math.sin(PI*g)*.5;b.rod(A,B,.022,.022,'#fff1b8',6);let M=A.map((v,j)=>(v+B[j])*.5);M[1]-=.47;b.tri(A,B,M,['#f47c71','#ffc952','#4dc8ed','#e995b7'][k%4]);}}
 }
 b.group('Roadside_Palace_Village_and_Flowers');
 // The first bend is deliberately a hero vista: a peach tower, a pink/yellow pinwheel, large blooms.
 for(let [s,side,dist,typ,sz] of [[13,1,10.2,'tower',1.04],[24,1,10.0,'wind',1.16],[40,-1,10.0,'tower',.82],[66,1,10.1,'wind',.95],[99,-1,10.0,'tower',.83],[147,1,10.1,'wind',.85],[190,1,10.0,'tower',1.08],[246,-1,10.3,'wind',1.0],[312,1,10.1,'tower',.82],[354,-1,10.0,'wind',.80]]){
 let p=tr.at(s,side*dist),q=tr.at(s),yaw=Math.atan2(q.x-p.x,q.z-p.z);cliff(b,p.x,p.z,3.2*sz,3.2*sz,-.3,p.y-.15,Math.floor(s));b.place(p.x,p.y-.15,p.z,yaw,()=>typ==='tower'?turret(b,sz,s%2?'#ef839c':'#66bde7'):flowerWind(b,sz));}
 for(let i=0;i<72;i++){let s=(i+.3)*tr.length/72,side=i%3===0?-1:1,p=tr.at(s,side*(7.5+rand()*.65));b.place(p.x,p.y-.17,p.z,rand()*TAU,()=>{if(i%4===0)palm(b,0,0,.55+rand()*.34);else if(i%4===1)tree(b,0,0,.42+rand()*.31);else{b.ellipsoid(0,.35,0,.78,.40,.55,'#4fae47',11,6);for(let k=0;k<4;k++)flower(b,(rand()-.5)*1.2,(rand()-.5)*.75,.80+rand()*.35,['#f176a1','#ffb65c','#f6e462','#bb8de8'][i%4]);}});}
 // Near camera oversize hibiscus clusters.
 for(let i=0;i<12;i++){let p=tr.at(5+i*1.5,6.8+.55*(i%2));b.place(p.x,p.y-.10,p.z,0,()=>{b.ellipsoid(0,.28,0,.66,.41,.56,'#439b3b',11,7);flower(b,0,0,1.5+i%2*.30,i%3?'#f476a1':'#f68c40');});}
 b.group('Multi_Level_Landmark_Islands');
 // Spectacular terraced scenic island beyond the first bend; the playable loop remains on its own cliff ribbon.
 b.place(0,0,23,0,()=>{cliff(b,121,51,31,25,-.4,9,2);cliff(b,112,39,24,20,8,19,3);cliff(b,107,29,18,15,18,29,4);cliff(b,103,25,11.7,11.4,28,36,5);
 b.place(103,36,25,-.8,()=>turret(b,1.45,'#75bde4'));for(let i=0;i<4;i++){let a=i*PI/2,p=[103+7.8*Math.cos(a),25+7.8*Math.sin(a)];b.place(p[0],36,p[1],a,()=>turret(b,.62,'#f096ac'));}
 // Walkway winding around terraces, intentionally a scenic vista, not a player route.
 const terraces=[[121,51,27,20,9],[112,39,20,15,19],[107,29,14,11,29]];
 for(let [x,z,rx,rz,y] of terraces){for(let i=0;i<60;i++){let a=i*TAU/60,d=(i+1)*TAU/60,P=(t,o,h)=>[x+Math.cos(t)*(rx+o),y+h,z+Math.sin(t)*(rz+o)];b.quad(P(a,-1.25,.085),P(d,-1.25,.085),P(d,1.25,.085),P(a,1.25,.085),'#7a8090');for(let o of [-1.3,1.3])b.quad(P(a,o,.16),P(d,o,.16),P(d,o+.15,.16),P(a,o+.15,.16),'#ffe1a5');if(i%6===0){let p=P(a,1.55,.10),q=P(d,1.55,.10);b.rod(p,[p[0],p[1]+.65,p[2]],.09,.09,'#f9dc99',6);b.rod([p[0],p[1]+.60,p[2]],[q[0],q[1]+.60,q[2]],.055,.055,'#f7d6a0',6);}}}
 for(let [x,z,y,s] of [[99,53,9,1.1],[128,45,9,.9],[98,44,19,.85],[119,37,19,.9],[101,18,29,.71]])b.place(x,y,z,-1.2,()=>flowerWind(b,s));
 // Coastal waterfalls, foamy plunge pools, warm arched viaduct and a distant observation wheel.
 cascade(b,94,57,19,.20,5.8,-1.15);cascade(b,96,40,29,8.8,5.0,-1.05);cascade(b,106,74,9,.20,4.0,-.2);
 for(let k=0;k<5;k++)archSpan(b,133+k*7.6,0,72,1,0);
 cliff(b,171,77,13,12,-.2,8.1,11);b.place(172,8.1,77,-.75,()=>wheelLandmark(b,1.5));b.place(167,8.1,79,-.85,()=>turret(b,.9,'#f49aad'));});
 // A second central ridge is visible on the raised part of the playable road.
 cliff(b,4,5,29,21,-.4,8,12);cliff(b,-6,0,20,16,7,15,13);cliff(b,-8,-2,12,10,14,23,14);b.place(-8,23,-2,.32,()=>turret(b,1.25,'#e99abd'));cascade(b,25,8,8,.2,4,-1.57);
 for(let i=0;i<25;i++){let a=i/25*TAU,x=4+Math.cos(a)*20,z=5+Math.sin(a)*15;b.place(x,8,z,rand()*TAU,()=>{if(i%3===0)flowerWind(b,.50);else if(i%3===1)palm(b,0,0,.80);else tree(b,0,0,.65);});}
 b.group('Sky_Clouds');
 for(let i=0;i<22;i++){let a=i/22*TAU,x=Math.cos(a)*(150+rand()*70),z=Math.sin(a)*(150+rand()*70),y=42+rand()*28;for(let k=0;k<5;k++){b.ellipsoid(x+(k-2)*5.1,y+4*Math.sin(k*1.1)*.20,z+Math.sin(k)*2,7.2+rand()*3,3.3+rand()*2,5+rand()*2,'#ffffff',15,9);}}
 return gl?worldChunks(gl,b):b.mesh(null);
}
function worldChunks(gl,b){
 const grid=new Map(),v=b.v;
 for(let i=0;i<v.length;i+=27){let x=(v[i]+v[i+9]+v[i+18])/3,z=(v[i+2]+v[i+11]+v[i+20])/3,k=Math.floor(x/30)+','+Math.floor(z/30);
 let cell=grid.get(k);if(!cell){cell={v:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};grid.set(k,cell);}
 for(let j=0;j<27;j++)cell.v.push(v[i+j]);for(let j=0;j<3;j++)for(let a=0;a<3;a++){let n=v[i+j*9+a];cell.min[a]=Math.min(cell.min[a],n);cell.max[a]=Math.max(cell.max[a],n);}}
 const chunks=[];for(const cell of grid.values()){let p=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,p);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(cell.v),gl.STATIC_DRAW);let center=cell.min.map((v,i)=>(v+cell.max[i])*.5),radius=Math.hypot(...cell.min.map((v,i)=>(cell.max[i]-v)*.5));chunks.push({b:p,count:cell.v.length/9,center,radius});}return {chunks};
}
function wheel(b,x,y,z,r,w,c){let a=[x-w*.5,y,z],d=[x+w*.5,y,z];b.rod(a,d,r,r,'#263240',18);b.rod([x-w*.55,y,z],[x+w*.55,y,z],r*.61,r*.61,c,12);b.rod([x-w*.58,y,z],[x+w*.58,y,z],r*.28,r*.28,'#c5e3e8',12);for(let k=0;k<12;k++){let angle=k/12*TAU;b.box(x,y+Math.cos(angle)*r*.98,z+Math.sin(angle)*r*.98,w*.87,.045,.08,'#354250');}}
function seat(b,y=.67,z=-.23){b.box(0,y,z,.79,.16,.7,'#354352');b.box(0,y+.33,z-.35,.75,.67,.17,'#314455');}
function head(b,x,y,z,r,col,kind){
 let base=rgb(col);b.ellipsoid(x,y,z,r*.93,r,r*.84,base,15,9);
 if(kind===1){b.ellipsoid(x,y+.035,z+r*.68,r*.72,r*.49,.12,'#17394a',14,7);for(let u of [-1,1])b.ellipsoid(x+u*r*.29,y+.055,z+r*.79,.13,.095,.035,'#84ffff',9,5);b.rod([x,y+r*.9,z],[x,y+r*1.3,z],.035,.035,'#b8eae6',8);b.ellipsoid(x,y+r*1.32,z,.09,.09,.09,'#5dfbe5',8,5);return;}
 if(kind===3){b.ellipsoid(x,y+.025,z+r*.70,r*.48,r*.48,.15,'#fff6d9',14,8);b.ellipsoid(x,y+.035,z+r*.84,r*.22,r*.25,.07,'#573c83',10,6);b.ellipsoid(x+.04,y+.09,z+r*.91,.055,.065,.018,'#ffffff',8,5);}
 else for(let u of [-1,1]){b.ellipsoid(x+u*r*.29,y+.04,z+r*.70,r*.22,r*.28,.10,'#fff8e8',10,6);b.ellipsoid(x+u*r*.29,y+.04,z+r*.79,r*.105,r*.17,.055,'#183449',9,5);}
 if(kind===0){for(let u of [-1,1])b.rod([x+u*r*.48,y+r*.61,z],[x+u*r*.70,y+r*1.33,z-.10],.11,.008,'#ffe4a6',9);b.ellipsoid(x,y-r*.20,z+r*.86,r*.61,.25,.27,'#f6a16b',12,6);b.rod([x,y+r*.75,z-.20],[x,y+r*1.1,z-.4],.13,0,'#f57636',8);}
 if(kind===2)for(let u=-2;u<=2;u++){b.rod([x+u*.08,y+r*.64,z-.04],[x+u*.14,y+r*(1.31-.09*Math.abs(u)),z-.36],.13,0,'#ffe14a',7);}
 if(kind===3)for(let u of [-1,1]){b.rod([x+u*.18,y+r*.7,z],[x+u*.36,y+r*1.34,z-.04],.06,.04,'#ad6ce7',8);b.ellipsoid(x+u*.36,y+r*1.36,z-.04,.105,.105,.105,'#fbd1fe',9,5);}
 if(kind===4){b.ellipsoid(x,y+r*.82,z,.28,.14,.25,'#80af4a',9,5);b.ellipsoid(x+.12,y+r*1.08,z,.21,.08,.12,'#acd96b',9,5,.7);}
 if(kind===5){for(let u of [-1,1])b.rod([x+u*r*.65,y+.04,z],[x+u*r*1.4,y+.22,z-.25],.16,0,'#81e3f5',7);b.rod([x,y+r*.78,z-.02],[x,y+r*1.4,z-.23],.2,0,'#66d3fb',8);}
}
export function makeCar(gl,id){
 const b=new Builder(),d=RACERS[id],main=d.color,accent=d.accent,metal='#c0d6d9',dark='#294253';
 const dims=[{wide:1.28,front:1.05,rear:1.05,r:.43},{wide:1.18,front:1.26,rear:.92,r:.43},{wide:1.40,front:.93,rear:.93,r:.52},{wide:1.30,front:.84,rear:.84,r:.39},{wide:1.43,front:1.12,rear:1.05,r:.61},{wide:1.27,front:1.04,rear:1.08,r:.41}][id];
 const W=dims.wide,R=dims.r,F=dims.front,B=dims.rear,w=id===4?.47:.34;
 // Distinct wheel layouts and track widths.
 if(id===1)wheel(b,0,R,F,R,.4,accent);else for(let u of [-1,1])wheel(b,u*W*.60,R,F,R,w,accent);
 for(let u of [-1,1])wheel(b,u*W*.64,R,-B,R*(id===0?1.19:1),w+(id===0?.16:0),accent);
 if(id===0){b.box(0,.45,0,1.18,.25,2.5,main);b.ellipsoid(0,.68,-.65,.73,.40,.77,main);b.box(0,.72,.7,.90,.58,1.20,main);b.box(0,.80,1.32,.76,.54,.11,metal);for(let i=-2;i<=2;i++)b.box(i*.105,.82,1.39,.037,.40,.045,dark);b.box(0,1.06,.68,.46,.16,.55,metal);for(let u of [-1,1]){b.rod([u*.55,.49,.52],[u*.77,.49,-1.2],.07,.12,metal,10);b.ellipsoid(u*.53,.74,1.18,.17,.17,.14,'#fff0a7',10,5);}seat(b,.68,-.41);b.ellipsoid(0,.65,-.94,.70,.39,.62,'#e83c2b',22,12);b.ellipsoid(0,.91,.39,.62,.30,.85,'#f54b38',22,12);for(let u of [-1,1]){b.ellipsoid(u*.67,.66,-1.02,.39,.39,.70,'#f34e3e',20,11);b.ellipsoid(u*.65,.68,1.02,.30,.34,.58,'#f34e3e',20,11);b.rod([u*.55,.72,-1.48],[u*.55,.72,-1.56],.205,.205,'#b8c5c7',18);b.rod([u*.55,.72,-1.563],[u*.55,.72,-1.58],.160,.160,'#ffc14a',18);b.rod([u*.39,.42,-1.40],[u*.39,.42,-1.76],.142,.142,'#c9d7db',20);b.rod([u*.39,.42,-1.77],[u*.39,.42,-1.79],.105,.105,'#5a453f',16);b.rod([u*.64,.56,-1.47],[u*.31,.56,-1.55],.06,.06,metal,12);}b.box(0,.76,-1.48,.46,.39,.10,'#aebdc4');for(let k=0;k<5;k++)b.box(0,.60+k*.072,-1.55,.37,.035,.055,'#4b555c');b.rod([-.66,.49,-1.47],[.66,.49,-1.47],.071,.071,metal,14);b.rod([-.49,.99,-.49],[.49,.99,-.49],.047,.047,'#e1e7e8',12);}
 if(id===1){b.ellipsoid(0,.62,-.18,.86,.36,1.25,main,18,8);b.ellipsoid(0,.54,.71,.49,.22,.85,accent);b.ellipsoid(0,.74,.68,.54,.17,.45,'#478d9f');b.box(0,.78,-1.05,1.48,.12,.26,accent);for(let u of [-1,1])b.ellipsoid(u*.73,.55,-.68,.26,.33,.73,accent);seat(b,.67,-.29);}
 if(id===2){b.box(0,.53,0,1.23,.22,2.36,dark);b.box(0,.76,.78,1.17,.40,.67,main);b.ellipsoid(0,.89,1.17,.64,.21,.33,main);seat(b,.78,-.25);for(let u of [-1,1]){let f=[u*.65,.7,.73],r=[u*.65,.69,-1.0],topF=[u*.58,1.82,.38],topR=[u*.58,1.82,-.79];b.rod(f,topF,.071,.071,main);b.rod(r,topR,.071,.071,main);b.rod(topF,topR,.071,.071,main);b.rod(f,r,.065,.065,main);}
 b.rod([-.58,1.82,.38],[.58,1.82,.38],.076,.076,main);b.rod([-.58,1.82,-.79],[.58,1.82,-.79],.076,.076,main);for(let i=-1;i<=1;i++)b.ellipsoid(i*.35,1.94,.32,.14,.13,.15,'#fff3ad',9,6);}
 if(id===3){b.ellipsoid(0,.58,0,1.05,.30,1.35,main,24,10);b.ellipsoid(0,.76,0,.82,.18,.97,accent,20,7);b.ellipsoid(0,.25,0,.80,.20,.89,dark);for(let i=0;i<8;i++){let a=i/8*TAU;b.ellipsoid(Math.sin(a)*.88,.65,Math.cos(a)*1.12,.12,.09,.12,'#ffed95',9,5);}seat(b,.78,-.22);}
 if(id===4){b.box(0,.59,0,1.52,.36,2.68,dark);b.box(0,.96,.68,1.45,.53,1.26,main);b.box(0,.88,1.38,1.67,.28,.22,metal);for(let s of [-1,1]){b.box(s*.55,1.02,1.34,.32,.23,.10,'#ffee9b');b.box(s*.75,.94,-.20,.16,.50,1.12,main);}b.box(0,1.03,-1.04,1.46,.34,.65,main);seat(b,1.04,-.32);b.rod([-.67,1,-.87],[-.67,2.04,-.87],.085,.085,main);b.rod([.67,1,-.87],[.67,2.04,-.87],.085,.085,main);b.rod([-.67,2.04,-.87],[.67,2.04,-.87],.085,.085,main);for(let i=-1;i<=1;i++)b.ellipsoid(i*.36,2.15,-.85,.15,.13,.13,'#fff0ae',8,5);}
 if(id===5){b.ellipsoid(0,.57,.22,.78,.32,1.47,main,18,8);b.ellipsoid(0,.59,1.03,.38,.20,.57,accent);for(let u of [-1,1]){b.ellipsoid(u*.67,.50,.17,.27,.22,1.21,main);b.tri([u*.72,.61,-.60],[u*.90,1.24,-1.09],[u*.64,.57,-1.40],accent);}b.rod([0,1.0,-.86],[0,1.0,-1.33],.40,.40,metal,18);b.rod([0,1.0,-1.34],[0,1.0,-1.39],.28,.28,'#267da1',18);seat(b,.68,-.18);}
 // Six distinct drivers, all sculpted geometry (not billboard images).
 let ty=id===4?1.24:id===2?.93:.84,hy=ty+.83,zz=-.27,skin=[main,'#a0e7df','#ffd05f','#be87ec','#a4b285','#78d9f7'][id];
 b.ellipsoid(0,ty+.35,zz,.36+(id===4?.14:0),.43,.28,main,13,7);
 b.ellipsoid(0,ty+.32,zz+.18,.27,.28,.13,accent,11,6);
 for(let u of [-1,1]){b.rod([u*.29,ty+.40,zz],[u*.39,ty+.19,zz+.37],.10,.10,skin,8);b.rod([u*.39,ty+.19,zz+.37],[u*.22,ty+.27,zz+.55],.10,.085,skin,8);b.ellipsoid(u*.22,ty+.27,zz+.55,.10,.10,.10,'#e9e3d8',9,5);}
 b.rod([-.24,ty+.29,zz+.57],[.24,ty+.29,zz+.57],.06,.06,dark,10);
 head(b,0,hy,zz,.35+(id===4?.05:0),skin,id);
 if(id===0){for(let u of [-1,1]){let a=[u*.18,ty+.45,zz-.18],tip=[u*.83,ty+.71,zz-.56],low=[u*.51,ty+.05,zz-.65],mid=[u*.43,ty+.37,zz-.50];b.tri(a,tip,mid,'#e54832');b.tri(mid,tip,low,'#ffb14c');b.tri(a,mid,low,'#ffce63');b.rod(a,tip,.047,.024,'#d9422c',8);b.rod(tip,mid,.026,.025,'#d9422c',7);b.rod(mid,low,.027,.015,'#d9422c',7);}for(let j=0;j<5;j++)b.rod([0,hy+.27-j*.15,zz-.27],[0,hy+.47-j*.16,zz-.49],.115,.008,'#e74731',8);b.rod([0,ty+.12,zz-.18],[.10,ty+.08,zz-.65],.17,.10,main,12);b.rod([.10,ty+.08,zz-.65],[.23,ty+.26,zz-.91],.10,.017,main,12);}
 // Rear marker and individual paint detail.
 for(let u of [-1,1])b.box(u*.42,.62,-1.33,.22,.115,.045,'#f66c56');
 return b.mesh(gl);
}
function shader(gl,type,source){let s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
export class Renderer{
 constructor(canvas){
 this.canvas=canvas;const gl=canvas.getContext('webgl',{antialias:true,alpha:false,powerPreference:'high-performance'})||canvas.getContext('experimental-webgl');if(!gl)throw Error('浏览器暂不支持 WebGL 3D 渲染，请使用支持 WebGL 的浏览器。');this.gl=gl;
 const vs=shader(gl,gl.VERTEX_SHADER,`attribute vec3 aPos;attribute vec3 aNormal;attribute vec3 aColor;uniform mat4 uVP;uniform mat4 uModel;uniform vec3 uEye;varying vec3 vColor;varying vec3 vWorld;varying vec3 vNormal;varying float vDist;void main(){vec4 wp=uModel*vec4(aPos,1.);vNormal=normalize(mat3(uModel)*aNormal);vColor=aColor;vWorld=wp.xyz;vDist=distance(wp.xyz,uEye);gl_Position=uVP*wp;}`);
 const fs=shader(gl,gl.FRAGMENT_SHADER,`precision highp float;uniform vec3 uEye;uniform float uTime;uniform float uKind;varying vec3 vColor;varying vec3 vWorld;varying vec3 vNormal;varying float vDist;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}void main(){vec3 n=normalize(vNormal),sun=normalize(vec3(-.45,.82,.36)),v=normalize(uEye-vWorld),h=normalize(sun+v);float l=max(dot(n,sun),0.);float hemi=.54+.21*n.y;vec3 base=vColor;float spec=pow(max(dot(n,h),0.),uKind==1.?28.:12.);float noise=(hash(floor(vWorld.xz*21.))-.5)*.027;bool water=uKind==0.&&vWorld.y<.7&&base.b>base.r*1.45&&base.g>base.r*1.35;bool cascade=uKind==0.&&base.b>.75&&base.g>.63&&base.r<.6&&abs(n.y)<.65;bool asphalt=uKind==0.&&abs(base.r-base.b)<.16&&base.r>.19&&base.r<.57&&base.g<.60&&n.y>.75&&vWorld.y>1.;if(water){float w=sin(vWorld.x*1.4+vWorld.z*.57+uTime*1.7)*sin(vWorld.z*1.2-vWorld.x*.37-uTime*1.3);base=mix(base,vec3(.63,.96,1.),pow(max(w,0.),7.)*.43);spec*=1.7;}if(cascade){float f=sin(vWorld.y*2.6+uTime*9.+vWorld.x*1.55);base=mix(base,vec3(.88,1.,1.),pow(max(f,0.),3.)*.45);}if(asphalt)base+=noise;vec3 color=base*(hemi+.60*l)+vec3(.36,.43,.48)*max(0.,-n.y)*.06+vec3(1.,.91,.73)*spec*(uKind==1.?.31:.11);if(uKind==2.)color=base;float fog=smoothstep(75.,280.,vDist);color=mix(color,vec3(.54,.79,.94),fog*.88);gl_FragColor=vec4(clamp(color,0.,1.),uKind==3.?0.21:1.);}`);
 let pg=gl.createProgram();gl.attachShader(pg,vs);gl.attachShader(pg,fs);gl.linkProgram(pg);if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pg));gl.useProgram(pg);this.pg=pg;
 this.a=['aPos','aNormal','aColor'].map(n=>gl.getAttribLocation(pg,n));this.u={};for(const n of ['uVP','uModel','uEye','uTime','uKind'])this.u[n]=gl.getUniformLocation(pg,n);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(.26,.65,.94,1);
 this.world=environment(gl);this.cars=RACERS.map((_,i)=>makeCar(gl,i));
 let shadow=new Builder();shadow.disc(0,.005,0,1.11,1.48,'#424f60',20);this.shadow=shadow.mesh(gl);
 let boost=new Builder();for(let u of [-1,1]){boost.rod([u*.40,.49,-1.48],[u*.40,.39,-3.0],.20,.008,'#f67d29',14);boost.rod([u*.40,.49,-1.50],[u*.40,.42,-2.72],.12,.006,'#fff3a5',12);boost.rod([u*.40,.46,-2.75],[u*.40,.35,-3.57],.075,.002,'#6dddfb',10);}this.boost=boost.mesh(gl);
 let smoke=new Builder(.8);smoke.ellipsoid(0,0,0,.31,.20,.57,'#dbf4ff',11,7);this.smoke=smoke.mesh(gl);this.eye=null;this.target=null;this.identity=model();
 }
 resize(){let c=this.canvas,dpr=Math.min(1.35,window.devicePixelRatio||1,Math.sqrt(580000/Math.max(1,c.clientWidth*c.clientHeight))),w=Math.max(1,Math.round(c.clientWidth*dpr)),h=Math.max(1,Math.round(c.clientHeight*dpr));if(c.width!==w||c.height!==h){c.width=w;c.height=h;}return w/h;}
 draw(mesh,m,kind=0){const g=this.gl;g.uniform1f(this.u.uKind,kind);g.bindBuffer(g.ARRAY_BUFFER,mesh.b);for(let i=0;i<3;i++){g.enableVertexAttribArray(this.a[i]);g.vertexAttribPointer(this.a[i],3,g.FLOAT,false,36,i*12);}g.uniformMatrix4fv(this.u.uModel,false,m);g.drawArrays(g.TRIANGLES,0,mesh.count);}
 render(race,selected,home,time,dt){
  const tr=TRACK,gl=this.gl,aspect=this.resize();gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  let player=home?{s:tr.length*.095,lat:.15,steer:0,id:selected,boost:0,vel:0}:race.player,p=tr.at(player.s,player.lat),e,t;
  if(home){const yaw=Math.atan2(p.dx,p.dz)+.95+Math.sin(time*.40)*.22;const dx=Math.sin(yaw),dz=Math.cos(yaw);e=[p.x+dx*8.1,p.y+3.3,p.z+dz*8.1];t=[p.x,p.y+1.0,p.z];this.eye=e;this.target=t;}
  else {let look=tr.at(player.s+11.0,player.lat*.30),behind=tr.at(player.s-7.8,player.lat*.82);e=[behind.x,behind.y+4.40+(player.boost>0?.25:0),behind.z];t=[look.x,look.y+1.65,look.z];if(!this.eye||dt<=0||Math.hypot(this.eye[0]-e[0],this.eye[2]-e[2])>25){this.eye=e;this.target=t;}else{let f=1-Math.exp(-dt*11);this.eye=this.eye.map((v,i)=>v+(e[i]-v)*f);this.target=this.target.map((v,i)=>v+(t[i]-v)*f);}e=this.eye;t=this.target;}
  const vp=mat4mul(perspective((home?48:(player.boost>0?69:63))*PI/180,aspect,.12,360),view(e,t));gl.uniformMatrix4fv(this.u.uVP,false,vp);gl.uniform3fv(this.u.uEye,e);gl.uniform1f(this.u.uTime,time);
  let planes=frustum(vp);for(const chunk of this.world.chunks)if(sphereVisible(planes,chunk.center,chunk.radius))this.draw(chunk,this.identity);
  const cars=home?[player]:race.cars;
  for(const c of cars){let q=tr.at(c.s,c.lat),angle=Math.atan2(q.dx,q.dz)+(c.drift?c.steer*.31:c.steer*.10);let m=model(q.x,q.y+.17,q.z,angle,Math.atan(q.grade||0));this.draw(this.shadow,model(q.x,q.y+.18,q.z,angle,Math.atan(q.grade||0)));this.draw(this.cars[c.id],m,1);if(c.boost>0)this.draw(this.boost,m,2);if(c.drift||c.boost>0){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);for(let k=1;k<=4;k++){let r=tr.at(c.s-1.3-k*.55,c.lat+Math.sin(time*4+k)*.24);this.draw(this.smoke,model(r.x,r.y+.26+k*.045,r.z,angle),3);}gl.depthMask(true);gl.disable(gl.BLEND);}}
 }
}
