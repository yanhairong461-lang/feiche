import {asset,loadDeck} from './assets62.js';
import {bayGrade} from './grade61.js'
import * as T from 'three';
import {look61} from './look61.js';
import {mobileShade} from './baylight.js';
import {cinders,film,garden,lacquer,roadCoordinates} from './sunlight.js';
import { GLTFLoader } from './vendor/three/loaders/GLTFLoader.js';
import { TRACK, clamp } from './race.js';
import { tyreTracks } from './tyre-tracks.js';
import { groundRoadster, roadSampler, roadsterShadow } from './road-contact.js';

import { fleetModels as models, driverRig, finishFleet } from './drivers.js';
import { loadPair, ports, seatDriver } from './lineup.js';
import { mountDragon } from './huobao.js';
import { loadChiyan, rigChiyan } from './chiyan.js';

function skyDome(){
  return new T.Mesh(new T.SphereGeometry(350,32,18),new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,uniforms:{day:{value:0}},
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 direction;
      uniform float day;
      float hash(vec2 uv){return fract(52.982*fract(dot(uv,vec2(.06711,.005837))));}
      float noise(vec2 uv){
        vec2 i=floor(uv),f=fract(uv);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(direction);
        vec3 col=mix(vec3(.49,.85,1.),vec3(.012,.184,.67),smoothstep(-.065,.34,d.y));
        vec2 uv=d.xz*2.1/max(.14,d.y+.22);
        uv+=.48*noise(uv*1.3)+.2*noise(uv*3.7);
        float puff=noise(uv)*.59+noise(uv*2.1)*.24+noise(uv*5.2)*.12+noise(uv*12.)*.05;
        float light=smoothstep(.56,.78,puff);
        col=mix(col,mix(vec3(.65,.8,.97),vec3(1.,.985,.97),light),smoothstep(.485,.64,puff)*smoothstep(-.01,.065,d.y));
        if(day>0.){
          float sunDot=clamp(dot(d,normalize(vec3(-77.,113.,66.))),0.,1.);
          col=col*vec3(.92,1.04,1.12)+vec3(1.,.82,.55)*(1.45*pow(sunDot,30.)+9.*pow(sunDot,490.));
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }));
}

// Prefilter the canyon, sky and warm road into one lighting probe for the paint and trim.
function roadLight(renderer,scene,sky,mobile,local=false){
  const target=new T.WebGLCubeRenderTarget(mobile?128:256,local?{type:T.HalfFloatType}:{});
  const camera=new T.CubeCamera(.3,410,target);
  if(local)camera.position.set(-57,7,48)
  else camera.position.set(2,4.7,70);
  sky.material.uniforms.day.value=+local;
  sky.position.copy(camera.position);
  camera.update(renderer,scene);
  const filter=new T.PMREMGenerator(renderer);
  const environment=filter.fromCubemap(target.texture);
  sky.material.uniforms.day.value=0;
  filter.dispose();
  target.dispose();
  return environment.texture;
}

const terrainNoise = `
  float hash21(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise2(vec2 point){
    vec2 i=floor(point),f=fract(point);
    f=f*f*(3.-2.*f);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
               mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
  }
  float stoneVeins(vec2 p){
    vec2 cell=floor(p), f=fract(p);
    float closest=5.,next=5.;
    for(int j=-1;j<=1;j++){
      for(int i=-1;i<=1;i++){
        vec2 k=vec2(i,j);
        vec2 d=k-f+.17+.66*vec2(hash21(cell+k),hash21(cell+k+8.4));
        float v=dot(d,d);
        next=min(next,max(closest,v));
        closest=min(closest,v);
      }
    }
    return next-closest;
  }
`;

const cliffTexture=`
  if(diffuseColor.g<diffuseColor.r*1.18 && diffuseColor.b<diffuseColor.r*2.1){
    vec2 uv=vec2(point.x*.79+point.z*.84,point.y);
    float cutX=texture2D(limestone,point.xy*vec2(.083,.105)).r;
    float cutZ=texture2D(limestone,point.zy*vec2(.083,.105)).r;
    vec3 wallNormal=normalize(cross(dFdx(point),dFdy(point)));
    float relief=mix(cutX,cutZ,wallNormal.x*wallNormal.x);
    float warp=noise2(uv*.53)+.34*noise2(uv*1.7)+.095*noise2(uv*6.);
    vec2 warped=uv+vec2(.53,.47)*warp;
    float beds=warped.y*.58+.048*warped.x+.26*noise2(uv*.18);
    float layers=fract(beds);
    float fissure=stoneVeins(warped*vec2(.31,.21));
    float crack=(1.-smoothstep(.008,.047,fissure))*(1.-smoothstep(.48,.73,warp));
    float strata=smoothstep(0.,.034,layers)*(1.-smoothstep(.91,1.,layers));
    float grain=noise2(uv*3.5)*.13+noise2(uv*14.)*.067;
    vec3 rock=mix(vec3(.57,.57,.77),vec3(1.13,.94,.81),noise2(warped*.6));
    diffuseColor.rgb*=mix(vec3(.59,.56,.71),vec3(1.19,1.15,1.08),smoothstep(.29,.91,relief))*rock*(.75+grain+.18*strata-.43*crack+.09*noise2(vec2(floor(beds),2.)));
    float moss=smoothstep(.83,1.03,warp)*smoothstep(.53,.94,noise2(point.xz*.46));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.35,.042),max(moss*.7,.68*smoothstep(.54,.98,wallNormal.y)));
  }`;

// Keep strata, lichen and the baked relief on phones. Avoid the nine-cell
// fissure search and two-axis sampling on fill-rate limited devices.
const compactCliff=`
  if(diffuseColor.g<diffuseColor.r*1.18 && diffuseColor.b<diffuseColor.r*2.1){
    vec3 n=normalize(cross(dFdx(point),dFdy(point)));
    vec2 uv=vec2(abs(n.x)>.72?point.z:point.x,point.y);
    float relief=texture2D(limestone,uv*vec2(.083,.105)).r;
    float warp=noise2(uv*.53)+.34*noise2(uv*1.7);
    float y=fract((point.y+.47*warp)*.58+.048*uv.x);
    float bed=smoothstep(0.,.044,y)*(1.-smoothstep(.91,1.,y));
    diffuseColor.rgb*=mix(vec3(.49,.42,.54),vec3(1.19,1.09,.96),smoothstep(.25,.98,relief))*(.78+.22*bed);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.35,.042),.62*max(smoothstep(1.,1.24,warp),smoothstep(.52,.99,n.y)));
  }`;

const surfaceShaders={
  Ocean_and_foam:`
    if(point.y < -.12){
      vec2 uv=point.xz;
      float a=noise2(uv*vec2(.62,1.65)+vec2(clock*.42,0.));
      float b=noise2(uv*vec2(2.1,.47)-vec2(0.,clock*.48));
      vec3 N=normalize(vec3((a-.5)*.18,1.,(b-.5)*.2));
      vec3 V=normalize(cameraPosition-point);
      vec3 reflected=reflect(-V,N);
      vec3 reflection=textureCube(lagoon,reflected).rgb;
      float fresnel=.075+.29*pow(1.-max(dot(N,V),0.),3.);
      vec3 blue=mix(vec3(.004,.21,.56),vec3(.003,.72,.64),noise2(uv*.043));
      float crest=smoothstep(.69,.89,a*.55+b*.45);
      float sparkle=pow(max(0.,dot(reflected,normalize(vec3(-.53,.36,.66)))),175.);
      diffuseColor.rgb=mix(blue,reflection,fresnel)+vec3(.31,.59,.67)*crest+vec3(1.,.87,.59)*sparkle;
      float glints=smoothstep(.765,.915,a*.77+b*.23)*smoothstep(.34,.81,b);
      diffuseColor.rgb+=vec3(.88,.98,1.)*glints*1.6;
    }`,
  twin_falls:`
    float drop=max(0.,20.2-point.y);
    float flight=sqrt(drop+.1)-.116*max(point.x-73.,0.);
    float t=flight-clock*2.17;
    float widening=smoothstep(5.,20.,drop);
    float u=point.z+(.019+.043*widening)*sin(t*5.+point.z*3.5);
    float sheets=noise2(vec2(u*3.8,t*1.1));
    float threads=noise2(vec2(u*17.,t*4.6));
    float flow=.51*sheets+.32*threads+.17*noise2(vec2(u*32.,t*9.));
    float ribbon=noise2(vec2(u*.81,t*.37));
    vec3 depth=mix(vec3(.013,.26,.65),vec3(.086,.78,.97),ribbon);
    flow+=.165*ribbon-.098;
    float foam=smoothstep(.35,.79,flow+widening*.12);
    diffuseColor.rgb=mix(depth,vec3(.87,.99,1.),foam);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.89,.99,1.),.8*(1.-smoothstep(.0,3.6,point.y)));
    diffuseColor.rgb+=.34*exp(-drop*4.)*threads;`,
  coral_limestone:cliffTexture,
  Clifftop_Coastal_Road_Support:cliffTexture,
  Multi_Level_Landmark_Islands:cliffTexture,
  sunset_palace:`
    float occlusion=.83+.17*smoothstep(.05,.62,fract(point.y*.23));
    diffuseColor.rgb*=occlusion*vec3(1.12,1.01,.95);
  `,
  Timber_Rails_and_Bunting:`
    float nearRail=1.-smoothstep(8.,36.,distance(cameraPosition,point));
    diffuseColor.rgb*=1.+nearRail*.14*smoothstep(.58,.85,fract(point.y*2.));
    for(int i=0;i<6;i++){
      if(distance(point,breaches[i])<3.65)discard;
    }
    if(diffuseColor.r>diffuseColor.g*1.15 && diffuseColor.b<.19){
      float grain=noise2(vec2((point.x+point.z)*1.71,point.y*19.));
      diffuseColor.rgb*=vec3(1.04,.95,.85)*(.82+.28*grain);
    }
  `,
  hibiscus_gardens:`
    diffuseColor.rgb*=.86+.27*noise2(point.xz*6.+point.y);
  `,
  tropical_leaves:`
    float veins=noise2(point.xz*23.+point.y*14.);
    diffuseColor.rgb*=vec3(.74,.91,.88)*(.78+.32*veins);
    diffuseColor.rgb+=vec3(.018,.042,.009)*(1.-veins);
  `,
  Road_Surface_and_Markings:`
    float margin=abs(roadLane.x);
    float closeRoad=1.-smoothstep(10.,34.,distance(point,cameraPosition));
    float tread=noise2(point.xz*8.);
    diffuseColor.rgb*=1.+closeRoad*(.11*(tread-.5)+.12*smoothstep(4.55,5.12,margin));
    diffuseColor.rgb*=1.-.31*smoothstep(4.15,5.9,margin);
    if(diffuseColor.b<.24 && diffuseColor.r<.2){
      vec2 grain=floor(point.xz*46.);
      float sand=fract(52.982*fract(dot(grain,vec2(.06711,.005837))));
      diffuseColor.rgb=diffuseColor.rgb*vec3(1.15,.97,.98)+(sand-.5)*.023;
      float raceLine=abs(fract((roadLane.x+.12*noise2(point.xz*.26))*.52)-.5);
      float wear=smoothstep(.21,.43,raceLine);
      diffuseColor.rgb*=.91+.1*noise2(point.xz*1.76)-.084*wear;
    }
    if(diffuseColor.b>.65 && diffuseColor.r<.48) diffuseColor.rgb*=2.;`
};

function mapMaterial(node,time,lagoon,shadow,rock,mobile){
  const road=node.name==='Road_Surface_and_Markings';
  if(road)roadCoordinates(node.geometry);
  const mat=node.material.clone();
  // The original strip exporter contains both windings, including the painted kerbs.
  mat.side=T.DoubleSide;
  mat.shadowSide=T.DoubleSide;
  mat.roughness=node.name==='tropical_leaves' ? .63 : .83;
  mat.envMapIntensity=.15;
  const surface=surfaceShaders[node.name];
  const code=mobile&&surface===cliffTexture?compactCliff:surface;
  if(node.name==='sunset_palace')mat.roughness=.39;
  if(road)mat.roughness=.71;
  mat.customProgramCacheKey=()=>code || 'terrain';
  mat.onBeforeCompile=shader=>{
    if(road){
      shader.vertexShader='attribute vec2 lane; varying vec2 roadLane;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nroadLane=lane;');
      shader.fragmentShader='varying vec2 roadLane;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));');
    }
    if(!code)return;
    shader.uniforms.clock=time;
    const ocean=node.name==='Ocean_and_foam';
    if(ocean)shader.uniforms.lagoon={value:lagoon};
    let uniforms=ocean?'uniform samplerCube lagoon;\n':'';
    if(node.name==='Timber_Rails_and_Bunting'){
      uniforms+='uniform vec3 breaches[6];\n';
      shader.uniforms.breaches=time.breaches;
    }
    if(surface===cliffTexture){
      uniforms+='uniform sampler2D limestone;\n';
      shader.uniforms.limestone={value:rock};
    }
    shader.vertexShader='varying vec3 point;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\npoint=position;');
    shader.fragmentShader=uniforms+terrainNoise+'varying vec3 point; uniform float clock;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>','#include <color_fragment>\n'+code);
    if(node.name==='Road_Surface_and_Markings')shadow.install(shader);
  };
  node.material=mat;
}

// Reuse the GLB vertex buffers. Only the index ranges are divided for frustum culling.
function splitScenery(scene,mesh){
  const geometry=mesh.geometry;
  const index=geometry.index.array;
  const pos=geometry.attributes.position;
  const cells=new Map();
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2];
    const key=Math.floor(pos.getX(a)/32)*100+Math.floor(pos.getZ(a)/32);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(a,b,c);
  }
  for(const indices of cells.values()){
    const chunk=new T.BufferGeometry();
    for(const [key,value] of Object.entries(geometry.attributes))chunk.setAttribute(key,value);
    chunk.setIndex(indices);
    const bounds=new T.Box3();
    const point=new T.Vector3();
    for(const i of indices)bounds.expandByPoint(point.fromBufferAttribute(pos,i));
    chunk.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
    const part=new T.Mesh(chunk,mesh.material);
    part.name=mesh.name;
    part.receiveShadow=mesh.receiveShadow;
    part.castShadow=mesh.castShadow;
    scene.add(part);
  }
  mesh.removeFromParent();
}

function radialTexture(){
  const image=document.createElement('canvas');
  image.width=image.height=96;
  const ctx=image.getContext('2d');
  const gradient=ctx.createRadialGradient(48,48,1,48,48,48);
  gradient.addColorStop(0,'white');
  gradient.addColorStop(.47,'#ffffffc0');
  gradient.addColorStop(1,'#ffffff00');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,96,96);
  return new T.CanvasTexture(image);
}

function dragonFinish(part){
  const tyre=part.name.startsWith('wheel_');
  const skin=part.name==='huobao_head'||part.name==='huobao';
  const paint=part.name==='scarlet_body';
  const metal=part.name==='polished_trim';
  if(!tyre&&!skin&&!paint&&!metal)return;
  const mat=part.material=part.material.clone();
  if(metal){
    mat.envMapIntensity=1.36;
    mat.roughness=.237;
  }
  if(paint){
    mat.envMapIntensity=.59;
    mat.roughness=.32;
    mat.metalness=.39;
    mat.clearcoat=.43;
    mat.clearcoatRoughness=.24;
  }
  if(skin)mat.roughness=.68;
  const pigment=tyre?`
    if(max(diffuseColor.b,max(diffuseColor.r,diffuseColor.g))<.08){
      float radius=length(local.yz);
      float a=atan(local.y,local.z);
      float x=abs(local.x);
      float groove=abs(fract(a*5.73+x*3.5)-.5);
      float tread=(1.-smoothstep(.045,.145,groove))*smoothstep(.014,.03,x)
                  +1.-smoothstep(.003,.008,abs(x-.068));
      float wear=1.-smoothstep(.111,.166,x);
      diffuseColor.rgb=mix(vec3(.012,.009,.019),vec3(.065,.054,.065),wear);
      diffuseColor.rgb*=1.-.78*min(1.,tread)*wear;
      diffuseColor.rgb+=vec3(.021)*smoothstep(.161,.17,x)*pow(abs(sin(radius*126.)),9.);
    }`:skin?`
    if(diffuseColor.r>.16 && diffuseColor.g<.085 && diffuseColor.b<.10){
      vec2 p=vec2(atan(local.x,local.z)*5.73,local.y*17.+.16*sin(local.x*9.));
      p.x+=.5*mod(floor(p.y),2.);
      vec2 cell=fract(p)-.5;
      float lobe=cell.y+.92*cell.x*cell.x;
      float highlight=smoothstep(.08,.31,lobe)*(1.-smoothstep(.29,.42,lobe));
      float edge=smoothstep(.37,.5,lobe);
      diffuseColor.rgb*=1.+.21*highlight-.245*edge-.083*abs(cell.x);
      diffuseColor.g+=highlight*.009;
    }`:paint?`
    float fleck=hash21(floor(local.xy*341.+local.z*255.));
    diffuseColor.rgb*=.88+.12*fleck;
    diffuseColor.rgb+=vec3(.02,.008,.004)*smoothstep(.951,1.,fleck);
  `:'';
  mat.customProgramCacheKey=()=>part.name;
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 local;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n local=position;');
    shader.fragmentShader=terrainNoise+'varying vec3 local;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>','#include <color_fragment>\n'+pigment);
    if(paint||metal){
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        // Compress bright specular peaks while retaining the hue of the base coat.
        vec3 peak=max(outgoingLight-.72,vec3(0.));
        outgoingLight=min(outgoingLight,vec3(.72))+peak/(1.+peak*3.25);
        #include <opaque_fragment>`);
    }
  };
}

function makeCar(scene,model,soft,id){
  const wheels=[], wings=[];
  model.traverse(part=>{
    if(!part.isMesh)return;
    part.receiveShadow=true;
    if(model.userData.v21)lacquer(part,id);
    if(model.userData.redline||model.userData.v21){
      part.userData.baseOpacity=part.material.opacity;
      if(!model.userData.v21)part.material.envMapIntensity=1.16;
      if(part.name==='windscreen')part.material.depthWrite=false;
    }else{
      part.material.side=T.DoubleSide;
      part.material.envMapIntensity=part.material.metalness>.5?1.55:.47;
      dragonFinish(part);
      if(id)finishFleet(part);
    }
    if(part.name.startsWith('wheel_')){
      part.userData.radius=part.position.y;
      part.userData.rest=part.position.clone();
      part.rotation.reorder('YXZ');
      wheels.push(part);
    }
    if(part.name.startsWith('wing_'))wings.push(part);
  });
  const head=model.getObjectByName('huobao_head');
  const group=new T.Group();
  group.add(model);
  scene.add(group);
  const shadow=new T.Mesh(new T.PlaneGeometry(3.5,4.9),
    new T.MeshBasicMaterial({map:soft,color:0x180e29,transparent:true,opacity:.83,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=.039;
  group.add(shadow);
  const jets=new T.Group();
  group.add(jets);
  const flame=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      void main(){
        float t=st.y;
        float r=abs(st.x-.5)*2.;
        float beam=exp(-r*r*18.);
        float core=exp(-r*r*114.)*(1.-smoothstep(.12,.79,t));
        vec3 tint=mix(vec3(1.,.143,.016),vec3(.014,.42,1.),smoothstep(.25,.68,t));
        vec3 color=mix(tint,vec3(1.,.93,.50),core);
        gl_FragColor=vec4(color,(.34*exp(-r*r*3.)+.66*beam)*(1.-smoothstep(.18,1.,t)));
        #include <colorspace_fragment>
      }`
  });
  const [nozzleX,nozzleY,nozzleZ]=model.userData.mika?[.52,.52,1.434]:model.userData.shanshan?[.457,.52,1.32]:model.userData.gulu?[.42,.509,1.155]:model.userData.shidun?[.42,.656,1.536]:model.userData.paopao?[.333,.444,1.419]:model.userData.v21?ports[id]:[
    [.365,.27,1.73],[.212,.423,1.373],[.365,.484,1.538],
    [.365,.501,1.074],[.365,.408,1.78],[.365,.383,1.819]
  ][id];
  for(const side of (model.userData.mika?[1]:[-1,1])){
    const jet=new T.Mesh(new T.PlaneGeometry(1.08,2.45),flame);
    jet.rotation.x=-Math.PI/2;
    jet.position.set(side*nozzleX,nozzleY,-1.225);
    jets.add(jet);
    const glow=new T.Sprite(new T.SpriteMaterial({map:soft,color:0xff8730,blending:T.AdditiveBlending,depthWrite:false}));
    glow.position.set(side*nozzleX,nozzleY+.02,-.13);
    glow.scale.setScalar(.61);
    glow.material.opacity=.78;
    jets.add(glow);
  }
  jets.position.z=-nozzleZ;
  const smoke=Array.from({length:10},()=>{
    const puff=new T.Sprite(new T.SpriteMaterial({map:soft,color:0xf2f7ff,depthWrite:false}));
    group.add(puff);
    return puff;
  });
  const front=wheels.find(w=>w.name.includes('front')).position;
  const rear=wheels.find(w=>w.name.includes('back')).position;
  const axles=new T.Vector4(Math.abs(front.x),front.z,Math.abs(rear.x),rear.z);
  const pilot=model.userData.v21?seatDriver(model,id):id?driverRig(model,id):null;
  return {group,model,head,eyes:model.getObjectByName('iris'),wheels,wings,jets,smoke,shadow,axles,pilot};
}

// Proximity fade keeps a pursuing car from filling the chase camera.
function setVisibility(vehicle,opacity){
  vehicle.group.visible=opacity>0;
  if(!vehicle.group.visible||opacity===vehicle.opacity)return;
  vehicle.opacity=opacity;
  vehicle.model.traverse(node=>{
    if(!node.isMesh)return;
    node.material.opacity=opacity*(node.userData.baseOpacity??1);
    const transparent=node.material.opacity<1;
    if(node.material.transparent!==transparent){
      node.material.transparent=transparent;
      node.material.needsUpdate=true;
    }
  });
  vehicle.shadow.material.opacity=.83*opacity;
}

function pose(vehicle,c,time,home,sample,camera,winner,effects,bayFX){
  const {group,model,head,wheels,wings,jets,smoke}=vehicle;
  const q=TRACK.at(c.s,c.lat);
  const turn=c.steer||0;
  const slip=c.slip||0;
  const heading=Math.atan2(q.dx,q.dz)+(c.yaw||0);
  groundRoadster(vehicle,q,heading,sample);
  if(c.excursion){
    group.position.y-=c.drop;
    group.rotateZ(-Math.sign(c.lat)*Math.min(.88,c.drop*.27));
  }
  // The wheels stay in the road frame, only the sprung body tilts.
  if(model.userData.v21){
    const shock=c.hitTime<.32?c.impact*Math.sin(c.hitTime*52)*Math.exp(-10*c.hitTime):0;
    model.rotation.set((c.pitch||0)+.053*shock*(c.hitZ||0),0,(c.roll||0)-shock*.065*(c.hitX||0));
    vehicle.inverseTilt??=new T.Quaternion();
    vehicle.inverseTilt.copy(model.quaternion).invert();
  }
  const look=TRACK.at(c.s+10,c.lat*.6);
  const ahead=Math.atan2(look.x-q.x,look.z-q.z)-heading;
  const bend=Math.atan2(Math.sin(ahead),Math.cos(ahead));
  if(vehicle.dragon){
    vehicle.dragon(c,time,home,bend,camera.position.distanceTo(group.position),winner);
    vehicle.redline?.(c,time,home,camera.position.distanceTo(group.position));
  }else if(head){
    head.rotation.y=home ? .32+.14*Math.sin(time) : clamp(bend+.36*turn,-.56,.56);
    head.rotation.z=-turn*.095+.018*Math.sin(time*3);
    head.rotation.x=.018*Math.sin(time*2.1);
    vehicle.eyes.scale.y=1-.89*Math.pow(Math.max(0,Math.sin(time*1.84)),172);
    for(const wing of wings){
      wing.rotation.z=Math.sign(wing.position.x)*(.093*Math.sin(time*5)+.09*turn);
      wing.rotation.y=Math.sign(wing.position.x)*(.39+.14*Math.cos(time*5)+(c.boost>0 ? .27 : 0));
    }
  }else{
    vehicle.pilot(c,time,home,bend,camera.position.distanceTo(group.position),winner);
  }
  const angle=c.frontAngle||0;
  for(const wheel of wheels){
    if(vehicle.inverseTilt)wheel.position.applyQuaternion(vehicle.inverseTilt);
    const right=wheel.name.endsWith('_r');
    wheel.rotation.set((right?-1:1)*(c.travel??c.s)/wheel.userData.radius,
      (right?Math.PI:0)+(wheel.name.includes('front')?angle:0),0,'YXZ');
    if(vehicle.inverseTilt)wheel.quaternion.premultiply(vehicle.inverseTilt);
  }
  jets.visible=effects&&(c.boost>0||c.pop>0) && vehicle.opacity>.66;
  jets.rotation.y=model.rotation.y;
  jets.position.x=jets.position.z*Math.sin(model.rotation.y);
  jets.scale.z=c.boost>0 ? (.74+.24*Math.min(1,c.vel/25))*(.94+.08*Math.sin(time*42)) : .17;
  if(model.userData.v21){
    jets.position.y=-jets.position.z*Math.sin(model.rotation.x);
    jets.rotation.x=model.rotation.x;
    jets.rotation.z=model.rotation.z;
  }
  smoke.forEach((puff,i)=>{
    puff.visible=effects&&(!bayFX||i<(bayFX.lite?6:10)&&camera.position.distanceToSquared(group.position)<1600)&&vehicle.opacity>.66&&(c.traction>.17||c.skid>.65);
    if(!puff.visible)return;
    const f=(time*1.84+Math.floor(i/2)*.2)%1;
    const trail=f*Math.min(c.vel*.17,4);
    puff.position.set((i%2?1:-1)*(vehicle.axles.z+f*.22)+Math.sin(slip)*trail,
      .14+f*.39,vehicle.axles.w-.08-Math.cos(slip)*trail);
    puff.scale.set(.52+f,.34+.66*f,1);
    if(bayFX){
      puff.material.color.setHex(c.excursion||c.surface==='grass'?0xe5c69d:0xeaf4ff)
      puff.material.opacity=(.073+.38*c.traction)*(1-f)*(1-f*f)
    }else{
      puff.material.color.setHex(0xf2f7ff)
      puff.material.opacity=(.08+.39*c.traction)*(1-f)
    }
  });
}

// Each plume shares one billboard mesh. Follow the falling sheet, then scatter at the pool.
function waterfallSpray(scene,time,mobile){
  const material=new T.ShaderMaterial({
    uniforms:{clock:time},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock;
      varying vec2 coord;
      varying float opacity;
      varying float phase;
      void main(){
        float id=float(gl_InstanceID);
        float channel=mod(id,2.);
        float layer=mod(floor(id*.5),4.);
        float seed=fract((id+1.)*.618034);
        float side=sin(id*4.6);
        float z=mix(45.52,67.12,channel);
        float speed=layer<1. ? .64 : .22;
        float f=fract(clock*speed*(1.+seed*.57)+fract(id*.32851));
        vec3 center;
        vec2 size;
        if(layer<1.){
          center=vec3(71.9-3.5*f,18.9-5.27*f-13.82*f*f,z+side*(2.1+f*.72));
          size=vec2(.55+f*1.64,1.7+f*4.);
          opacity=.28;
        }else{
          float h=(layer<2. ? 10. : 4.)+seed*3.;
          center=vec3(69.2-f*(3.+4.*seed),.42+h*f,z+side*(2.3+2.2*f)+f*.95);
          size=vec2(3.5+f*6.+seed,2.9+f*5.);
          opacity=layer<2. ? .29 : .46;
        }
        opacity*=smoothstep(0.,.16,f)*(1.-smoothstep(.29,1.,f));
        phase=id*13.+f*2.;
        coord=uv*2.-1.;
        vec4 view=modelViewMatrix*vec4(center,1.);
        view.xy+=position.xy*size;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:terrainNoise+`
      varying vec2 coord;
      varying float opacity;
      varying float phase;
      void main(){
        float cloud=noise2(coord*3.+phase)+.37*noise2(coord*8.-phase);
        float density=1.-smoothstep(.0,1.,dot(coord,coord)+.29*(cloud-.7));
        vec3 tint=mix(vec3(.57,.83,.99),vec3(1.),smoothstep(-1.,.65,coord.y+cloud*.3));
        gl_FragColor=vec4(tint,opacity*density);
        #include <colorspace_fragment>
      }`
  });
  const mist=new T.InstancedMesh(new T.PlaneGeometry(),material,mobile?80:144);
  mist.boundingSphere=new T.Sphere(new T.Vector3(68,10,56),20);
  scene.add(mist);
}

// Only the single playable track is staged. Transfer ownership on use.
let staged,expiry;
function model(loader,name){
  return loader.loadAsync(asset('./assets/'+name+'.glb')).then(g=>g.scene);
}
export function stageCore(){
  if(staged)return staged;
  const loader=new GLTFLoader();
  const job=Promise.all([loadDeck(loader),model(loader,'garden'),
    new T.TextureLoader().loadAsync(asset('./assets/limestone.png'))]);
  staged=job;
  job.then(()=>{if(staged===job)expiry=setTimeout(()=>{staged=null},45000)},
           ()=>{if(staged===job)staged=null});
  return job;
}
export async function createIslandRenderer(canvas){
  performance.mark('islandBegin')
  const core=stageCore();
  clearTimeout(expiry);staged=null;
  const loader=new GLTFLoader();
  const load=name=>model(loader,name);
  const legacy=()=>load(models[0]);
  const oldRoster=new URLSearchParams(location.search).get('fleet')==='legacy';
  const roster=models.map((name,id)=>{
    const previous=()=>id?load(name):loadChiyan(loader,legacy);
    if(oldRoster)return previous();
    if(new URLSearchParams(location.search).get('fleet')==='pilot'){
      return loadPair(load,id,true).catch(error=>{
        console.warn('试验资源不可用，恢复 V2.1',name,error);
        return loadPair(load,id);
      });
    }
    return loadPair(load,id).catch(error=>{
      console.warn('恢复旧车',name,error);
      return previous();
    });
  });
  const quality=new URLSearchParams(location.search).get('quality');
  const lite=quality==='performance'&&new URLSearchParams(location.search).get('coast')==='v6';
  const mobile=lite||quality==='mobile'||(quality!=='high'&&(/iPhone|iPad|Android/.test(navigator.userAgent)||navigator.maxTouchPoints>1&&navigator.platform==='MacIntel'));
  const edition=new URLSearchParams(location.search).get('coast');
  const sampleCoast=edition==='v3'||edition==='v6';
  const bayModule=sampleCoast?(edition==='v6'?import('./coast6.js'):import('./coast3.js')):null;
  const coastTask=edition==='v6'&&bayModule&&(mobile||quality==='high')?
    bayModule.then(m=>m.coastKit(load,mobile,look61(mobile?(lite?'performance':'mobile'):'high'))).catch(e=>{console.warn('coast fallback',e);return null}):null;
  const [[island,gardens,rock],...racers]=await Promise.all([core,...roster]);
  if(!island.getObjectByName('Road_Surface_and_Markings')?.geometry?.index?.count||
    !TRACK.checks.length||!TRACK.half||racers.length!==6)throw Error('赛道数据不完整');
  performance.mark('modelsReady');
  if(racers[0].userData.pilot)canvas.dataset.fleet='pilot';
  if(racers[1].userData.mika)canvas.dataset.mika='pilot';
  if(racers[2].userData.shanshan)canvas.dataset.shanshan='pilot';
  if(racers[3].userData.gulu)canvas.dataset.gulu='pilot';
  if(racers[4].userData.shidun)canvas.dataset.shidun='pilot';
  if(racers[5].userData.paopao)canvas.dataset.paopao='pilot';
  rock.wrapS=rock.wrapT=T.RepeatWrapping;
  rock.anisotropy=4;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  const gl=renderer.getContext();
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const integrated=debug&&/Intel|SwiftShader/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  const balanced=integrated&&quality!=='high'&&!mobile;
  canvas.dataset.quality=lite?'performance':mobile?'mobile':balanced?'balanced':'high';
  const fx=edition==='v6'?look61(canvas.dataset.quality):null;
  const coast=coastTask?await coastTask:sampleCoast?await bayModule.then(m=>m.coastKit(load,mobile||balanced,fx))
    .catch(e=>{console.warn('coast fallback',e);return null}):null;
  if(sampleCoast)canvas.dataset.coast=coast?edition:'fallback';
  performance.mark('coastReady');
  const sparks=cinders();
  const present=film(renderer,mobile||balanced,fx);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=mobile?T.PCFSoftShadowMap:T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(58,.5625,.15,425);
  const sky=skyDome();
  scene.add(sky,island);
  scene.fog=new T.Fog(0x94d2fc,34,232);
  const sun=new T.DirectionalLight(0xffe2ba,3.12);
  sun.position.set(-77,113,66);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(lite?1024:mobile?1536:2048);
  sun.shadow.radius=2.25;
  Object.assign(sun.shadow.camera,{left:-157,right:157,top:157,bottom:-157,near:1,far:377});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.062;
  sun.shadow.bias=-.00019;
  const rim=new T.DirectionalLight(0xbadfff,.56);
  rim.position.set(68,45,-74);
  scene.add(sun,rim,new T.HemisphereLight(0xd6ecff,0xffb48c,1.04));
  const time={value:0,breaches:{value:Array.from({length:6},()=>new T.Vector3(0,-200,0))}};
  const bits=new T.InstancedMesh(new T.BoxGeometry(.036,.036,.22),
    new T.MeshBasicMaterial({color:0xffcd61,toneMapped:false}),14);
  const piece=new T.Object3D();
  bits.frustumCulled=false;
  scene.add(bits);
  const rotors=[];
  const effects=new URLSearchParams(location.search).get('fx')!=='off';
  const sample=roadSampler(island.getObjectByName('Road_Surface_and_Markings'));
  const tracks=effects?tyreTracks(scene,sample):null;
  const shadow=roadsterShadow(sun,fx);
  const road=island.getObjectByName('Road_Surface_and_Markings');
  const lagoon=new T.WebGLCubeRenderTarget(mobile?128:256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  for(const node of [...island.children]){
    if(!node.isMesh)continue;
    mapMaterial(node,time,lagoon.texture,shadow,rock,mobile);
    coast?.adapt(node);
    node.receiveShadow=true;
    const moving=node.name.startsWith('petals_');
    if(moving){node.scale.multiplyScalar(1.24);rotors.push(node)}
    node.castShadow=!moving && !['Ocean_and_foam','Road_Surface_and_Markings','twin_falls'].includes(node.name);
    if(node.geometry.index.count>48000)splitScenery(scene,node);
  }
  const cape=coast?.install(scene,time,rock);
  const movingShade=fx?.softShadows&&cape&&!fx.lite?mobileShade(scene,sun,road.material,
    rotors.filter(o=>['petals_21','petals_22'].includes(o.name)),fx):null;
  const trimGarden=garden(scene,gardens,mobile);
  const grade=bayGrade(scene,fx)
  // Sample the actual shoreline and sky once, excluding the reflective surface itself.
  const ocean=island.getObjectByName('Ocean_and_foam');
  ocean.visible=false;
  const probe=new T.CubeCamera(.3,410,lagoon);
  probe.position.set(61,1.55,74);
  sky.position.copy(probe.position);
  probe.update(renderer,scene);
  if(coast?.localSea&&lite)coast.localSea.value=lagoon.texture
  else if(coast?.localSea){
    const local=new T.WebGLCubeRenderTarget(fx.high?128:64,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
    const eye=new T.CubeCamera(.4,330,local)
    eye.position.set(-57,1.5,68);sky.position.copy(eye.position)
    eye.update(renderer,scene)
    coast.localSea.value=local.texture
  }
  ocean.visible=true;
  performance.mark('probeStart');
  const general=roadLight(renderer,scene,sky,mobile);
  const coastal=fx?.hdriLighting&&cape&&gl.getExtension('EXT_color_buffer_float')?roadLight(renderer,scene,sky,mobile,true):general;
  if(fx)canvas.dataset.probe=coastal===general?'base':'fp16';
  scene.environment=general;
  performance.mark('probeEnd');
  // Compile the main-pass variants after the environment is available.
  // The cube probes use different output formats and cannot warm these.
  if(edition==='v6'&&coast&&mobile){
    await renderer.compileAsync(scene.getObjectByName('west_bay'),camera,scene);
  }
  const soft=radialTexture();
  waterfallSpray(scene,time,mobile);
  const cars=racers.map((racer,id)=>makeCar(scene,racer,soft,id));
  if(!cars[0].model.userData.v21)await mountDragon(loader,cars[0],canvas);
  canvas.dataset.lineup=cars.map(c=>c.model.userData.v21?'1':'0').join('');
  if(cars[0].model.userData.redline&&!cars[0].dragon){
    scene.remove(cars[0].group);
    cars[0]=makeCar(scene,await legacy(),soft,0);
  }
  if(cars[0].model.userData.redline)cars[0].redline=rigChiyan(cars[0],loader,canvas);
  else if(cars[0].model.userData.v21){
    canvas.dataset.car=canvas.dataset.fleet||'v21';
    canvas.dataset.huobao=canvas.dataset.fleet||'v21';
  }else canvas.dataset.car='legacy';
  const bench=new URLSearchParams(location.search).has('bench');
  let drawn=0;
  if(bench)cars.forEach((car,id)=>car.model.traverse(node=>{
    if(node.isMesh)node.onBeforeRender=(_renderer,_scene,view)=>{
      if(view===camera)drawn|=1<<id;
    };
  }));
  performance.mark('sceneBuilt');
  canvas.dataset.readyMs=String(Math.round(performance.now()));
  const preview={s:9,lat:0,steer:0,boost:0};
  const focus=new T.Vector3();
  const eye=new T.Vector3(),aim=new T.Vector3(),lastAnchor=new T.Vector3();
  let trailing=false;
  let fieldOfView=58,bank=0;
  return {
    async preheat(grid){
      // Compile and draw the actual grid before the server may start the clock.
      // West bay variants are precompiled above. Limit the next pass to grid
      // materials rather than compiling every hidden sector a second time.
      await Promise.all(cars.map(vehicle=>renderer.compileAsync(vehicle.group,camera,scene)));
      performance.mark('shadersReady');
      this.render(grid,grid.selected,false,0,0);
      if(gl.isContextLost())throw Error('设备图形上下文已丢失');
      const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      gl.flush();
      if(fence)try{
        const deadline=performance.now()+15000;
        while(true){
          const status=gl.clientWaitSync(fence,0,0);
          if(status===gl.CONDITION_SATISFIED||status===gl.ALREADY_SIGNALED)break;
          if(status===gl.WAIT_FAILED||performance.now()>deadline)throw Error('起跑画面初始化失败');
          await new Promise(resolve=>setTimeout(resolve,12));
        }
      }finally{gl.deleteSync(fence)}
      performance.mark('gridReady');
      trailing=false;fieldOfView=58;bank=0;
    },
    render(race,selected,home,t,dt){
      const width=canvas.clientWidth,height=canvas.clientHeight;
      const scale=Math.min(devicePixelRatio||1,lite?1.15:mobile?1.5:balanced?1.8:2,Math.sqrt((lite?430000:mobile?740000:2100000)/(width*height)));
      if(canvas.width!==Math.floor(width*scale)||canvas.height!==Math.floor(height*scale)){
        renderer.setSize(width*scale,height*scale,false);
      }
      time.value=t;
      for(const v of time.breaches.value)v.y=-200;
      if(!home)for(const c of race.cars)if(c.excursion){
        const h=TRACK.at(c.breach+1.8,Math.sign(c.lat)*6.22);
        time.breaches.value[c.id].set(h.x,h.y+.7,h.z);
      }
      for(const rotor of rotors)rotor.rotateX(dt*.74);
      const page=home?document.getElementById('home').dataset.page:null;
      const overview=page==='course';
      if(home)preview.s=overview?65:9;
      const driver=home?preview:race.player;
      const p=TRACK.at(driver.s,driver.lat);
      if(home){
        trailing=false;
        const a=Math.atan2(p.dx,p.dz)+.81+Math.sin(t*.42)*.29;
        if(overview){
          const start=TRACK.at(2),gate=TRACK.at(16);
          camera.position.set(start.x,start.y+4.2,start.z);
          focus.set(gate.x,gate.y+1.45,gate.z);
        }else{
          const range=page==='fleet'?8.55:7.75;
          camera.position.set(p.x+Math.sin(a)*range,p.y+(overview?10:3.45),p.z+Math.cos(a)*range);
          focus.set(p.x,p.y+(page==='fleet' ? .14:.53),p.z);
        }
      }else{
        const bend=Math.min(1,Math.abs(p.curve)*16);
        const dist=7.84-bend*.34+.36*Math.min(1,Math.abs(driver.vel)/27)-.36*T.MathUtils.smoothstep(driver.vel,25,65);
        const ahead=TRACK.at(driver.s+9,driver.lat*.74);
        const behind=TRACK.at(driver.s-dist,driver.lat*.62);
        const axis=Math.atan2(p.dx,p.dz)+clamp(p.curve*3.75+(driver.course||0)*.34+(driver.slip||0)*.12,-.31,.31);
        eye.set(p.x-Math.sin(axis)*dist,behind.y+3.89+bend*.28,p.z-Math.cos(axis)*dist);
        // Keep the camera inside the rails on tight outside lines.
        const lateral=(eye.x-behind.x)*behind.nx+(eye.z-behind.z)*behind.nz;
        const correction=clamp(lateral,-5.28,5.28)-lateral;
        eye.x+=correction*behind.nx;
        eye.z+=correction*behind.nz;
        aim.set(p.x+(ahead.x-p.x)*.16+Math.sin(axis)*6.6,
          -.21+ahead.y*.55+(p.y+p.grade*7)*.45+bend*.07,
          p.z+(ahead.z-p.z)*.16+Math.cos(axis)*6.6);
        // Smooth relative offsets only, without lagging behind a fast moving kart.
        const follow=trailing&&lastAnchor.distanceTo(p)<9?1-Math.exp(-dt*17):1;
        camera.position.sub(lastAnchor).lerp(eye.sub(p),follow).add(p);
        focus.sub(lastAnchor).lerp(aim.sub(p),follow).add(p);
        lastAnchor.copy(p);
        trailing=true;
      }
      camera.aspect=width/height;
      const targetFov=54+11*T.MathUtils.smoothstep(Math.abs(driver.vel||0),6,65)+(driver.boost>0?3:0);
      fieldOfView=home?58:T.MathUtils.damp(fieldOfView,targetFov,9,dt);
      camera.fov=home?48:fieldOfView;
      camera.updateProjectionMatrix();
      camera.lookAt(focus);
      bank=home?0:T.MathUtils.damp(bank,clamp(p.curve*1.13+(driver.roll||0)*.41,-.065,.065),5,dt);
      camera.rotateZ(bank);
      const age=driver.hitTime;
      const bayFX=fx&&!home&&driver.s>=651&&driver.s<=845?fx:null
      const sprayOn=effects&&(!bayFX||bayFX.particles)
      bits.visible=!!(!home&&sprayOn&&age<.26&&driver.impact>.16);
      if(!home&&age<.24)camera.position.y+=.11*driver.impact*Math.sin(age*86)*Math.exp(-12*age);
      if(bits.visible){
        const origin=TRACK.at(driver.s+(driver.hitZ||0),driver.lat+(driver.hitX||0));
        for(let i=0;i<bits.count;i++){
          const a=i*2.4,f=age*(3+i%6)*driver.impact;
          piece.position.set(origin.x+Math.sin(a)*f-p.dx*age*6,origin.y+.38+age*(2+i%5)-age*age*10,origin.z+Math.cos(a)*f-p.dz*age*6);
          piece.rotation.set(a+age*4,a,0);
          piece.scale.setScalar(1-age/.26);
          piece.updateMatrix();bits.setMatrixAt(i,piece.matrix);
        }
        bits.instanceMatrix.needsUpdate=true;
      }
      sky.position.copy(camera.position);
      if(!home&&race.cars.length===1)for(const car of cars)if(car!==cars[selected])setVisibility(car,0);
      for(const car of race.cars){
        const vehicle=cars[car.id];
        vehicle.shadow.visible=car.id!==selected;
        const gap=T.MathUtils.euclideanModulo(driver.s-car.s+TRACK.length/2,TRACK.length)-TRACK.length/2;
        const fade=1-T.MathUtils.smoothstep(gap,1.25,2.82);
        const retired=car.finished!==null&&car.id!==selected;
        setVisibility(vehicle,home ? Number(car.id===selected&&!overview) : (retired?0:gap<10?fade:1));
        if(vehicle.group.visible)pose(vehicle,home?preview:car,t,home,sample,camera,
          !home&&car.finished!==null&&race.ranking()[0].id===car.id,sprayOn,bayFX);
      }
      tracks?.(cars[selected],home?null:driver,race.elapsed);
      if(effects)sparks(cars[selected].jets,t,sprayOn?driver.boost:0);
      shadow.update(renderer,cars[selected]);
      drawn=0;
      trimGarden(camera.position);
      const mix=cape?.(camera,driver.s,home,renderer)||0;
      if(fx){
        scene.environment=mix>.1?coastal:general;
        scene.environmentIntensity=1.-.13*mix;
        scene.fog.near=34+mix*14;scene.fog.far=232+mix*32;
        if(mix>0)movingShade?.(renderer,t)
      }
      grade.value=mix;
      present(scene,camera,driver,dt,mix);
      if(bench)canvas.dataset.six=drawn===63?'1':'0';
    }
  };
}
