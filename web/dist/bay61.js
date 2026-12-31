import {asset} from './assets62.js'
import * as T from 'three'
// Scatter coordinates relative to the waterline, never the collision surface.
const spurs=[
 [-63,55,3.6,2.4,2.3],[-66.4,54,1.7,1.3,1.5],[-64.3,51,1.2,.88,1.4],
 [-72,76,3.3,2.95,3.4],[-70,73,1.6,1.28,2.1],[-68,76,1.04,.67,1],
 [-92,102,3.2,4.7,3.8],[-90,100,1.9,3.2,2],[-88,100,1.4,1.95,2],
 [-106,116,3.6,6.3,2.9],[-98,114,2.2,7.6,2.5],[-116,115,4.3,4.3,3.1],
 [-43,105,3.2,7.4,2.4],[-53,108,2.3,8.1,2.6],[-56,110,2.7,5.4,3.6],
 [-34,83,2.8,2.1,1.9],[-37,82,1.3,.93,1.7],[-27,92,1.1,1.12,1.8],
 [-25,39,2.1,6.5,3.3],[-23,28,3.1,4.2,2.1],[-26,31,1.2,2.4,1.3],
 [-27,137,2.9,10.2,2.4],[-23,132,4.5,8.1,2.8],[-20,132,3.6,6.4,3.3]
]
export function shelves(put,rocks,rand){
 for(const [x,z,w,h,d] of spurs){
   put('ledge',x,-.38,z,w,h,d,x*.74,[0xf5e0d5,0xd8d7ef,0xffebc5][Math.floor(rand(z)*3)])
   rocks.push([x,z,h,w,d])
   if(h>1.9){
     for(let j=0;j<3;j++){
       const k=.43+.6*rand(j+z)
       put('canopy',x+w*(j*.38-.32),h-.64,z+.32*Math.sin(x+j),k*w*.46,k*.74,k,x+j)
     }
     if(h>4)put('vine',x,h-.56,z-.74*d,.68,1.6,.86,x)
   }
 }
}
export async function promontory(load,low,fx){
 const loader=new T.TextureLoader()
 const [src,map,light]=await Promise.all([load('coast61/'+(low?'shelf':'ledge')),
   fx.normalMaps?loader.loadAsync(asset('./assets/coast61/strata.png')):null,
   loader.loadAsync(asset('./assets/coast61/cavity.png'))])
 for(const t of [map,light])if(t){t.flipY=false;t.colorSpace=T.NoColorSpace}
 light.channel=1
 const stone=src.children[0]
 stone.name='ledge'
 stone.material=new T.MeshStandardMaterial({color:0xc0acac,roughness:.82,normalMap:map,aoMap:light,aoMapIntensity:fx.ambientOcclusion?.78:0})
 stone.material.normalScale.setScalar(.66)
 stone.material.onBeforeCompile=s=>{
   // R occlusion, G indirect bounce, B dry roughness. No direct light baked.
   s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec3 crust=texture2D(aoMap,vAoMapUv).rgb;
      diffuseColor.rgb*=1.+.48*crust.g;
      ${fx.roughnessMaps?'roughnessFactor=crust.b;':''}
   `)
 }
 return stone
}
