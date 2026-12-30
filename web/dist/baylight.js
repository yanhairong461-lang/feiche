import * as T from 'three'
// A 60 m orthographic light-space silhouette. Only moving rotors and the
// newly placed palms contribute. Never re-render the whole island shadow.
export function mobileShade(scene,sun,road,rotors,fx){
 const n=fx.high?768:384
 const mask=new T.WebGLRenderTarget(n,n,{depthBuffer:false,format:T.RedFormat})
 const cam=new T.OrthographicCamera(-30,30,30,-30,.1,150)
 const focus=new T.Vector3(-50,6,20)
 cam.position.copy(sun.position).normalize().multiplyScalar(75).add(focus)
 cam.lookAt(focus);cam.updateMatrixWorld()
 const matrix=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
 const casters=new T.Scene(),white=new T.MeshBasicMaterial({side:T.DoubleSide})
 casters.background=new T.Color(0)
 const pairs=[]
 for(const r of rotors){
   const o=new T.Mesh(r.geometry,white)
   o.matrixAutoUpdate=false;casters.add(o);pairs.push([r,o])
 }
 const palm=scene.getObjectByName('bay_sabre_palm')
 if(palm){
   const m=new T.InstancedMesh(palm.geometry,white,palm.count)
   m.instanceMatrix.copy(palm.instanceMatrix);casters.add(m);palm.castShadow=false
 }
 const prev=road.onBeforeCompile,key=road.customProgramCacheKey()
 road.customProgramCacheKey=()=>key+'moving'
 road.onBeforeCompile=(s,r)=>{
   prev.call(road,s,r)
   s.uniforms.gobo={value:mask.texture};s.uniforms.castUV={value:matrix}
   s.fragmentShader='uniform mat4 castUV;uniform sampler2D gobo;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 uvLight=(castUV*vec4(point,1.)).xy*.5+.5;
      if(capeMix>0.&&all(lessThan(abs(uvLight-.5),vec2(.5)))){
        vec2 d=vec2(.00175,.00067);
        float oc=texture2D(gobo,uvLight+d).r+texture2D(gobo,uvLight-d).r+
           texture2D(gobo,uvLight+vec2(-d.y,d.x)).r+texture2D(gobo,uvLight+vec2(d.y,-d.x)).r;
        outgoingLight*=1.-.062*oc*capeMix*smoothstep(.0,.04,.5-max(abs(uvLight.x-.5),abs(uvLight.y-.5)));
      }
      #include <opaque_fragment>
   `)
 }
 let last=-10
 return (renderer,t)=>{
   if(t>=last&&t-last<1/(fx.high?30:16))return
   last=t
   for(const [r,o] of pairs){r.updateWorldMatrix(true,false);o.matrix.copy(r.matrixWorld);o.matrixWorldNeedsUpdate=true}
   const rt=renderer.getRenderTarget()
   renderer.setRenderTarget(mask);renderer.render(casters,cam);renderer.setRenderTarget(rt)
 }
}
