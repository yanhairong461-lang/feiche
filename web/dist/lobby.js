import * as T from 'three';
import {buildPair} from './arrival.js';
import {fronds} from './lobby-fronds.js';
import {coast} from './lobby-coast.js';
const {clamp,damp}=T.MathUtils;
function gradient(){
  const img=document.createElement('canvas');img.width=512;img.height=256;
  const ctx=img.getContext('2d'),g=ctx.createLinearGradient(0,0,0,256);
  for(const [k,c] of [[0,'#6298ef'],[.29,'#8acaff'],[.44,'#fffeea'],[.49,'#e5faff'],[.51,'#35344a'],[.64,'#b18b71'],[1,'#494266']])g.addColorStop(k,c);
  ctx.fillStyle=g;ctx.fillRect(0,0,512,256);ctx.fillStyle='#fff';
  for(const x of [28,149,221,389])ctx.fillRect(x,65,21,56);
  const tex=new T.CanvasTexture(img);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace;
  return tex;
}
export function light(scene,low){
  const sun=new T.DirectionalLight(0xffe9c0,3.46);
  sun.position.set(-4.8,5.4,-3.2);sun.castShadow=true;sun.shadow.mapSize.setScalar(low?512:1024);
  Object.assign(sun.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:1,far:18});sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.009;sun.shadow.bias=-.00026;sun.shadow.radius=2;
  const rim=new T.DirectionalLight(0xffe4aa,2.12);rim.position.set(-2,3,5);
  scene.add(sun,rim,new T.HemisphereLight(0xfff7f0,0xffdfcf,.96));
  scene.environment=gradient();scene.environmentIntensity=.73;
  return sun;
}
function soft(){
  const el=document.createElement('canvas');el.width=el.height=128;
  const ctx=el.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [r,a] of [[0,1],[.33,.82],[.72,.26],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  return new T.CanvasTexture(el);
}
function details(pair){
  const {root,wheels}=pair,fade=soft();
  const mat=new T.MeshBasicMaterial({map:fade,color:0x1a0920,transparent:true,opacity:.82,depthWrite:false});
  function patch(x,z,w,h){
    const m=new T.Mesh(new T.PlaneGeometry(w,h),mat);
    m.rotation.x=-Math.PI/2;m.position.set(x,.006,z);root.add(m);
  }
  patch(0,0,3.28,4.15);
  for(const w of wheels)patch(w.position.x,w.position.z,.78,.89);
}
function release(root){
 const disposed=new Set();
 root.traverse(o=>{
   o.geometry?.dispose();
   if(!o.material||disposed.has(o.material))return;
   disposed.add(o.material);
   for(const tex of Object.values(o.material))if(tex?.isTexture){tex.dispose();tex.image?.close?.()}
   o.material.dispose();
 });
}
export function createLobby(canvas,pilot,sound){
 const opts=new URLSearchParams(location.search),q=opts.get('quality');
 const mobile=q==='mobile'||(q!=='high'&&(/Android|iPhone|iPad/.test(navigator.userAgent)||navigator.maxTouchPoints>1&&navigator.platform==='MacIntel'));
 const low=q==='low'||(mobile&&(navigator.hardwareConcurrency||6)<=4);
 const view=new T.WebGLRenderer({canvas,antialias:!low,powerPreference:'high-performance',alpha:false});
 const gl=view.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
 const integrated=debug&&/Intel|SwiftShader/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
 const balanced=mobile||q!=='high'&&integrated;
 canvas.dataset.quality=low?'low':mobile?'mobile':balanced?'balanced':'high';
 const world=new T.Scene(),cam=new T.PerspectiveCamera(50,.5625,.1,220);
 const sun=light(world,low);
 world.fog=new T.FogExp2(0x88d8ff,.012);
 view.shadowMap.enabled=!low;view.shadowMap.type=T.PCFSoftShadowMap;
 view.shadowMap.autoUpdate=false;
 world.add(cam);
 // Fixed focus on the apron. Downsample only the scenery behind it.
 const far=low?world:new T.Scene();
 far.fog=world.fog;
 const layer=low?null:new T.WebGLRenderTarget(4,4,{samples:balanced?0:2});
 if(layer){
   world.background=layer.texture;
   for(const o of world.children)if(o.isLight){
     const fill=o.clone();fill.castShadow=false;far.add(fill);
   }
 }
 const animate=coast(world,cam,low,far),border=fronds(cam);
 const loaded=new Set(),cache=new Map(),status=document.getElementById('arrival'),events=new AbortController();
 const listen=(el,k,f)=>el.addEventListener(k,f,{signal:events.signal});
 let generation=0,transition,live=true,active,requested,frame,time=0,last=0,angle=0,target=0,velocity=0,drag;
 let count=0,span=0,width=0,height=0,tick=0,changed=0,warm=0;
 const max=Math.min(devicePixelRatio,low?1.12:balanced?1.55:2);
 let density=max;
 const clampAngle=x=>clamp(x,-.44,.44);
 listen(canvas,'pointerdown',e=>{
   if(drag)return;
   canvas.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX,t:e.timeStamp};velocity=0;
 });
 listen(canvas,'pointermove',e=>{
   if(e.pointerId!==drag?.id)return;
   const dx=(drag.x-e.clientX)/canvas.clientWidth*1.29;
   velocity=clamp(velocity*.47+.53*dx*1000/Math.max(9,e.timeStamp-drag.t),-2,2);
   target=clampAngle(target+dx);drag.x=e.clientX;drag.t=e.timeStamp;
 });
 listen(canvas,'lostpointercapture',e=>{if(drag?.id===e.pointerId){if(e.timeStamp-drag.t>90)velocity=0;drag=null}});
 listen(canvas,'keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')target=clampAngle(target+(e.key==='ArrowLeft'?-.18:.18))});
 const store=id=>{
   if(!cache.has(id)){
     const p=buildPair(id,pilot,low).catch(error=>{
       if(!pilot)throw error;
       console.warn('座舱回退 V2.1',error);return buildPair(id,false,low);
     }).then(pair=>{
       if(!live){release(pair.root);return}
       details(pair);loaded.add(pair);return pair;
     }).catch(error=>{if(cache.get(id)===p)cache.delete(id);console.warn('人车加载失败',error)});
     cache.set(id,p);
   }
   return cache.get(id);
 };
 async function select(id){
   if(active?.id===id&&id===requested){target=velocity=0;return}
   const token=++generation;
   requested=id;clearTimeout(warm);
   sound.stopPreview();transition?.cancel();
   const pair=await store(id);
   if(!live||id!==requested||token!==generation)return;
   if(!pair){
     status.textContent='展示未加载 · 轻点头像重试';status.hidden=false;
     return;
   }
   // A rapid A → B → A can finish before B loads. Keep A in place,
   // resume its animation and still trim obsolete speculative loads.
   if(active && active!==pair){
     const snap=document.createElement('canvas');
     snap.width=canvas.width;snap.height=canvas.height;
     view.render(world,cam);
     snap.getContext('2d').drawImage(canvas,0,0);
     snap.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
     canvas.after(snap);
     transition=snap.animate([{opacity:1},{opacity:0}],{duration:235,easing:'ease-out'});
     transition.oncancel=transition.onfinish=()=>snap.remove();
     world.remove(active.root);
   }
   if(active!==pair){
     active=pair;changed=time;pair.update(0);world.add(pair.root);
   }
   target=velocity=0;
   canvas.dataset.driver=id;canvas.dataset.source=pair.raw?'pilot':'v21';
   status.hidden=true;view.shadowMap.needsUpdate=true;
   warm=setTimeout(()=>{
     if(!live||token!==generation||document.hidden)return;
     const neighbors=[(id+1)%6,(id+5)%6];
     for(const n of neighbors)store(n);
     for(const [i,p] of cache){
       if(i!==id&&!neighbors.includes(i)){cache.delete(i);p.then(a=>{if(a&&a!==active&&loaded.delete(a))release(a.root)})}
     }
   },340);
 }
 function loop(now){
   if(!live||document.hidden)return;
   frame=requestAnimationFrame(loop);
   const dt=last?Math.min(.1,(now-last)/1000):0;
   last=now;time+=dt;tick++;
   if(active&&time-changed>.35){span+=dt;count++}
   if(span>1.4){
     const fps=count/span;
     canvas.dataset.fps=fps.toFixed(1);
     density=clamp(density+(fps<48?-.16:fps>64?.07:0),Math.min(.84,max),max);
     count=span=0;
   }
   const w=canvas.clientWidth,h=canvas.clientHeight;
   if(!w||!h)return;
   if(width!==w||height!==h||Math.abs(view.getPixelRatio()-density)>.04){
     width=w;height=h;view.setPixelRatio(density);view.setSize(w,h,false);
     cam.aspect=w/h;
     const softWidth=Math.min(mobile?375:540,w*density*.76);
     layer?.setSize(Math.round(softWidth),Math.round(softWidth*h/w));
   }
   if(!drag){target=clampAngle(target+velocity*dt);velocity*=Math.exp(-9*dt)}
   angle=damp(angle,target,12,dt);
   const state=active?.id===requested?active.update(time-changed):active?.state;
   if(state&&active.id===requested)sound.preview(state);
   const x=active?.root.position.x||0,z=active?.root.position.z||0;
   const distance=6.82+1.13*Math.abs(angle)-.39*z;
   const narrow=Math.max(1,.5625/cam.aspect);
   cam.fov=2*Math.atan(.4663*narrow)*180/Math.PI;
   cam.position.set(.78*x+Math.sin(angle)*distance,2.53-.05*z,z+Math.cos(angle)*distance);
   cam.lookAt(x,.56,z);cam.updateProjectionMatrix();
   if(state){
     canvas.dataset.motion=state.progress===1?'idle':'arrival';
     if(tick%4===0){
       canvas.dataset.travel=state.travel.toFixed(3);canvas.dataset.steer=state.frontAngle.toFixed(3);
       canvas.dataset.rpm=state.rpm;canvas.dataset.cached=loaded.size;
     }
   }
   animate(time,angle);border(time,angle);
   let calls=0,tris=0;
   if(layer){
     view.setRenderTarget(layer);view.render(far,cam);
     calls=view.info.render.calls;tris=view.info.render.triangles;
     view.setRenderTarget(null);
   }
   if(tick%(balanced?4:2)===0)view.shadowMap.needsUpdate=true;
   view.render(world,cam);
   if(tick%12===1){
     canvas.dataset.angle=angle.toFixed(4);
     canvas.dataset.draws=calls+view.info.render.calls;
     canvas.dataset.tris=tris+view.info.render.triangles;
     canvas.dataset.textures=view.info.memory.textures;
   }
 }
 listen(document,'visibilitychange',()=>{
   cancelAnimationFrame(frame);last=0;velocity=0;drag=null;
   if(!document.hidden)frame=requestAnimationFrame(loop);
 });
 frame=requestAnimationFrame(loop);
 return {select,dispose(){
   live=false;transition?.cancel();events.abort();cancelAnimationFrame(frame);clearTimeout(warm);
   canvas.parentElement?.querySelectorAll('canvas:not(#stage)').forEach(s=>s.remove());
   if(active)world.remove(active.root);
   // Dispose textures while the renderer still owns its resource registry.
   for(const a of loaded)release(a.root);
   loaded.clear();
   cache.clear();if(layer){release(far);layer.dispose()}release(world);sun.shadow.dispose();world.environment.dispose();view.dispose();
   // The race uses a separate canvas. Retire this context (including the
   // driver's private render targets) instead of reusing stale WebGL state.
   const clean=document.createElement('canvas');
   clean.id=canvas.id;clean.tabIndex=0;
   clean.setAttribute('aria-label',canvas.getAttribute('aria-label'));
   canvas.replaceWith(clean);
   if(view.getContext().getExtension('WEBGL_lose_context'))view.forceContextLoss();
 }};
}
