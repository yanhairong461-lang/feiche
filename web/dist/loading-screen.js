// One overlay, with listeners scoped to one pending action. Unknown byte sizes
// stay indeterminate; marks come from the existing race renderer.
const phases={
 islandBegin:'读取风车海岛',
 modelsReady:'准备海岸场景',
 coastReady:'构建风车海岛',
 probeStart:'采集海岛光照',
 sceneBuilt:'准备着色器',
 shadersReady:'准备发车阵容',
 gridReady:'检查起跑画面'
}
export function loadingScreen(){
 const panel=document.querySelector('island-loading')
 const game=document.querySelector('#game')
 let mode='',observer,timer
 function detach(){
   observer?.disconnect();observer=null
   clearTimeout(timer)
 }
 function close(){
   detach();mode='';panel.finish();game.inert=false
 }
 function show(kind,cancel,text,code=''){
   detach();mode=kind
   game.inert=true
   panel.cancel.onclick=()=>{close();cancel()}
   const update=msg=>panel.update(null,code?code+' · '+msg:msg)
   update(text)
   if(kind==='loading'){
     if(window.PerformanceObserver){
       observer=new PerformanceObserver(list=>{
         for(const entry of list.getEntries())if(phases[entry.name])update(phases[entry.name])
       })
       observer.observe({entryTypes:['mark']})
     }
     timer=setTimeout(()=>{
       // A stalled fetch cannot be reused as a retry. Refresh keeps a room
       // credential in this tab, allowing the ordinary resume path.
       fail(()=>location.reload(),'加载超时，请重新载入')
     },35000)
   }
 }
 function fail(fn,reason){detach();mode='error';panel.fail(fn,reason)}
 return {show,close,fail,get state(){return mode}}
}
