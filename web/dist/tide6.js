import * as T from 'three'
// Lip centre, horizontal outflow, head and width. Tangents are in metres.
// Channels extend upstream across the turf edge rather than starting midair.
const falls=[
 [-50,108,-.12,-1,10,4.7],[-45,108,.12,-1,10,3.2],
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
 const t=new T.DataTexture(buf,n,n)
 t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
 return t
}
export function tide(mat,amount,depth,low,mirror,localSea,fx){
 const prev=mat.onBeforeCompile
 mat.customProgramCacheKey=()=>low?'bay-m':'bay-h'
 mat.onBeforeCompile=(s,r)=>{
   prev.call(mat,s,r)
   s.uniforms.bayMix=amount;s.uniforms.seabed=depth
   s.uniforms.localSea=localSea
   if(mirror){
     Object.assign(s.uniforms,mirror.uniforms)
     s.fragmentShader='uniform sampler2D echo;uniform mat4 mirrorVP;\n'+s.fragmentShader
   }
   s.fragmentShader='uniform samplerCube localSea;uniform float bayMix;uniform sampler2D seabed;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    if(bayMix>0. && point.y<-.12){
      vec2 q=point.xz;
      vec3 eyeDir=normalize(cameraPosition-point);
      float a1=noise2(q*vec2(.39,1.16)+vec2(.62,-.37)*clock);
      float b1=${fx.lite?'(.5+.5*sin(q.x*1.3-q.y*1.74+.74*clock+a1*4.))':'noise2(q*vec2(1.25,.74)+vec2(-.37,.58)*clock)'};
      float swell=sin(q.x*.39+q.y*.23+clock*1.52)*.5+.5;
      float detail=${low?'a1*b1':'noise2(q*vec2(2.4,3.2)+clock*1.2)'};
      vec3 seaNormal=normalize(vec3(.25*(a1-.5)+.093*(swell-.5),1.,.23*(b1-.5)+.086*(detail-.5)));
      vec3 bounce=reflect(-eyeDir,seaNormal);
      vec2 coast=texture2D(seabed,(q+vec2(154.25,54.25))/256.).rg*25.5-4.;
      float shoal=coast.x+.68*(a1-.5)+.31*(detail-.5);
      float depthMix=smoothstep(2.,19.,shoal);
      vec3 water=mix(vec3(.025,.73,.598),vec3(.004,.315,.584),depthMix);
      water=mix(water,vec3(.008,.112,.382),smoothstep(62.,159.,distance(point,cameraPosition))*.85);
      float bottom=1.-smoothstep(-.46,5.8,shoal);
      vec3 sand=vec3(.62,.84,.56)*(.86+.28*detail);
      float caustic=pow(1.-abs(a1-b1),14.);
      water=mix(water,sand,.42*bottom)+caustic*bottom*vec3(.1,.14,.08);
      float f=.09+.43*pow(1.-clamp(dot(eyeDir,seaNormal),0.,1.),4.);
      vec3 reflected=textureCube(localSea,bounce).rgb;
      ${mirror?`
      vec4 projected=mirrorVP*vec4(point,1.);
      vec2 coord=projected.xy/max(.01,projected.w)*.5+.5+seaNormal.xz*vec2(.16,.124);
      vec4 shoreline=texture2D(echo,coord);
      float edge=1.-smoothstep(.4,.5,max(abs(coord.x-.5),abs(coord.y-.5)));
      reflected=reflected*(1.-edge*shoreline.a)+shoreline.rgb*edge;
      `:''}
      water=mix(water,reflected,f);
      float gleam=pow(max(0.,dot(bounce,normalize(vec3(-.45,.38,.81)))),125.);
      water+=vec3(.78,.79,.61)*gleam+.42*smoothstep(.59,.88,a1*.54+b1*.25+detail*.21);
      float crest=1.-smoothstep(.1,1.56,abs(shoal-1.06-.39*sin(clock*1.9+q.y*.7)));
      float spray=(1.-smoothstep(-.22,2.29,coast.y+.86*b1))*(.81+.19*sin(coast.y*5.-clock*6.+4.*a1));
      float surge=shoal+.59*sin(q.x*.73+q.y*.46-clock*1.62)+b1-.4;
      float wash=(1.-smoothstep(.17,.97,abs(surge-2.24)))*smoothstep(.26,.68,detail*.36+a1*.64);
      float lace=clamp(crest*(.26+detail*.96+b1*.48)+wash*.74+spray*1.24,0.,1.);
      water=mix(water,vec3(.77,.955,1.),lace);
      outgoingLight=mix(outgoingLight,water,bayMix);
    }
    #include <opaque_fragment>
   `)
 }
}

export function cascade(root,clock,amount,low,fx){
 const xyz=[],uv=[],meta=[],index=[],dust=[],seeds=[]
 for(const [id,[x,z,nx,nz,h,w]] of falls.entries()){
   const m=fx.lite?8:low?12:20,n=fx.lite?10:low?14:22
   for(let layer=0;layer<(low?2:3);layer++){
     const first=xyz.length/3
     for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
       const u=i/m,t=(j-2)/(n-2),f=Math.max(0,t),a=u*17+id*1.63+layer*.54
       const spread=(u-.5)*w*(1-.16*Math.sin(Math.PI*f)+.31*f*f+.055*Math.sin(a*1.67))
       const d=t<0?(j-2)*1.15:(5.28+.37*Math.sin(a*2.17))*f+.18*Math.sin(a+f*3)+layer*(.12+f*.42)
       const y=h+.13-(h+.46)*f*f+.075*Math.cos(a*1.63+f)
       xyz.push(x+nx*d+nz*spread,y,z+nz*d-nx*spread)
       uv.push(u,t);meta.push(layer,id)
       if(i&&j){
         const k=first+j*(m+1)+i
         index.push(k-m-2,k-1,k,k,k-m-1,k-m-2)
       }
     }
   }
   for(let i=0;i<(fx.lite?11:low?21:52);i++){
     const a=Math.sin(i*73.8+id*1.91),l=5.32+Math.cos(i*3.9)*.58
     dust.push(x+nx*l+a*w*.48*nz,.12,z+nz*l-a*w*.48*nx)
     seeds.push(i*31.681+id*7.3,i%4)
   }
 }
 const att=(g,k,v,n)=>g.setAttribute(k,new T.Float32BufferAttribute(v,n))
 const g=new T.BufferGeometry()
 att(g,'position',xyz,3);att(g,'uv',uv,2);att(g,'meta',meta,2);g.setIndex(index)
 const uniforms={tick:clock,amount}
 const curtain=new T.Mesh(g,new T.ShaderMaterial({
   uniforms,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
   vertexShader:`attribute vec2 meta;uniform float tick;varying vec4 st;varying float dist;
   void main(){
     vec3 p=position;
     p.x+=.11*max(0.,uv.y)*sin(uv.x*43.+uv.y*16.-tick*5.);
     st=vec4(uv,meta);dist=length(cameraPosition-p);
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
   fragmentShader:`uniform float tick,amount;varying vec4 st;varying float dist;
   void main(){
     float u=st.x+.009*sin(st.y*9.-tick*2.6+st.w+19.*st.x);
     float f=st.y-tick*(.69+.06*st.z+.028*st.w);
     float ribbons=.48*sin(u*33.+st.w+3.4*f)+.28*sin(u*76.-6.*f)+.19*sin(u*174.+23.*f)+.12*sin(u*391.+34.*f);
     float blend=.51+.46*ribbons+.17*sin(u*8.+st.w+st.z);
     float stream=sin(27.*f+4.2*sin(u*62.+st.w)+sin(28.*u-8.*f));
     blend+=.12*stream+.17*(1.-smoothstep(.0,.12,abs(st.y)));
     float foot=smoothstep(.72,1.,st.y+ribbons*.115);
     vec3 col=mix(vec3(.048,.31,.47),vec3(.42,.86,.94),clamp(blend+.23,0.,1.));
     col=mix(col,vec3(.93,.99,1.),smoothstep(.34,.91,blend+foot*.62+.12*st.z));
     col=mix(col,vec3(.44,.76,.99),smoothstep(47.,189.,dist)*.62);
     float edge=smoothstep(.0,.16,min(st.x,1.-st.x)+.075*ribbons+.018*stream);
     float density=st.z<.5?.72+.13*ribbons:.55*smoothstep(.08,.75,blend+foot);
     gl_FragColor=vec4(col,amount*edge*density);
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
     float ribbons=.78+.22*sin(9.*(local.x+.43*local.y)+.78*tick);
     float glow=.225*chord*chord*ribbons*(1.-smoothstep(.05,.9,local.y));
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
     float f=fract(seed.x+tick*(.44+.15*seed.y));
     vec3 p=position;
     p.xz+=vec2(sin(seed.x),cos(seed.x))*f*3.18;
     p.y+=mix(f*3.4,8.*f*(1.-f),small);
     vec4 mv=viewMatrix*vec4(p,1.);
     vAlpha=sin(3.14159*f)*mix(.41,.94,small);
     vAlpha*=1.-smoothstep(104.,162.,-mv.z);
     gl_PointSize=clamp(mix(890.+f*1670.,146.,small)/max(2.,-mv.z),1.,${low?'58.':'96.'});
     gl_Position=projectionMatrix*mv;
   }`,fragmentShader:`varying float vAlpha;uniform float amount;
   void main(){
     vec2 p=gl_PointCoord-.5;
     gl_FragColor=vec4(.88,.98,1.,amount*vAlpha*(1.-smoothstep(.0,.25,dot(p,p))));
     #include <colorspace_fragment>
   }`
 }))
 spray.renderOrder=3;root.add(spray)
}
