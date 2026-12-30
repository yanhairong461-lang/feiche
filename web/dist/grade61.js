import * as T from 'three'

// Grade scene radiance before conversion to sRGB. The DOM, sky, player,
// particles and showroom are not subject to a second tone mapping pass.
export function bayGrade(scene,fx){
 const amount={value:0}
 if(!fx?.colorGrading)return amount
 const tagged=new Set()
 const neutral=T.ShaderChunk.tonemapping_pars_fragment
   .match(/vec3 NeutralToneMapping[^}]+}/)[0]
   .replace('NeutralToneMapping','bayCurve').replace('toneMappingExposure','1.0')
 const curve=fx.tone==='neutral'?neutral:`
 vec3 bayCurve(vec3 c){
   float l=dot(c,vec3(.2126,.7152,.0722));
   vec3 shadow=mix(vec3(.965,1.01,1.078),vec3(1.046,1.021,.968),smoothstep(.05,.48,l));
   c=max(c*shadow+vec3(.003,.004,.007)*(1.-smoothstep(.06,.26,l)),0.);
   float peak=max(c.r,max(c.g,c.b));
   float x=max(0.,peak-.71);
   float roll=.71+.29*x/(x+.29);
   return c*(min(peak,roll)/max(.0001,peak));
 }`
 scene.traverse(o=>{
   const m=o.material
   if(!m||tagged.has(m)||!m.toneMapped||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial))return
   tagged.add(m)
   const prior=m.onBeforeCompile,key=m.customProgramCacheKey()
   m.customProgramCacheKey=()=>key+'-bay-'+fx.tone
   m.onBeforeCompile=(s,r)=>{
     prior.call(m,s,r)
     s.uniforms.bayGrade=amount
     s.fragmentShader='uniform float bayGrade;\n'+curve+'\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
       if(bayGrade>0.)outgoingLight=mix(outgoingLight,bayCurve(outgoingLight),bayGrade);
       #include <opaque_fragment>
     `)
   }
 })
 return amount
}
