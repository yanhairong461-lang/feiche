import * as T from 'three';

export const fleetModels=['huobao_p1','fleet/mika','fleet/shanshan','fleet/gulu','fleet/shidun','fleet/paopao'];

const hand=new T.Vector3(),axis=new T.Vector3(0,0,1);
export function driverRig(model,id){
  const find=name=>model.getObjectByName(name);
  const helmet=find('helmet'),eyes=find('eyes'),crest=find('crest'),fan=find('impeller');
  const steering=find('steering');
  const arms=[find('arm_l'),find('arm_r')];
  const rest=helmet.position.clone();
  const response=[0,.73,1.2,1.05,.62,.96][id];
  const cyan=new T.Color(0x2affeb);
  const lamps=find('running_lights');
  // Keep the GLB eye and hair pivots relative to the head, independent of the chassis.
  return (car,t,home,bend)=>{
    const steer=car.steer||0,boost=car.boost>0,slip=Number(!!car.drift);
    const bob=Math.sin(t*(2+id*.27))*.011+(car.vel||0)*.00045*Math.sin(t*17);
    const lean=steer*(.036+.046*slip)*response;
    helmet.rotation.set(.025*Math.sin(t*3)+Number(boost)*.066,
      home ? .36+.12*Math.sin(t*.84):T.MathUtils.clamp(bend+steer*.31,-.56,.56),-lean*1.54,'YXZ');
    helmet.position.copy(rest);
    helmet.position.x+=lean;
    helmet.position.y+=bob*response;
    helmet.position.z+=boost ? .033:0;
    eyes.scale.y=1-.93*Math.pow(Math.max(0,Math.sin(t*1.94+id)),164);
    if(crest){
      crest.rotation.z=.046*Math.sin(t*5.2)+lean;
      crest.rotation.x=.04*Math.cos(t*4.4)-(boost ? .11:0);
    }
    if(id===1)eyes.material.emissive.copy(cyan).multiplyScalar(boost ? .95:.36+.12*Math.sin(t*3));
    if(id===3)lamps.material.emissiveIntensity=.83+.28*Math.sin(t*5.5);
    if(fan)fan.rotation.z=car.s*1.1+t*3.45;
    steering.rotation.z=-steer*.54;
    for(const arm of arms){
      hand.set(Math.sign(arm.position.x)*.208,.035,0).applyQuaternion(steering.quaternion)
          .add(steering.position).sub(arm.position);
      arm.scale.z=hand.length()/.45;
      arm.quaternion.setFromUnitVectors(axis,hand.normalize());
    }
  };
}

export function finishFleet(part){
  const mat=part.material;
  if(part.name==='coachwork'){
    mat.clearcoat=.47;
    mat.clearcoatRoughness=.22;
    mat.roughness=.31;
    mat.envMapIntensity=.68;
  }else if(part.name==='brightwork'){
    mat.roughness=.26;
  }else if(part.name==='canopy'){
    mat.depthWrite=false;
    mat.side=T.FrontSide;
    mat.opacity=.22;
    mat.envMapIntensity=.79;
    part.receiveShadow=false;
  }else if(part.name==='running_lights'){
    mat.emissive.setRGB(.54,.54,.54);
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=diffuseColor.rgb;');
    };
  }
  part.userData.baseOpacity=mat.opacity;
}
