import * as T from 'three';

export const names=['huobao','mika','shanshan','gulu','shidun','paopao'];
export const ports=[[.327,.304,1.522],[.526,.476,1.451],[.321,.432,1.274],
  [.386,.583,1.213],[.412,.437,1.512],[.361,.346,1.467]];

// All V2.1 parts carry the same checked atlas. Keep the materials independent
// for per-car fades, but share texture objects within one renderer.
const atlases=new WeakMap();
function shareAtlas(load,model){
  const atlas=atlases.get(load)||{};
  atlases.set(load,atlas);
  model.traverse(node=>{
    if(!node.isMesh)return;
    const m=node.material;
    if(m.name!=='v21_coach')return;
    for(const [slot,key] of [['map','color'],['normalMap','normal'],['roughnessMap','orm'],['metalnessMap','orm'],['aoMap','orm']]){
      if(!m[slot])continue;
      atlas[key]??=m[slot];
      m[slot]=atlas[key];
    }
  });
}

async function pair(load,name,lod,pilot){
  const folder=pilot?'pilot/':'v21/';
  const [kart,driver]=await Promise.all(['kart','driver'].map(type=>load(folder+name+'_'+type+lod)));
  kart.add(driver);
  if(!pilot)shareAtlas(load,kart);
  return kart;
}

export async function loadPair(load,id,experiment=false){
  const pilot=experiment&&id>=0&&id<names.length;
  const model=await pair(load,names[id],0,pilot);
  if(pilot&&id===0){
    const head=model.getObjectByName('helmet');
    if(head?.morphTargetDictionary?.Blink==null)throw Error('Pilot face missing');
    model.userData.pilot=true;
  }
  if(pilot&&id===1){
    for(const part of ['helmet','pilot','arm_l','arm_r','seat','steering','brake_lights']){
      if(!model.getObjectByName(part))throw Error('Missing Mika component '+part);
    }
    model.userData.mika=true;
  }
  if(pilot&&id>=2){
    for(const part of ['helmet','pilot','arm_l','arm_r','seat','steering','brake_lights','running_lights',
      'wheel_front_l','wheel_front_r','wheel_back_l','wheel_back_r']){
      if(!model.getObjectByName(part)?.isMesh)throw Error('Missing '+names[id]+' component '+part);
    }
    if(id===3&&(!model.getObjectByName('feel_l')||!model.getObjectByName('feel_r')))throw Error('Missing feelers');
    if(id===5&&!model.getObjectByName('tail')?.isMesh)throw Error('Missing rearfix tail');
    model.userData[names[id]]=true;
  }
  const nodes=[];
  model.traverse(node=>{if(node.isMesh)nodes.push(node)});
  const near=nodes.map(node=>node.geometry);
  let far,requested=false,distant=false;
  model.userData.v21=(distance,home)=>{
    if(!requested&&!home&&distance>15){
      requested=true;
      pair(load,names[id],1,pilot).then(other=>{
        far=nodes.map(node=>other.getObjectByName(node.name).geometry);
        other.traverse(o=>{if(o.isMesh)o.material.dispose()});
      }).catch(error=>console.warn('保留近景模型',error));
    }
    if(!far)return;
    const next=!home&&distance>(distant?12:17);
    if(next===distant)return;
    nodes.forEach((node,j)=>node.geometry=(next?far:near)[j]);
    distant=next;
  };
  return model;
}

export function seatDriver(model,id){
  const find=n=>model.getObjectByName(n);
  const head=find('helmet'),body=find('pilot'),rim=find('steering');
  const brake=find('brake_lights');
  const eyes=find('eyes')||find('smile');
  const headRest=head.position.clone();
  const feelers=[],wings=[];
  const arms=['l','r'].map(side=>{
    const antenna=find('feel_'+side),wing=find('wing_'+side);
    if(antenna){head.attach(antenna);feelers.push(antenna)}
    if(wing)wings.push(wing);
    const arm=find('arm_'+side);
    const grip=new T.Vector3(side==='l' ? .223:-.223,0,0);
    const rest=grip.clone().add(rim.position).sub(arm.position);
    const length=rest.length();
    return {arm,grip,axis:rest.normalize(),length};
  });
  const tail=find('tail');
  if(model.userData.pilot)head.attach(find('ivory'));
  else if(eyes)head.attach(eyes);
  const target=new T.Vector3();
  const response=[.85,1,1.3,1.1,.57,1.16][id];
  let turn=0,prev,velocity=0,brakeUntil=0;
  return (c,t,home,bend,distance,winner)=>{
    model.userData.v21(distance,home);
    const dt=Math.max(0,t-(prev??t));
    prev=t;
    const rack=c.frontAngle==null?c.steer:c.frontAngle/.43;
    turn+=(T.MathUtils.clamp(rack||0,-1,1)-turn)*(1-Math.exp(-14*dt));
    const lean=T.MathUtils.clamp(turn*.039+(c.slip||0)*.12,-.087,.087)*response;
    const wave=Math.sin(t*2.5*response);
    const boost=c.boost>0;
    head.position.copy(headRest);
    head.position.y+=.012*wave+(winner ? .038*Math.sin(9*t):0);
    head.position.x+=lean*.61;
    head.rotation.set(.024*wave+(boost ? .095:0),home ? .31+.13*wave:T.MathUtils.clamp(.47*bend+.3*turn,-.46,.46),-lean,'YXZ');
    if(model.userData.shanshan){
      // The lightning crest sits high and the driver's chin clears a raised fist.
      head.position.x=headRest.x+lean*.2;
      head.rotation.set(.014*wave+(boost ? .044:0),head.rotation.y*.58,-lean*.48,'YXZ');
    }
    if(model.userData.gulu){
      head.position.x=headRest.x+lean*.35;
      head.rotation.set(.018*wave+(boost ? .038:0),head.rotation.y*.69,-lean*.67,'YXZ');
    }
    if(model.userData.shidun||model.userData.paopao){
      const rock=model.userData.shidun;
      head.position.x=headRest.x+lean*(rock ? .18 : .32);
      head.rotation.set(.012*wave+(boost ? .025 : 0),head.rotation.y*(rock ? .36 : .5),-lean*.48,'YXZ');
      if(tail)tail.rotation.y=.039*wave+.17*lean;
    }
    body.rotation.z=-lean*.45;
    body.scale.y=1+.009*wave;
    if(model.userData.pilot){
      const close=Math.pow(Math.max(0,Math.cos(t*1.88+1.17)),154);
      head.morphTargetInfluences[head.morphTargetDictionary.Blink]=close;
      tail.rotation.y=.029*wave;
    }else if(id!==1&&eyes)eyes.scale.y=1-.915*Math.pow(Math.max(0,Math.cos(t*1.88+id)),154);
    rim.rotation.z=.45*turn;
    for(const {arm,grip,axis,length} of arms){
      target.copy(grip).applyQuaternion(rim.quaternion).add(rim.position).sub(arm.position);
      arm.scale.setScalar(target.length()/length);
      if(model.userData.mika&&grip.x<0)arm.scale.x*=-1;
      arm.quaternion.setFromUnitVectors(axis,target.normalize());
    }
    for(const wing of wings)wing.rotation.z=Math.sign(wing.position.x)*(.081*Math.sin(5*t)+(boost ? .22:0));
    for(const rod of feelers)rod.rotation.x=.14*Math.sin(5*t+rod.position.x*4)+(boost ? .24:0);
    if(dt>0&&dt<.25&&velocity-Math.abs(c.vel)>2*dt)brakeUntil=t+.19;
    velocity=Math.abs(c.vel||0);
    if(brake)brake.material.emissiveIntensity=(c.brake>0||brakeUntil>t||c.drift||c.finished!=null)?3:.48;
  };
}
