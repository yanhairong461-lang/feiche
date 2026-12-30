// Geometric broad check on both deployed LODs, including the upper crossing.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {TRACK} from '../../web/dist/course.js';
import assert from 'node:assert/strict';
const dist=new URL('../../web/dist/',import.meta.url);
registerHooks({resolve(spec,ctx,next){
  return next(spec==='three'?new URL('vendor/three/three.module.min.js',dist).href:spec,ctx);
}});
const T=await import('three');
const {GLTFLoader}=await import(new URL('vendor/three/loaders/GLTFLoader.js',dist));
const {coastKit}=await import(new URL('coast6.js',dist));
T.TextureLoader.prototype.loadAsync=async function(path){
  const img=readFileSync(new URL(path,dist));assert(img.toString('ascii',8,12)==='WEBP'||img.toString('ascii',1,4)==='PNG');return new T.Texture();
};
globalThis.self=globalThis
// Geometry only. Real image decoding is checked by the browser run.
T.TextureLoader.prototype.load=function(url,ok){const t=new T.Texture();ok(t);return t}
const load=async name=>{
  const bytes=readFileSync(new URL('assets/'+name+'.glb',dist));
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  return scene;
};
const bins=new Map();
const key=(x,z)=>Math.floor(x/8)*1e4+Math.floor(z/8);
for(const p of TRACK.pts){
  const k=key(p.x,p.z);
  if(!bins.has(k))bins.set(k,[]);
  bins.get(k).push(p);
}
for(const low of [true,false]){
 const kit=await coastKit(load,low),scene=new T.Scene(),time={value:0};
 kit.adapt(new T.Mesh());kit.adapt(Object.assign(new T.Mesh(),{name:'petals_28'}));const update=kit.install(scene,time),eye=new T.PerspectiveCamera();
 assert(scene.children[0].visible); // before camera culling so every instance is tested
 scene.updateMatrixWorld();
 const intrusion={},matrix=new T.Matrix4(),v=new T.Vector3();
 let count=0,meshes=0,instances=0;
 scene.traverse(obj=>{
   if(!obj.isMesh)return;
   meshes++;
   const pos=obj.geometry.attributes.position;
   for(let j=0;j<(obj.count||1);j++){
     instances++;
     if(obj.isInstancedMesh){obj.getMatrixAt(j,matrix);matrix.premultiply(obj.matrixWorld)}
     else matrix.copy(obj.matrixWorld);
     for(let i=0;i<pos.count;i++){
       count++;v.fromBufferAttribute(pos,i).applyMatrix4(matrix);
       const k=key(v.x,v.z);
       for(const d of [-10001,-10000,-9999,-1,0,1,9999,10000,10001]){
         const bin=bins.get(k+d);if(!bin)continue;
         for(const p of bin){
           const dy=v.y-p.y;
           if(dy<.1||dy>3.25||(p.x-v.x)**2+(p.z-v.z)**2>5.55**2)continue;
           const id=obj.name||'water/rotor';
           const entry=intrusion[id]??={first:v.toArray(),near:[p.x,p.y,p.z],contacts:0};
           entry.contacts++;
         }
       }
     }
   }
 });
 update(eye,160,false);assert(!scene.children[0].visible);
 update(eye,805,false);assert(scene.children[0].visible);
 update(eye,760,true);assert(!scene.children[0].visible);
 console.log(JSON.stringify({low,meshes,instances,count,intrusion}));
 if(Object.keys(intrusion).length)process.exitCode=1;
}
