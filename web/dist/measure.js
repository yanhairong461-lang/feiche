// Optional local performance capture. No network requests in ordinary play.
const canvas=document.querySelector('#world');
const params=new URLSearchParams(location.search);
const report=document.createElement('output');
report.style.cssText='position:fixed;bottom:3px;left:50%;transform:translateX(-50%);white-space:nowrap;z-index:9999;color:white;background:#112039eb;font:13px system-ui;padding:6px 10px;pointer-events:none;border-radius:5px';
document.body.append(report);
const seconds=params.has('phone')?20:10;
const frames=[];
let start,prev,done=false,sixFrames=0,sixMs=0;
function capture(now){
 if(done)return;
 requestAnimationFrame(capture);
 const racing=document.querySelector('#raceUI').classList.contains('hidden')===false&&
   document.querySelector('#modal').classList.contains('hidden')&&Number(document.querySelector('#speed').textContent)>0;
 if(document.hidden||!racing){
   start=prev=null;frames.length=0;
   sixFrames=sixMs=0;
   report.textContent='火宝起跑后持续加速 '+seconds+' 秒';
   return;
 }
 if(!start){start=prev=now;return;}
 frames.push(now-prev);
 if(canvas.dataset.six==='1'){sixFrames++;sixMs+=now-prev;}
 prev=now;
 const elapsed=now-start;
 report.textContent='测量中　'+Math.floor(elapsed/1000)+' / '+seconds+' 秒';
 if(elapsed<seconds*1000)return;
 done=true;
 frames.sort((a,b)=>a-b);
 const n=frames.length;
 const res={device:/iPhone/.test(navigator.userAgent)?'iPhone':/iPad/.test(navigator.userAgent)?'iPad':'desktop',
   safari:/Version\/[\d.]+.*Safari\//.test(navigator.userAgent),renderer:canvas.dataset.renderer,
   selected:document.querySelector('#gridCars .selected').getAttribute('aria-label').slice(2).split(' · ')[0],driver:canvas.dataset.huobao||'legacy',
   car:canvas.dataset.car||'legacy',readyMs:Number(canvas.dataset.readyMs||0),
   sixFrames,sixMs:Math.round(sixMs),sixFps:sixMs?+(1000*sixFrames/sixMs).toFixed(2):0,
   width:canvas.width,height:canvas.height,frames:n,elapsedMs:Math.round(elapsed),
   fps:+(1000*n/elapsed).toFixed(2),p95Ms:+frames[Math.floor(n*.95)].toFixed(2),
   over50:frames.filter(t=>t>50).length};
 report.textContent=res.car+'  '+res.fps+' FPS · P95 '+res.p95Ms+' ms';
 report.dataset.reading=JSON.stringify(res);
 if(params.has('phone')){
   fetch('./reading',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(res)})
    .then(r=>{report.textContent+=r.ok?' · 已记录':' · 请截图';}).catch(()=>{report.textContent+=' · 请截图';});
 }
}
requestAnimationFrame(capture);
