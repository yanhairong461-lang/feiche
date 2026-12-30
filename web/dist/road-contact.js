import * as T from 'three';

// Bucket only the exported drivable strip. Rails, scenery and bridges never act as suspension surfaces.
export function roadSampler(mesh){
  const {position}=mesh.geometry.attributes;
  const indices=mesh.geometry.index.array;
  const cells=new Map();
  const cell=x=>Math.floor(x/2);
  const key=(x,z)=>x*1024+z;
  const at=i=>new T.Vector3().fromBufferAttribute(position,indices[i]);
  for(let i=0;i<indices.length;i+=3){
    const a=at(i), b=at(i+1), c=at(i+2);
    const e=b.clone().sub(a), f=c.clone().sub(a);
    const det=e.x*f.z-e.z*f.x;
    if(Math.abs(det)<1e-9)continue;
    const tri={a,e,f,det};
    for(let x=cell(Math.min(a.x,b.x,c.x));x<=cell(Math.max(a.x,b.x,c.x));x++){
      for(let z=cell(Math.min(a.z,b.z,c.z));z<=cell(Math.max(a.z,b.z,c.z));z++){
        const id=key(x,z);
        if(!cells.has(id))cells.set(id,[]);
        cells.get(id).push(tri);
      }
    }
  }
  // A bridge and the covered road may occupy the same XZ cell. Restrict
  // candidates to the expected deck before resolving paint and kerb heights.
  return (x,z,fallback,deck=fallback)=>{
    let top=-Infinity;
    for(const {a,e,f,det} of cells.get(key(cell(x),cell(z)))||[]){
      const u=((x-a.x)*f.z-(z-a.z)*f.x)/det;
      const v=((z-a.z)*e.x-(x-a.x)*e.z)/det;
      if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001){
        const y=a.y+e.y*u+f.y*v;
        if(!Number.isFinite(deck)||Math.abs(y-deck)<1.25)top=Math.max(top,y);
      }
    }
    return Number.isFinite(top)?top:fallback;
  };
}

const foot=new T.Vector3();
const vertical=new T.Vector3();
const forward=new T.Vector3();
const right=new T.Vector3();
const up=new T.Vector3();
const basis=new T.Matrix4();

// Reduce the visual drift angle as the outside tyre approaches the kerb.
// Steering, collision bounds and the authoritative lateral position stay unchanged.
export function chassisHeading(point,lat,yawSlip){
  const limit=.34-.29*T.MathUtils.smoothstep(Math.abs(lat),4.12,4.65);
  return Math.atan2(point.dx,point.dz)+T.MathUtils.clamp(yawSlip,-limit,limit);
}

export function groundRoadster(vehicle,point,heading,sample){
  const {group,wheels}=vehicle;
  const dx=Math.sin(heading),dz=Math.cos(heading);
  const height=(x,z)=>sample(point.x+x*dz+z*dx,point.z-x*dx+z*dz,point.y+.126+point.grade*z);
  const {x:fx,y:fz,z:rx,w:rz}=vehicle.axles;
  const frontLeft=height(fx,fz),frontRight=fx?height(-fx,fz):frontLeft;
  const rearLeft=height(rx,rz),rearRight=height(-rx,rz);
  const pitch=(frontLeft+frontRight-rearLeft-rearRight)/(2*(fz-rz));
  const bank=(frontLeft+rearLeft-frontRight-rearRight)/(2*(fx+rx));
  forward.set(dx,pitch,dz).normalize();
  right.set(dz,bank,-dx).normalize();
  up.crossVectors(forward,right).normalize();
  right.crossVectors(up,forward);
  group.quaternion.setFromRotationMatrix(basis.makeBasis(right,up,forward));
  group.position.set(point.x,(rearLeft+rearRight)/2-rz*pitch,point.z);
  // Convert world vertical into the car's frame. Travelling along the tilted local
  // axis would move the contact across the step on a painted kerb after sampling.
  vertical.set(right.y,up.y,forward.y);
  for(const wheel of wheels){
    const rest=wheel.userData.rest;
    foot.copy(rest);
    foot.y=0;
    foot.applyQuaternion(group.quaternion).add(group.position);
    const surface=sample(foot.x,foot.z,foot.y);
    wheel.position.copy(rest).addScaledVector(vertical,surface-foot.y);
  }
}

const roadShade=`
  uniform sampler2D carMask;
  uniform mat4 sunMatrix;
  uniform mat4 carInverse;
  uniform float carVisibility;
  uniform vec4 axles;
  float roadShadow(vec3 point){
    vec3 p=(carInverse*vec4(point,1.)).xyz;
    if(abs(p.x)>4.||abs(p.z)>4.||abs(p.y)>1.||carVisibility==0.)return 1.;
    vec2 uv=(sunMatrix*vec4(point,1.)).xy*.5+.5;
    float shade=0.;
    for(int i=0;i<12;i++){
      float angle=float(i)*2.39996;
      vec2 d=vec2(cos(angle),sin(angle))*sqrt(float(i))*.005;
      shade+=textureLod(carMask,uv+d,0.).r;
    }
    vec2 center=p.xz/vec2(1.06,1.72);
    float ao=.62*exp(-1.52*dot(center,center));
    vec2 tyreOffset=(vec2(abs(p.x),p.z)-(p.z>0.?axles.xy:axles.zw))/vec2(.22,.32);
    float contact=.91*exp(-dot(tyreOffset,tyreOffset));
    return mix(1.,(1.-contact)*(1.-ao)*(1.-.48*shade/12.),carVisibility);
  }`;

// The island shadow is static. A separate low-resolution silhouette follows the moving driver.
export function roadsterShadow(sun,fx){
  const size=fx?.lite?128:fx?.softShadows&&fx.high?320:192;
  const target=new T.WebGLRenderTarget(size,size,{depthBuffer:false,format:T.RedFormat});
  const camera=new T.OrthographicCamera(-4,4,4,-4,.1,24);
  const scene=new T.Scene();
  scene.background=new T.Color(0);
  const white=new T.MeshBasicMaterial({side:T.DoubleSide});
  const parts=[];
  let active=null,childCount=0;
  const uniforms={
    axles:{value:new T.Vector4()},
    carMask:{value:target.texture},sunMatrix:{value:new T.Matrix4()},
    carInverse:{value:new T.Matrix4()},carVisibility:{value:0}
  };
  return {
    install(shader){
      Object.assign(shader.uniforms,uniforms);
      const maskShader=fx?.softShadows?roadShade.replace('vec2(.22,.32)','vec2(.235,.37)').replace('.62*exp','.49*exp').replace('.91*exp','.83*exp').replace('*.005;','*.006;'):roadShade;
      shader.fragmentShader=maskShader+shader.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight*=roadShadow(point);\n#include <opaque_fragment>');
    },
    update(renderer,vehicle){
      const {group,model}=vehicle;
      uniforms.carVisibility.value=vehicle.opacity;
      if(!group.visible)return;
      if(active!==model||childCount!==model.children.length){
        active=model;
        childCount=model.children.length;
        uniforms.axles.value.copy(vehicle.axles);
        scene.clear();
        parts.length=0;
        model.traverse(node=>{
          if(!node.isMesh||node.name==='canopy')return;
          const mask=node.isSkinnedMesh?new T.SkinnedMesh(node.geometry,white):new T.Mesh(node.geometry,white);
          if(node.isSkinnedMesh){
            mask.bind(node.skeleton,node.bindMatrix);
            mask.frustumCulled=false;
          }
          mask.matrixAutoUpdate=false;
          scene.add(mask);
          parts.push({node,mask});
        });
      }
      group.updateMatrixWorld(true);
      for(const {node,mask} of parts){
        mask.geometry=node.geometry;
        mask.visible=node.visible;
        for(let p=node.parent;p&&p!==model;p=p.parent)mask.visible=mask.visible&&p.visible;
        if(mask.visible)mask.matrix.copy(node.matrixWorld);
      }
      camera.position.copy(sun.position).normalize().multiplyScalar(10).add(group.position);
      camera.lookAt(group.position);
      camera.updateMatrixWorld();
      uniforms.carInverse.value.copy(group.matrixWorld).invert();
      uniforms.sunMatrix.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
    }
  };
}
