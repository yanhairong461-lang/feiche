// Presentation only. The same seated rigs, pivot conventions and voice IDs as the race.
import * as T from 'three'
import {GLTFLoader} from './vendor/three/loaders/GLTFLoader.js'
import {asset} from './assets62.js'
import {loadPair,seatDriver} from './lineup.js'
import {lacquer} from './sunlight.js'
import {engines} from './voices.js'
const {smoothstep:s,clamp}=T.MathUtils
const {sin,cos,PI}=Math
// duration, steering arc, rear slip, initial offset, second harmonic, body roll
const approaches=[
 [5.05,2.27,.24,2.63,.11,.045],
 [4.32,1.76,.035,1.91,-.07,.026],
 [4.46,2.21,.136,2.36,.06,.057],
 [4.92,2.55,.12,2.55,.27,.041],
 [5.72,1.76,.028,1.63,0,.033],
 [5.24,2.37,.204,2.68,.085,.036]
]
export async function buildPair(id,pilot){
 const loader=new GLTFLoader()
 const model=await loadPair(name=>loader.loadAsync(asset('./assets/'+name+'.glb')).then(g=>g.scene),id,pilot)
 const root=new T.Group(),body=new T.Group(),wheels=[]
 root.add(body);body.add(model)
 const drive=seatDriver(model,id)
 const get=k=>model.getObjectByName(k)
 const arm=get('arm_l'),head=get('helmet'),light=get('running_lights')
 model.traverse(o=>{
   if(!o.isMesh)return
   o.castShadow=o.receiveShadow=true
   lacquer(o,id)
   if(o.name.startsWith('wheel_'))wheels.push(o)
 })
 for(const w of wheels)root.attach(w)
 // Preserve the actual outer radius, including the lifted wheel pivots on legacy cars.
 const box=new T.Box3()
 for(const w of wheels){
   w.userData.radius=w.position.y-box.setFromObject(w,true).min.y
   w.position.y=w.userData.radius
 }
 if(light){
   light.material=light.material.clone()
   light.material.emissive.set([0xffad53,0x15faff,0xffd338,0xd87aff,0xffd573,0x63cbff][id])
 }
 const screen={value:0}
 if(id===1&&pilot){
   const original=head.material
   const copy=original.clone()
   copy.customProgramCacheKey=()=>'arrival-mika'
   copy.onBeforeCompile=(sh,r)=>{
     original.onBeforeCompile.call(original,sh,r)
     sh.uniforms.blink=screen
     sh.vertexShader='varying vec3 localFace;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalFace=position;')
     sh.fragmentShader='uniform float blink;varying vec3 localFace;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
       float cyan=smoothstep(.10,.38,diffuseColor.g-diffuseColor.r)*smoothstep(.18,.35,localFace.z);
       float dx=abs(localFace.x)-.16;
       float eye=1.-smoothstep(.01,.025,abs(localFace.y-.03+.44*dx*dx));
       outgoingLight=mix(outgoingLight,vec3(.006,.047,.071)+eye*vec3(.12,.95,1.),cyan*blink);
       #include <opaque_fragment>`)
   }
   head.material=copy
 }
 const [duration,bow,slip,start,wag,roll]=approaches[id]
 const state={id,duration,travel:0}
 let prev=0
 function update(t){
   if(t<prev)prev=0
   const dt=t-prev;prev=t
   const f=clamp(t/duration,0,1),park=Math.max(0,t-duration)
   // Integral of a bell-shaped speed curve. Small, monotone turbo surge for Shanshan.
   const u=f*f*(3-2*f)+(id===2?.09*(s(f,.22,.52)-s(f,.55,1)):0)
   const z=6.1*(u-1),x=start*(u-1)+bow*sin(PI*u)+wag*sin(2*PI*u)
   const speed=dt>0&&dt<.3?Math.hypot(x-root.position.x,z-root.position.z)/dt:0
   if(f===0||t===dt)state.travel=0
   else state.travel+=Math.hypot(x-root.position.x,z-root.position.z)
   const slide=slip*s(u,.37,.74)*(1-s(u,.78,1))
   const slope=start+PI*bow*cos(PI*u)+2*PI*wag*cos(2*PI*u)
   const yaw=Math.atan2(slope,6.1)-slide
   const corner=-.37*sin(PI*u)+slide*1.14-.12*wag*sin(2*PI*u)
   root.position.set(x,0,z);root.rotation.y=yaw
   const braking=s(f,.54,.89)*(1-s(f,.89,1))
   const torque=clamp(speed/2.32,0,1)
   const settle=Math.exp(-park*5)*sin(park*10)
   body.position.y=.008*sin(t*3.5+id)+.009*torque*sin(15*t)-.031*settle
   body.rotation.set(.046*braking-.024*torque-.031*settle,0,roll*corner*2.6)
   for(const w of wheels){
     const right=w.name.endsWith('_r')
     w.rotation.set((right?-1:1)*state.travel/w.userData.radius,
       (right?PI:0)+(w.name.includes('front')?corner:0),0,'YXZ')
   }
   const throttle=clamp(torque*(1-s(f,.59,.88))*(id===2?1.32:.96),0,1)
   Object.assign(state,{progress:f,vel:speed,slip:slide,frontAngle:corner,brake:braking,
     load:throttle,throttle,rpm:Math.round(840+(engines[id].redline-840)*(.47*torque+.36*throttle)),
     distance:Math.hypot(x,z),pan:x*.19})
   drive(state,t,true,0,0,false)
   head.rotation.y=(.23+.14*sin(2.12*t+id))*s(u,.56,1)+corner*.45
   if(id===0&&park>0){
     const punch=s(park,.16,.62)*(1-s(park,.82,1.29))
     arm.rotateX(-1.34*punch);arm.rotateY(.51*punch)
   }
   if(id===1)screen.value=s(Math.cos(3.4*t),.92,.993)
   if(light)light.material.emissiveIntensity=.57+.31*torque+.14*sin(t*3.3)
   return state
 }
 update(0)
 return {id,raw:pilot,root,wheels,model,update,state}
}
