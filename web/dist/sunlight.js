import * as T from 'three';
import {TRACK} from './course.js';

// Use baked vertex visibility for occlusion. The narrow sky band is the clear coat
// over the atlas paint, selected by the paint swatches' metallic range.
export function lacquer(node,id){
  if(id===0&&node.name==='brake_lights'){
    // Red roadster's two round lenses, including the braking emissive uniform.
    node.material.customProgramCacheKey=()=>'round-lens';
    node.material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec2 lens;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nlens=vec2(abs(position.x)-.653,position.y-.751)/.129;');
      shader.fragmentShader='varying vec2 lens;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float radius=length(lens);
        float ring=1.-smoothstep(.045,.135,abs(radius-.72));
        float bulb=exp(-radius*radius*4.)*(.91+.09*cos(49.*lens.x));
        float glint=1.-smoothstep(.09,.24,length(lens-vec2(-.23,.44)));
        outgoingLight*=.17+.28*bulb+.52*ring;
        outgoingLight+=vec3(1.,.21,.038)*emissive.r*(.91*bulb+.42*ring)+glint*vec3(.77,.45,.33);
        #include <opaque_fragment>`);
    };
    return;
  }
  const body=node.name==='coachwork';
  const face=node.name==='helmet'||node.name==='pilot';
  const wheel=node.name.startsWith('wheel_');
  if(!body&&!face&&!wheel)return;
  const mat=node.material.clone();
  node.material=mat;
  mat.envMapIntensity=body?1.39:wheel ? .85 : .66;
  mat.customProgramCacheKey=()=>body?'enamel':wheel?'alloy':'skin';
  mat.onBeforeCompile=shader=>{
    const treatment=body?`
      float enamel=smoothstep(.12,.22,metalnessFactor)*(1.-smoothstep(.44,.68,metalnessFactor));
      vec3 worldN=inverseTransformDirection(normal,viewMatrix);
      vec3 reflectedSky=reflect(-normalize(cameraPosition-shellPoint),worldN);
      float edge=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);
      float stripe=reflectedSky.y-.28-.072*sin(5.*reflectedSky.x+2.*reflectedSky.z);
      float strip=exp(-stripe*stripe*360.)*.195+exp(-stripe*stripe*24.)*.089;
      float side=exp(-pow(abs(reflectedSky.y+.21)*14.,2.));
      float clear=strip*(.75+.25*reflectedSky.z)+side*.047+edge*.16;
      outgoingLight*=mix(vec3(1.),vec3(1.07,.94,.94)*(.98+.12*worldN.y),enamel);
      outgoingLight+=vec3(.78,.92,1.)*clear*enamel;
      outgoingLight+=vec3(1.,.94,.78)*metalnessFactor*(strip+.29*side);
    `:wheel?`
      outgoingLight+=vec3(.031,.041,.054)*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    `:`
      float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.3);
      outgoingLight+=rim*(.14+.34*diffuseColor.rgb)*vec3(1.,.86,.67);
    `;
    shader.vertexShader='varying vec3 shellPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nshellPoint=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='varying vec3 shellPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
      treatment+'\n#include <opaque_fragment>');
  };
}

// Calculate lane coordinates just once, using deck height to isolate crossovers.
export function roadCoordinates(geometry){
  const cells=new Map();
  const key=(x,z)=>Math.floor(x/9)*1024+Math.floor(z/9);
  for(const [i,p] of TRACK.pts.entries()){
    const k=key(p.x,p.z);
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push(i);
  }
  const pos=geometry.attributes.position;
  const lane=new Float32Array(pos.count*2);
  for(let j=0;j<pos.count;j++){
    const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j),k=key(x,z);
    let shortest=Infinity;
    for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
      const indices=cells.get(k+1024*u+v);
      if(!indices)continue;
      for(const i of indices){
        const p=TRACK.pts[i],dx=x-p.x,dz=z-p.z;
        const d=dx*dx+dz*dz+(y-p.y)**2;
        if(d>=shortest)continue;
        shortest=d;
        lane[j*2]=dx*p.nx+dz*p.nz;
        lane[j*2+1]=p.grade;
      }
    }
  }
  geometry.setAttribute('lane',new T.BufferAttribute(lane,2));
}

export function garden(scene,asset,mobile){
  const matrix=new T.Object3D();
  const batches=new Map();
  const clusters=[];
  function place(name,p,y,angle,sx,sy,sz){
    const sector=Math.floor(p.x/52)+100*Math.floor(p.z/52);
    const key=name+':'+sector;
    if(!batches.has(key))batches.set(key,{name,items:[]});
    matrix.position.set(p.x,y,p.z);
    matrix.rotation.y=angle;
    matrix.scale.set(sx,sy,sz);
    matrix.updateMatrix();
    batches.get(key).items.push(matrix.matrix.clone());
  }
  const rand=n=>T.MathUtils.euclideanModulo(Math.sin(n*94.13+7.21)*5368.7,1);
  for(let j=0;j<348;j++){
    const s=(j+rand(j)*.6)*TRACK.length/348;
    const bridge=(s>54&&s<104)||(s>238&&s<445)||(s>593&&s<648);
    const sign=j%2?1:-1;
    const p=TRACK.at(s,sign*6.98);
    if(!bridge||j%8<4){
      const size=(bridge ? .72 : 1.03)+.34*rand(j+6);
      place('bloom_'+(j%3),p,p.y+.085,j*4.27,size*.83,size,size*.83);
      if(!mobile&&j%3!==0){
        const q=TRACK.at(s+1.15,sign*7.04);
        place('bloom_'+((j+1)%3),q,q.y+.08,j*1.96,.78,.82,.82);
      }
    }
    if(bridge||p.y<3.4)continue;
    const q=TRACK.at(s,sign*8.02);
    const angle=Math.atan2(q.dx,q.dz);
    const height=Math.min(q.y-1,5.2+rand(j+2)*3.5);
    // Keep outcroppings clear of the lower road as well as the upper kerb.
    if(TRACK.pts.some(b=>b.y<q.y-3&&b.y>q.y-height-5&&(b.x-q.x)**2+(b.z-q.z)**2<99))continue;
    place('ledge',q,q.y-height-.59,angle,1.21+rand(j)*.71,height,3.9+rand(j+9));
  }
  const leaves=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.74,envMapIntensity:.18});
  const shelves=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.96,envMapIntensity:.13});
  for(const {name,items} of batches.values()){
    const mesh=new T.InstancedMesh(asset.getObjectByName(name).geometry,name==='ledge'?shelves:leaves,items.length);
    items.forEach((m,j)=>mesh.setMatrixAt(j,m));
    mesh.castShadow=!mobile;
    mesh.receiveShadow=true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
    clusters.push(mesh);
  }
  return eye=>{
    for(const mesh of clusters){
      const limit=(mobile?40:66)+mesh.boundingSphere.radius;
      mesh.visible=mesh.boundingSphere.center.distanceToSquared(eye)<limit*limit;
    }
  };
}

// Grade the resolved image and soften peripheral motion during acceleration.
// The compatibility path renders directly to the canvas.
export function film(renderer,mobile,fx){
  const target=new T.WebGLRenderTarget(1,1,{samples:2});
  target.texture.colorSpace=T.SRGBColorSpace;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const strength={value:0},bay={value:0},periphery={value:0};
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{frame:{value:target.texture},strength,bay,periphery},depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 st;
      uniform sampler2D frame;
      uniform float strength,bay,periphery;
      void main(){
        vec2 ray=st-vec2(.5,.56);
        float edge=smoothstep(.23,.63,length(ray));
        vec3 c=texture2D(frame,st).rgb;
        // Restrict the optional short sampling kernel to nearby outer edges.
        edge*=mix(1.,smoothstep(.265,.47,abs(ray.x))*(1.-smoothstep(.36,.53,st.y)),periphery);
        if(strength>.01 && edge>.01){
          vec2 stepUV=ray*edge*strength*.008;
          c=(c*3.+texture2D(frame,st-stepUV).rgb+texture2D(frame,st-stepUV*2.).rgb+texture2D(frame,st-stepUV*3.).rgb)/6.;
        }
        edge=smoothstep(.23,.63,length(ray));
        vec3 graded=c;
        float luma=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(luma),c,1.07);
        c=pow(max(c,vec3(0.)),vec3(1.035))*vec3(1.045,1.012,.984)+vec3(.003,.004,.009);
        gl_FragColor=vec4(mix(c*(1.-edge*.15),graded*(1.-edge*.044),bay),1.);
        #include <colorspace_fragment>
      }`
  }));
  quad.frustumCulled=false;
  scene.add(quad);
  return (world,view,driver,dt,fade=0)=>{
    if(mobile){renderer.render(world,view);return}
    const v=Math.abs(driver.vel||0);
    strength.value=T.MathUtils.damp(strength.value,driver.id===0 ? .42*T.MathUtils.smoothstep(v,20,80):driver.boost>0?1:.23*T.MathUtils.smoothstep(v,16,27),12,dt);
    periphery.value=fx?fade:0
    bay.value=fx?.colorGrading?fade:0
    if(fx&&fade>0)strength.value=T.MathUtils.lerp(strength.value,fx.motionBlur?
      .34*T.MathUtils.smoothstep(v,33,79)+(driver.boost>0?.085:0):0,fade)
    target.setSize(renderer.domElement.width,renderer.domElement.height);
    renderer.setRenderTarget(target);
    renderer.render(world,view);
    renderer.setRenderTarget(null);
    renderer.render(scene,camera);
  };
}

// One shared batch follows the active pair of tailpipes, including during slides.
export function cinders(){
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  geometry.instanceCount=36;
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(Float32Array.from({length:36},(_,i)=>i+1),1));
  const clock={value:0},tip={value:new T.Vector2()};
  const batch=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:{clock,tip},transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      attribute float seed;
      uniform vec2 tip;
      uniform float clock;
      varying vec2 st;
      varying float life;
      void main(){
        st=uv;
        life=fract(clock*(3.1+fract(seed*.37)*2.)+seed*.618);
        float angle=seed*13.73;
        vec3 pos=vec3((mod(seed,2.)*2.-1.)*tip.x,tip.y,-.07-2.45*life);
        pos.xy+=vec2(cos(angle),sin(angle)*.61+.27)*(.05+.46*life);
        pos.x+=position.x*.031;
        pos.z+=position.y*(.16+.32*life);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float life;
      void main(){
        float fade=(1.-life)*sin(3.14159*st.y)*(1.-abs(2.*st.x-1.));
        gl_FragColor=vec4(mix(vec3(1.,.52,.083),vec3(.18,.78,1.),smoothstep(.22,.72,life)),fade);
        #include <colorspace_fragment>
      }`
  }));
  batch.frustumCulled=false;
  return (jets,t,boost)=>{
    batch.visible=boost>0;
    if(!batch.visible)return;
    if(batch.parent!==jets){
      jets.add(batch);
      const nozzle=jets.children[0].position;
      tip.value.set(Math.abs(nozzle.x),nozzle.y);
    }
    clock.value=t;
  };
}
