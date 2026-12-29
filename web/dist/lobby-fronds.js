import * as T from 'three';
// Foreground banks. Coordinates are projected at the near edge of the overlook.
export function fronds(camera){
 const points=[],colors=[],idx=[],weights=[];
 const {sin,cos,PI}=Math;
 let seed=520;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 function blade(x,y,z,angle,length,width,curve,base,tip,petal=false){
   const start=points.length/3,root=new T.Color(base),light=new T.Color(tip);
   const n=petal?9:12;
   for(let j=0;j<=n;j++){
     const t=j/n,h=petal?sin(PI*t**1.7)**.46:sin(PI*t**1.16)**.81;
     for(let k=0;k<=4;k++){
       const v=(k-2)/2,r=width*h*v;
       const a=angle+curve*t;
       const w=length*t;
       const sway=petal?.00015:.0006;
       points.push(x+sin(a)*w+cos(a)*r,y+cos(a)*w-sin(a)*r,
        z+.027*t+width*(.33*sin(t*PI)-.27*v*v));
       const color=root.clone().lerp(light,t*t*.8+.14*t).multiplyScalar(.54+.46*(1-v*v)+.22*Math.sin(t*PI)+(k===2?.22:0));
       colors.push(color.r,color.g,color.b);
       weights.push(t*sway);
       const i=start+j*5+k;
       if(k&&j)idx.push(i-6,i-5,i,i-6,i,i-1);
     }
   }
 }
 for(const dir of [-1,1]){
   for(let i=0;i<16;i++){
     const a=dir*(.16+1.35*rand());
     blade(-dir*.297,-.543+rand()*.133,-1.14+i*.004,a,.144+.101*rand(),.018+.017*rand(),-dir*.49,
       0x07311e,[0x8ab630,0x528817,0x91be33,0x3a820f][i%4]);
   }
   for(let j=0;j<14;j++){
     const a=dir*(.17+.94*j/13);
     blade(-.294*dir,.52-(dir===1?0:.012),-1.16+.005*j,PI-a,.076+.055*rand(),.013+rand()*.006,
       dir*.27,0x143518,0x8bbd18);
   }
 }
 function bloom(x,y,r,base,tip){
   for(let j=0;j<6;j++)blade(x,y,-1.025+.001*j,j*PI/3,r,r*.49,.25,base,tip,true);
   for(let j=0;j<6;j++)blade(x,y,-.977,j*PI/3,r*.23,r*.08,.08,0xffad00,0xffec51,true);
 }
 bloom(-.24,-.355,.058,0xe20e22,0xff4452);
 bloom(.211,-.391,.035,0xff2476,0xffb5e2);
 bloom(.26,-.352,.045,0xfa3553,0xffacc7);
 bloom(.173,-.44,.023,0xff8b00,0xfff5b8);
 const geo=new T.BufferGeometry();
 for(const [attr,array,n] of [['position',points,3],['color',colors,3],['sway',weights,1]])geo.setAttribute(attr,new T.Float32BufferAttribute(array,n));
 geo.setIndex(idx);
 const time={value:0};
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false});
 mat.onBeforeCompile=shader=>{
   shader.uniforms.breeze=time;
   shader.vertexShader='attribute float sway; uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\n transformed.x+=sway*4.*sin(1.72*breeze+position.y*19.+position.x*7.);');
 };
 const fringe=new T.Mesh(geo,mat);fringe.frustumCulled=false;camera.add(fringe);
 return (t,a)=>{
   time.value=t;
   const y=Math.tan(camera.fov*PI/360)/.4663;
   fringe.scale.set(y*camera.aspect/.5625,y,1);
   fringe.position.x=.019*a;
 };
}
