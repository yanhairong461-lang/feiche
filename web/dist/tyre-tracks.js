import * as T from 'three';

// One fixed-size strip buffer, sampled in world space at the rear contact patches.
// The height lookup is deck-aware (the circuit crosses itself).
export function tyreTracks(scene,sample){
  const capacity=384;
  const geometry=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(capacity*18),3);
  const colour=new T.BufferAttribute(new Float32Array(capacity*24),4);
  geometry.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('color',colour.setUsage(T.DynamicDrawUsage));
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x211d27,vertexColors:true,
    transparent:true,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  mesh.frustumCulled=false;
  mesh.visible=false;
  scene.add(mesh);
  const born=new Float64Array(capacity).fill(-10),strength=new Float32Array(capacity);
  const vec=()=>new T.Vector3();
  const prev=[vec(),vec(),vec(),vec()],curr=prev.map(vec);
  let next=0,drawing=false,last=-1;
  return (vehicle,c,t)=>{
    if(t<last||!c){
      if(last>=0)born.fill(-10);
      drawing=false;mesh.visible=false;last=-1;
      return;
    }
    last=t;
    if(c.traction>.24&&c.vel>5){
      for(let j=0;j<4;j++){
        const x=(j<2?-1:1)*vehicle.axles.z+(j%2 ? .094 : -.094);
        const v=curr[j].set(x,0,vehicle.axles.w).applyQuaternion(vehicle.group.quaternion).add(vehicle.group.position);
        v.y=sample(v.x,v.z,v.y,v.y)+.014;
      }
      const dist=curr[0].distanceTo(prev[0]);
      if(!drawing||dist>.16){
        if(drawing&&dist<3){
          for(const j of [0,2]){
            let k=next*6;
            for(const v of [prev[j],prev[j+1],curr[j],curr[j],prev[j+1],curr[j+1]])pos.setXYZ(k++,v.x,v.y,v.z);
            born[next]=t;strength[next]=c.traction*.56;
            next=(next+1)%capacity;
          }
          pos.needsUpdate=true;
        }
        curr.forEach((v,i)=>prev[i].copy(v));
        drawing=true;
      }
    }else drawing=false;
    if(!mesh.visible&&!drawing)return;
    mesh.visible=false;
    for(let i=0;i<capacity;i++){
      const fade=Math.min(1,3.8-(t-born[i]));
      if(fade<=0&&colour.getW(i*6)===0)continue;
      if(fade>0)mesh.visible=true;
      for(let k=i*6;k<i*6+6;k++)colour.setXYZW(k,1,1,1,Math.max(0,fade)*strength[i]);
    }
    colour.needsUpdate=true;
  };
}
