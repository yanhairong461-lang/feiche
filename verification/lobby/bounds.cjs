const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage()
 await p.route('**/inspect.html',r=>r.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"./vendor/three/three.module.min.js"}}</script>'}))
 await p.goto('http://127.0.0.1:8021/inspect.html')
 const rows=await p.evaluate(async()=>{
  const T=await import('three'),{buildPair}=await import('./lobby-cast.js')
  const rows=[],point=new T.Vector3()
  for(let low of [false,true])for(let i=0;i<8;i++){
   const id=i%6,pair=await buildPair(id,i<6,low)
   const row={id,low,pilot:pair.raw,x0:1,x1:0,y0:1,y1:0,ground:0,tyres:0,left:0,clearance:1}
   const cams=[-.44,0,.44,-.31,.31,-.17,.17].map(angle=>{
     const cam=new T.PerspectiveCamera(50,.5625,.1,220)
     const d=7.98+1.62*Math.abs(angle)
     cam.position.set(Math.sin(angle)*d,2.48,Math.cos(angle)*d)
     cam.lookAt(0,.61,0);cam.updateMatrixWorld()
     return cam
   })
   for(const t of [0,.65,1.62,2.57,3.9,4.1,5.6,6.7,8.8]){
     pair.update(t);pair.root.updateMatrixWorld(true)
     const a=[Infinity,Infinity],cells=new Set()
     const chassis=[]
     const key=(x,y,z)=>((x+120)*512+(y+120))*512+(z+120)
     const mm=.018
     const mark=v=>{if(v.x>.25)return;cells.add(key(Math.round(v.x/mm),Math.round(v.y/mm),Math.round(v.z/mm)))}
     pair.kart.traverse(m=>{
       if(!m.isMesh)return
       const g=m.geometry
       const v=idx=>new T.Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(idx)).applyMatrix4(m.matrixWorld)
       for(let j=0;j<g.index.count;j+=3){
         const a=v(j),b=v(j+1),c=v(j+2)
         if(Math.min(a.x,b.x,c.x)>.25)continue
         const n=Math.ceil(Math.max(a.distanceTo(b),a.distanceTo(c),c.distanceTo(b))/mm)
         for(let k=0;k<=n;k++)for(let l=0;l<=n-k;l++)mark(a.clone().multiplyScalar(1-(k+l)/n).addScaledVector(b,k/n).addScaledVector(c,l/n))
       }
     })
     pair.kart.traverse(m=>{if(m.isMesh)chassis.push([m.geometry.boundingBox,m.matrixWorld.clone().invert()])})
     for(const group of [pair.kart,pair.driver])group.traverse(m=>{
       if(!m.isMesh)return
       let min=Infinity
       for(let k=0;k<m.geometry.attributes.position.count;k++){
         m.getVertexPosition(k,point);point.applyMatrix4(m.matrixWorld)
         min=Math.min(min,point.y)
         if(group===pair.driver){
           if(point.x>-.67&&point.y<1.4){
             const x=Math.round(point.x/mm),y=Math.round(point.y/mm),z=Math.round(point.z/mm)
             for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(let w=-1;w<=1;w++)if(cells.has(key(x+u,y+v,z+w))){
               row.near=(row.near||0)+1;row.object=m.name;row.minY=Math.min(row.minY??99,point.y);row.maxY=Math.max(row.maxY??0,point.y);row.minX=Math.min(row.minX??99,point.x);row.maxX=Math.max(row.maxX??-99,point.x)
             }
           }
           const side=Number(point.x>pair.driver.position.x)
           a[side]=Math.min(a[side],point.y)
           if(point.x>-.9)for(const [box,inv] of chassis)row.clearance=Math.min(row.clearance,box.distanceToPoint(point.clone().applyMatrix4(inv))*pair.kart.scale.x)
         }
         for(let j=0;j<cams.length;j++){
           const v=point.clone().project(cams[j])
           const x=(v.x+1)*.5,y=(1-v.y)*.5
           row.x0=Math.min(row.x0,x);row.x1=Math.max(row.x1,x)
           if(j===1)row.left=Math.min(row.left||1,x)
           row.y0=Math.min(row.y0,y);row.y1=Math.max(row.y1,y)
         }
       }
       if(m.name.startsWith('wheel_'))row.tyres=Math.max(row.tyres,Math.abs(min))
     })
     row.ground=Math.max(row.ground,...a.map(Math.abs))
   }
   rows.push(row)
  }
  return JSON.parse(JSON.stringify(rows,(k,v)=>typeof v==='number'?+v.toFixed(4):v))
 })
 console.table(rows)
 if(rows.some(r=>r.near||r.tyres>.002||r.ground>.003||r.x0<0||r.x1>1||r.y1>.651))throw Error("Stage overlap or cropping")
 fs.writeFileSync(path.join(__dirname,'bounds.json'),JSON.stringify(rows,null,2))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
