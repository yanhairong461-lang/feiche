// Optional first 100 m. All placement uses world metres or read-only course samples.
import * as T from 'three';
import {TRACK} from './course.js';

const tileShader=`
 uniform sampler2D capeColor;
 uniform sampler2D capeDetail;
 uniform float capeMix;
 vec2 tileAt(vec2 coord,float ix){
   vec2 cell=vec2(mod(ix,3.),floor(ix/3.));
   return (cell+.008+.984*fract(coord))/vec2(3.,2.);
 }
 vec4 sampleTile(sampler2D atlas,vec2 coord,float ix){
   vec2 uv=coord/vec2(3.,2.);
   return textureGrad(atlas,tileAt(coord,ix),dFdx(uv),dFdy(uv));
 }
`;
const surf=`
 if(point.y<-.12 && capeMix>.0){
   vec2 q=point.xz;
   float mask=capeMix*(1.-smoothstep(15.,36.,abs(q.y-61.)))*smoothstep(-16.,8.,q.x)*(1.-smoothstep(99.,132.,q.x));
   vec2 waveA=sampleTile(capeDetail,q*vec2(.033,.063)+vec2(clock*.023,-clock*.011),5.).rg-.5;
   vec2 waveB=sampleTile(capeDetail,q.yx*.058-clock*.022,5.).rg-.5;
   vec2 ripple=waveA+.52*waveB;
   vec3 viewRay=normalize(point-cameraPosition);
   vec3 ray=reflect(viewRay,normalize(vec3(.44*ripple.x,1.,.36*ripple.y)));
   float dropZone=length(vec2((q.x-68.)*.84,abs(q.y-56.3)-10.8));
   float beach=min(length((q-vec2(57.,79.))*vec2(.86,1.)) - 6.,length((q-vec2(49.,44.))*vec2(1.,1.35))-5.);
   float shelf=1.-smoothstep(0.,10.,beach+2.*ripple.x);
   float white=1.-smoothstep(.1,.71,abs(beach-.7-.32*sin(clock*2.5+q.y)-1.6*ripple.x));
   float eddy=1.-smoothstep(1.,5.8,dropZone+ripple.y*3.);
   float pattern=sin(dropZone*6.-clock*5.+5.*ripple.x);
   vec3 sea=mix(vec3(.006,.28,.56),vec3(.027,.8,.66),clamp(shelf+.19*ripple.y+.31*eddy,0.,1.));
   sea=mix(sea,textureCube(lagoon,ray).rgb,.1+.26*pow(1.-abs(viewRay.y),4.));
   sea+=smoothstep(.23,.4,ripple.x+.4*ripple.y)*vec3(.42,.68,.78);
   sea=mix(sea,vec3(.81,.97,1.),clamp(white*.83+eddy*(.78+.22*pattern),0.,1.));
   diffuseColor.rgb=mix(diffuseColor.rgb,sea,mask);
 }`;

// Attach the same physical surface channels to existing map materials and
// instanced modules. The normal basis is reconstructed from screen derivatives.
export function finish(mat,kind,pack,local=false,region=null,fx=null){
 const prev=mat.onBeforeCompile,tag=mat.customProgramCacheKey();
 mat.customProgramCacheKey=()=>tag+'-cape-'+kind+local;
 mat.onBeforeCompile=(s,r)=>{
   prev.call(mat,s,r);
   Object.assign(s.uniforms,pack);
   let code='';
   if(!local&&!s.fragmentShader.includes('varying vec3 point;')){
     s.vertexShader='varying vec3 point;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npoint=position;');
     code='varying vec3 point;\n';
   }
   if(local){
     s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>',`
       #include <dithering_fragment>
       if(capeMix<1. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>capeMix)discard;
     `);
     s.vertexShader='varying vec2 capeUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncapeUV=uv;');
     if(kind===2)s.vertexShader=s.vertexShader.replace('capeUV=uv;',`
       capeUV=uv;
       #ifdef USE_INSTANCING
         capeUV*=min(6.,length(instanceMatrix[0].xyz));
       #endif
     `);
     code='varying vec2 capeUV;\n';
   }
   // Compress only overbright landscape highlights. Preserve the original
   // car, sky, lobby and road exposure and the project's linear-light workflow.
   if(local)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 bright=max(outgoingLight-vec3(.70),vec3(0.));
      outgoingLight+=bright/(1.+bright*3.2)-bright;
      #include <opaque_fragment>
   `);
   s.fragmentShader=tileShader+code+s.fragmentShader;
   if(kind==='sea'){
     s.fragmentShader=s.fragmentShader.replace('#include <alphamap_fragment>',surf+'\n#include <alphamap_fragment>');
     return;
   }
   const uv=local?'capeUV*'+[.33,.36,.16,.38,.73][kind]:
     ['point.xz*.39','vec2((point.x+point.z)*.31,point.y*.84)',
      'vec2(point.x*.09+point.z*.12,point.y*.126)','vec2((point.x+point.z)*.27,point.y*.35)','vec2(point.x+point.z,point.y)'][kind];
   const scope=local?'1.':region||`capeMix*smoothstep(-4.,5.,point.x)*(1.-smoothstep(92.,100.,point.x))
      *smoothstep(32.,43.,point.z)*(1.-smoothstep(77.,90.,point.z))*(1.-smoothstep(21.,25.,point.y))`;
   s.fragmentShader=s.fragmentShader.replace('#include <alphamap_fragment>',`
      #include <alphamap_fragment>
      float zone=${scope};
      vec2 tiled=${uv};
      vec3 nr=vec3(.5);
      ${region?'if(capeMix>0.){':''}
      vec4 pigment=sampleTile(capeColor,tiled,${kind}.);
      nr=sampleTile(capeDetail,tiled,${kind}.).rgb;
      float macroTone=sin(tiled.x*2.02+tiled.y*.62)*sin(tiled.y*2.1-tiled.x*.23);
      ${kind===0?'macroTone*=.39;':''}
      diffuseColor.rgb*=mix(vec3(1.),pigment.rgb*(1.42+.075*macroTone)*pigment.a,zone*${region&&kind===0?'.36':'1.'});
      ${region&&kind===0?`
        float band=abs(roadLane.x);
        ${fx?.proceduralNoise?'diffuseColor.rgb*=1.+zone*.072*(noise2(point.xz*.78)-.5);':''}
        ${fx?.ambientOcclusion?'diffuseColor.rgb*=1.-zone*.16*smoothstep(5.44,6.15,band);':''}
        float shoulder=1.-smoothstep(.0,1.84,abs(band-5.78));
        float seam=1.-smoothstep(.0,.016,abs(fract((point.z+point.x*.14)*.098)-.5));
        diffuseColor.rgb*=1.-zone*(.14*shoulder+.054*seam*closeRoad);
        if(band<4.78)diffuseColor.rgb*=mix(vec3(1.),vec3(1.16,1.07,1.035),zone);
      `:''}
      ${region?'}':''}
   `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      ${fx?.roughnessMaps===false?'':'roughnessFactor=mix(roughnessFactor,nr.b,zone);'}
   `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 dxCape=dFdx(-vViewPosition),dyCape=dFdy(-vViewPosition);
      vec2 du=dFdx(tiled),dv=dFdy(tiled);
      vec3 U=cross(dyCape,normal)*du.x+cross(normal,dxCape)*dv.x;
      vec3 V=cross(dyCape,normal)*du.y+cross(normal,dxCape)*dv.y;
      float scaleCape=inversesqrt(max(1.e-12,max(dot(U,U),dot(V,V))));
      normal=normalize(normal+((nr.r-.5)*U+(nr.g-.5)*V)*scaleCape*zone*${fx?.normalMaps===false?'0.':kind===0?'.47':'1.08'});
   `);
 };
}

// Curved overlapping spill sheets. UV.y follows flight time, not world height.
// Fine edge streams separate below the lip; open space remains over the road.
function water(root,clock,low,fade){
 const pos=[],uv=[],indices=[],opacity=[];
 function curtain(x,z,h,width,throwX,outer,seed){
   const a=pos.length/3,n=low?12:22,m=low?9:17;
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
     const t=j/m,u=i/n,phase=8*u+seed;
     const f=t*t;
     const edge=Math.sin(phase*2.35)+.57*Math.sin(phase*5.3);
     pos.push(x-throwX*t-outer*(.16+.27*t+.12*edge)-.12*Math.sin(phase+5*t),
       h*(1-f)-.16*t+.05*edge,z+width*(u-.5)*(1+.22*f)+.13*f*edge);
     uv.push(u+seed,t);
     opacity.push((outer?.58:.98)*Math.min(1,Math.sin(Math.PI*u)*6));
     if(i&&j){
       const b=a+j*(n+1)+i;
       indices.push(b-n-2,b-1,b,b,b-n-1,b-n-2);
     }
   }
 }
 for(const z of [45.5,67.1])curtain(72.48,z,19.5,5.36,3.95,1,z);
 for(const [z,h,w,x] of [[36,18.06,4.7,162.4],[47,15.4,3.8,162.4],[66,19.2,4.7,162.5]]){
   curtain(x,z,h,w,6.7,0,z);
   if(!low)curtain(x,z,h,w*1.08,6.7,1,z+.27);
 }
 const g=new T.BufferGeometry();
 for(const [key,values,size] of [['position',pos,3],['uv',uv,2],['density',opacity,1]])g.setAttribute(key,new T.Float32BufferAttribute(values,size));
 g.setIndex(indices);
 const mat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
 uniforms:{tick:clock,opacity:fade},
 vertexShader:`uniform float tick;
 attribute float density;
 varying float alpha;varying vec2 st;varying float dist;
 void main(){
   vec3 p=position;
   p.x-=uv.y*.145*sin(uv.x*78.+uv.y*19.-tick*6.);
   st=uv;alpha=density;dist=length(cameraPosition-p);
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 fragmentShader:`uniform float tick;uniform float opacity;varying float alpha;varying vec2 st;varying float dist;
 void main(){
   float t=st.y-tick*.53;
   float u=st.x+.008*sin(15.*t+21.*st.x);
   float r=.34*sin(49.*u+13.*t)+.23*sin(97.*u-9.*t)+.22*sin(u*237.+39.*t)+.12*sin(433.*u+76.*t);
   float froth=smoothstep(.78,1.,st.y+r*.06);
   vec3 c=mix(vec3(.018,.43,.79),vec3(.91,1.,1.),smoothstep(-.51,.43,r+froth));
   c=mix(c,vec3(.37,.7,.94),smoothstep(55.,225.,dist)*.72);
   gl_FragColor=vec4(c,alpha*opacity*clamp(.85+r+froth,.12,1.));
   #include <colorspace_fragment>
 }`});
 root.add(new T.Mesh(g,mat));
}

export async function coastKit(load,low){
 const loader=new T.TextureLoader();
 const [lib,color,detail]=await Promise.all([load('coast3/'+(low?'low':'near')),
   loader.loadAsync('./assets/coast3/color_ao.webp'),loader.loadAsync('./assets/coast3/normal_rough.webp')]);
 color.colorSpace=T.SRGBColorSpace;
 const pack={capeColor:{value:color},capeDetail:{value:detail},capeMix:{value:1}};
 const mapping={Ocean_and_foam:'sea',Road_Surface_and_Markings:0,Timber_Rails_and_Bunting:1,
   coral_limestone:2,Clifftop_Coastal_Road_Support:2,terrace_viaduct:3,sunset_palace:3};
 return {
   adapt(node){
     const k=mapping[node.name];
     if(k!==undefined&&(!low||k===0||k==='sea'||k===1))finish(node.material,k,pack);
   },
   install(scene,clock){
     const root=new T.Group(),hub=new T.Object3D(),batches=new Map(),fans=[];
     const geo=name=>lib.getObjectByName(name).geometry;
     const materials=[0,1,2,3,4].map(i=>{
       const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.76,envMapIntensity:.18});
       finish(mat,i,pack,true);
       return mat;
     });
     function put(name,k,x,y,z,w,h=w,d=w,spin=0){
       const key=name+':'+(x>151?'horizon':Math.floor(x/38));
       if(!batches.has(key))batches.set(key,{name,k,items:[]});
       hub.position.set(x,y,z);hub.scale.set(w,h,d);hub.rotation.y=spin;hub.updateMatrix();
       batches.get(key).items.push(hub.matrix.clone());
     }
     function mill(x,y,z,size){
       put('lantern',3,x,y,z,size);
       const m=new T.Mesh(geo('pinwheel'),materials[3]);
       m.position.set(x-1.5*size,y+5.86*size,z);m.scale.setScalar(size);
       root.add(m);fans.push(m);
     }
     put('headland',2,0,0,0,1);
     for(const [z,h] of [[36,18],[47,15.34],[66,19.14]]){
       put('reef',2,166,-.6,z,4.9,h+.6,5.63,.04);
       put('canopy',4,163,h-.36,z+3,1.21,.93,.86);
     }
     put('arcade',3,0,0,0,1);
     for(const row of [[194,26.6,41,1.04],[190,26,36,.59],[192,26,47,.67],[181,14.45,29,.62],[182,17.4,66,.68]])put('pavilion',3,...row);
     mill(179,14.7,34,1.24);mill(178,17.5,62,.97);mill(192,20.3,54,.78);
     // Littoral outcrops and the two abutments outside the clear driving envelope.
     for(const [x,z,h,r,d] of [[57,79,6.1,6,5],[49,44,5.9,5,5],[66,80,2,3,3],[53,72,1.4,2,1.64],
        [76,72,14,4.15,4.5],[77,40,17.4,5,5],[76,45,13.9,4.6,3],[76,67,13.4,4,3],
        [83,41,9.2,4.2,3],[107,38,11.5,5,4],[32,84,5.9,5,5]]){
       put('reef',2,x,-.84,z,r,h+.84,d,x*.22);
     }
     mill(49,5.7,44,.9);mill(76,13.7,72,1.03);
     put('pavilion',3,57,5.86,79,.83);
     put('pavilion',3,32,5.65,84,.68);
     put('pavilion',3,108,11.25,38,.93);
     const rand=t=>T.MathUtils.euclideanModulo(Math.sin(71.39*t+1.85)*3911,1);
     for(let j=0;j<(low?19:33);j++){
       const a=j*2.4,r=rand(j+11);
       const top=j%2===0;
       const x=top?194+8.6*Math.sin(a):195+13*Math.sin(a);
       const z=top?41+8.8*Math.cos(a):44+13*Math.cos(a);
       put('canopy',4,x,top?26.46:20.42,z,.79+.58*r,.74+r,1,a);
     }
     for(let j=0;j<25;j+=low?2:1){
       const z=48.25+j*.66,h=10.48+3.58*Math.sqrt(1-((z-56.3)/10.81)**2);
       put('canopy',4,71.55,h+.28,z,.79,1+rand(j)*.78,.71,j*2.4);
     }
     for(let j=0;j<16;j++){
       const z=48.2+j*1.073,h=10.48+3.58*Math.sqrt(1-((z-56.3)/10.81)**2);
       const size=.65+rand(j)*.75;
       put('vine',4,71.78,h+.5,z,size,.91+rand(j+91)*.71,.91);
     }
     for(const [x,y,z,k,a] of [[59,5.93,77,1.47,2.4],[54,5.89,79,1,1.4],[50,5.6,45,1.11,.1],
         [80,8.8,41,1.31,.95],[77,13.1,69,.99,2],[31,5.7,85,1.13,.7],[106,11.1,37,1.3,2.4],
         [35,2.95,59.5,.94,2.1],[21,2.69,76,1.08,-1.7],[97,7.1,47.55,1.03,1.1]])put('sabre_palm',4,x,y,z,k,k,k,a);
     if(!low)for(let j=0;j<32;j++)for(const sign of [-1,1]){
       const p=TRACK.at(j*6*TRACK.ds,sign*6.22);
       put('lash',1,p.x,p.y+.96,p.z,1,1,1,Math.atan2(p.dx,p.dz));
     }
     for(let j=0;j<32;j++){
       if(low&&j%4===2)continue;
       const s=1+j*3.05+rand(j)*2.5,sign=j%2?1:-1;
       if(s>51&&s<81&&j%3!==0)continue;
       const p=TRACK.at(s,sign*(6.76+.38*rand(j+32)));
       const size=.78+.69*rand(j-51);
       put('hibiscus_'+(j%3),4,p.x,p.y+.084,p.z,size,size,size,j*2.4);
     }
     const plants=[];
     for(const {name,k,items} of batches.values()){
       const obj=new T.InstancedMesh(geo(name),materials[k],items.length);
       items.forEach((a,i)=>obj.setMatrixAt(i,a));
       obj.name='cape_'+name;
       obj.computeBoundingSphere();
       obj.receiveShadow=true;
       obj.castShadow=!low&&obj.boundingSphere.center.x<120;
       if((k===4||k===1)&&obj.boundingSphere.center.x<151)plants.push(obj);
       root.add(obj);
     }
     water(root,clock,low,pack.capeMix);
     scene.add(root);
     return (camera,s,home)=>{
       const station=T.MathUtils.euclideanModulo(s+100,TRACK.length)-100;
       const weight=home?0:T.MathUtils.smoothstep(station,-32,0)*(1-T.MathUtils.smoothstep(station,100,132));
       // Screen-door transition in approach buffers keeps opaque depth writes.
       root.visible=weight>0;
       if(!root.visible){pack.capeMix.value=0;return}
       pack.capeMix.value=weight;
       for(const m of fans)m.rotation.x=clock.value*.68+m.position.x;
       for(const plant of plants)plant.visible=plant.boundingSphere.distanceToPoint(camera.position)<(low?46:76);
     };
   }
 };
}
