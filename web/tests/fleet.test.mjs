import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as modules from 'node:module';
import {resolve} from './three-imports.mjs';
import {TRACK,RACERS} from '../dist/race.js';

if(modules.registerHooks)modules.registerHooks({resolve});
else modules.register('./three-imports.mjs',import.meta.url);
const T=await import('three');
const {GLTFLoader}=await import('../dist/vendor/three/loaders/GLTFLoader.js');
const {groundRoadster,roadSampler,chassisHeading}=await import('../dist/road-contact.js');
const {fleetModels,driverRig}=await import('../dist/drivers.js');
const loader=new GLTFLoader();
async function load(name){
  const file=await readFile(new URL('../dist/assets/'+name+'.glb',import.meta.url));
  if(name!=='windmill_mountain')assert(file.length<512000,name);
  return (await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')).scene;
}
const sample=roadSampler((await load('windmill_mountain')).getObjectByName('Road_Surface_and_Markings'));
assert.equal(fleetModels.length,RACERS.length);
const bodies=new Set();
let contacts=0, maxError=0;
for(const [id,name] of fleetModels.entries()){
  const model=await load(name);
  const wheels=[];
  let triangles=0;
  model.traverse(node=>{
    if(!node.isMesh)return;
    triangles+=node.geometry.index.count/3;
    if(!node.name.startsWith('wheel_'))return;
    node.userData.rest=node.position.clone();
    node.userData.radius=node.position.y;
    wheels.push(node);
  });
  assert(triangles<15000,name);
  assert.equal(wheels.length,id===1?3:4);
  const find=n=>model.getObjectByName(n);
  const body=find(id?'coachwork':'scarlet_body');
  bodies.add(body.geometry.attributes.position.count);
  const front=find(id===1?'wheel_front_c':'wheel_front_l').position;
  const rear=find('wheel_back_l').position;
  assert(front.z>0&&rear.z<0&&rear.x>0);
  const group=new T.Group();
  group.add(model);
  const rig={group,wheels,axles:new T.Vector4(front.x,front.z,rear.x,rear.z)};
  if(id){
    const pose=driverRig(model,id);
    for(const steer of [-1,1]){
      pose({steer,vel:22,boost:1,s:105,drift:true},1.1,false,.29);
      assert(Math.sign(find('steering').rotation.z)===-steer);
      assert(Math.abs(find('helmet').rotation.y)<=.56);
      for(const side of [-1,1]){
        const arm=find(side>0?'arm_l':'arm_r');
        const target=find('steering').localToWorld(new T.Vector3(side*.208,.035,0));
        const wrist=arm.localToWorld(new T.Vector3(0,0,.45));
        assert(wrist.distanceTo(target)<.00001,name+' wrist');
      }
    }
    if(id===5)assert(find('impeller').rotation.z!==0);
  }
  for(const [i] of TRACK.pts.entries()){
    for(const lat of [-4.65,-4.52,-4.4,-4.12,-2,0,2,4.12,4.4,4.52,4.65]){
      const q=TRACK.at(i*TRACK.ds,lat);
      for(const slip of [-.34,0,.34]){
        groundRoadster(rig,q,chassisHeading(q,lat,slip),sample);
        for(const w of wheels){
          const foot=w.position.clone();
          foot.y-=w.userData.radius;
          foot.applyQuaternion(group.quaternion).add(group.position);
          const error=Math.abs(foot.y-sample(foot.x,foot.z,NaN,q.y));
          assert(error<.0001,[name,i,lat,slip,w.name,error].join(' '));
          maxError=Math.max(maxError,error);
          contacts++;
        }
      }
    }
  }
  console.log('PASS',name,triangles,'triangles',wheels.length,'wheels');
}
assert.equal(bodies.size,RACERS.length);
console.log('PASS',contacts,'tyre contacts, max error (m)',maxError);
