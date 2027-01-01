import {loadingScreen} from './loading-screen.js';
import {asset,release} from './assets62.js';
import {touchSteer} from './touch-steer.js';
import {command as neutral,readControls} from './commands.js';
import {duration,minimum} from './nitro.js';
import {RACERS,TRACK,RaceSimulation,clamp,timeString} from './race.js';
import {Renderer} from './render.js';
import {raceAudio} from './engine-audio.js';
import {Playback} from './sync62.js';
import {Rooms} from './rooms.js';
const $=id=>document.getElementById(id);
let canvas=$('world');
const ui=$('raceUI'),home=$('home'),modal=$('modal');
let renderer,selected=0,race=new RaceSimulation(0),scene='home',paused=false,handledFinish=false;
const poster=loadingScreen();
const sound=raceAudio($('audio'));
const keys=new Set(),pedals=new Map(),touchArrows=new Map();
let boostPulse=false,owner=null;
let input=neutral();
let last=performance.now(),first=last,accumulator=0,online=false,sendClock=0;
function safe(fn){try{fn();}catch(e){console.error(e);$('error').textContent='游戏暂时无法加载：'+e.message;$('error').classList.remove('hidden');poster.close();}}
let showroom,opening=0;
function closeStage(){
  opening++;
  showroom?.dispose();
  showroom=null;
  sound.stopPreview();
}
async function openStage(){
  const id=++opening;
  $('arrival').hidden=false;
  try{
    const {createLobby}=await import('./lobby.js');
    if(id!==opening)return;
    showroom=createLobby($('stage'),pilotFleet,sound);
    showroom.select(selected);
  }catch(error){
    console.warn('3D 展示不可用',error);
    $('arrival').textContent='展示暂不可用 · 仍可选车';
  }
}
function selectRacer(index){
  selected=index;
  $('driverName').textContent=RACERS[index].name;
  $('vehicleName').textContent=RACERS[index].car;
  $('specialty').textContent=['速度型','操控型','加速型','漂移型','力量型','均衡型'][index];
  showroom?.select(index);
  [...$('gridCars').children].forEach((card,i)=>{
    card.classList.toggle('selected',i===index);
    card.setAttribute('aria-pressed',String(i===index));
  });
}
const pilotFleet=new URLSearchParams(location.search).get('fleet')==='pilot';
const cards=[pilotFleet?'pilot':'huobao',pilotFleet?'mika_pilot':'mika',pilotFleet?'shanshan_pilot':'shanshan',pilotFleet?'gulu_pilot':'gulu',pilotFleet?'shidun_pilot':'shidun',pilotFleet?'paopao_pilot':'paopao'];
RACERS.forEach((driver,index)=>{
  const button=document.createElement('button');
  button.className='racer';
  button.setAttribute('aria-label','选择'+driver.name+' · '+driver.car);
  const image=new Image();
  image.alt='';
  image.src='./assets/lobby/'+cards[index]+'.webp';
  button.append(image);
  button.onclick=()=>{
    selectRacer(index);
    try{localStorage.setItem('turbo-selected',String(index))}catch{}
  };
  $('gridCars').append(button);
});
try{let saved=Number(localStorage.getItem('turbo-selected'));if(Number.isInteger(saved)&&saved>=0&&saved<6)selected=saved;}catch{}
selectRacer(selected);
const preview=new Image();
preview.alt='';preview.id='coursePreview';preview.decoding='async';
canvas.after(preview);
function previewMap(){
  if(!preview.src)preview.src=asset('./assets/'+TRACK.id+'.webp');
  return preview.decode().catch(()=>{});
}
let visit=0;
const paint=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
const idle=fn=>window.requestIdleCallback?requestIdleCallback(fn,{timeout:1100}):setTimeout(fn,250);
idle(previewMap);
function stageDefault(){
  if(ready||rooms.session||document.hidden||new URLSearchParams(location.search).get('renderer')==='classic')return;
  const net=navigator.connection;
  if(net?.saveData||['slow-2g','2g','3g'].includes(net?.effectiveType)||navigator.deviceMemory<4||navigator.hardwareConcurrency<4)return;
  if($('stage').dataset.driver===undefined){setTimeout(stageDefault,110);return}
  idle(()=>{if(!ready&&!document.hidden)import('./island.js').then(m=>{if(!ready)return m.stageCore()}).catch(console.warn)});
}
setTimeout(stageDefault,300);
function clearInput(){
  keys.clear();
  pedals.clear();touchArrows.clear();owner=null;
  boostPulse=false;
  input=neutral();
  if(online)rooms.send({type:'input',rescues:race.player.rescues,...input});
}
let practice=false;
function screen(name){
  poster.close();
  if(name!==home.dataset.page){
    if(name==='lobby')openStage();
    else closeStage();
  }else if(name==='lobby'&&!showroom)openStage();
  visit++;
  preview.classList.remove('show');
  home.dataset.page=name;
  $('pageTitle').textContent={course:'选择赛道',lobby:''}[name];
}
let ready,loopStarted=false,loadReason='',hasGrid=false;
async function prepare(){
  const task=ready??=startRenderer();
  try{
    await task;
    return true;
  }catch(error){
    console.warn('赛道加载失败',error);
    if(task===ready){
      loadReason=/地图|glb|fetch|404|503/i.test(error.message)?'地图资源加载失败':/车/.test(error.message)?'车辆资源加载失败':'场景初始化失败';
      ready=null;hasGrid=false;
      if(canvas.getContext('webgl2'))canvas.getContext('webgl2').getExtension('WEBGL_lose_context')?.loseContext();
      const next=canvas.cloneNode(false);
      for(const k of Object.keys(next.dataset))delete next.dataset[k];
      canvas.replaceWith(next);canvas=next;renderer=null;
    }
    return false;
  }
}
$('previous').onclick=()=>screen('lobby');
$('enter').onclick=async()=>{
  screen('course');
  const ticket=visit;
  const current=()=>ticket===visit&&home.dataset.page==='course'&&scene==='home';
  preview.classList.add('show');
  previewMap().then(()=>{if(current()&&preview.naturalWidth)performance.mark('previewDecoded')});
  $('start').disabled=false;format(practice);
  $('distance').textContent=Math.round(TRACK.length)+' m   /   3 圈';
  $('route').getContext('2d').drawImage(mapLayer,0,0);
  await paint();
  if(!current()||poster.state)return;
  performance.mark('coursePaint');
  if(await prepare()&&current()&&!poster.state){
    await paint();
    if(!current()||poster.state)return;
    preview.classList.remove('show');
    format(practice);
    $('start').disabled=false;
    performance.mark('courseReady');
  }else if(current()&&!poster.state){
    $('start').firstChild.nodeValue='加载失败 · 点此重试 ';
    $('start').disabled=false;
  }
};
function format(solo){
  practice=solo;
  for(const b of $('formats').children)b.setAttribute('aria-pressed',String((b.dataset.kind==='solo')===solo));
  if($('start').disabled&&preview.classList.contains('show'))return;
  $('start').firstChild.nodeValue=solo?'开始练习 ':'开始比赛 ';
}
for(const b of $('formats').children)b.onclick=()=>format(b.dataset.kind==='solo');

function begin(){
  $('restart').classList.remove('hidden');
  rooms.close();
  online=false;
  $('roomModal').classList.add('hidden');
  race=new RaceSimulation(selected);
  if(practice){
    race.cars=[race.player];
    Object.assign(race.player,{s:-3,lat:0});
  }
$('rank').nextElementSibling.textContent=practice?'/1':'/6';
updateHUD();scene='race';paused=false;handledFinish=false;clearInput();accumulator=0;renderer.eye=null;renderer.target=null;home.classList.add('hidden');ui.classList.remove('hidden');modal.classList.add('hidden');try{localStorage.setItem('turbo-selected',String(selected));}catch{};}
async function startSolo(){
  if(scene!=='home'||home.dataset.page!=='course')return;
  const ticket=++visit;
  if(!hasGrid)poster.show('loading',()=>screen('lobby'),'正在加载风车海岛');
  if(!await prepare()){
    if(ticket===visit)poster.fail(startSolo,loadReason);
    return;
  }
  if(ticket!==visit)return;
  preview.classList.remove('show');
  format(practice);
  begin();
}
$('start').addEventListener('click',startSolo);
function back(){resetRoom();format(false);screen('lobby');rooms.close();online=false;$('roomModal').classList.add('hidden');scene='home';paused=false;clearInput();modal.classList.add('hidden');ui.classList.add('hidden');home.classList.remove('hidden');if(renderer)renderer.eye=null;}
$('back').onclick=back;$('restart').onclick=()=>{if(!online)begin();else if(rooms.host===rooms.peer&&roomView?.phase==='finished')rooms.send({type:'selectCourse',course:TRACK.id})};
$('pause').onclick=()=>{if(scene==='race'&&race.phase!=='finished'){if(online){$('modalTitle').textContent='联机比赛继续进行';$('modalText').textContent='联机无法暂停全场。可以返回车库退出房间，或关闭提示继续驾驶。';$('results').replaceChildren();$('resume').classList.remove('hidden');modal.classList.remove('hidden');clearInput();return;}paused=true;clearInput();$('modalTitle').textContent='比赛暂停';$('modalText').textContent='准备好继续了吗？';$('results').replaceChildren();$('resume').classList.remove('hidden');modal.classList.remove('hidden');}};
$('resume').onclick=()=>{paused=false;clearInput();modal.classList.add('hidden');};
function finish(){if(handledFinish)return;handledFinish=true;clearInput();$('modalTitle').textContent=race.rank()===1?'夺得冠军！':'比赛完成！';$('modalText').textContent='第 '+race.rank()+' 名 · '+timeString(race.finishedAt??race.elapsed);let wrap=$('results');wrap.replaceChildren();race.ranking().forEach((c,i)=>{let row=document.createElement('div');row.className='result'+(c.id===race.player.id?' me':'');let name=document.createElement('span'),status=document.createElement('span');name.textContent=`${i+1}  ${RACERS[c.id].name}${c.id===race.player.id?'（你）':''}`;status.textContent=c.finished!==null?timeString(c.finished):'竞速中';row.append(name,status);wrap.appendChild(row);});$('resume').classList.add('hidden');modal.classList.remove('hidden');}
// The pair owns a single pointer, including the seam and both rounded corners.
// A 3 CSS pixel Schmitt threshold has no timer and never queues a pedal.
const pair=$('drivePair');
function roll(e){
  if(e.pointerId!==owner)return;
  const box=pair.getBoundingClientRect();
  const x=e.clientX,y=e.clientY;
  if(x<box.left||x>box.right||y<box.top||y>box.bottom){
    pedals.set(owner,null);
    return;
  }
  const split=$('throttle').getBoundingClientRect().left;
  const last=pedals.get(owner);
  const threshold=split+(last==='drift'?3:last==='throttle'?-3:0);
  pedals.set(owner,x<threshold?'drift':'throttle');
}
// Capture may be revoked before the browser has fired gotpointercapture.
// In that case even an outside move/up must release the pair.
for(const type of ['pointermove','pointerup','pointercancel']){
  window.addEventListener(type,e=>{
    if(e.pointerId===owner&&!pair.hasPointerCapture(owner)){
      pedals.delete(owner);
      owner=null;
    }
  },true);
}
for(const id of ['left','right','drivePair','brake','boost']){
  const button=$(id);
  button.addEventListener('pointerdown',e=>{
    if(paused||unfocused||!modal.classList.contains('hidden')||e.button!==0||race.player.excursion)return;
    e.preventDefault();
    if(button===pair&&owner!==null)return;
    button.setPointerCapture(e.pointerId);
    if(button===pair){
      owner=e.pointerId;
      roll(e);
      return;
    }
    if(e.pointerType==='touch'&&(id==='left'||id==='right')){
      const direction=id==='left'?1:-1;
      touchArrows.set(e.pointerId,{at:performance.now(),reversing:direction*race.player.steer<-.12});
    }
    pedals.set(e.pointerId,id);
    if(id==='boost')boostPulse=true;
    if(id==='brake')boostPulse=false;
  });
  button.addEventListener('pointermove',e=>{
    if(button===pair)return roll(e);
    if(!pedals.has(e.pointerId))return;
    const r=button.getBoundingClientRect();
    if(e.clientX<r.left-5||e.clientX>r.right+5||e.clientY<r.top-5||e.clientY>r.bottom+5){
      pedals.delete(e.pointerId);
      touchArrows.delete(e.pointerId);
    }
  });
  for(const ev of ['pointerup','pointercancel','lostpointercapture']){
    button.addEventListener(ev,e=>{
      touchArrows.delete(e.pointerId);
      if(owner===e.pointerId)owner=null;
      if(pedals.delete(e.pointerId)&&ev!=='pointerup')clearInput();
    });
  }
}
window.addEventListener('keydown',e=>{
  if(scene!=='race'||(e.repeat&&!keys.has(e.key.toLowerCase())))return;
  const key=e.key.toLowerCase();
  if(key==='escape'&&!e.repeat){
    if(!modal.classList.contains('hidden'))$('resume').click();
    else $('pause').click();
    return;
  }
  if(!modal.classList.contains('hidden'))return;
  if(['arrowleft','arrowright',' ','shift','arrowup','arrowdown','w','s','a','d','b'].includes(key))e.preventDefault();
  if(key==='b'&&!e.repeat)boostPulse=true;
  keys.add(key);
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
let unfocused=false;
window.addEventListener('blur',()=>{unfocused=true;clearInput()});
window.addEventListener('focus',()=>{unfocused=false});
window.addEventListener('pagehide',clearInput);
window.addEventListener('pageshow',()=>{unfocused=false;last=performance.now()});
document.addEventListener('visibilitychange',()=>{last=performance.now();clearInput();if(document.hidden&&scene==='race'&&race.phase==='running'&&!paused)$('pause').click();});
const map=$('minimap'),ctx=map.getContext('2d'),pts=TRACK.pts,minX=Math.min(...pts.map(p=>p.x)),maxX=Math.max(...pts.map(p=>p.x)),minZ=Math.min(...pts.map(p=>p.z)),maxZ=Math.max(...pts.map(p=>p.z));
// Cache the relief map. The rising ramp is drawn over the coastal underpass.
const mapLayer=document.createElement('canvas');
mapLayer.width=map.width;
mapLayer.height=map.height;
const pen=mapLayer.getContext('2d');
function mapXY(p){
 return [11+(p.x-minX)/(maxX-minX)*123,14+(p.z-minZ)/(maxZ-minZ)*95-(p.y-3)*.26];
}
function path(from,to,color,width){
 pen.beginPath();
 for(let i=from;i<=to;i+=2){
   const [x,y]=mapXY(pts[i%pts.length]);
   if(i===from)pen.moveTo(x,y);else pen.lineTo(x,y);
 }
 pen.strokeStyle=color;pen.lineJoin='round';pen.lineCap='round';pen.lineWidth=width;pen.stroke();
}
pen.scale(2,2);
path(0,pts.length+2,'#092a47',9);
path(0,pts.length+2,'#e2fbff',5);
const high=TRACK.stations.slice(11,20).map(s=>Math.round(s/TRACK.ds));
path(high[0],high.at(-1),'#092a47',8);
path(high[0],high.at(-1),'#69dcff',4.5);
const gates=TRACK.checks.map(s=>mapXY(TRACK.at(s)));
function mini(){
 ctx.setTransform(1,0,0,1,0,0);
 ctx.clearRect(0,0,map.width,map.height);
 ctx.drawImage(mapLayer,0,0);
 ctx.scale(2,2);
 const p=race.player;
 const [gx,gy]=gates[p.gate]||mapXY(pts[0]);
 ctx.fillStyle='#fff18e';ctx.strokeStyle='#573206';ctx.lineWidth=1.3;
 ctx.fillRect(gx-3,gy-3,6,6);ctx.strokeRect(gx-3,gy-3,6,6);
 for(const c of [...race.cars.filter(c=>c.id!==p.id),p]){
   const q=TRACK.at(c.s,c.lat);
   const [x,y]=mapXY(q);
   ctx.save();ctx.translate(x,y);ctx.beginPath();
   if(c===p){
     ctx.rotate(Math.atan2(q.dx,-q.dz)-(p.yaw||0));
     ctx.moveTo(0,-8);ctx.lineTo(5.8,5.8);ctx.lineTo(0,3.5);ctx.lineTo(-5.8,5.8);ctx.closePath();
   }else ctx.arc(0,0,3.7,0,Math.PI*2);
   ctx.fillStyle=c===p?'#ffce32':RACERS[c.id].color;
   ctx.fill();ctx.strokeStyle=c===p?'#102947':'white';ctx.lineWidth=c===p?1.9:1.3;ctx.stroke();ctx.restore();
 }
 $('sector').textContent='◇ '+(p.finished!==null?TRACK.checks.length:p.gate)+'/'+TRACK.checks.length+' · '+Math.round(TRACK.at(p.s).y)+'m';
}
function controls(){
  const enabled=!race.player.excursion&&!unfocused&&!document.hidden&&modal.classList.contains('hidden');
  input=enabled?readControls(keys,pedals,boostPulse):neutral();
  // Mirror readControls' newest arrow priority. Leave keyboard, mouse
  // and mixed keyboard/arrow commands on the original path.
  if(input.steer&&touchArrows.size&&!keys.has('a')&&!keys.has('d')&&!keys.has('arrowleft')&&!keys.has('arrowright')){
    let press;
    for(const [pointer,id] of pedals){
      if(id==='left'||id==='right')press=touchArrows.get(pointer);
    }
    if(press)input.steer=touchSteer(input.steer,performance.now()-press.at,race.player.vel,input.drift,press.reversing);
  }
  $('left').classList.toggle('active',input.steer>0);
  $('right').classList.toggle('active',input.steer<0);
  for(const id of ['drift','boost','brake','throttle'])$(id).classList.toggle('active',Boolean(input[id]));
}
function updateHUD(){const p=race.player;$('rank').textContent=race.rank();$('lap').textContent=race.lap()+'/3';$('timer').textContent=timeString(race.elapsed);$('speed').textContent=String(Math.round(Math.abs(p.vel)*3.6));
 $('gear').textContent=p.gear<0?'R':String(p.gear||1);
 $('rpm').textContent=Math.round(p.rpm||0);
 $('revs').style.width=Math.min(100,(p.rpm||0)/95)+'%';
 ui.classList.toggle('firing',p.boost>0);
 const ready=p.energy>=minimum&&!p.boost;
 ui.classList.toggle('full',p.energy===1);
 $('boost').setAttribute('aria-disabled',String(!ready));
 ui.classList.toggle('charged',ready);
 ui.classList.toggle('sliding',p.traction>.32);
 $('nitro').style.width=((p.boost>0?p.boost/duration:p.energy)*100).toFixed(1)+'%';
 const percent=Math.floor(p.energy*100);
 const label=p.boost>0?'喷射中 '+p.boost.toFixed(1)+'s':
   p.energy===1?'满槽 · 可喷射':ready?percent+'% · 可喷射':percent+'% · 未就绪';
 if($('chargeLabel').textContent!==label)$('chargeLabel').textContent=label;
 let call=$('callout');if(p.excursion){call.classList.remove('big');call.textContent=p.drop?'跌落 · 救援中':'冲出赛道';}else if(race.phase==='countdown'){call.textContent=Math.max(1,Math.ceil(race.countdown));call.classList.add('big');}else{call.textContent=race.eventUntil>race.elapsed?race.lastEvent:'';call.classList.toggle('big',call.textContent==='GO!');}mini();}
function frame(now){let dt=Math.min(.25,(now-last)/1000||.016);last=now;const t=(now-first)/1000;
 if(scene==='race'){
  controls();
  if(online){
   const serverTime=rooms.serverTime();
   if(race.phase==='countdown')race.countdown=Math.max(0,(rooms.startAt-serverTime)/1000);
   playback.paint(race,serverTime,dt,input);
   sendClock+=dt;
   if(sendClock>=1/30){
    rooms.send({type:'input',rescues:race.player.rescues,...input});
    sendClock%=1/30;
    boostPulse=false;
   }
  }else if(!paused){
   accumulator+=dt;
   while(accumulator>=1/60){
    const before=race.player.rescues;
    race.step(1/60,input);
    if(before!==race.player.rescues||race.player.excursion)clearInput();
    // A tap between simulation ticks must reach at least one tick.
    boostPulse=false;
    accumulator-=1/60;
   }
  }else accumulator=0;
  updateHUD();
  if(race.phase==='finished')finish();
 }
 sound(race,scene==='race'&&!paused&&!handledFinish&&modal.classList.contains('hidden'));
 if(renderer&&hasGrid&&(scene!=='home'||home.dataset.page!=='lobby')){
   renderer.render(race,selected,scene==='home',t,dt);
   if(scene==='race'&&poster.state)poster.close();
 }
 requestAnimationFrame(frame);
}
const roomModal=$('roomModal');
const roomStatus=$('roomStatus');
let roomJob='',roomView;
const playback=new Playback();
const netState=document.createElement('div');
netState.id='netState';netState.hidden=true;netState.setAttribute('role','status');
$('game').append(netState);
const labels={loading:'正在加载',ready:'已准备',error:'网络异常',offline:'已断开'};
function roomButtons(joined){
  $('createRoom').disabled=$('joinRoom').disabled=joined;
  $('createRoom').hidden=$('joinRoom').hidden=joined;
  $('roomCode').readOnly=joined;
  if(!joined){$('launchRoom').classList.add('hidden');$('roomPeople').replaceChildren()}
}
function leaveLoading(){
  if(online)back();
  else $('leaveRoom').click();
}
function retryRoom(){
  if(!roomView||!rooms.session){leaveLoading();return}
  roomJob='';roomPrepare(roomView);
}
async function roomPrepare(d){
  const key=rooms.peer+'-'+d.code+'-'+d.revision;
  if(roomJob?.key===key)return;
  // A reconnection may reuse the same peer, room and revision. Invalidate
  // the previous completion even then, using the job's object identity.
  const ticket=roomJob={key};
  if(!hasGrid||poster.state)poster.show('loading',leaveLoading,'正在加载风车海岛',d.code);
  const valid=d.release===release&&d.course===TRACK.id;
  let ok=valid&&await prepare();
  if(ok){
    await sound.preload();
    const ds=canvas.dataset;
    ok=Boolean(renderer&&ds.renderer==='p1'&&ds.lineup==='111111'&&TRACK.half&&TRACK.checks.length);
    if(pilotFleet)ok=ok&&['huobao','mika','shanshan','gulu','shidun','paopao'].every(k=>ds[k]==='pilot');
    if(new URLSearchParams(location.search).get('coast')==='v6')ok=ok&&ds.coast==='v6';
  }
  if(roomJob!==ticket||rooms.revision!==d.revision)return;
  rooms.send({type:ok?'ready':'failed',course:d.course});
  if(!ok){
    roomStatus.textContent=loadReason||'赛道或车辆加载异常';
    if(!poster.state)poster.show('waiting',leaveLoading,roomStatus.textContent);
    poster.fail(retryRoom,roomStatus.textContent);
  }
}
function showRoom(d){
 roomView=d;rooms.host=d.host;roomButtons(true);
 const lost=d.players.filter(p=>p.status==='offline'||p.status==='error');
 netState.hidden=!online||!lost.length;
 if(lost.length)netState.textContent=lost.map(p=>p.name+' · '+labels[p.status]).join('　');
 const mine=d.players.find(p=>p.peer===rooms.peer);
 if(!mine)return;
 if(!online)closeStage();
 $('roomCode').value=d.code;$('roomPeople').replaceChildren();
 for(const p of d.players){
   const row=document.createElement('div');row.className='result';
   row.textContent=p.name+(p.peer===rooms.peer?'（你）':'')+(p.peer===d.host?' · 房主':'')+'　'+labels[p.status];
   $('roomPeople').append(row);
 }
 roomStatus.textContent=mine.status==='error'?'资源加载异常，请刷新后重新加入。':'房间码 '+d.code+' · 风车海岛 · '+d.players.length+'/6 真人';
 $('launchRoom').classList.toggle('hidden',d.host!==rooms.peer||d.active);
 $('launchRoom').disabled=d.players.length<2||d.players.some(p=>p.status!=='ready');
 if(mine.status==='loading')roomPrepare(d);
 else if(mine.status==='error'){
   if(!poster.state)poster.show('waiting',leaveLoading,'加载异常');
   poster.fail(retryRoom,loadReason||'赛道或车辆加载异常');
 }else if(mine.status==='ready'&&!d.active){
   const waiting=d.players.find(p=>p.status!=='ready');
   if(waiting){
     const status=waiting.status==='loading'?'等待其他车手':waiting.name+' · '+labels[waiting.status];
     poster.show('waiting',leaveLoading,status,d.code);
   }else poster.close();
 }
 if(!d.active){
   roomModal.classList.remove('hidden');
   if(online){
     netState.hidden=true;online=false;scene='home';clearInput();format(false);handledFinish=false;
     ui.classList.add('hidden');home.classList.remove('hidden');modal.classList.add('hidden');
     roomModal.classList.remove('hidden');
   }
 }else{
   $('restart').classList.toggle('hidden',d.phase!=='finished'||d.host!==rooms.peer);
 }
}
function launch(d){
 if(!renderer||rooms.racer===null||d.course!==TRACK.id||d.release!==release)return;
 playback.reset();netState.hidden=true;closeStage();format(false);$('rank').nextElementSibling.textContent='/6';
 online=true;selected=rooms.racer;selectRacer(selected);race=new RaceSimulation(selected);
 race.cars=d.grid;race.player=race.cars.find(c=>c.id===selected);
 updateHUD();scene='race';paused=false;handledFinish=false;sendClock=0;clearInput();
 renderer.eye=null;renderer.target=null;
 roomModal.classList.add('hidden');home.classList.add('hidden');ui.classList.remove('hidden');
 modal.classList.add('hidden');$('restart').classList.toggle('hidden',roomView?.phase!=='finished'||rooms.host!==rooms.peer);
}
function accept(d){
 playback.push(d);
 const before=race.player.rescues;
 race.elapsed=d.elapsed;race.countdown=d.countdown;race.phase=d.phase;
 race.lastEvent=d.lastEvent;race.eventUntil=d.eventUntil;
 race.cars=d.cars;race.player=race.cars.find(c=>c.id===selected);
 if(before!==race.player.rescues||race.player.excursion)clearInput();
 race.finishedAt=race.player.finished;
 if(d.phase==='finished'){handledFinish=false;finish()}
 else if(race.player.finished!==null&&!handledFinish)finish();
}
function resetRoom(){
 poster.close();
 netState.hidden=true;playback.reset();
 roomJob='';roomView=null;roomButtons(false);
}
const rooms=new Rooms(d=>{
 if(d.type==='room')showRoom(d);
 else if(d.type==='reconnecting'){
   roomJob='';clearInput();
   if(!online)poster.show('waiting',leaveLoading,'网络异常 · 正在重连');
   netState.hidden=false;netState.textContent='网络异常 · 正在重连';
   roomStatus.textContent=netState.textContent;
 }
 else if(d.type==='start')launch(d);
 else if(d.type==='snapshot'&&online&&d.course===TRACK.id&&d.revision===rooms.revision)accept(d);
 else if(d.type==='error'){poster.close();roomStatus.textContent=d.message;if(!rooms.peer){rooms.close();roomButtons(false)}}
 else if(d.type==='expired'||d.type==='disconnected'){
   if(online)back();
   rooms.close();resetRoom();roomModal.classList.remove('hidden');
   roomStatus.textContent=d.message||'连接已断开，请重新加入。';
 }
});
$('online').onclick=()=>{
 closeStage();
 roomModal.classList.remove('hidden');resetRoom();
 roomStatus.textContent='创建房间或输入朋友的房间码。';
};
$('createRoom').onclick=()=>{roomButtons(true);roomStatus.textContent='正在连接…';rooms.open({type:'create',racer:selected})};
$('joinRoom').onclick=()=>{
 const code=$('roomCode').value.trim().toUpperCase();
 if(code.length!==5){roomStatus.textContent='请输入5位房间码。';return}
 roomButtons(true);roomStatus.textContent='正在加入…';rooms.open({type:'join',code,racer:selected});
};
$('launchRoom').onclick=()=>rooms.send({type:'start'});
$('leaveRoom').onclick=()=>{rooms.close();resetRoom();roomModal.classList.add('hidden');if(!showroom)openStage()};
async function startRenderer(){
  if(new URLSearchParams(location.search).get('renderer') !== 'classic'){
    try {
      const {createIslandRenderer} = await import('./island.js');
      renderer = await createIslandRenderer(canvas);
      await renderer.preheat(new RaceSimulation(selected));
      const ds=canvas.dataset;
      if(pilotFleet&&!['huobao','mika','shanshan','gulu','shidun','paopao'].every(k=>ds[k]==='pilot'))throw Error('车辆资源未完整加载');
      if(new URLSearchParams(location.search).get('coast')==='v6'&&ds.coast!=='v6')throw Error('地图海岸未完整加载');
      if(home.dataset.page==='course')renderer.render(race,selected,true,0,0);
      canvas.dataset.renderer='p1';
    } catch(error) {
      if(canvas.getContext('webgl2'))throw error;
      console.warn('高清资源加载失败，切换到基础渲染',error);
      // WebGL1 cannot acquire a canvas that has already created a WebGL2 context.
      const replacement=canvas.cloneNode(false);
      canvas.replaceWith(replacement);
      canvas=replacement;
      renderer=null;
    }
  }
  if(!renderer){
    renderer=new Renderer(canvas);
    if(home.dataset.page==='course')renderer.render(race,selected,true,0,0);
    canvas.dataset.renderer='classic';
  }
  hasGrid=true;loadReason='';
  if(!loopStarted){loopStarted=true;requestAnimationFrame(frame)}
}
if(rooms.restore()){
  roomModal.classList.remove('hidden');
  roomButtons(true);
}else openStage();
if(new URLSearchParams(location.search).has('bench')){

  import('./measure.js').catch(console.warn);
}
