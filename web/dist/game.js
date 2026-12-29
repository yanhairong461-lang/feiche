import {modes,modeOf,roomMode} from './drift-assist.js';
import {command as neutral,readControls} from './commands.js';
import {duration} from './nitro.js';
import {RACERS,TRACK,RaceSimulation,clamp,timeString} from './race.js';
import {Renderer} from './render.js';
import {raceAudio} from './engine-audio.js';
import {Rooms} from './rooms.js';
const $=id=>document.getElementById(id);
let canvas=$('world');
const ui=$('raceUI'),home=$('home'),modal=$('modal');
let renderer,selected=0,race=new RaceSimulation(0),scene='home',paused=false,handledFinish=false;
const sound=raceAudio($('audio'));
const keys=new Set(),pedals=new Map();
const steering=new Map();
let boostPulse=false,locked=false,tapGas=true;
try{tapGas=localStorage.getItem('turbo-pedal')!=='hold'}catch{}
function pedalStatus(){
  $('hint').textContent=(tapGas?'点按油门开关':'按住油门起步')+' · 长按刹车倒车 · 漂移集满后点按氮气';
  $('throttle').classList.toggle('locked',locked);
  $('throttle').setAttribute('aria-pressed',String(locked));
  $('gasHint').textContent=tapGas?(locked?'再点松开':'点按'):'按住';
  for(const el of document.querySelectorAll('.gasMode')){
    el.textContent=tapGas?'油门   ·   点按保持（推荐） ⇄':'油门   ·   长按加速 ⇄';
    el.setAttribute('aria-pressed',String(tapGas));
  }
}
function unlock(){if(locked){locked=false;pedalStatus()}}
for(const el of document.querySelectorAll('.gasMode'))el.onclick=()=>{
  clearInput();tapGas=!tapGas;pedalStatus();
  try{localStorage.setItem('turbo-pedal',tapGas?'tap':'hold')}catch{}
};
pedalStatus();
let input=neutral();
let last=performance.now(),first=last,accumulator=0,online=false,sendClock=0;
let preference='standard';
try{preference=modeOf(localStorage.getItem('turbo-drift-v4'))}catch{}
function syncAssist(){
  race.assistMode=online?roomMode:preference;
  for(const button of document.querySelectorAll('[data-assist]')){
    button.disabled=online;
    button.setAttribute('aria-pressed',String(button.dataset.assist===race.assistMode));
  }
}
for(const group of document.querySelectorAll('.driftOptions')){
  for(const [mode,label] of Object.entries(modes)){
    const button=document.createElement('button');
    button.type='button';button.dataset.assist=mode;button.textContent=label;
    button.onclick=()=>{
      if(online||scene==='race'&&!paused)return;
      clearInput();
      preference=mode;syncAssist();
      try{localStorage.setItem('turbo-drift-v4',mode)}catch{}
    };
    group.append(button);
  }
}
syncAssist();
function safe(fn){try{fn();}catch(e){console.error(e);$('error').textContent='游戏暂时无法加载：'+e.message;$('error').classList.remove('hidden');$('loading').classList.add('hidden');}}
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
    showroom=createLobby($('stage'),pilotFleet);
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
const cards=[pilotFleet?'pilot':'huobao',pilotFleet?'mika_pilot':'mika',pilotFleet?'shanshan_pilot':'shanshan',pilotFleet?'gulu_pilot':'gulu','shidun','paopao'];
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
    sound.preview(index);
  };
  $('gridCars').append(button);
});
try{let saved=Number(localStorage.getItem('turbo-selected'));if(Number.isInteger(saved)&&saved>=0&&saved<6)selected=saved;}catch{}
selectRacer(selected);
openStage();
function clearInput(){
  unlock();keys.clear();
  pedals.clear();
  steering.clear();
  boostPulse=false;
  input=neutral();
  if(online)rooms.send({type:'input',rescues:race.player.rescues,...input});
}
let practice=false;
function screen(name){
  if(name!==home.dataset.page){
    if(name==='lobby')openStage();
    else closeStage();
  }else if(name==='lobby'&&!showroom)openStage();
  home.dataset.page=name;
  $('pageTitle').textContent={course:'选择赛道',lobby:''}[name];
}
let ready;
async function prepare(){
  ready??=startRenderer();
  try{
    await ready;
    return true;
  }catch(error){
    safe(()=>{throw error});
    return false;
  }
}
$('previous').onclick=()=>screen('lobby');
$('enter').onclick=async()=>{
  screen('course');
  $('start').disabled=true;
  $('distance').textContent=Math.round(TRACK.length)+' m   /   3 圈';
  $('route').getContext('2d').drawImage(mapLayer,0,0);
  if(await prepare())$('start').disabled=false;
};
function format(solo){
  practice=solo;
  for(const b of $('formats').children)b.setAttribute('aria-pressed',String((b.dataset.kind==='solo')===solo));
  $('start').firstChild.nodeValue=solo?'开始练习 ':'开始比赛 ';
}
for(const b of $('formats').children)b.onclick=()=>format(b.dataset.kind==='solo');

function begin(){
  rooms.close();
  online=false;
  $('roomModal').classList.add('hidden');
  race=new RaceSimulation(selected);syncAssist();
  if(practice){
    race.cars=[race.player];
    Object.assign(race.player,{s:-3,lat:0});
  }
$('rank').nextElementSibling.textContent=practice?'/1':'/6';
updateHUD();scene='race';paused=false;handledFinish=false;clearInput();accumulator=0;renderer.eye=null;renderer.target=null;home.classList.add('hidden');ui.classList.remove('hidden');modal.classList.add('hidden');try{localStorage.setItem('turbo-selected',String(selected));}catch{};}
$('start').addEventListener('click',begin);
function back(){format(false);screen('lobby');rooms.close();online=false;syncAssist();$('roomModal').classList.add('hidden');scene='home';paused=false;clearInput();modal.classList.add('hidden');ui.classList.add('hidden');home.classList.remove('hidden');renderer.eye=null;}
$('back').onclick=back;$('restart').onclick=begin;
$('pause').onclick=()=>{if(scene==='race'&&race.phase!=='finished'){if(online){$('modalTitle').textContent='联机比赛继续进行';$('modalText').textContent='联机无法暂停全场。可以返回车库退出房间，或关闭提示继续驾驶。';$('results').replaceChildren();$('resume').classList.remove('hidden');modal.classList.remove('hidden');clearInput();return;}paused=true;clearInput();$('modalTitle').textContent='比赛暂停';$('modalText').textContent='准备好继续了吗？';$('results').replaceChildren();$('resume').classList.remove('hidden');modal.classList.remove('hidden');}};
$('resume').onclick=()=>{paused=false;clearInput();modal.classList.add('hidden');};
function finish(){if(handledFinish)return;handledFinish=true;clearInput();$('modalTitle').textContent=race.rank()===1?'夺得冠军！':'比赛完成！';$('modalText').textContent='第 '+race.rank()+' 名 · '+timeString(race.finishedAt??race.elapsed);let wrap=$('results');wrap.replaceChildren();race.ranking().forEach((c,i)=>{let row=document.createElement('div');row.className='result'+(c.id===race.player.id?' me':'');let name=document.createElement('span'),status=document.createElement('span');name.textContent=`${i+1}  ${RACERS[c.id].name}${c.player?'（你）':''}`;status.textContent=c.finished!==null?timeString(c.finished):'竞速中';row.append(name,status);wrap.appendChild(row);});$('resume').classList.add('hidden');modal.classList.remove('hidden');}
const steer=$('steer');
function steerAt(e){
  const r=steer.getBoundingClientRect();
  const value=clamp((e.clientX-r.left-r.width/2)/(r.width*.38),-1,1);
  steering.set(e.pointerId,Math.abs(value)<.1?0:value);
}
steer.addEventListener('pointerdown',e=>{
  if(paused||!modal.classList.contains('hidden'))return;
  e.preventDefault();
  steer.setPointerCapture(e.pointerId);
  steerAt(e);
});
steer.addEventListener('pointermove',e=>{if(steering.has(e.pointerId))steerAt(e)});
for(const event of ['pointerup','pointercancel','lostpointercapture']){
  steer.addEventListener(event,e=>steering.delete(e.pointerId));
}
const pedalIds=['drift','boost','throttle','brake'];
function press(id,pointer,down){
  const other=[...pedals].filter(([p])=>p!==pointer).map(([,v])=>v);
  pedals.set(pointer,id);
  if(id==='brake'){unlock();boostPulse=false}
  if(id==='boost')boostPulse=true;
  // A locked accelerator changes only on a fresh press, never on a slide across it.
  if(id==='throttle'&&tapGas&&down&&!other.includes('throttle')&&!other.includes('brake')&&!keys.has('s')&&!keys.has('arrowdown')){
    locked=!locked;pedalStatus();
  }
}
for(const id of pedalIds){
  const button=$(id);
  button.addEventListener('pointerdown',e=>{
    if(paused||!modal.classList.contains('hidden')||e.button!==0)return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    press(id,e.pointerId,true);
  });
  button.addEventListener('pointermove',e=>{
    if(!pedals.has(e.pointerId))return;
    const x=e.clientX,y=e.clientY;
    for(const name of pedalIds){
      const r=$(name).getBoundingClientRect();
      if(x>r.left+5&&x<r.right-5&&y>r.top+5&&y<r.bottom-5){
        if(name!==pedals.get(e.pointerId))press(name,e.pointerId,false);
        return;
      }
    }
    const cur=pedals.get(e.pointerId);
    if(!cur)return;
    const r=$(cur).getBoundingClientRect();
    if(x<r.left-12||x>r.right+12||y<r.top-12||y>r.bottom+12)pedals.set(e.pointerId,null);
  });
  for(const ev of ['pointerup','pointercancel','lostpointercapture']){
    button.addEventListener(ev,e=>{
      if(!pedals.delete(e.pointerId))return;
      if(ev!=='pointerup'){unlock();boostPulse=false}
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
  if(key==='s'||key==='arrowdown')unlock();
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
  // Most recent direction wins. Lifting that thumb restores any remaining contact.
  let steerTouch=0;
  for(const value of steering.values())steerTouch=value;
  input=enabled?readControls(keys,pedals,steerTouch,boostPulse,tapGas,locked):neutral();
  $('left').classList.toggle('active',input.steer>.1);
  $('right').classList.toggle('active',input.steer<-.1);
  $('steerDot').style.left=(50-input.steer*30)+'%';
  for(const id of ['drift','boost','brake','throttle'])$(id).classList.toggle('active',Boolean(input[id]));
}
function updateHUD(){const p=race.player;$('rank').textContent=race.rank();$('lap').textContent=race.lap()+'/3';$('timer').textContent=timeString(race.elapsed);$('speed').textContent=String(Math.round(Math.abs(p.vel)*3.6));
 $('gear').textContent=p.gear<0?'R':String(p.gear||1);
 $('rpm').textContent=Math.round(p.rpm||0);
 $('revs').style.width=Math.min(100,(p.rpm||0)/95)+'%';
 ui.classList.toggle('firing',p.boost>0);
 const ready=p.energy===1;
 ui.classList.toggle('charged',ready);
 ui.classList.toggle('sliding',p.traction>.32);
 $('nitro').style.width=((p.boost>0?p.boost/duration:p.energy)*100).toFixed(1)+'%';
 const label=p.boost>0?'喷射中':ready?'已满 · 点按氮气':p.validTime>.22?'漂移集气':'氮气';
 if($('chargeLabel').textContent!==label)$('chargeLabel').textContent=label;
 let call=$('callout');if(p.excursion){call.classList.remove('big');call.textContent=p.drop?'跌落 · 救援中':'冲出赛道';}else if(race.phase==='countdown'){call.textContent=Math.max(1,Math.ceil(race.countdown));call.classList.add('big');}else{call.textContent=race.eventUntil>race.elapsed?race.lastEvent:'';call.classList.toggle('big',call.textContent==='GO!');}mini();}
function frame(now){let dt=Math.min(.25,(now-last)/1000||.016);last=now;const t=(now-first)/1000;
 if(scene==='race'){
  controls();
  if(online){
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
 if(scene!=='home'||home.dataset.page!=='lobby')renderer.render(race,selected,scene==='home',t,dt);requestAnimationFrame(frame);
}
const roomModal=$('roomModal');
const roomStatus=$('roomStatus');
const rooms=new Rooms(d=>{
 if(d.type==='room'){roomStatus.textContent='房间码：'+d.code+' · '+d.players.length+'/6 真人（不足6人由AI补位）';$('roomCode').value=d.code;$('roomPeople').replaceChildren();for(const p of d.players){let row=document.createElement('div');row.className='result';row.textContent=p.name+(p.peer===rooms.peer?'（你）':'')+(p.peer===d.host?' · 房主':'');$('roomPeople').append(row);}$('launchRoom').classList.toggle('hidden',d.host!==rooms.peer||d.active);$('launchRoom').disabled=d.players.length<2;}
 else if(d.type==='start'){if(rooms.racer===null)return;if(d.course!==TRACK.id){rooms.close();roomStatus.textContent='赛道版本不同，请更新服务器和网页。';return;}closeStage();format(false);$('rank').nextElementSibling.textContent='/6';online=true;selected=rooms.racer;selectRacer(selected);race=new RaceSimulation(selected);syncAssist();updateHUD();scene='race';paused=false;handledFinish=false;sendClock=0;clearInput();renderer.eye=null;renderer.target=null;roomModal.classList.add('hidden');home.classList.add('hidden');ui.classList.remove('hidden');modal.classList.add('hidden');}
 else if(d.type==='snapshot'&&online&&d.course===TRACK.id&&d.elapsed>=race.elapsed){race.elapsed=d.elapsed;race.countdown=d.countdown;race.phase=d.phase;race.lastEvent=d.lastEvent;race.eventUntil=d.eventUntil;const before=race.player.rescues;race.cars=d.cars;race.player=race.cars.find(c=>c.id===selected);if(before!==race.player.rescues||race.player.excursion)clearInput();race.finishedAt=race.player.finished;if(race.player.finished!==null){race.phase='finished';finish();}}
 else if(d.type==='error')roomStatus.textContent=d.message;
 else if(d.type==='disconnected'){if(online){back();roomModal.classList.remove('hidden');}roomStatus.textContent='连接已断开，请重新创建或加入房间。';}
});
$('online').onclick=async()=>{roomModal.classList.remove('hidden');
  $('createRoom').disabled=$('joinRoom').disabled=true;
  roomStatus.textContent='正在准备赛车…';
  if(!await prepare())return;
  $('createRoom').disabled=$('joinRoom').disabled=false;
  roomStatus.textContent='创建房间或输入朋友的房间码。需要 Node 本地服务器。';$('roomPeople').replaceChildren();$('launchRoom').classList.add('hidden');};
$('createRoom').onclick=()=>{roomStatus.textContent='正在连接…';rooms.open({type:'create',racer:selected});};
$('joinRoom').onclick=()=>{let code=$('roomCode').value.trim().toUpperCase();if(code.length!==5){roomStatus.textContent='请输入5位房间码。';return;}roomStatus.textContent='正在加入…';rooms.open({type:'join',code,racer:selected});};
$('launchRoom').onclick=()=>rooms.send({type:'start'});$('leaveRoom').onclick=()=>{rooms.close();roomModal.classList.add('hidden');};
async function startRenderer(){
  if(new URLSearchParams(location.search).get('renderer') !== 'classic'){
    try {
      const {createIslandRenderer} = await import('./island.js');
      renderer = await createIslandRenderer(canvas);
      if(home.dataset.page==='course')renderer.render(race,selected,true,0,0);
      canvas.dataset.renderer='p1';
    } catch(error) {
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
  $('loading').classList.add('hidden');
  requestAnimationFrame(frame);
}
$('loading').classList.add('hidden');
if(new URLSearchParams(location.search).has('bench')){

  import('./measure.js').catch(console.warn);
}
