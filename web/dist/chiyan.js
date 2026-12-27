import * as T from 'three';

const asset=level=>'./assets/cars/chiyan_fit_lod'+level+'.glb';
const column=new T.Vector3(0,1,3).normalize();

export async function loadChiyan(loader,legacy){
  const q=new URLSearchParams(location.search);
  const mode=q.get('car');
  if(mode==='v09'||q.get('huobao')==='legacy')return legacy();
  const level=mode==='low'?1:0;
  try{
    const {scene}=await loader.loadAsync(asset(level));
    scene.userData.redline={level,pilotScale:1.15,fixed:mode==='low'||mode==='high'};
    return scene;
  }catch(error){
    console.warn('赤焰号载入失败，使用旧车',error);
    return legacy();
  }
}

// Each swingarm pivots at its inner joint. Match the outer joint to the wheel's
// displacement from the road sampler without accumulating rotations.
function follow(node,wheel,shock){
  const rest=wheel.userData.rest;
  const inset=wheel.name.includes('front') ? .133:.254;
  const base=rest.clone();
  base.x-=Math.sign(rest.x)*(inset+(shock ? .093:0));
  if(shock)base.z+=.076;
  base.sub(node.position);
  const length=base.length(),axis=base.clone().normalize(),delta=new T.Vector3();
  return ()=>{
    delta.subVectors(wheel.position,rest).add(base);
    node.scale.setScalar(delta.length()/length);
    node.quaternion.setFromUnitVectors(axis,delta.normalize());
  };
}

export function rigChiyan(car,loader,canvas){
  const {model,wheels}=car,config=model.userData.redline;
  const find=name=>model.getObjectByName(name);
  const rim=find('steering'),brakes=find('brake_lights').material;
  const arms=wheels.flatMap(w=>['link','strut'].map(kind=>
    follow(find(w.name.replace('wheel',kind)),w,kind==='strut')));
  const nodes=model.children.filter(o=>o.isMesh);
  const variants=[null,null];
  let level=config.level,requested=config.fixed,prevTime,prevSpeed,brakeUntil=0;
  variants[level]=nodes.map(o=>o.geometry);
  canvas.dataset.car='v010-lod'+level;
  return (c,time,home,distance)=>{
    if(!requested&&distance>12&&!home){
      requested=true;
      loader.loadAsync(asset(1)).then(({scene})=>{
        variants[1]=nodes.map(o=>scene.getObjectByName(o.name).geometry);
        // LODs share the exact same atlas. Keep the live materials and pivots.
        const materials=new Set(scene.children.map(o=>o.material));
        for(const mat of materials)mat.dispose();
      }).catch(e=>console.warn('赤焰号保留近景网格',e));
    }
    const next=config.fixed?level:Number(variants[1]&&!home&&distance>(level===1?10:14)||false);
    if(next!==level){
      nodes.forEach((node,i)=>node.geometry=variants[next][i]);
      level=next;
      canvas.dataset.car='v010-lod'+level;
    }
    for(const update of arms)update();
    rim.quaternion.setFromAxisAngle(column,.46*(car.steerInput||0));
    const dt=time-prevTime;
    if(dt>0&&dt<.3&&(prevSpeed-c.vel)>2*dt)brakeUntil=time+.16;
    const braking=!home&&(c.drift||time<brakeUntil||c.finished!=null);
    brakes.emissiveIntensity=braking?4.2:.32;
    prevSpeed=c.vel;
    prevTime=time;
  };
}
