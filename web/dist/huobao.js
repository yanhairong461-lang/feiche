import * as T from 'three';
const clamp=T.MathUtils.clamp;

function createPilot(gltf){
  const root=gltf.scene, driver=root.getObjectByName('huobao_v09');
  const drive=T.AnimationClip.findByName(gltf.animations,'huobao_drive');
  const win=T.AnimationClip.findByName(gltf.animations,'huobao_victory');
  if(!driver?.isSkinnedMesh || driver.skeleton.bones.length!==37 || !drive || !win)
    throw new Error('Invalid Huobao rig');
  driver.material.envMapIntensity=.46;
  driver.receiveShadow=true;
  driver.frustumCulled=false;
  const mixer=new T.AnimationMixer(root);
  const arm=/^(upper|fore|hand)[LR]\./;
  const face=/^(head|neck|eye[LR]|brow[LR]|lid[LR]|ear[LR]|jaw)\./;
  // Use the authored steering sweep as a lookup. Idle and wing motion run on wall time.
  function layer(clip,title,predicate){
    const tracks=clip.tracks.filter(k=>predicate(k.name));
    if(!tracks.length)throw new Error('Missing animation '+title);
    return mixer.clipAction(new T.AnimationClip(title,clip.duration,tracks)).play();
  }
  const arms=layer(drive,'steer',n=>arm.test(n)&&n.includes('R.'));
  const left=layer(drive,'left',n=>arm.test(n)&&n.includes('L.'));
  const breathing=layer(drive,'seat',n=>!arm.test(n)&&!n.startsWith('head.'));
  const head=layer(drive,'gaze',n=>n.startsWith('head.'));
  const celebration=layer(win,'salute',n=>arm.test(n)&&/L\./.test(n)||face.test(n));
  const pivot=driver.skeleton.bones.find(b=>b.name==='head');
  const chest=driver.skeleton.bones.find(b=>b.name==='chest');
  for(const a of [arms,left,breathing,head,celebration])a.paused=true;
  const baseHead=pivot.quaternion.clone(),baseChest=chest.quaternion.clone();
  const rot=new T.Quaternion(),roll=new T.Vector3(0,0,1);
  let wonAt=null;
  return {root,update(t,turn,bend,home,boost,drift,winner){
    if(winner){wonAt??=t;}else wonAt=null;
    const since=wonAt===null?0:Math.min(3,t-wonAt);
    const weight=Math.min(1,since*3,(3-since)*3);
    const sample=clamp(turn*.91+bend*.4,-1,1);
    arms.time=T.MathUtils.euclideanModulo(Math.asin(sample)*3/(2*Math.PI),3);
    breathing.time=t%3;
    left.time=arms.time;
    left.setEffectiveWeight(1-weight);
    head.time=home ? .57+.16*Math.sin(t) : arms.time;
    celebration.time=since;
    celebration.setEffectiveWeight(weight);
    // The winning gesture is layered on the seated lower body.
    head.setEffectiveWeight(1-weight*.88);
    pivot.quaternion.copy(baseHead);
    chest.quaternion.copy(baseChest);
    mixer.update(0);
    baseHead.copy(pivot.quaternion);
    baseChest.copy(chest.quaternion);
    // Rotation about a bone-local rest axis. Restore from the sampled clip every tick.
    pivot.quaternion.multiply(rot.setFromAxisAngle(roll,(boost ? .079 : 0)+.023*Math.sin(t*2.1)));
    chest.quaternion.multiply(rot.setFromAxisAngle(roll,-turn*(drift ? .06 : .017)));
  }};
}

export async function mountDragon(loader,car,canvas){
  const query=new URLSearchParams(location.search);
  const fixed=query.get('huobao');
  if(fixed==='legacy')return;
  const low=fixed==='low';
  const url=level=>'./assets/characters/huobao_v09_lod'+level+'.glb';
  let first;
  try{first=createPilot(await loader.loadAsync(url(low?1:0)));}
  catch(e){console.warn('火宝沿用原版模型',e);return;}
  const old=car.model.userData.redline?[]:['huobao','huobao_head','wing_l','wing_r'].map(n=>car.model.getObjectByName(n));
  if(old.some(o=>!o))return;
  const pilots=[null,null];
  const mount=(p,i)=>{
    const scale=car.model.userData.redline?.pilotScale??1;
    p.root.scale.setScalar(scale);
    p.root.position.y=-.042*(scale-1);
    p.root.visible=false;
    car.model.add(p.root);
    pilots[i]=p;
    car.opacity=undefined;
  };
  mount(first,low?1:0);
  let requested=false,last=low?1:0,prev,steer=0;
  car.dragon=(c,t,home,bend,distance,winner)=>{
    if(!requested&&!fixed&&distance>12){
      requested=true;
      loader.loadAsync(url(1)).then(createPilot).then(p=>mount(p,1))
        .catch(e=>console.warn('保留近景模型',e));
    }
    const useLow=pilots[1]&&(low||(!home&&distance>(last===1?10:13)));
    const i=useLow?1:0;
    for(const o of old)o.visible=false;
    for(const p of pilots)if(p)p.root.visible=p===pilots[i];
    if(i!==last||!canvas.dataset.huobao)canvas.dataset.huobao='v09-lod'+i;
    last=i;
    const elapsed=prev===undefined?0:Math.max(0,t-prev);
    prev=t;
    steer+=(clamp(c.steer||0,-1,1)-steer)*(1-Math.exp(-elapsed*14));
    car.steerInput=clamp(steer*.91+bend*.4,-1,1);
    pilots[i].update(t,steer,bend,home,c.boost>0,c.drift,winner);
  };
  canvas.dataset.huobao='v09-lod'+last;
}
