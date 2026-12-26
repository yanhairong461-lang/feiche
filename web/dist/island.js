import * as T from 'three';
import { GLTFLoader } from './vendor/three/loaders/GLTFLoader.js';
import { TRACK, clamp } from './race.js';

const models = ['huobao_p1','Mika_Trike','Shanshan_Buggy','Gulu_UFO','Shidun_Pickup','Paopao_Waterwing'];

function skyDome(){
  return new T.Mesh(new T.SphereGeometry(350,32,18),new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 direction;
      float hash(vec2 uv){return fract(52.982*fract(dot(uv,vec2(.06711,.005837))));}
      float noise(vec2 uv){
        vec2 i=floor(uv),f=fract(uv);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(direction);
        vec3 col=mix(vec3(.61,.89,1.),vec3(.024,.31,.97),smoothstep(-.045,.42,d.y));
        vec2 uv=d.xz*2.6/max(.09,d.y+.12);
        float puff=noise(uv)*.61+noise(uv*2.1)*.26+noise(uv*5.2)*.1+noise(uv*12.)*.03;
        float light=smoothstep(.55,.81,puff);
        col=mix(col,mix(vec3(.69,.85,1.),vec3(1.),light),smoothstep(.55,.71,puff)*smoothstep(.005,.09,d.y));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }));
}

// A small linear HDR sky with broad studio highlights for enamel and metal.
function reflections(){
  const width=256, height=128;
  const data=new Float32Array(width*height*4);
  for(let y=0;y<height;y++){
    const h=y/height;
    for(let x=0;x<width;x++){
      const streak=Math.pow(Math.max(0,Math.cos(x/width*8*Math.PI)),10);
      const light=streak*Math.exp(-Math.pow((h-.62)*14,2))*4;
      const color=h<.48?[.22,.15,.2]:[.9-h*.58,.93-h*.36,1.1];
      data.set([...color.map(c=>c+light),1],(y*width+x)*4);
    }
  }
  const map=new T.DataTexture(data,width,height,T.RGBAFormat,T.FloatType);
  map.mapping=T.EquirectangularReflectionMapping;
  map.needsUpdate=true;
  return map;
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
    float warp=noise2(uv*.53)+.34*noise2(uv*1.7)+.095*noise2(uv*6.);
    vec2 warped=uv+vec2(.53,.47)*warp;
    float beds=warped.y*.58+.048*warped.x+.26*noise2(uv*.18);
    float layers=fract(beds);
    float fissure=stoneVeins(warped*vec2(.31,.21));
    float crack=(1.-smoothstep(.008,.047,fissure))*(1.-smoothstep(.48,.73,warp));
    float strata=smoothstep(0.,.034,layers)*(1.-smoothstep(.91,1.,layers));
    float grain=noise2(uv*3.5)*.13+noise2(uv*14.)*.067;
    vec3 rock=mix(vec3(.57,.57,.77),vec3(1.13,.94,.81),noise2(warped*.6));
    diffuseColor.rgb*=rock*(.75+grain+.18*strata-.43*crack+.09*noise2(vec2(floor(beds),2.)));
    float moss=smoothstep(.83,1.03,warp)*smoothstep(.53,.94,noise2(point.xz*.46));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.139,.257,.035),moss*.7);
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
      float fresnel=.11+.64*pow(1.-max(dot(N,V),0.),3.);
      vec3 blue=mix(vec3(.009,.23,.62),vec3(.008,.74,.65),noise2(uv*.043));
      float crest=smoothstep(.65,.84,a*.55+b*.45);
      float sparkle=pow(max(0.,dot(reflected,normalize(vec3(-.53,.36,.66)))),110.);
      diffuseColor.rgb=mix(blue,reflection,fresnel)+vec3(.48,.77,.86)*crest+vec3(1.,.87,.59)*sparkle;
    }`,
  twin_falls:`
    float shift=.068*sin(point.y*.91+point.z*2.+clock*3.8);
    float flow=noise2(vec2((point.z+shift)*8.6,point.y*.56+clock*5.8));
    float jets=noise2(vec2(point.z*3.,point.y*.19+clock*2.9));
    float foam=smoothstep(.4,.93,flow*.6+jets*.4);
    diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.51,.74,.97),vec3(.86,1.,1.),foam);
    diffuseColor.rgb+=.26*(1.-smoothstep(1.,7.3,point.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.99,1.),smoothstep(18.1,20.45,point.y)*flow);`,
  coral_limestone:cliffTexture,
  Clifftop_Coastal_Road_Support:cliffTexture,
  Multi_Level_Landmark_Islands:cliffTexture,
  hibiscus_gardens:`
    diffuseColor.rgb*=.86+.27*noise2(point.xz*6.+point.y);
  `,
  Road_Surface_and_Markings:`
    if(diffuseColor.b<.24 && diffuseColor.r<.2){
      vec2 grain=floor(point.xz*46.);
      float sand=fract(52.982*fract(dot(grain,vec2(.06711,.005837))));
      diffuseColor.rgb=diffuseColor.rgb*vec3(1.28,1.01,1.05)+(sand-.5)*.032;
    }
    if(diffuseColor.b>.65 && diffuseColor.r<.48) diffuseColor.rgb*=2.;`
};

function mapMaterial(node,time,lagoon){
  const mat=node.material.clone();
  // The original strip exporter contains both windings, including the painted kerbs.
  mat.side=T.DoubleSide;
  mat.shadowSide=T.DoubleSide;
  mat.roughness=.79;
  mat.envMapIntensity=.15;
  const code=surfaceShaders[node.name];
  mat.customProgramCacheKey=()=>code || 'terrain';
  mat.onBeforeCompile=shader=>{
    if(node.name==='Road_Surface_and_Markings'){
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));');
    }
    if(!code)return;
    shader.uniforms.clock=time;
    const ocean=node.name==='Ocean_and_foam';
    if(ocean)shader.uniforms.lagoon={value:lagoon};
    const uniforms=ocean?'uniform samplerCube lagoon;\n':'';
    shader.vertexShader='varying vec3 point;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\npoint=position;');
    shader.fragmentShader=uniforms+terrainNoise+'varying vec3 point; uniform float clock;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>','#include <color_fragment>\n'+code);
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
    mat.envMapIntensity=1.86;
    mat.roughness=.19;
  }
  if(paint)mat.envMapIntensity=.48;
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
        vec3 env=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float edge=pow(1.-max(dot(normalize(vViewPosition),normal),0.),3.);
        float ribbon=exp(-pow(abs(env.y-.33-.13*env.x)*15.,2.));
        float softbox=exp(-pow(abs(env.y-.76)*6.,2.));
        ${metal?'outgoingLight*=.44+.53*smoothstep(-.08,.13,env.y);':'outgoingLight*=vec3(1.,.74,.77);'}
        outgoingLight+=vec3(.81,.88,1.)*(.12*edge+.12*softbox+${metal?'.74':'.16'}*ribbon);
        #include <opaque_fragment>`);
    }
  };
}

function makeCar(scene,model,soft){
  const wheels=[], wings=[];
  model.traverse(part=>{
    if(!part.isMesh)return;
    part.receiveShadow=true;
    part.material.side=T.DoubleSide;
    part.material.envMapIntensity=part.material.metalness>.5?1.55:.47;
    dragonFinish(part);
    if(part.name.startsWith('wheel_')){
      part.rotation.reorder('YXZ');
      wheels.push(part);
    }
    if(part.name.startsWith('wing_'))wings.push(part);
  });
  const head=model.getObjectByName('huobao_head');
  const group=new T.Group();
  group.add(model);
  scene.add(group);
  const shadow=new T.Mesh(new T.PlaneGeometry(3.38,4.54),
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
  for(const side of [-1,1]){
    const jet=new T.Mesh(new T.PlaneGeometry(1.08,2.45),flame);
    jet.rotation.x=-Math.PI/2;
    jet.position.set(side*.365,.27,-1.225);
    jets.add(jet);
    const glow=new T.Sprite(new T.SpriteMaterial({map:soft,color:0xff8730,blending:T.AdditiveBlending,depthWrite:false}));
    glow.position.set(side*.365,.29,-.13);
    glow.scale.setScalar(.61);
    glow.material.opacity=.78;
    jets.add(glow);
  }
  jets.position.z=head?-1.73:-1.37;
  const smoke=Array.from({length:10},()=>{
    const puff=new T.Sprite(new T.SpriteMaterial({map:soft,color:0xf2f7ff,depthWrite:false}));
    group.add(puff);
    return puff;
  });
  return {group,model,head,eyes:model.getObjectByName('iris'),wheels,wings,jets,smoke,shadow};
}

// Proximity fade keeps a pursuing car from filling the chase camera.
function setVisibility(vehicle,opacity){
  vehicle.group.visible=opacity>0;
  if(!vehicle.group.visible||opacity===vehicle.opacity)return;
  vehicle.opacity=opacity;
  vehicle.model.traverse(node=>{
    if(!node.isMesh)return;
    node.material.transparent=opacity<1;
    node.material.opacity=opacity;
  });
  vehicle.shadow.material.opacity=.83*opacity;
}

function pose(vehicle,c,time,home){
  const {group,model,head,wheels,wings,jets,smoke}=vehicle;
  const q=TRACK.at(c.s,c.lat);
  const yaw=Math.atan2(q.dx,q.dz);
  group.position.set(q.x,q.y+.139,q.z);
  group.rotation.set(-Math.atan(q.grade),yaw,0,'YXZ');
  const turn=c.steer||0;
  model.rotation.y=turn*(c.drift ? .28 : .074);
  model.rotation.z=-turn*.037;
  if(head){
    const glance=Math.pow(Math.max(0,Math.cos(time*1.25)),4);
    head.rotation.y=home ? .32+.14*Math.sin(time) : -.40+turn*.48-.98*glance-(c.drift ? .32 : 0);
    head.rotation.z=-turn*.13+.029*Math.sin(time*3);
    head.rotation.x=.037*Math.sin(time*2.1);
    vehicle.eyes.scale.y=1-.89*Math.pow(Math.max(0,Math.sin(time*1.84)),172);
    for(const wing of wings){
      wing.rotation.z=Math.sign(wing.position.x)*(.093*Math.sin(time*5)+.09*turn);
      wing.rotation.y=Math.sign(wing.position.x)*(.39+.14*Math.cos(time*5)+(c.boost>0 ? .27 : 0));
    }
    for(const wheel of wheels){
      const right=wheel.name.endsWith('_r');
      wheel.rotation.set((right?-1:1)*c.s/wheel.position.y,
        (right?Math.PI:0)+(wheel.name.includes('front')?turn*.32:0),0,'YXZ');
    }
  }
  jets.visible=c.boost>0 && vehicle.opacity>.66;
  jets.rotation.y=model.rotation.y;
  jets.position.x=jets.position.z*Math.sin(model.rotation.y);
  jets.scale.z=.94+.08*Math.sin(time*42);
  smoke.forEach((puff,i)=>{
    puff.visible=vehicle.opacity>.66 && Boolean(c.drift||c.boost>0);
    if(!puff.visible)return;
    const f=(time*1.84+Math.floor(i/2)*.2)%1;
    puff.position.set((i%2?1:-1)*(.83+f*.33)-turn*.56,.14+f*.24,-1.09-2.6*f);
    puff.scale.set(.52+f,.34+.66*f,1);
    puff.material.opacity=.44*(1-f);
  });
}

function waterfallSpray(scene,soft){
  const mist=new T.Group();
  scene.add(mist);
  for(const z of [52.8,59.8]){
    for(let i=0;i<17;i++){
      const spray=new T.Sprite(new T.SpriteMaterial({
        map:soft,transparent:true,color:0xddfaff,depthWrite:false
      }));
      mist.add(spray);
      spray.userData.center=z;
    }
  }
  return t=>{
    mist.children.forEach((spray,i)=>{
      const phase=(t*(.23+.035*(i%5))+i*.618)%1;
      const rising=i%4===0;
      const w=rising?2.2+phase*2.8:3.4+phase*6.3;
      spray.position.set(69.4-phase*3.4,rising?17.6-phase*6.8:phase*8.4,
        spray.userData.center+Math.sin(i*2.6+t*.54)*(2.48+phase));
      spray.scale.set(w,w*.88,1);
      spray.material.opacity=(rising ? .19 : .46)*Math.sin(phase*Math.PI);
    });
  };
}

export async function createIslandRenderer(canvas){
  const loader=new GLTFLoader();
  const [island,...racers]=await Promise.all(['windmill_p1',...models].map(
    name=>loader.loadAsync('./assets/'+name+'.glb').then(result=>result.scene)
  ));
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(58,.5625,.15,425);
  const sky=skyDome();
  scene.add(sky,island);
  scene.fog=new T.Fog(0xaadfff,64,285);
  scene.environment=reflections();
  const sun=new T.DirectionalLight(0xffe1b6,2.28);
  sun.position.set(-66,128,52);
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.radius=2.25;
  Object.assign(sun.shadow.camera,{left:-108,right:108,top:108,bottom:-108,near:2,far:320});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.062;
  sun.shadow.bias=-.00019;
  scene.add(sun,new T.HemisphereLight(0xd4e6ff,0xffc8cd,1.23));
  const time={value:0};
  const rotors=[];
  const lagoon=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  for(const node of [...island.children]){
    if(!node.isMesh)continue;
    mapMaterial(node,time,lagoon.texture);
    node.receiveShadow=true;
    const moving=node.name.startsWith('petals_');
    if(moving)rotors.push(node);
    node.castShadow=!moving && !['Ocean_and_foam','Road_Surface_and_Markings','twin_falls'].includes(node.name);
    if(node.geometry.index.count>48000)splitScenery(scene,node);
  }
  // Sample the actual shoreline and sky once, excluding the reflective surface itself.
  const ocean=island.getObjectByName('Ocean_and_foam');
  ocean.visible=false;
  const probe=new T.CubeCamera(.3,410,lagoon);
  probe.position.set(61,1.55,74);
  sky.position.copy(probe.position);
  probe.update(renderer,scene);
  ocean.visible=true;
  const soft=radialTexture();
  const updateMist=waterfallSpray(scene,soft);
  const cars=racers.map(racer=>makeCar(scene,racer,soft));
  const preview={s:9,lat:0,steer:0,boost:0};
  const focus=new T.Vector3();
  let fieldOfView=58;
  return {
    render(race,selected,home,t,dt){
      const width=canvas.clientWidth,height=canvas.clientHeight;
      const scale=Math.min(devicePixelRatio||1,2,Math.sqrt(2100000/(width*height)));
      if(canvas.width!==Math.floor(width*scale)||canvas.height!==Math.floor(height*scale)){
        renderer.setSize(width*scale,height*scale,false);
      }
      time.value=t;
      updateMist(t);
      for(const rotor of rotors)rotor.rotateX(dt*.74);
      const driver=home?preview:race.player;
      const p=TRACK.at(driver.s,driver.lat);
      if(home){
        const a=Math.atan2(p.dx,p.dz)+.81+Math.sin(t*.42)*.29;
        camera.position.set(p.x+Math.sin(a)*7.96,p.y+3.68,p.z+Math.cos(a)*7.96);
        focus.set(p.x,p.y-.21,p.z);
      }else{
        const ahead=TRACK.at(driver.s+9,driver.lat);
        const angle=Math.atan2(p.dx,p.dz)+clamp(p.curve*1.9,-.115,.115);
        const dist=7.8;
        camera.position.set(p.x-Math.sin(angle)*dist,p.y+3.48-dist*p.grade,p.z-Math.cos(angle)*dist);
        focus.set(p.x+(ahead.x-p.x)*.51+Math.sin(angle)*4,p.y+.91+p.grade*8.5,
                  p.z+(ahead.z-p.z)*.51+Math.cos(angle)*4);
      }
      camera.aspect=width/height;
      const targetFov=driver.boost>0?65:58;
      fieldOfView=home?58:T.MathUtils.damp(fieldOfView,targetFov,9,dt);
      camera.fov=home?51:fieldOfView;
      camera.updateProjectionMatrix();
      camera.lookAt(focus);
      sky.position.copy(camera.position);
      for(const car of race.cars){
        const vehicle=cars[car.id];
        const gap=T.MathUtils.euclideanModulo(driver.s-car.s+TRACK.length/2,TRACK.length)-TRACK.length/2;
        const fade=1-T.MathUtils.smoothstep(gap,1.45,3.3);
        setVisibility(vehicle,home ? Number(car.id===selected) : (gap<10 ? fade : 1));
        if(vehicle.group.visible)pose(vehicle,home?preview:car,t,home);
      }
      renderer.render(scene,camera);
    }
  };
}
