import * as T from 'three'
import {TRACK} from './course.js'

// The static shadow and reflection passes see all instances. During a race,
// compact the visible instances without changing buffers or allocating meshes.
export function sectorFilter(){
 const frustum=new T.Frustum(),view=new T.Matrix4(),groups=[]
 function register(obj,items){
   if(items.length<3)return
   const g=obj.geometry
   if(!g.boundingSphere)g.computeBoundingSphere()
   const cells=items.map(([m,c])=>{
     const sphere=g.boundingSphere.clone().applyMatrix4(m)
     sphere.radius+=1.1
     return {sphere,m,c}
   })
   groups.push({obj,cells})
 }
 function update(cam){
   cam.updateMatrixWorld()
   frustum.setFromProjectionMatrix(view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
   for(const {obj,cells} of groups){
     let k=0,changed=false
     for(const cell of cells){
       if(!frustum.intersectsSphere(cell.sphere))continue
       if(cell.slot!==k||cell.previous!==obj.userData.slots?.[k]){
         obj.setMatrixAt(k,cell.m);obj.setColorAt(k,cell.c)
         obj.userData.slots??=[]
         obj.userData.slots[k]=cell.previous=cell.m
         cell.slot=k;changed=true
       }
       k++
     }
     if(changed)obj.instanceColor.needsUpdate=obj.instanceMatrix.needsUpdate=true
     obj.count=k
   }
 }
 return {register,update}
}

export function materialPass(mat,fade,role,relief,fx,detail,clock){
 const old=mat.onBeforeCompile,tag=mat.customProgramCacheKey()
 mat.customProgramCacheKey=()=>tag+'west'+role
 mat.onBeforeCompile=(s,r)=>{
   old.call(mat,s,r)
   s.uniforms.westFade=fade;s.uniforms.breeze=clock
   s.uniforms.strataMap={value:relief}
   s.uniforms.detailSheet={value:detail}
   s.vertexShader='uniform float breeze;varying vec3 bayPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
      vec4 bayLocal=vec4(transformed,1.);
      #ifdef USE_INSTANCING
       bayLocal=instanceMatrix*bayLocal;
      #endif
      bayPoint=(modelMatrix*bayLocal).xyz;
      #include <project_vertex>
      ${role==='leaf'?`
      float phase=dot(bayPoint.xz,vec2(.63,.38))+breeze*1.83;
      float gust=(sin(phase)+.33*sin(phase*2.2+.7*breeze))*smoothstep(.07,2.3,position.y);
      gl_Position+=projectionMatrix*viewMatrix*vec4(.083,.008,.039,0.)*gust;
      `:''}
   `)
   const rock=role==='rock'
   s.fragmentShader='uniform float breeze;varying vec3 bayPoint;uniform float westFade;uniform sampler2D strataMap,detailSheet;\n'+s.fragmentShader.replace('#include <alphamap_fragment>',`
     #include <alphamap_fragment>
     if(westFade<1. && westFade<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))))discard;
     ${rock?`
     vec2 ruv=vec2(bayPoint.x*.126+bayPoint.z*.092,bayPoint.y*.18);
     vec2 g=texture2D(strataMap,ruv).rg;
     ${fx.proceduralNoise?`
     vec2 grain=texture2D(strataMap,ruv*.43+vec2(.2,-.33)).rg;
     g=mix(g,grain,.43);
     ruv.x+=.8*grain.r;
     diffuseColor.rgb*=mix(vec3(.78,.79,.94),vec3(1.19,1.1,.95),grain.g);
     `:''}
     float strata=bayPoint.y*.57+.17*sin(ruv.x*3.)+.045*bayPoint.x+.22*g.g;
     float layers=smoothstep(.025,.13,fract(strata))*(1.-smoothstep(.8,1.,fract(strata)));
     vec3 pale=mix(vec3(.72,.68,.88),vec3(1.28,1.09,.86),g.r);
     if(diffuseColor.g<diffuseColor.r*1.27)diffuseColor.rgb*=pale*(.67+.18*layers+.43*g.g);
     float wash63=sin(dot(bayPoint.xz,vec2(.49,.34))-breeze*1.63+g.g*.48);
       float dry=smoothstep(-.11,.63,bayPoint.y+.28*(g.r-.5)-.12*wash63);
     diffuseColor.rgb*=mix(vec3(.43,.55,.64),vec3(1.),dry);
     `:''}
   `).replace('#include <metalnessmap_fragment>',`
     #include <metalnessmap_fragment>
     ${rock&&fx.roughnessMaps?'roughnessFactor=mix(.215,clamp(roughnessFactor,.6,.96),dry);':''}
     ${role==='trim'?`
        vec2 plaster=vec2(bayPoint.x+bayPoint.z,bayPoint.y)*.43;
        vec3 stucco=textureGrad(detailSheet,(vec2(0.,1.)+.015+.97*fract(plaster))/vec2(3.,2.),dFdx(plaster)/vec2(3.,2.),dFdy(plaster)/vec2(3.,2.)).rgb;
        ${fx.roughnessMaps?'roughnessFactor=mix(.55,stucco.b,.58);':''}
     `:''}
   `).replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     ${role==='trim'&&fx.normalMaps&&mat.isMeshStandardMaterial?'normal=normalize(normal+vec3(stucco.rg-.5,0.)*.18);':''}
   `).replace('#include <opaque_fragment>',`
     ${(role==='leaf'||role==='petal')&&fx.subsurfaceScattering?`
       vec3 sunlight=normalize(vec3(-77.,113.,66.));
       vec3 leafN=inverseTransformDirection(normal,viewMatrix);
       float transmitted=smoothstep(-.24,.85,-dot(leafN,sunlight));
       float sheen=pow(max(0.,dot(normalize(bayPoint-cameraPosition),sunlight)),4.);
       outgoingLight+=diffuseColor.rgb*vec3(.99,.93,.54)*(.13+.51*transmitted+.25*sheen);
     `:role==='leaf'?'outgoingLight+=diffuseColor.rgb*vec3(.21,.28,.105);':''}
     ${rock?`
       outgoingLight+=diffuseColor.rgb*vec3(.23,.194,.143);
       vec3 wetN=inverseTransformDirection(normal,viewMatrix);
       float gleam63=pow(1.-clamp(dot(wetN,normalize(cameraPosition-bayPoint)),0.,1.),3.);
       outgoingLight+=vec3(.13,.235,.27)*(1.-dry)*(.18+gleam63);
       outgoingLight=mix(outgoingLight,vec3(.72,.89,.92),.72*smoothstep(.46,.77,g.r+.15*wash63)*(1.-smoothstep(-.17,.085,bayPoint.y-.107*wash63)));
     `:''}
     #include <opaque_fragment>
   `)
 }
}

// Woven rope with individual folded pennants. Anchor it outside the rails.
export function pennants(root,mat){
 const xyz=[],rgb=[],tri=[]
 function ribbon(rows,tint){
   const start=xyz.length/3,c=new T.Color(tint)
   rows.forEach(([p,q],i)=>{
     xyz.push(...p,...q);rgb.push(c.r,c.g,c.b,c.r*.86,c.g*.86,c.b*.86)
     const j=start+2*i
     if(i)tri.push(j-2,j-1,j,j,j-1,j+1)
   })
 }
 for(const [s,side] of [[717,-1],[732,1],[752,-1],[776,1],[795,-1]]){
   const line=t=>{
     const p=TRACK.at(s+t*TRACK.ds*18,side*6.84)
     return new T.Vector3(p.x,p.y+2.74-.72*Math.sin(t*Math.PI),p.z)
   }
   for(const t of [0,1]){
     const p=line(t),axis=new T.Vector3(.071,0,0)
     for(let i=0;i<7;i++){
       const a=axis.clone().applyAxisAngle(new T.Vector3(0,1,0),i*2*Math.PI/7)
       const b=axis.clone().applyAxisAngle(new T.Vector3(0,1,0),(i+1)*2*Math.PI/7)
       ribbon([-.0,.16,2.7].map(h=>[p.clone().add(a).setY(p.y-h),p.clone().add(b).setY(p.y-h)]),0xb87439)
     }
   }
   ribbon(Array.from({length:27},(_,k)=>[line(k/26),line(k/26).add(new T.Vector3(0,-.038,0))]),0xffdc87)
   for(let i=0;i<11;i++){
     const t=(i+.5)/11
     ribbon([0,.36,.67,.99].map(h=>{
       const drift=new T.Vector3(side*.17*h,-h*(.53+.17*Math.sin(i*2)),.155*h*h)
       return [-1,1].map(sign=>line(t+sign*(1-h)*.041).add(drift))
     }),[0xff5862,0xffba2a,0x17beda,0xfff4d6,0xfd4489][i%5])
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setIndex(tri);g.computeVertexNormals()
 const obj=new T.Mesh(g,mat);obj.name='sailcloth';obj.castShadow=obj.receiveShadow=true
 root.add(obj)
}
