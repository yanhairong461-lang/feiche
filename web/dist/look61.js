// Query-only diagnostics. These switches apply to the west bay additions.
const q=new URLSearchParams(globalThis.location?.search)
const list=k=>new Set((q.get(k)||'').split(','))
const on=list('on'),off=list('off')
export function look61(quality){
 const lite=quality==='performance',high=quality==='high'
 const enabled=(name,d=true)=>!off.has(name)&&(on.has(name)||d)
 return {
   lite,high,proceduralNoise:enabled('proceduralNoise'),normalMaps:enabled('normalMaps'),
   roughnessMaps:enabled('roughnessMaps'),ambientOcclusion:enabled('ambientOcclusion'),
   hdriLighting:enabled('hdriLighting',!lite),softShadows:enabled('softShadows'),
   planarReflection:high&&enabled('planarReflection',false),
   subsurfaceScattering:enabled('subsurfaceScattering'),particles:enabled('particles'),
   volumetricLighting:high&&enabled('volumetricLighting'),
   motionBlur:high&&enabled('motionBlur',false),colorGrading:enabled('colorGrading'),
   tone:q.get('tone')||'soft'
 }
}
