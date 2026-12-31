import * as T from 'three'
// Lip centre, horizontal outflow, head and width. Tangents are in metres.
// Channels extend upstream across the turf edge rather than starting midair.
const falls=[
 [-50,106.95,-.12,-1,10.18,4.75],[-45,107.55,.12,-1,10.08,3.52],
 [-100,115,.62,-1,11,5.4],[-107,113,.24,-1,11,4.1],
 [19,113,-.35,-1,13,5.2],[25,113,-.18,-1,13,3.6],
 [-21.5,29,-.8,-.66,8.33,3.2],[-24,35,-1,-.14,8.29,1.88]
]
// Rasterise a local bathymetry map once. Distance to a reef or river mouth
// stays in world space when the chase camera moves.
export function shore(rocks){
 const n=512,buf=new Uint8Array(n*n*4)
 for(let i=0;i<buf.length;i+=4){buf[i]=buf[i+1]=255;buf[i+3]=255}
 function oval(x,z,w,d,channel){
   const u=(x+154)*2,v=(z+54)*2
   for(let j=Math.max(0,Math.floor(v-d*2-42));j<Math.min(n,v+d*2+42);j++)
   for(let i=Math.max(0,Math.floor(u-w*2-42));i<Math.min(n,u+w*2+42);i++){
     const r=(Math.sqrt(((i-u)/(w*2))**2+((j-v)/(d*2))**2)-1)*Math.min(w,d)
     const k=4*(j*n+i)+channel
     buf[k]=Math.min(buf[k],Math.max(0,Math.round((r+4)*10)))
   }
 }
 for(const [x,z,,w,d] of rocks)oval(x,z,w,d,0)
 for(const [x,z,nx,nz,h,w] of falls)oval(x+nx*5.3,z+nz*5.3,w*.62,1.1,1)
 for(const [x,z,w,d] of [[-82,86,3,3],[-84,83,2,2],[-79,85,1,1],[-63,89,2,2],[-25,91,2,2],[-20,86,3,3],[-85,43,12,12],[-13,34,11,11],[-35,46,4.6,4.6],[-32,56,4.6,4.6]])oval(x,z,w,d,0)
 sculpt(buf,n)
 const t=new T.DataTexture(buf,n,n)
 t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
 return t
}
// R signed bed depth, G distance to impact basin, B stone fraction, A lee shadow.
// Each cell spans 0.5 m. The same bathymetry drives refraction and the surf.
const banks=[[-71.6,75.6,6.3,3.8],[-82.8,85.2,4.7,3.8],[-63.6,55.2,4.8,3.2],[-35.6,82.4,5.6,3.4],[-27,94,4.2,2.4]]
function sculpt(buf,n){
 const sat=x=>Math.min(1,Math.max(0,x))
 for(let k=0;k<buf.length;k+=4){
   const x=(k/4%n)*.5-154,z=Math.floor(k/4/n)*.5-54
   const edge=buf[k]*.1-4,impact=buf[k+1]*.1-4
   const rip=.35*Math.sin(.64*x+.33*z)+.37*Math.sin(.89*z-.4*x)
   const bar=Math.sin(.29*x+.12*z)+.44*Math.sin(.49*z-.31*x)+rip
   const shelf=edge+bar*.73
   const relief=sat(.46+.27*bar+.4*rip+.22*Math.sin(x*1.64-z*1.7))
   const reef=sat((relief-.6)*3.7)*sat((9-shelf)*.2)
   let depth=.39+.24*Math.max(0,shelf)+.045*Math.max(0,shelf-3)**2
   depth+=.22*bar-.62*reef
   // Steeper bed beneath falling water, with small lee-side sandbanks.
   depth=Math.max(.12,depth,1.82-.66*impact)
   // Eroded shoals. Heights in metres relative to the calm sea plane.
   if(z>42&&z<111&&x<0){
     for(const [cx,cz,a,b] of banks){
       if(Math.abs(x-cx)>a*1.8||Math.abs(z-cz)>b*1.8)continue
       const u=(x-cx)/a,v=(z-cz)/b
       depth=Math.min(depth,.58*(u*u+v*v+.42*u*v)-.41+.085*bar+.085*rip)
     }
   }
   const shade=sat((1.65-shelf)*.29)
   buf[k]=Math.round(sat((depth+1)/14)*255)
   buf[k+2]=Math.round(255*reef)
   buf[k+3]=Math.round(255*shade)
 }
}
export function breakers(root,clock,amount,fx){
 if(!fx.particles)return
 const coast=[[-82,83,3],[-64,52,2],[-73,72,3],[-68,76,1.2],[-37,80,2],[-27,77,2],[-21,44,4],[-47,108,5],[-97,102,6]]
 const seeds=[]
 for(const [x,z,w] of coast)for(let i=0;i<(fx.lite?6:fx.high?22:12);i++){
   const d=Math.sin(i*4.18+x)
   seeds.push(x+w*d,-.18,z-.57+.56*Math.cos(i*3.1+z))
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
 const m=new T.ShaderMaterial({
   uniforms:{clock,amount},transparent:true,depthWrite:false,
   vertexShader:`uniform float clock;varying float alpha;
   void main(){
     float id=dot(position.xz,vec2(.37,1.83));
     float f=fract(1.44*clock+id*7.24);
     float wave=smoothstep(-.18,.98,sin(clock*1.63-id));
     vec3 p=position+vec3(.79*cos(id)*f,3.3*f*(1.-f)*wave,-1.15*f);
     vec4 eye=viewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*eye;
     alpha=wave*sin(3.14159*f)*(1.-smoothstep(49.,102.,-eye.z));
     gl_PointSize=clamp(88./max(1.,-eye.z),1.,6.);
   }`,
   fragmentShader:`uniform float amount;varying float alpha;
   void main(){
     vec2 q=gl_PointCoord-.5;
     gl_FragColor=vec4(.88,1.,1.,amount*alpha*(1.-smoothstep(.03,.25,dot(q,q))));
     #include <colorspace_fragment>
   }`
 })
 const spray=new T.Points(g,m);spray.renderOrder=3;root.add(spray)
}
// Only emergent sand needs triangles. Submerged relief is traced in the sea material.
export function sandbanks(root,map,clock,amount,atlas){
 const vertices=[],indices=[],pixels=map.image.data
 for(const [x,z,w,d] of banks){
   const m=Math.ceil(w*3),n=Math.ceil(d*3),base=vertices.length/3
   for(let j=0;j<=2*n;j++)for(let i=0;i<=2*m;i++){
     const ix=Math.round((x+154)*2)+i-m,iz=Math.round((z+54)*2)+j-n
     const depth=pixels[(iz*512+ix)*4]*14/255-1
     const edge=i===0||j===0||i===2*m||j===2*n
     const k=vertices.length/3
     vertices.push(ix*.5-154,-.21-(edge?1:depth),iz*.5-54)
     // Elide faces fully hidden below mean sea level.
     if(i&&j&&[k,k-1,k-2*m-1,k-2*m-2].some(v=>vertices[v*3+1]>=-.21))
       indices.push(k-2*m-2,k-1,k,k,k-2*m-1,k-2*m-2)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setIndex(indices);geo.computeVertexNormals()
 const mat=new T.ShaderMaterial({
   uniforms:{clock,amount,atlas:{value:atlas}},
   vertexShader:`varying vec3 P,N;
     void main(){P=position;N=normal;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
   fragmentShader:`varying vec3 P,N;uniform float clock,amount;uniform sampler2D atlas;
     void main(){
       if(amount<fract(dot(gl_FragCoord.xy,vec2(.237,.673))))discard;
       vec3 grain=texture2D(atlas,P.xz*.16).rgb;
       float swash=sin(dot(P.xz,vec2(.49,.34))-1.63*clock+grain.b*.45);
       float wet=1.-smoothstep(-.14,.18,P.y-.1*swash+.043*grain.b);
       float key=clamp(dot(normalize(N),normalize(vec3(-77.,113.,66.))),.0,1.);
       vec3 beach=mix(vec3(.99,.781,.437),vec3(.60,.396,.205),wet)*(.59+.49*key+.12*grain.g);
       float wash=1.-smoothstep(.012,.078,abs(P.y+.18-.085*swash-.05*grain.r));
       beach=mix(beach,vec3(.91,1.,1.),wash*smoothstep(.19,.59,grain.b));
       gl_FragColor=vec4(beach,1.);
       #include <colorspace_fragment>
     }`
 })
 const mesh=new T.Mesh(geo,mat)
 mesh.name='tidal_sandbars';root.add(mesh)
}

export function tide(mat,amount,depth,low,mirror,localSea,fx,atlas){
 const prev=mat.onBeforeCompile
 mat.customProgramCacheKey=()=>fx.lite?'swell-lite':low?'swell-m':'swell-h'
 mat.onBeforeCompile=(s,r)=>{
   prev.call(mat,s,r)
   Object.assign(s.uniforms,{bayMix:amount,seabed:depth,localSea,waves63:{value:atlas}})
   if(mirror){
     Object.assign(s.uniforms,mirror.uniforms)
     s.fragmentShader='uniform sampler2D echo;uniform mat4 mirrorVP;\n'+s.fragmentShader
   }
   // Skip the legacy ocean noise under full west-bay coverage.
   s.fragmentShader=s.fragmentShader.replace('if(point.y < -.12){','if(bayMix<1. && point.y < -.12){')
   s.fragmentShader=`
    uniform samplerCube localSea;
    uniform float bayMix;
    uniform sampler2D seabed,waves63;
    vec4 bed63(vec2 q){return texture2D(seabed,(q+vec2(154.25,54.25))/256.);}
   `+s.fragmentShader.replace('#include <opaque_fragment>',`
    if(bayMix>0. && point.y<-.12){
      vec2 q=point.xz;
      vec3 V63=normalize(cameraPosition-point);
      float range63=length(cameraPosition-point);
      float near63=1.-smoothstep(38.,138.,range63);
      vec4 ground=bed63(q);
      float metres=ground.r*14.-1.;
      float pool=ground.g*25.5-4.;
      vec4 wind=texture2D(waves63,q*vec2(.028,.046)+clock*vec2(-.031,.012));
      vec4 chop=texture2D(waves63,mat2(.072,-.029,.04,.053)*q+clock*vec2(.014,.043)+.024*wind.rg);
      vec2 fine=${fx.lite?'vec2(.5)':'texture2D(waves63,mat2(.181,.083,-.069,.165)*q+vec2(.054,-.049)*clock).rg'};
      vec2 phase=mat2(.49,-.67,.34,.82)*q+vec2(-1.63,1.28)*clock;
      vec2 surge=sin(phase+wind.ba*.42);
      vec2 grad=.046*surge+.27*(wind.rg-.5)+.18*(chop.gr-.5)+.14*near63*(fine-.5);
      vec3 norm=normalize(vec3(grad.x,1.,grad.y));
      vec3 bounce=reflect(-V63,norm);
      vec3 sun63=normalize(vec3(-77.,113.,66.));
      float mu=clamp(dot(V63,norm),0.,1.);
      float fresnel63=.04+.36*pow(1.-mu,5.);
      vec3 reflected63=textureCube(localSea,vec3(bounce.x,max(.045,bounce.y),bounce.z)).rgb;
      ${mirror?`
        vec4 hitVP=mirrorVP*vec4(point,1.);
        vec2 mirrorUV=hitVP.xy/max(.01,hitVP.w)*.5+.5;
        mirrorUV+=vec2(grad.x*.105+surge.y*.002,grad.y*.137);
        vec4 reflectedLand=texture2D(echo,mirrorUV);
        vec2 border=abs(mirrorUV-.5);
        float valid63=(1.-smoothstep(.38,.5,max(border.x,border.y)))*step(0.,hitVP.w);
        vec3 land63=reflectedLand.rgb*vec3(.8,.88,.95)+vec3(.04,.11,.14)*reflectedLand.a;
        reflected63=mix(reflected63,land63,valid63*reflectedLand.a*.86);
      `:''}
      float waveHeight=.109*surge.x+.068*surge.y+.12*(chop.b-.5);
      float column=max(0.,metres+waveHeight);
      vec3 sea=mix(vec3(.006,.644,.658),vec3(.002,.226,.539),1.-exp(-column*.22));
      vec3 sand63=vec3(.96,.755,.425);
      // Refract into the *bottom* field, not a screen-space copy of the road.
      vec3 ray63=refract(-V63,norm,.7519);
      vec2 offset63=ray63.xz/max(.44,-ray63.y);
      vec2 hit63=q+offset63*min(3.8,column);
      vec4 floor63=bed63(hit63);
      ${low?'':`
        float corrected=clamp(floor63.r*14.-1.+waveHeight,0.,3.8);
        hit63=q+offset63*mix(min(3.8,column),corrected,.68);
        floor63=bed63(hit63);
      `}
      float below=max(.0,floor63.r*14.-1.+waveHeight);
      float path63=mix(column,below,1.-smoothstep(1.5,4.,column))/max(.55,-ray63.y);
      vec3 thru=exp(-vec3(2.25,.94,.75)*path63);
      vec4 grains=texture2D(waves63,hit63*vec2(.061,.082));
      float ripples63=sin(dot(hit63,vec2(3.2,6.7))+4.*grains.g+sin(hit63.x*1.2));
      sand63*=.96+.12*grains.b+.048*ripples63;
      float stone63=smoothstep(.29,.76,floor63.b+.5*(grains.b-.5));
      vec3 rock63=mix(vec3(.074,.126,.133),vec3(.47,.42,.345),grains.r);
      sand63=mix(sand63,rock63,stone63);
      ${low?'':`
        vec2 slope63=vec2(bed63(hit63+vec2(.5,0.)).r,bed63(hit63+vec2(0.,.5)).r)-floor63.rr;
        sand63*=clamp(dot(sun63,normalize(vec3(28.*slope63.x,1.,28.*slope63.y)))+.24,.43,1.22);
      `}
      ${fx.lite?'':`
        vec2 lightUV=(hit63-sun63.xz*below*.61)*.069;
        float focusA=texture2D(waves63,lightUV+.031*wind.rg+vec2(.016,-.026)*clock).a;
        float focusB=texture2D(waves63,mat2(.85,.65,-.65,.85)*lightUV+.04*chop.gr+vec2(-.022,.011)*clock).a;
        float lit63=(1.-ground.a)*smoothstep(.03,.28,below)*exp(-.57*below);
        sand63+=vec3(.58,.89,.68)*lit63*(.65*min(focusA,focusB)+.52*(focusA+focusB));
      `}
      sea=mix(sea,sand63,thru);
      sea*=1.-.26*ground.a;
      sea=mix(sea,reflected63,fresnel63);
      float hot=max(dot(sun63,bounce),0.);
      sea+=vec3(1.,.91,.68)*(.79*pow(hot,130.)+.12*pow(hot,19.))*(1.-ground.a);
      // Move the breaker with wave height. The lace breaks into low-density
      // bubbles as the wash falls back from wet sand or a rock face.
      float breaker=metres+waveHeight*1.45+.21*(chop.b-.5);
      float inland=1.-smoothstep(.025,.37,abs(breaker-.135));
      float lip=1.-smoothstep(.025,.185,abs(breaker-.54-.13*surge.y));
      float bubble=smoothstep(.32,.77,chop.b*.57+.43*wind.b+.41*chop.a);
      float broken=smoothstep(.18,.79,wind.b*.54+chop.b*.46+.34*fine.r);
      float whitewater=max(inland*(.2+.76*broken),lip*bubble);
      whitewater=max(whitewater,ground.a*smoothstep(.29,.68,chop.b+surge.y*.18)*.92);
      float crest63=smoothstep(.652,.85,.52*wind.b+.24*chop.g+.24*chop.b);
      whitewater=max(whitewater,crest63*(.3+.55*near63));
      float dist63=pool+.44*(chop.b-.5)+.38*(wind.g-.5);
      float jet63=1.-smoothstep(.14,2.26,dist63);
      float rings63=sin(4.9*dist63-clock*5.2+1.36*wind.r);
      float surge63=(1.-smoothstep(.6,5.71,dist63))*smoothstep(.33,.97,rings63);
      sea=mix(sea,vec3(.087,.716,.808),jet63*.61+.16*surge63);
      whitewater=max(whitewater,jet63*(.62+.75*chop.r)+surge63*(.19+.69*bubble));
      sea=mix(sea,vec3(.865,.983,1.),min(.97,whitewater));
      outgoingLight=mix(outgoingLight,sea,bayMix);
    }
    #include <opaque_fragment>
   `)
 }
}

export function cascade(root,clock,amount,low,fx,atlas){
 const xyz=[],uv=[],meta=[],index=[],dust=[],seeds=[]
 for(const [id,[x,z,nx,nz,h,w]] of falls.entries()){
   const m=fx.lite?8:low?12:20,n=fx.lite?10:low?14:22
   for(let layer=0;layer<(low?2:3);layer++){
     const first=xyz.length/3
     for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
       const u=i/m,t=(j-3)/(n-3),f=Math.max(0,t),a=u*17+id*1.63+layer*.54
       const spread=(u-.5)*w*(1-.16*Math.sin(Math.PI*f)+.31*f*f+.055*Math.sin(a*1.67))
       const d=t<0?(j-3)*1.18:(5.28+.37*Math.sin(a*2.17))*f+.18*Math.sin(a+f*3)+layer*(.114+f*.39+.16*Math.sin(2*a))
       const y=h+.16-(h+.58)*f*f+.078*Math.cos(a*1.63+f)+.056*Math.sin(2.3*a-1.4*f)
       xyz.push(x+nx*d+nz*spread,y,z+nz*d-nx*spread)
       uv.push(u,t);meta.push(layer,id)
       if(i&&j){
         const k=first+j*(m+1)+i
         index.push(k-m-2,k-1,k,k,k-m-1,k-m-2)
       }
     }
   }
   for(let i=0;i<(fx.lite?15:low?32:65);i++){
     const a=Math.sin(i*73.8+id*1.91),l=5.82+Math.cos(i*3.9)*.84
     dust.push(x+nx*l+a*w*.48*nz,.12,z+nz*l-a*w*.48*nx)
     seeds.push(i*31.681+id*7.3,i%5)
   }
 }
 const att=(g,k,v,n)=>g.setAttribute(k,new T.Float32BufferAttribute(v,n))
 const g=new T.BufferGeometry()
 att(g,'position',xyz,3);att(g,'uv',uv,2);att(g,'meta',meta,2);g.setIndex(index)
 const uniforms={tick:clock,amount,currents:{value:atlas}}
 const curtain=new T.Mesh(g,new T.ShaderMaterial({
   uniforms,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
   vertexShader:`attribute vec2 meta;uniform float tick;varying vec4 st;varying float dist;
   void main(){
     vec3 p=position;
     float fall=max(0.,uv.y);
     float phase=uv.x*23.+meta.y*8.;
     float current=sin(phase*.37+tick*1.46);
     p.x+=fall*(.14*sin(phase+fall*7.-tick*3.1)+.085*current);
     p.z+=fall*.15*sin(phase*.61+fall*6.1-tick*3.7);
     p.y+=.052*current*(1.-fall);
     st=vec4(uv,meta);dist=length(cameraPosition-p);
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
   fragmentShader:`uniform float tick,amount;uniform sampler2D currents;
   varying vec4 st;varying float dist;
   void main(){
     float u=st.x,t=st.y,layer=st.z,id=st.w;
     float flight=max(0.,t);
     // t is flight time on a quadratic drop. Travel speed increases with depth.
     float rate=.67+.056*layer+.039*cos(id*7.3);
     float downstream=t-rate*tick;
     vec2 seed=vec2(id*.369+layer*.24,id*.217);
     vec4 cloud=texture2D(currents,seed+vec2(.265*u,.063*downstream));
     float meander=(cloud.g-.5)*(.023+.057*flight)+.008*sin(u*13.+downstream*4.);
     vec4 filament=texture2D(currents,seed+vec2((u+meander)*.84,downstream*.122));
     float sprayLine=${fx.lite?'filament.r':'texture2D(currents,seed+vec2((u+.41*meander)*1.57,downstream*.236)).b'};
     float strands=.43*filament.b+.31*cloud.b+.11*cloud.r+.15*sprayLine;
     float volume=.5+.22*sin(u*15.+id+flight*3.2)+.25*cloud.g;
     float foot=smoothstep(.72,1.,flight+.15*(cloud.g-.45));
     float lip=1.-smoothstep(.01,.145,abs(t));
     float rim=min(u,1.-u);
     float edge=smoothstep(-.033,.103,rim+meander+.14*(filament.r-.5)*(.26+flight));
     float breakup=clamp(.074+flight*.29+filament.g*.2,.08,.49);
     float lace=smoothstep(breakup,.77,strands+.19*filament.a);
     float air=smoothstep(.32,.79,strands+.23*foot+.125*lip+.065*volume);
     vec3 base=mix(vec3(.018,.245,.415),vec3(.113,.596,.813),volume);
     vec3 white=mix(vec3(.6,.87,.983),vec3(1.,.984,.92),cloud.r);
     vec3 col=mix(base,white,air);
     float alpha=.88-.16*foot-.092*cloud.g;
     float fineMist=smoothstep(.66,.91,sprayLine)*(.25+.75*flight);
     col=mix(col,white,fineMist*.78);
     if(layer>.5){
       col=mix(vec3(.22,.647,.85),white,clamp(.36+lace*.69,0.,1.));
       alpha=layer<1.5?.56*lace:.53*smoothstep(.51,.83,strands+filament.a*.24)+.4*fineMist;
     }
     alpha*=mix(.43,1.,smoothstep(.0,.13,rim));
     alpha+=.16*lip;
     col=mix(col,vec3(.54,.81,.98),smoothstep(48.,175.,dist)*.38);
     gl_FragColor=vec4(col,amount*edge*min(1.,alpha));
     #include <colorspace_fragment>
   }`
 }))
 curtain.renderOrder=2;root.add(curtain)
 // Short sunlit spray volumes over the pools. Integrate the chord of
 // each ellipsoid analytically, without tracing the full frame.
 if(fx.volumetricLighting){
   const haze=new T.InstancedMesh(new T.SphereGeometry(1,14,9),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`varying vec3 ray,local;
    void main(){
     local=position;
     vec3 eye=(inverse(instanceMatrix)*vec4(cameraPosition,1.)).xyz;
     ray=local-eye;
     gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(local,1.);
    }`,
    fragmentShader:`varying vec3 ray,local;uniform float amount,tick;
    void main(){
     float chord=max(0.,-dot(local,normalize(ray)));
     float ribbons=.71+.19*sin(9.*(local.x+.43*local.y)+.78*tick)+.1*cos(local.y*12.-tick*1.65+local.z*5.);
     float glow=.24*chord*chord*ribbons*(1.-smoothstep(.05,.9,local.y));
     gl_FragColor=vec4(.97,.937,.812,amount*glow);
     #include <colorspace_fragment>
    }`
   }),falls.length)
   falls.forEach(([x,z,nx,nz,h,w],i)=>{
     const m=new T.Matrix4().makeRotationZ(.52).scale(new T.Vector3(w*.91,h*.61,2.7))
     haze.setMatrixAt(i,m.setPosition(x+5.56*nx-.73,1.5,z+5.56*nz))
   })
   haze.renderOrder=3;root.add(haze)
 }
 if(!fx.particles)return
 const points=new T.BufferGeometry()
 att(points,'position',dust,3);att(points,'seed',seeds,2)
 const spray=new T.Points(points,new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,
   vertexShader:`attribute vec2 seed;uniform float tick;varying float vAlpha;
   void main(){
     float small=step(1.5,seed.y);
     float f=fract(seed.x+tick*mix(.34+.061*seed.y,.94+.11*seed.y,small));
     vec3 p=position;
     p.xz+=vec2(sin(seed.x),cos(seed.x))*f*mix(2.83,2.29,small);
     p.xz+=vec2(2.36+.65*sin(tick+seed.x),-.82)*f*f*(1.-small);
     p.y+=mix(f*2.43,(5.2+3.7*cos(seed.x))*f*(1.-f),small);
     vec4 mv=viewMatrix*vec4(p,1.);
     vAlpha=sin(3.14159*f)*mix(.39,.95,small);
     vAlpha*=1.-smoothstep(104.,162.,-mv.z);
     gl_PointSize=clamp(mix(1020.+f*1830.,121.,small)/max(2.,-mv.z),1.,${low?'58.':'96.'});
     gl_Position=projectionMatrix*mv;
   }`,fragmentShader:`varying float vAlpha;uniform float amount,tick;uniform sampler2D currents;
   void main(){
     vec2 p=gl_PointCoord-.5;
     float tuft=texture2D(currents,p*.38+vec2(-.059,.092)*tick).b;
     float edge=dot(p,p)*mix(1.,1.6,tuft);
     gl_FragColor=vec4(.88,.98,1.,amount*vAlpha*(1.-smoothstep(.0,.24,edge)));
     #include <colorspace_fragment>
   }`
 }))
 spray.renderOrder=3;root.add(spray)
}
