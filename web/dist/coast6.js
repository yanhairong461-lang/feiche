import {asset} from './assets62.js'
// Race-only west bay, 705–805 m. No camera or simulation writes.
import * as T from 'three'
import {bayMirror} from './mirror61.js'
import {cascade,shore,tide,sandbanks,breakers} from './tide6.js'
import {materialPass,pennants,sectorFilter} from './verge6.js'
import {shelves,promontory} from './bay61.js'
import {TRACK} from './course.js'
import {look61} from './look61.js'
import {finish} from './coast3.js'
const region='capeMix*smoothstep(-85.,-73.,point.x)*(1.-smoothstep(-34.,-21.,point.x))*smoothstep(-37.,-22.,point.z)*(1.-smoothstep(66.,74.,point.z))'
const rand=i=>T.MathUtils.euclideanModulo(Math.sin(i*71.7+12.31)*5311,1)
async function loadWaveAtlas(tex){
 const url=asset('./assets/swell63.png')
 if(typeof createImageBitmap==='function'){
   try{
     const loader=new T.ImageBitmapLoader().setOptions({premultiplyAlpha:'none',colorSpaceConversion:'none'})
     return new T.Texture(await loader.loadAsync(url))
   }catch{/* Fall through to the existing HTML image loader on older Safari. */}
 }
 return tex.loadAsync(url)
}
export async function coastKit(load,low,fx=look61(low?'mobile':'high')){
 const tex=new T.TextureLoader()
 const [ledge,buildings,scan,albedo,relief,atlas]=await Promise.all([promontory(load,low,fx),load('coast6/'+(low?'lite':'full')),load('coast6/'+(low?'low':'near')),
   tex.loadAsync(asset('./assets/coast3/color_ao.webp')),tex.loadAsync(asset('./assets/coast3/normal_rough.webp')),
   loadWaveAtlas(tex)])

 atlas.wrapS=atlas.wrapT=T.RepeatWrapping;atlas.needsUpdate=true
 albedo.colorSpace=T.SRGBColorSpace
 albedo.anisotropy=relief.anisotropy=low?2:4
 const weight={value:1},uniforms={capeColor:{value:albedo},capeDetail:{value:relief},capeMix:weight}
 buildings.add(ledge)
 const library=n=>(buildings.getObjectByName(n)||scan.getObjectByName(n)).geometry
 const original=new T.Group(),depth={value:null}
 const mirror=fx.planarReflection?bayMirror():null,localSea={value:null}
 let oldRotor
 return {
  localSea,
  adapt(node){
   if(node.name==='Ocean_and_foam')tide(node.material,weight,depth,low,mirror,localSea,fx,atlas)
   const kind={Road_Surface_and_Markings:0,Timber_Rails_and_Bunting:1}[node.name]
   if(kind!==undefined)finish(node.material,kind,uniforms,false,region,fx)
   // The isolated old offshore stack has no driveable parts. Open the
   // sightline on the return bend without touching any track triangles.
   if(['coral_limestone','sunset_palace','hibiscus_gardens','tropical_leaves'].includes(node.name)){
     const g=node.geometry,a=g.attributes.position,indices=g.index.array,kept=[]
     for(let i=0;i<indices.length;i+=3){
       const j=indices[i]
       if(a.getX(j)<-39&&a.getZ(j)>83)continue
       kept.push(j,indices[i+1],indices[i+2])
     }
     if(kept.length!==indices.length){
       const rem=[]
       for(let i=0;i<indices.length;i+=3)if(a.getX(indices[i])< -39&&a.getZ(indices[i])>83)rem.push(indices[i],indices[i+1],indices[i+2])
       const rest=new T.BufferGeometry()
       for(const [k,v] of Object.entries(g.attributes))rest.setAttribute(k,v)
       rest.setIndex(rem)
       const old=new T.Mesh(rest,node.material);old.receiveShadow=true
       original.add(old);g.setIndex(kept)
     }
   }
   if(node.name==='petals_28'){oldRotor=node;node.visible=false}
   if(node.name==='petals_21'||node.name==='petals_22'){
     node.geometry=library('marigold')
     // Rotate on the existing axle saddle to face the seaward wind.
     node.position.add(new T.Vector3(1.638,0,0).applyQuaternion(node.quaternion))
     node.rotation.set(0,node.name==='petals_21'?-1.34:-1.04,0)
     node.position.add(new T.Vector3(-1.638,0,0).applyQuaternion(node.quaternion))
   }
  },
  install(scene,clock,limestone){
   const root=new T.Group(),stamp=new T.Object3D(),batches=new Map(),fans=[]
   root.name='west_bay'
   const stone=low?new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}):new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.83,envMapIntensity:.17})
   const leaf=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
   const trim=low?new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}):new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.57,envMapIntensity:.24})
   const cove=scan.getObjectByName('cove').material
   cove.metalness=0;cove.envMapIntensity=.23
   cove.normalScale.setScalar(fx.normalMaps?.71:0)
   cove.aoMap=cove.roughnessMap;cove.aoMapIntensity=fx.ambientOcclusion?.34:0
   if(!fx.roughnessMaps){cove.roughnessMap=null;cove.roughness=.86}
   cove.onBeforeCompile=s=>{
     s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
       float l=dot(diffuseColor.rgb,vec3(.24,.68,.08));
       vec3 warm=mix(vec3(.278,.226,.307),vec3(.81,.64,.52),smoothstep(.018,.27,l));
       diffuseColor.rgb=warm*(.81+.45*sqrt(max(0.,l)));
       #include <color_fragment>
     `)
   }
   const filter=sectorFilter()
   for(const [mat,role] of [[cove,'rock'],[stone,'rock'],[leaf,'leaf'],[trim,'trim']])materialPass(mat,weight,role,limestone,fx,relief,clock)
   const petals=trim.clone()
   materialPass(petals,weight,'petal',limestone,fx,relief,clock)
   pennants(root,leaf)
   materialPass(ledge.material,weight,"rock",limestone,fx,relief,clock)
   const props={ledge:ledge.material,cove,skyway:trim,arcspan:trim,belvedere:trim,reef:stone,pavilion:trim,lantern:trim,lash:trim}
   function put(n,x,y,z,w,h=w,d=w,a=0,shade=0xffffff){
     const k=n
     if(!batches.has(k))batches.set(k,{n,items:[]})
     stamp.position.set(x,y,z);stamp.scale.set(w,h,d);stamp.rotation.y=a;stamp.updateMatrix()
     batches.get(k).items.push([stamp.matrix.clone(),new T.Color(shade)])
   }
   function mill(x,y,z,k,angle=-Math.PI/2){
     put('lantern',x,y,z,k,k,k,angle)
     const rotor=new T.Mesh(library('marigold'),petals)
     const mount=new T.Group()
     mount.position.set(x,y+5.86*k,z);mount.rotation.y=angle
     rotor.scale.setScalar(k);rotor.position.x=-1.55*k
     mount.add(rotor);root.add(mount);fans.push(rotor)
   }
   put('arcspan',0,0,0,1)
   put('skyway',0,0,0,1)
   put('belvedere',-23,15.78,149,.64)
   put('belvedere',-21,15.81,144,.63)
   put('belvedere',-104,10.81,124,.66)
   put('belvedere',18,12.82,126,.64)
   const rocks=[
    [-16,147,16,8,9],[-18,147,11,16,16],[-19,145,6,21,16],
    [23,123,13,10,10],[24,123,7,16,15],[-108,128,11,13,15],[-121,132,7,13,12],
    [-48,118,10,10,10],[-39,138,7.4,5.4,7.3],[-74,138,5,12,10],[-5,116,5,6,6],
    [-94,104,5,5.7,6],[-37,94,2,4,4],[-61,82,1.4,3.2,2.7],
    [-73,87,2.1,3.8,4],[-71,84,1.1,1.5,1.4],[-27,79,1.3,4,2.4],
    [-9,86,3.1,4.7,4.2],[-29,45,1.2,2.7,3],[-21,49,4.1,4.6,4.8]
   ]
   const bath=rocks.slice()
   shelves(put,bath,rand)
   depth.value=shore(bath)
   sandbanks(root,depth.value,clock,weight,atlas)
   breakers(root,clock,weight,fx)
   cascade(root,clock,weight,low,fx,atlas)
   // Low spray rocks and sparse flowering ledges break up long cliff faces.
   for(const [x,z,r,h] of [[-82,86,3,2.3],[-84,83,1.42,1.13],[-79,85,1.26,.89],[-63,89,1.65,1.19],[-89,89,1.54,.78],[-25,91,1.6,1.47],[-20,86,2.6,1.17]]){
     put('cove',x,-.29,z,r*.1,h*.12,r*.12,-.6)
     put('reef',x,-.43,z,r*.81,h+.32,r*.85,x)
   }
   for(const [x,z,h,r] of [[-94,104,5,5],[-48,118,10,9],[-21,49,4,3.6],[-35.17,45.86,4.89,3.97],[-31.74,55.71,2.84,3.94]]){
      for(let j=0;j<5;j++){
        const a=(j-2)*.55,k=.66+.59*rand(j+x)
        put('hibiscus_'+(j%3),x+r*.83*Math.sin(a),h-.14,z-r*.84*Math.cos(a),k,k,k,j)
      }
   }
   put('cove',-13,-.73,34,1.16,.99,1.19,.77)
   put('rim',-13,8.23,34,10.96,1,10.72)
   put('cove',-13,7.53,34,.78,.806,.788,.57)
   put('rim',-13,14.96,34,7.15,1,7)
   for(let j=0;j<13;j++){
     const a=.33+j*.127
     put('vine',-13-10.84*Math.sin(a),8.21,34-10.94*Math.cos(a),1.1,1.28+rand(j),1.31,a)
   }
   for(const [x,z,h,w,d] of rocks){
     const base=h>14?9:h>9&&z===147?4:0
     put('reef',x,base-1.1,z,w*.92,h+1.1-base,d*.91,x*.39,0xffeed9)
     if(h>2.5){
       put('cove',x,base-.74,z,w*.102,(h-base+.9)/9.48,d*.101,(rand(x)-.5)*.49)
       put('rim',x,h-.05,z,w,.92,d,x*.15)
       for(let j=0;j<(fx.lite?2:low?3:7);j++){
         const a=-1.12+j*2.24/(fx.lite?1:low?2:6)
         const k=.96+.57*rand(j+x)
         put('vine',x+w*.996*Math.sin(a),h-.05,z-d*1.01*Math.cos(a),k,1.29*k,k,a-1.57)
       }
     }
     for(let i=0;i<(h>6?(fx.lite?3:low?4:8):2);i++){
       const a=i*2.4+x,r=rand(i-x)*.26+.46
       put('canopy',x+Math.cos(a)*w*r,h-.33,z+Math.sin(a)*d*r,.78+Math.min(w*.12,2)*rand(i+z),.9+Math.min(2,h*.12)*rand(i*3),1.4,a)
     }
   }
   for(const [x,y,z,size] of [[-16,15.83,147,.72],[-20,15.79,146,.43],[-12,15.79,145,.37],[-8,10.74,139,.52],
    [23,12.78,123,.78],[18.6,12.72,122,.55],[-107,10.85,127,.77],[-113,10.76,125,.42],
    [-43,9.77,118,.5],[-21,3.92,49,.42],[-5,4.81,116,.45]]){
     put('pavilion',x,y,z,size)
   }
   mill(-52,9.88,116,.79,-1.38)
   mill(-97,4.84,104,.7,-1.69)
   mill(33,6.85,117,.71,-1.09)
   for(const [x,y,z] of [[-23,3.92,50],[-47,9.8,114],[-37,1.86,94],[-91,4.84,103],[-7,4.85,114]]){
     put('sabre_palm',x,y,z,.68,.76,.65,x)
   }
   for(const [x,z,h,r] of [[24,123,7,14],[-108,128,11,14],[-48,118,10,10],[-18,147,11,17]]){
     for(let j=0;j<6;j++){
       const a=(j-2.5)*.42,s=.62+rand(x+j)*.84
       put('canopy',x+r*.84*Math.sin(a),h-.11,z-r*.84*Math.cos(a),1.77*s,1.56*s,1.24*s,a,0xdfffa5)
     }
   }
   for(let i=0;i<24;i++){
     const s=707+i*4.25+1.13*(rand(i)-.5),side=(i%4<2?1:-1)
     const p=TRACK.at(s,side*(7.13+.17*rand(i)))
     if(i%3===1){const q=TRACK.at(s+1.17,side*7.55);put("hibiscus_"+((i+1)%3),q.x,q.y+.15,q.z,1.15,1.6,1.18,i*.23)}
     const k=1.14+.87*rand(i+4)
     put('hibiscus_'+(i%3),p.x,p.y+.076,p.z,k,k,k,2.4*i)
     for(let j=-1;j<=1;j++){
       const q=TRACK.at(s+j*.86,side*7.18)
       put('canopy',q.x,q.y+.03,q.z,.6+.32*rand(i+j),.63+.31*rand(i+77),.66,i*2.3+j,0xdfffbb)
     }
   }
   for(const s of [710,733,744,763,793,808]){
     const p=TRACK.at(s,(s%2?1:-1)*7.18)
     put('sabre_palm',p.x,p.y+.05,p.z,.88,1.15,.95,Math.atan2(-p.nz,p.nx)+(s%2?0:Math.PI))
   }
   for(let i=Math.ceil(705/TRACK.ds/6);i*6*TRACK.ds<805;i++)for(const side of [-1,1]){
     const p=TRACK.at(i*6*TRACK.ds,side*6.22)
     put('lash',p.x,p.y+1.04,p.z,1,1,1,i)
   }
   for(const {n,items} of batches.values()){
     const obj=new T.InstancedMesh(library(n),props[n]||leaf,items.length)
     items.forEach(([m,c],i)=>{obj.setMatrixAt(i,m);obj.setColorAt(i,c)})
     obj.computeBoundingSphere()
     // Distant trim already carries baked inter-surface occlusion.
     obj.receiveShadow=!low||!['skyway','belvedere','pavilion','arcspan','vine','reef','rim'].includes(n)
     obj.castShadow=n!=='lash'
     obj.name='bay_'+n;root.add(obj);filter.register(obj,items)
   }
   scene.add(root,original)
   original.visible=false
   mirror?.build(root,fans)
   return (cam,s,home,renderer)=>{
     const amount=home?0:T.MathUtils.smoothstep(s,651,702)*(1-T.MathUtils.smoothstep(s,807,845))
     root.visible=amount>0;weight.value=amount
     original.visible=oldRotor.visible=amount<.25
     if(!root.visible)return
     filter.update(cam)
     for(let i=0;i<fans.length;i++)fans[i].rotation.x=clock.value*(.54+.06*i)+Math.sin(.5*clock.value+i)*.11+i*1.9
     mirror?.update(renderer,cam,clock.value)
     return amount
   }
  }
 }
}
