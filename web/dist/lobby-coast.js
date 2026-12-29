import * as T from 'three';
const {sin,cos,PI,abs}=Math,tau=PI*2;
const clock={value:0};
const noise=`
 float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float n(vec2 p){vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float fb(vec2 p){return .58*n(p)+.27*n(p*2.14)+.11*n(p*4.37)+.04*n(p*9.1);}
`;
function painted(fragment,move=''){
 return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{time:clock},
 vertexShader:`uniform float time;varying vec3 pt;varying vec2 coord;void main(){
 vec3 pos=position;coord=uv;${move}pt=(modelMatrix*vec4(pos,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
 fragmentShader:`uniform float time; varying vec3 pt;varying vec2 coord;
 ${noise}void main(){vec3 color;${fragment}
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
 }`});
}
function mesh(group,geo,mat,x=0,y=0,z=0){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);group.add(m);return m;
}
const sky=`
 vec3 d=normalize(pt-cameraPosition);
 float light=smoothstep(-.064,.17,d.y);
 color=mix(vec3(.24,.74,1.),vec3(.002,.085,.67),light);
 vec2 uv=d.xy/max(.4,-d.z)*vec2(12.,18.)-vec2(time*.019,0.);
 float clouds=fb(uv+fb(uv*2.1)*.74)+.15*n(uv*6.);
 float puff=smoothstep(.59,.76,clouds)*smoothstep(0.,.04,d.y)*(1.-smoothstep(.086,.18,d.y));
 color=mix(color,mix(vec3(.6,.79,.99),vec3(1.),smoothstep(.61,.79,clouds)),puff);
 vec2 ray=d.xy-vec2(-.162,.151);
 float r=length(ray);
 color+=vec3(1.,.76,.42)*(.003/(r+.001)+.58*exp(-58.*r)+.36*exp(-41.*r)*pow(abs(sin(11.*atan(ray.y,ray.x))),6.));`;
const water=`
 vec2 uv=pt.xz*vec2(1.32,4.4);
 float wave=fb(uv+time*vec2(.49,-1.2));
 float sparkle=smoothstep(.706,.824,wave)*.92;
 color=mix(vec3(.006,.24,.68),vec3(.006,.84,.81),wave+.17*sin(.25*pt.z));
 color+=sparkle+vec3(.15,.22,.28)*smoothstep(34.,88.,-pt.z);`;
const cascade=`
 vec2 v=coord*vec2(9.,2.)+vec2(0.,time*1.45);
 float h=fb(v)+.3*n(vec2(v.x*3.,v.y*2.));
 float lip=smoothstep(.73,1.,coord.y)+1.-smoothstep(0.,.23,coord.y);
 color=mix(vec3(.045,.42,.9),vec3(.88,1.,1.),smoothstep(.28,.99,h+.24*lip));
 color+=.18*smoothstep(.62,.8,h);color=mix(color,vec3(.88,.95,1.),.22*lip);`;

// Bake all stationary scenery into a small number of vertex-coloured draws.
function batch(){
 const pts=[],rgb=[],tint=new T.Color();
 function tri(a,b,c,h,v=1){
  pts.push(...a,...b,...c);
  tint.set(h).multiplyScalar(v);
  for(let i=0;i<3;i++)rgb.push(tint.r,tint.g,tint.b);
 }
 function quad(a,b,c,d,h,v){tri(a,b,c,h,v);tri(a,c,d,h,v)}
 function pole(a,b,r,R,h,k=7){
  const u=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
  const v=new T.Vector3(0,1,0);if(abs(u.y)>.86)v.set(1,0,0);
  v.cross(u).normalize();
  const w=v.clone().cross(u),vx=v.toArray(),wx=w.toArray();
  const ring=(p,r,t)=>p.map((q,j)=>q+r*(vx[j]*sin(t)+wx[j]*cos(t)));
  for(let j=0;j<k;j++){
    const t=tau*j/k,m=t+tau/k;
    const x=ring(b,R,t),y=ring(b,R,m);
    quad(ring(a,r,t),ring(a,r,m),y,x,h);
    if(R)tri(b,x,y,h,1.06);
  }
 }
 function finish(group,sway=0){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
   g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals();
   const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
   if(sway){
     m.customProgramCacheKey=()=>'palms'+sway;
     m.onBeforeCompile=sh=>{
       sh.uniforms.wind=clock;
       sh.vertexShader='uniform float wind;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       transformed.x+=${sway}*sin(1.44*wind+position.z+position.y)*(.55+.45*sin(position.x*2.));`);
     };
   }
   return mesh(group,g,m);
 }
 return {pole,tri,quad,finish};
}
export function coast(scene,cam,low,distant=scene){
 const landscape=new T.Group();distant.add(landscape);
 const skybox=mesh(distant,new T.SphereGeometry(166,28,14),painted(sky));
 const sea=mesh(landscape,new T.PlaneGeometry(196,142,66,45),painted(water,
  'pos.z+=.05*sin(pos.x*1.2+time)+.06*sin(pos.y*3.+time*.8);'),0,-1.6,-73);
 sea.rotation.x=-PI/2;
 const stone=batch(),leaves=batch(),rotors=[],spray=[],edge=batch(),front=new T.Group();scene.add(front);
 let seed=17;
 const random=()=>((seed=seed*16807%2147483647)-1)/2147483646;
 const choose=arr=>arr[Math.floor(random()*arr.length)];
 function flower(b,x,y,z,r,h){
   const pt=(u,v,d)=>[x+u*r,y+v*r,z+d*r];
   for(let j=0;j<5;j++){
     const a=j*tau/5;
     const pet=(t,w,d)=>pt(sin(t)*w,cos(t)*w,d);
     b.quad(pt(0,0,0),pet(a-.56,.68,.16),pet(a,1,.33),pet(a+.56,.7,.1),h,1+.18*cos(a));
   }
   b.pole(pt(0,0,0),pt(0,0,.34),r*.19,r*.17,0xffcd2e,6);
 }
 function palm(x,y,z,r){
   const axis=t=>[x+r*.16*sin(t*2.),y+r*t,z+r*.12*t];
   for(let j=0;j<6;j++)stone.pole(axis(j/6),axis((j+1)/6),r*(.068-j*.004),r*(.051-j*.004),j%2?0x975233:0xae6531);
   const c=axis(1);
   for(let j=0;j<10;j++){
    const a=j*2.4,h=choose([0x4aaf36,0x86c82e,0x298841,0x59b638]);
    const k=.25+random()*.28;
    const edge=(u,v)=>{
     const d=r*.109*v*sin(PI*u)**.62;
     return [c[0]+cos(a)*u*r*.73+sin(a)*d,c[1]+r*(k*sin(PI*u*.9)-.25*u*u-.072*abs(v)),c[2]+sin(a)*u*r*.73-cos(a)*d];
    };
    for(let i=0;i<6;i++)for(const v of [-1,1]){
      const t=i/6,e=t+.16666;
      leaves.quad(edge(t,0),edge(t+.02,v*.74),edge(e,v),edge(e,0),h,.7+.35*t+.18*v);
    }
   }
 }
 function island(x,z,r,height,depth){
   const n=63,rad=Array.from({length:n},()=>.89+.171*random());
   const pt=(i,y,k)=>{
     const a=tau*i/n;
     k+=.036*sin(y*7+a*21)+.035*cos(a*8+y*2.2);
     return [x+sin(a)*r*k*rad[i%n],y+.081*cos(a*7),z+cos(a)*depth*k*rad[i%n]];
   };
   for(let j=0;j<n;j++){
     const levels=[[-2.1,1.14],[-1.1,1.07],[height*.31,.99],[height*.42,1.02],[height*.72,.96],[height-.23,.947],[height,.971],[height+.09,.89]];
     const shade=choose([0x79697b,0x71617b,0x817383,0x665770,0x8c7975]);
     for(let k=1;k<levels.length;k++){
       const prev=levels[k-1],next=levels[k];
       stone.quad(pt(j,...prev),pt(j+1,...prev),pt(j+1,...next),pt(j,...next),k<6?shade:k===6?0x568e22:0x8bbc22,.43+.091*k);
     }
     stone.tri(pt(j,height+.09,.89),pt(j+1,height+.09,.89),[x,height+.13,z],0x76b531);
     const [u,v,w]=pt(j,height+.14,.88);
     if(j<10||j>30){
       for(let h=0;h<(low?2:4);h++){
        const a=random()*6.28;
        leaves.pole([u,v-.12,w],[u+.2*cos(a),v+random()*.25,w+.16*sin(a)],.136,.05,choose([0x52891d,0x9fc832,0x14734a]),4);
        if(h<2)flower(leaves,u+.16*cos(a),v+.17,w+.19,.07+.09*random(),choose([0xff526d,0xffbf24,0xfff1de,0xff79cf]));
       }
     }
   }
 }
 function falls(x,y,z,w,floor=-1.6){
   const g=new T.PlaneGeometry(w,y-floor,16,14);
   const a=g.attributes.position;
   for(let i=0;i<a.count;i++){
     const t=g.attributes.uv.getY(i);
     a.setZ(i,.29*(1-t)+.061*cos(24*a.getX(i))-.48*t**13);
   }
   mesh(landscape,g,painted(cascade,'pos.z+=.039*sin(time*4.+position.x*8.+coord.y*14.);'),x,(y+floor)/2,z);
   for(let i=0;i<30;i++)spray.push([x+(random()-.5)*w*1.45,floor,z+random()*.48,random()]);
 }
 island(-8.4,-25,6.87,2.47,4.6);island(-5.8,-19.5,6.4,.94,4.3);
 island(-5.4,-15,6.07,-.23,3.9);island(13.25,-34,7.22,3.39,5.6);
 island(5.1,-48,5.2,2.36,5.8);island(-7,-9,4.1,.17,1.95);
 falls(-2.19,2.62,-21.96,1.17,1.04);falls(-1.03,1.11,-15.74,1.43,-.2);
 falls(-.21,-.06,-11.93,1.44);falls(3.52,2.51,-41.68,1.46);falls(7.14,3.53,-30.38,1.18);
 for(const args of [[-6.5,2.54,-22,1.6],[-4.91,2.58,-24,1.47],[-3.6,1.05,-16.3,1.39],[-2.26,1.03,-18.25,.87],[-2.63,-.18,-12,.88],[8.3,3.51,-30,1.54],[6.4,3.48,-33,.73],[4.5,2.45,-45,1.1],[-4.42,.24,-9.21,1.83],[5.37,-1.4,-10.1,3.1]])palm(...args);
 // Volcanic skyline with warm ridges behind the coast.
 for(let i=0;i<50;i++){
    const k=i*tau/50;
    const v=(a,r,y)=>[10+cos(a)*r,y,-76+sin(a)*r];
    const b=k+tau/50,cap=10.96+.22*sin(k*5);
    const h=choose([0x385886,0x556890,0x556487,0x556e97]);
    stone.quad(v(k,28,-3),v(b,28,-3),v(b,7,6.1),v(k,7,6.1),h);
    stone.quad(v(k,7,6.1),v(b,7,6.1),v(b,1.21,cap),v(k,1.21,cap),i%5?0x97566c:0xff7625);
 }
 function tower(x,y,z,h,r){
   const p=(t,d=0)=>[x,y+t*h,z+d];
   stone.pole(p(0),p(1),r*1.07,r,0xffdeab,10);
   stone.pole(p(.91),p(1.035),r,r*1.17,0xffeee4,10);
   stone.pole(p(1.035),p(1.37),r*1.31,.036,0xf24323,10);
   stone.pole(p(1.36),p(1.53),.03,.022,0xffbf35);
   stone.tri(p(1.53),p(1.43),[x+r*.71,y+1.48*h,z],0xff3723);
   for(const k of [.37,.73])stone.pole(p(k,r),p(k+.123,r),r*.163,r*.15,0x513a52);
 }
 for(const [x,z,h,r] of [[6.85,-34,2.07,.49],[8.1,-35.4,3.24,.62],[9.3,-34.1,2.42,.52],[6.07,-35.8,1.53,.35],[10.37,-35,1.99,.46]])tower(x,3.44,z,h,r);
 stone.pole([8.05,3.35,-34.3],[8.05,4.77,-34.3],1.55,1.52,0xffd9b5,12);
 stone.pole([8.05,4.77,-34.3],[8.05,5.48,-34.3],1.64,.74,0xdb3525,12);
 for(let i=0;i<4;i++){
   const x=3.67+i*.93;
   stone.pole([x,-1.7,-32],[x,3.68,-32],.15,.107,0xf2d4bc);
   stone.pole([x,3.68,-32],[x+1,3.68,-32],.22,.22,0xffffcc);
   for(let j=0;j<8;j++){
     const p=t=>[x+.48+.48*cos(t*PI/8),2.17+1.43*sin(t*PI/8),-31.96];
     stone.pole(p(j),p(j+1),.103,.103,0xffe8cc,5);
     stone.quad(p(j),p(j+1),[p(j+1)[0],3.68,-32],[p(j)[0],3.68,-32],0xffdea2);
   }
 }
 // The cyan race arch sits behind the flower mills, clear of the playable course.
 for(let k=0;k<24;k++){
   const a=k*PI/24,b=(k+1)*PI/24;
   const arch=(t,r,z)=>[-3.11+r*cos(t),2.58+r*sin(t),z];
   stone.pole(arch(a,1.02,-25.4),arch(b,1.02,-25.4),.154,.154,0x11538a,6);
   stone.pole(arch(a,1,-25.24),arch(b,1,-25.24),.041,.041,k%3?0x16cafa:0xc9ffff,5);
 }
 function mill(x,y,z,r){
   for(const sign of [-1,1])stone.pole([x+sign*r*.25,y,z],[x,y+1.28*r,z],.074*r,.05*r,0x853516);
   for(const k of [.28,.63])stone.pole([x-.235*r*(1-k),y+k*r,z],[x+.235*r*(1-k),y+k*r,z],r*.063,r*.063,0xbb5723);
   const rotor=batch();
   for(let i=0;i<4;i++){
     const p=(t,w)=>{const a=tau*i/4+t*.55;const b=.165*w*sin(PI*t)**.58;
       return [sin(a)*t*.79+cos(a)*b,cos(a)*t*.79-sin(a)*b,.065*cos(PI*t)+w*.066]};
     for(let j=0;j<9;j++)for(const w of [-1,1]){
       const t=j/9,u=(j+1)/9;
       rotor.quad(p(t,0),p(t,w),p(u,w),p(u,0),i%2?0xff3969:0xffb128,w>0?1.2:.83);
     }
   }
   rotor.pole([0,0,-.1],[0,0,.18],.159,.097,0xffaa04,12);
   const m=rotor.finish(landscape);m.scale.setScalar(r);m.position.set(x,y+1.24*r,z+.16*r);rotors.push(m);
 }
 mill(-5.78,2.56,-21.58,1.65);mill(-4.18,2.53,-22.24,1.09);
 // Rail follows the deck edge. The darker timber caps and bright kerbs read at phone scale.
 for(let i=-22;i<=22;i++){
   const a=i*.57,b=a+.57;
   const p=(x,y)=>[x,y,-10.2+.071*x*x];
   edge.quad(p(a,.018),p(b,.018),p(b,.019).map((v,i)=>i===2?v+.45:v),p(a,.019).map((v,i)=>i===2?v+.45:v),i%2?0xde2530:0xfff5d1);
   if(i%2===0)edge.pole(p(a,0),p(a,.56),.069,.056,0xa27559);
   for(const y of [.18,.46])edge.pole(p(a,y),p(b,y),.046,.046,0xe0bc8c,5);
 }
 for(const sign of [-1,1])for(let i=0;i<42;i++){
    const x=sign*(3.33+random()*1.37),y=random()*.44,z=-7.4+random()*1.4;
    edge.pole([x,0,z],[x+random()*.26,y+.09,z],.12,.04,choose([0x418527,0x88b712,0x206132]),5);
    flower(edge,x,y+.14,z+.14,.086+random()*.09,choose([0xff474b,0xffa900,0xff70c9]));
 }
 // Crags and ledges above the water, made from uneven vertical columns.
 for(const [x,z,r,h] of [[-4,-16.2,2.35,1.01],[-2.6,-12.5,2.64,-.2],[8.8,-30.1,2.88,3.23],[1.8,-43,2.2,2.3]]){
   for(let i=0;i<36;i++){
     const u=x+(random()-.5)*2*r,v=z+random()*1.09,y=h-.09-random()*.76;
     const c=choose([0x73576d,0x856c77,0x514462,0x826975,0x574b66]);
     stone.pole([u-.26,-1.65,v],[u,y,v-.24],.21+random()*.49,.086+random()*.28,c,5);
     leaves.pole([u,y-.037,v-.24],[u,y+.085,v-.24],.246,.16,choose([0x94bd23,0x3c7a19,0x6d9a16]),6);
   }
 }
 const rock=stone.finish(landscape);
 rock.material.onBeforeCompile=sh=>{
   sh.vertexShader='varying vec3 cliffP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n cliffP=position;');
   sh.fragmentShader='varying vec3 cliffP;\n'+noise+sh.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 xy=vec2(cliffP.x+cliffP.z*.34,cliffP.y*.56);
     float rockGrain=fb(xy*11.3);
     float strata=fb(xy*vec2(4.,1.06)+rockGrain*.73);
     diffuseColor.rgb*=.68+rockGrain*.46+strata*.39;
   `);
 };
 leaves.finish(landscape,.028);
 const sprayGeo=new T.BufferGeometry();
 sprayGeo.setAttribute('position',new T.Float32BufferAttribute(spray.flatMap(a=>a.slice(0,3)),3));
 const drops=new T.Points(sprayGeo,new T.PointsMaterial({color:0xc5fbff,size:.49,opacity:.49,transparent:true,depthWrite:false}));
 drops.material.onBeforeCompile=sh=>{
   sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',
     'diffuseColor.a*=1.-smoothstep(.06,.49,length(gl_PointCoord-.5));\n#include <opaque_fragment>');
 };
 landscape.add(drops);
 const road=new T.MeshStandardMaterial({color:0x675f68,roughness:.69,metalness:.035});
 road.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec3 rp;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n rp=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader='varying vec3 rp;\n'+noise+sh.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=rp.xz*vec2(.87,1.51)+.005*fb(rp.xz*4.);p.x+=floor(p.y)*.5;
    vec2 q=abs(fract(p)-.5);
    float seam=smoothstep(.481,.5,max(q.x,q.y));
    float variation=fb(rp.xz*2.6)*.42+.11*n(floor(p))+.31*hash(floor(rp.xz*106.));
    diffuseColor.rgb*=vec3(.94,.98,1.)*(.58+variation-seam*.37);
    float shadow=fb(rp.xz*vec2(1.65,3.92)+vec2(.42*sin(rp.x*3.),0.));
    float shade=smoothstep(1.15,2.62,abs(rp.x+.26*rp.z));
    diffuseColor.rgb*=mix(vec3(1.,.98,.94),vec3(.44,.52,.72),shade*smoothstep(.32,.61,shadow));
    diffuseColor.rgb+=vec3(.121,.074,.052)*exp(-.68*pow(abs(rp.x+.72),2.))*smoothstep(-.9,2.1,rp.z);
    `);
 };
 const deck=mesh(front,new T.PlaneGeometry(31,24),road,0,0,1.79);
 deck.rotation.x=-PI/2;deck.receiveShadow=true;
 const sign=batch();
 sign.quad([2.68,.12,-8.33],[4.49,.12,-8.33],[4.49,.69,-8.33],[2.68,.69,-8.33],0x22182c);
 for(const x of [2.75,3.26,3.77]){
   for(const d of [-1,1])sign.quad([x,.4,-8.32],[x+.21,.4+d*.276,-8.32],[x+.428,.4+d*.276,-8.32],[x+.21,.4,-8.32],0xffb000);
 }
 sign.finish(front);edge.finish(front);

 return (t,angle)=>{
   skybox.position.copy(cam.position);clock.value=t;
   front.rotation.y=landscape.rotation.y=angle*.84;
   rotors.forEach((o,j)=>o.rotation.z=t*(.72+j*.35));
   const p=sprayGeo.attributes.position;
   spray.forEach(([x,y,z,k],i)=>{const f=(k+t*.84)%1;p.setXYZ(i,x+.22*sin(i+f*4),y+.58*sin(f*PI),z+f*.42)});
   p.needsUpdate=true;
 };
}
