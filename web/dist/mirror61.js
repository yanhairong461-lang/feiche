import * as T from 'three'

// Geometry-only secondary view. No water, HUD, shadow passes, cars or game camera writes.
export function bayMirror(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera()
 const target=new T.WebGLRenderTarget(160,288)
 const matrix=new T.Matrix4(),forward=new T.Vector3(),clear=new T.Color()
 const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 const animated=[]
 let last=-Infinity
 return {
  uniforms:{echo:{value:target.texture},mirrorVP:{value:matrix}},
  build(root,fans){
   root.updateWorldMatrix(true,true)
   root.traverse(o=>{
    const rotor=fans.includes(o)
    if(!rotor&&!/^bay_(reef|rim|belvedere|arcspan|lantern|pavilion|skyway|sabre_palm)$/.test(o.name))return
    const proxy=o.clone(false)
    proxy.material=material
    proxy.matrixAutoUpdate=false
    proxy.matrix.copy(o.matrixWorld)
    if(rotor)animated.push([o,proxy])
    scene.add(proxy)
   })
  },
  update(r,view,t){
   if(!r||t>=last&&t-last<.11)return
   last=t
   camera.projectionMatrix.copy(view.projectionMatrix)
   camera.projectionMatrixInverse.copy(view.projectionMatrixInverse)
   camera.position.copy(view.position)
   camera.position.y=-.64-view.position.y
   view.getWorldDirection(forward);forward.y*=-1
   camera.up.set(0,-1,0).applyQuaternion(view.quaternion)
   camera.up.y*=-1
   camera.lookAt(forward.add(camera.position))
   camera.updateMatrixWorld()
   matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   for(const [o,p] of animated){
    o.updateWorldMatrix(true,false)
    p.matrix.copy(o.matrixWorld);p.matrixWorldNeedsUpdate=true
   }
   const saved=r.getRenderTarget(),alpha=r.getClearAlpha()
   r.getClearColor(clear);r.setClearColor(0,0)
   r.setRenderTarget(target)
   r.render(scene,camera)
   r.setRenderTarget(saved);r.setClearColor(clear,alpha)
  }
 }
}
