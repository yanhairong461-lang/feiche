import {asset} from './assets62.js';
import * as T from 'three';
import {GLTFLoader} from './vendor/three/loaders/GLTFLoader.js';
import {names} from './lineup.js';
import {lacquer} from './sunlight.js';

const {smoothstep:s}=T.MathUtils;
const {sin,cos,exp,abs}=Math;
const pulse=(t,period,center,width)=>exp(-(((t%period-center)/width)**2));
function morph(mesh,displacements){
  const g=mesh.geometry,p=g.attributes.position;
  g.morphTargetsRelative=true;
  g.morphAttributes.position=displacements.map(f=>{
    const array=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++)array.set(f(p.getX(i),p.getY(i),p.getZ(i)),3*i);
    return new T.BufferAttribute(array,3);
  });
  mesh.updateMorphTargets();
  return mesh.morphTargetInfluences;
}

// Measured in the original glTF frame. Smooth masks keep the feet fixed.
// Morph deltas are built once, then interpolated on GPU.
function original(model,id){
  const mesh=model.getObjectByName(names[id]+'_standing'),robot=id===1;
  // Sweep the membranes behind the shoulders in the narrow showroom.
  if(!robot){
    const p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const w=s(abs(x),.137,.41)*s(y,.327,.427)*(1-s(z,-.01,.03));
      const span=Math.max(0,abs(x)-.118);
      // Bend the resting elbow towards the hip and lift the chin.
      const hand=(1-s(x,-.203,-.144))*s(z,-.008,.019)*s(y,.222,.246)*(1-s(y,.351,.416));
      const bend=1.14*hand,dx=x+.198,dz=z-.055;
      const tail=(1-s(z,-.445,-.22))*(1-s(y,.36,.5));
      const face=s(y,.487,.602)*(1-s(abs(x),.174,.266));
      const chin=.165*face;
      const X=x-Math.sign(x)*w*span*(x<0?.554:.43)-.046*s(x,.049,.202)*(1-s(y,.115,.33));
      p.setXYZ(i,X+dx*(cos(bend)-1)+dz*sin(bend)-tail*.024,
        y+.028*w+hand*.015+chin*(z-.022),z-w*span*.44+dz*(cos(bend)-1)-dx*sin(bend)-chin*(y-.59));
    }
    mesh.geometry.computeVertexNormals();
  }
  const mat=mesh.material;
  mat.normalScale.setScalar(robot?.45:.54);
  mat.roughness=robot?.8:.94;
  mat.envMapIntensity=robot?1.1:.59;
  const influences=morph(mesh,[
    (x,y,z)=>{
      const w=s(y,.23,.54);
      return [0,.011*w,.009*w*(1-s(y,.5,.65))];
    },
    (x,y,z)=>{
      const w=robot?s(y,.56,.63):s(y,.49,.63)*(1-s(abs(x),.156,.255));
      return [z*w*.18,0,-(x-.03)*w*.18];
    },
    (x,y,z)=>{
      const w=robot?s(x,.151,.222)*s(y,.249,.315)*(1-s(y,.50,.57)):
        s(x,.125,.22)*s(z,-.008,.043)*(1-s(y,.407,.465))*s(y,.217,.255);
      const X=x-(robot?.176:.128),Y=y-(robot?.516:.447);
      // Close the outer fingers as the wrist turns toward the camera.
      const curl=robot?0:s(x,.253,.324)*s(z,.019,.071);
      const a=robot?1.53:1.74;
      return [w*(X*(cos(a)-1)-Y*sin(a)+curl*(y-.302)*.27),w*(Y*(cos(a)-1)+X*sin(a)-curl*(x-.281)*.32),w*(robot?.083:.126-curl*(z-.079)*.8)];
    },
    (x,y,z)=>{
      if(robot)return [0,0,0];
      const wing=s(abs(x),.13,.42)*s(y,.31,.45)*(1-s(z,-.015,.025));
      const tail=(1-s(z,-.375,-.12))*(1-s(y,.37,.51));
      return [.063*tail,.041*wing+.017*tail,-.101*wing];
    },
    (x,y,z)=>{
      const center=robot?.793:.714;
      const w=robot?s(z,.112,.18)*(1-s(abs(y-center),.062,.126)):
        s(z,.112,.169)*(1-s(abs(y-center),.032,.072))*(1-s(abs(x-.053),.108,.145));
      return [0,w*(center-y)*.89,0];
    }
  ]);
  if(robot){
    mat.emissiveMap=mat.map;mat.emissive.setRGB(.03,.75,1);
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance*=smoothstep(.07,.35,diffuseColor.b-diffuseColor.r);');
    };
  }
  return t=>{
    influences[0]=.52+.46*sin(t*(robot?2.7:2.22));
    influences[1]=.56*sin(t*1.59)+.27*sin(t*.91);
    influences[2]=robot?pulse(t,6.6,1.42,.84)*(.86+.13*sin(t*13)):
      .36+.59*pulse(t,7.7,1.66,1.17)+.034*sin(t*2.35);
    influences[3]=.5+.48*sin(2.68*t+.36*sin(t));
    influences[4]=pulse(t,4.73,2.57,.079)+pulse(t,6.81,4.14,.082);
    if(robot)mat.emissiveIntensity=.42+.32*sin(t*3.6);
  };
}

// Hold the original wide stance. Lift the clenched fist at the elbow and
// rotate the lightning crest about the neck without moving either foot.
function storm(model){
  const mesh=model.getObjectByName('shanshan_standing');
  mesh.material.normalScale.setScalar(.53);
  mesh.material.envMapIntensity=.58;
  const pose=morph(mesh,[
    (x,y,z)=>{
      const w=s(y,.17,.44);
      return [.009*w,.012*w,.006*w];
    },
    (x,y,z)=>{
      const w=s(y,.462,.553),a=.183*w;
      return [(x-.012)*(cos(a)-1)+z*sin(a),-.026*x*w,z*(cos(a)-1)-(x-.012)*sin(a)];
    },
    (x,y,z)=>{
      const w=(1-s(x,-.182,-.086))*s(y,.297,.344)*(1-s(y,.465,.49));
      const a=-.53*w,dx=x+.132,dy=y-.36;
      return [dx*(cos(a)-1)-dy*sin(a),dx*sin(a)+dy*(cos(a)-1),.055*w];
    },
    (x,y,z)=>{
      const w=s(z,.109,.16)*(1-s(abs(y-.641),.038,.07))*(1-s(abs(x-.012),.116,.161));
      return [0,w*(.641-y)*.87,-.008*w];
    }
  ]);
  return t=>{
    pose[0]=.54+.44*sin(t*3.37);
    pose[1]=.53*sin(t*1.8)+.23*sin(t*.97);
    pose[2]=.075+.063*sin(t*3.8)+.84*pulse(t,6.43,1.6,.73);
    pose[3]=pulse(t,4.71,2.32,.074)+pulse(t,7.61,3.68,.069);
  };
}

// The scan faces slightly to its left. Tilt the upper body about the hip,
// with delayed, opposing follow-through at the two feeler tips.
function lunar(driver){
  const mesh=driver.getObjectByName('gulu_standing');
  mesh.material.normalScale.setScalar(.4);
  mesh.material.envMapIntensity=.72;
  const pose=morph(mesh,[
    (x,y,z)=>{
      const w=s(y,.095,.41);
      return [-x*.037*w,.027*w,-z*.032*w];
    },
    (x,y,z)=>{
      const w=s(y,.21,.42);
      return [.114*(z+.05)*w,-.037*x*w,-.114*x*w];
    },
    ...[-1,1].map(side=>(x,y,z)=>{
      const tip=s(side*x,.052,.101)*s(y,.722,.914);
      return [.066*tip,-.035*side*tip,.03*tip];
    }),
    (x,y,z)=>{
      const w=s(z,.085,.151)*(1-s(abs(x-.078),.116,.151))*(1-s(abs(y-.572),.101,.131));
      return [0,(.572-y)*w*.94,-.018*w];
    }
  ]);
  return t=>{
    pose[0]=.47+.43*sin(3.1*t)+.16*pulse(t,6.4,1.6,.37);
    pose[1]=.66*sin(1.84*t)+.26*sin(t);
    pose[2]=.65*sin(t*3.1-.67)+.23*sin(t*4.3);
    pose[3]=.62*sin(t*3.1+.86)-.22*sin(t*4.1);
    pose[4]=pulse(t,4.7,2.22,.087);
  };
}

// Repose only the local copy of V2.1. Detect each leg including its shoe
// using welded connectivity, so the abdomen and shoulder plates stay intact.
function stand(body){
  const g=body.geometry,p=g.attributes.position,idx=g.index.array;
  const parent=Array.from({length:p.count},(_,i)=>i),seen=new Map();
  const root=i=>parent[i]===i?i:(parent[i]=root(parent[i]));
  for(let i=0;i<p.count;i++){
    const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e4)).join('/');
    if(seen.has(key))parent[i]=seen.get(key);
    seen.set(key,i);
  }
  for(let i=0;i<idx.length;i+=3){
    const a=root(idx[i]);
    parent[root(idx[i+1])]=a;parent[root(idx[i+2])]=a;
  }
  const legs=new Set();
  for(let i=0;i<p.count;i++)if(p.getZ(i)>.38&&p.getY(i)<.22)legs.add(root(i));
  for(let i=0;i<p.count;i++){
    if(!legs.has(root(i)))continue;
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const t=s(z,.075,.49);
    p.setXYZ(i,x*(1+t*.3),.091-z*.97,.066+(.098-y)*.54+.032*t);
  }
  p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
}
function standIn(model,id){
  const get=n=>model.getObjectByName(n);
  const body=get('pilot'),head=get('helmet'),eyes=get('eyes')||get('smile');
  stand(body);
  const base=head.position.clone(),arms=[get('arm_l'),get('arm_r')];
  const extras=['feel_l','feel_r','wing_l','wing_r'].map(get).filter(Boolean);
  if(eyes)head.attach(eyes);
  for(const o of extras)if(o.name.startsWith('feel'))head.attach(o);else o.scale.x=.52;
  const motion=(id===4||id===5)?morph(head,[(x,y,z)=>{
    const k=id===5?1-s(z,-.5,-.2):s(y,.23,.36);
    return [k*.074,k*.039,0];
  }]):null;
  return t=>{
    const breath=sin(t*[2,2,3.3,2.83,1.64,2.22][id]);
    const reach=pulse(t,6.8+id*.4,1.8+id*.13,.94);
    const bounce=id===3?.055*sin(t*3.5):.015*breath;
    head.position.y=base.y+bounce;
    head.rotation.y=.16*sin(t*1.53)+.09*reach;
    head.rotation.z=(id===4?.038:.082)*sin(1.9*t);
    head.scale.set(1-bounce*.58,1+bounce*.62,1-bounce*.44);
    if(eyes)eyes.scale.y=1-.935*pulse(t,4.1+id*.17,1.97,.088);
    arms.forEach((a,j)=>{
      const sign=j?-1:1;
      a.rotation.set(1.02-.19*reach,.32*sign,sign*((id===4?.12:.47)+breath*.065+reach*(id===2?1.8:id===4?.42:.45)),'ZXY');
    });
    extras.forEach((o,j)=>o.rotation.z=(j?1:-1)*.138*sin(t*3.1+j));
    if(motion)motion[0]=sin(t*3.15);
  };
}

// Source standing meshes. Weight movement above the planted ankles.
function finalPair(driver,id){
  const rock=id===4,mesh=driver.getObjectByName(names[id]+'_standing');
  // Rest the heavy forearms inward and forward; level the two scanned soles.
  const pos=mesh.geometry.attributes.position,soles=[Infinity,Infinity];
  for(let i=0;i<pos.count;i++){
    const side=Number(pos.getX(i)>0);
    soles[side]=Math.min(soles[side],pos.getY(i));
  }
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const arm=rock?s(abs(x),.25,.302)*s(y,.115,.167)*(1-s(y,.36,.572)):0;
    pos.setXYZ(i,x-Math.sign(x)*.125*arm,y-soles[Number(x>0)]*(1-s(y,.04,.16)),z+.154*arm);
  }
  mesh.geometry.computeBoundingBox();
  mesh.geometry.computeBoundingSphere();
  mesh.material.normalScale.setScalar(rock ? .64 : .35);
  mesh.material.envMapIntensity=rock ? .58 : .85;
  const pose=morph(mesh,[
    (x,y,z)=>{
      const w=s(y,.14,.57);
      return [x*.015*w,w*(rock ? .012 : .018),w*z*.024];
    },
    (x,y,z)=>{
      const w=s(y,.4,.65);
      return [.095*z*w,0,-.095*x*w];
    },
    (x,y,z)=>{
      if(rock){
        const arm=s(abs(x),.29,.48)*(1-s(y,.38,.59));
        const leaf=s(y,.76,.924);
        return [.012*leaf,.015*arm,.025*arm-.018*leaf];
      }
      const fin=s(y,.10,.18)*(1-s(z,-.11,.02))*(1-s(y,.46,.55));
      return [.032*fin,.023*fin,-.038*fin];
    }
  ]);
  return t=>{
    pose[0]=.5+.46*sin(t*(rock?1.86:3.17));
    pose[1]=sin(1.22*t)*.59+pulse(t,8.7,1.34,.65)*.35;
    pose[2]=sin((rock?2.83:4.35)*t)+.14*sin(t*5.1);
  };
}

export async function buildPair(id,pilot,low=false){
  const loader=new GLTFLoader();
  const load=path=>loader.loadAsync(asset('./assets/'+path+'.glb')).then(g=>g.scene);
  const raw=pilot;
  const file=(raw?'pilot/':'v21/')+names[id];
  const [kart,driver]=await Promise.all([load(file+'_kart'+Number(low)),
    load(raw?'lobby/'+names[id]:file+'_driver'+Number(low))]);
  const animate=raw&&id>=4?finalPair(driver,id):raw&&id===3?lunar(driver):raw&&id===2?storm(driver):raw?original(driver,id):standIn(driver,id);
  const root=new T.Group();
  root.add(driver,kart);
  for(const o of [kart,driver])o.traverse(m=>{
    if(!m.isMesh)return;
    m.castShadow=m.receiveShadow=true;
    if(!raw||o===kart)lacquer(m,id);
  });
  animate(0);
  const box=new T.Box3().setFromObject(driver,true);
  const scale=(raw&&id===4?1.87:[2.31,2.10,1.99,2,2.18,2.02][id])/(box.max.y-box.min.y);
  driver.scale.setScalar(scale);
  driver.position.set(raw&&id>=4?(id===4?-.99:-.92):raw&&id===3?-1.076:id===0?-1.044:-1.035,-box.min.y*scale,.48);
  driver.rotation.y=raw&&id>=4?(id===4 ? .13 : .26):raw&&id===3?.12:raw&&id===0?.31:.47;
  kart.scale.setScalar(raw&&id===3?.806:[.791,.78,.748,.735,.726,.76][id]);
  kart.rotation.y=-.53;
  kart.position.set(raw&&id===3?.919:id===0?.922:.855,0,.02);
  if(raw&&id===4){kart.position.x=.90;kart.position.z=-.52;driver.position.z=.64}
  kart.position.y=-new T.Box3().setFromObject(kart,true).min.y;
  const body=kart.getObjectByName('coachwork'),base=body.position.y;
  const lights=kart.getObjectByName('running_lights');
  if(lights){
    lights.material=lights.material.clone();
    lights.material.emissive.set([0xffab26,0x34f8ff,0xffdc64,0xd465ff,0xffe098,0x38dcff][id]);
  }
  const glow={value:0};
  if([1,3,5].includes(id)){
    const mat=body.material,original=mat.onBeforeCompile;
    mat.customProgramCacheKey=()=>'showcoat'+id;
    mat.onBeforeCompile=shader=>{
      original(shader);
      shader.uniforms.flow=glow;
      shader.fragmentShader='uniform float flow;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float glowMask=smoothstep(.08,.29,diffuseColor.b-diffuseColor.r);
        outgoingLight+=vec3(${id===3?'.67,.12,1.':'.03,.82,1.'})*glowMask*(.12+.58*pow(.5+.5*cos(shellPoint.z*6.+flow),6.));
        #include <opaque_fragment>`);
    };
  }
  const update=t=>{
    animate(t);
    glow.value=t*(id===1?4.5:2.9);
    const rev=pulse(t,9.72,1.52,.38);
    body.position.y=base+(id===2?.023*sin(t*3.42):id===3?.024*sin(t*2.52):id===4?.008*sin(t*18):id===0?.0035*sin(t*36)+.013*rev:0);
    if(lights)lights.material.emissiveIntensity=.76+.18*sin(t*3.24)+rev*.66;
  };
  return {id,raw,root,driver,kart,update};
}
