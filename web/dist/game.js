import {RACERS,TRACK,RaceSimulation,clamp,timeString} from './race.js';
import {Renderer} from './render.js';
import {Rooms} from './rooms.js';
const $=id=>document.getElementById(id);
let canvas=$('world');
const ui=$('raceUI'),home=$('home'),modal=$('modal');
let renderer,selected=0,race=new RaceSimulation(0),scene='home',paused=false,handledFinish=false;
let input={steer:0,drift:false,boost:false},keys=new Set(),pointerSteer=null,pointerDrift=null,pointerBoost=null,steerTouch=0;
let last=performance.now(),first=last,accumulator=0,online=false,sendClock=0;
function safe(fn){try{fn();}catch(e){console.error(e);$('error').textContent='游戏暂时无法加载：'+e.message;$('error').classList.remove('hidden');$('loading').classList.add('hidden');}}
function selectRacer(i){selected=i;const d=RACERS[i];$('racerName').textContent=d.name;$('racerDesc').textContent=d.desc;$('carName').textContent=d.car;[...$('roster').children].forEach((e,j)=>{e.classList.toggle('selected',j===i);e.setAttribute('aria-pressed',String(j===i));});}
RACERS.forEach((d,i)=>{const b=document.createElement('button');b.className='racer';b.setAttribute('aria-label','选择'+d.name);const img=document.createElement('span');img.className='portrait';img.style.backgroundPosition=`${i%3*50}% ${i<3?0:100}%`;const name=document.createElement('span');name.className='rname';name.textContent=d.name;b.append(img,name);b.addEventListener('click',()=>selectRacer(i));$('roster').appendChild(b);});
try{let saved=Number(localStorage.getItem('turbo-selected'));if(Number.isInteger(saved)&&saved>=0&&saved<6)selected=saved;}catch{}
selectRacer(selected);
function clearInput(){keys.clear();pointerSteer=null;steerTouch=0;pointerDrift=null;pointerBoost=null;boostPulse=false;input={steer:0,drift:false,boost:false};}
function begin(){rooms.close();online=false;$('roomModal').classList.add('hidden');race=new RaceSimulation(selected);scene='race';paused=false;handledFinish=false;clearInput();accumulator=0;renderer.eye=null;renderer.target=null;home.classList.add('hidden');ui.classList.remove('hidden');modal.classList.add('hidden');try{localStorage.setItem('turbo-selected',String(selected));}catch{};}
$('start').addEventListener('click',begin);
function back(){rooms.close();online=false;$('roomModal').classList.add('hidden');scene='home';paused=false;clearInput();modal.classList.add('hidden');ui.classList.add('hidden');home.classList.remove('hidden');renderer.eye=null;}
$('back').onclick=back;$('restart').onclick=begin;
$('pause').onclick=()=>{if(scene==='race'&&race.phase!=='finished'){if(online){$('modalTitle').textContent='联机比赛继续进行';$('modalText').textContent='联机无法暂停全场。可以返回车库退出房间，或关闭提示继续驾驶。';$('results').replaceChildren();$('resume').classList.remove('hidden');modal.classList.remove('hidden');clearInput();return;}paused=true;clearInput();$('modalTitle').textContent='比赛暂停';$('modalText').textContent='准备好继续了吗？';$('results').replaceChildren();$('resume').classList.remove('hidden');modal.classList.remove('hidden');}};
$('resume').onclick=()=>{paused=false;clearInput();modal.classList.add('hidden');};
function finish(){if(handledFinish)return;handledFinish=true;clearInput();$('modalTitle').textContent=race.rank()===1?'夺得冠军！':'比赛完成！';$('modalText').textContent='第 '+race.rank()+' 名 · '+timeString(race.finishedAt??race.elapsed);let wrap=$('results');wrap.replaceChildren();race.ranking().forEach((c,i)=>{let row=document.createElement('div');row.className='result'+(c.id===race.player.id?' me':'');let name=document.createElement('span'),status=document.createElement('span');name.textContent=`${i+1}  ${RACERS[c.id].name}${c.player?'（你）':''}`;status.textContent=c.finished!==null?timeString(c.finished):'竞速中';row.append(name,status);wrap.appendChild(row);});$('resume').classList.add('hidden');modal.classList.remove('hidden');}
const steer=$('steer');
function steerAt(e){let r=steer.getBoundingClientRect();steerTouch=clamp((e.clientX-(r.left+r.width/2))/(r.width*.38),-1,1);if(Math.abs(steerTouch)<.10)steerTouch=0;}
steer.addEventListener('pointerdown',e=>{e.preventDefault();pointerSteer=e.pointerId;steer.setPointerCapture(e.pointerId);steerAt(e);});
steer.addEventListener('pointermove',e=>{if(e.pointerId===pointerSteer)steerAt(e);});
for(let event of ['pointerup','pointercancel','lostpointercapture'])steer.addEventListener(event,e=>{if(e.pointerId===pointerSteer){pointerSteer=null;steerTouch=0;}});
function holdButton(el,which){el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);if(which==='drift')pointerDrift=e.pointerId;else {pointerBoost=e.pointerId;boostPulse=true;}});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,e=>{if(which==='drift'&&e.pointerId===pointerDrift)pointerDrift=null;if(which==='boost'&&e.pointerId===pointerBoost)pointerBoost=null;});}
let boostPulse=false;
holdButton($('drift'),'drift');holdButton($('boost'),'boost');
window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight',' ','Shift','ArrowUp','ArrowDown','a','d','b','A','D','B'].includes(e.key))e.preventDefault();if(e.key==='Escape'&&scene==='race'){if(paused)$('resume').click();else $('pause').click();}keys.add(e.key.toLowerCase());});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{clearInput();if(document.hidden&&scene==='race'&&race.phase==='running'&&!paused)$('pause').click();});
const map=$('minimap'),ctx=map.getContext('2d'),pts=TRACK.pts,minX=Math.min(...pts.map(p=>p.x)),maxX=Math.max(...pts.map(p=>p.x)),minZ=Math.min(...pts.map(p=>p.z)),maxZ=Math.max(...pts.map(p=>p.z));
function mapXY(p){return [12+(p.x-minX)/(maxX-minX)*122,11+(p.z-minZ)/(maxZ-minZ)*96];}
function mini(){ctx.clearRect(0,0,map.width,map.height);ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();for(let i=0;i<pts.length;i+=6){let [x,y]=mapXY(pts[i]);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.closePath();ctx.strokeStyle='#051f37';ctx.lineWidth=10;ctx.stroke();ctx.strokeStyle='#d7f2fa';ctx.lineWidth=6;ctx.stroke();for(const c of race.cars.filter(c=>c.id!==race.player.id).concat(race.player)){let [x,y]=mapXY(TRACK.at(c.s));ctx.beginPath();ctx.arc(x,y,c.id===race.player.id?5.7:4.2,0,Math.PI*2);ctx.fillStyle=c.id===race.player.id?'#ffe160':RACERS[c.id].color;ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=c.id===race.player.id?2:1;ctx.stroke();}}
function controls(){let k=(keys.has('arrowright')||keys.has('d')?1:0)-(keys.has('arrowleft')||keys.has('a')?1:0);input.steer=clamp(steerTouch+k,-1,1);input.drift=pointerDrift!==null||keys.has(' ')||keys.has('shift');input.boost=pointerBoost!==null||boostPulse||keys.has('b')||keys.has('arrowup');$('steerDot').style.left=(50+input.steer*30)+'%';$('drift').classList.toggle('active',input.drift);$('boost').classList.toggle('active',input.boost);}
function updateHUD(){const p=race.player;$('rank').textContent=race.rank();$('lap').textContent=race.lap()+'/3';$('timer').textContent=timeString(race.elapsed);$('speed').textContent=String(Math.round(p.vel*3.6*1.6));$('nitro').style.width=(p.energy*100).toFixed(1)+'%';let call=$('callout');if(race.phase==='countdown'){call.textContent=Math.max(1,Math.ceil(race.countdown));call.classList.add('big');}else{call.textContent=race.eventUntil>race.elapsed?race.lastEvent:'';call.classList.toggle('big',call.textContent==='GO!');}mini();}
function frame(now){let dt=Math.min(.25,(now-last)/1000||.016);last=now;const t=(now-first)/1000;
 if(scene==='race'){
  controls();
  if(online){
   sendClock+=dt;
   if(sendClock>=1/30||boostPulse){
    rooms.send({type:'input',...input});
    sendClock=0;
    boostPulse=false;
   }
  }else if(!paused){
   accumulator+=dt;
   while(accumulator>=1/60){
    race.step(1/60,input);
    // A tap between simulation ticks must reach at least one tick.
    boostPulse=false;
    accumulator-=1/60;
   }
  }else accumulator=0;
  updateHUD();
  if(race.phase==='finished')finish();
 }
 renderer.render(race,selected,scene==='home',t,dt);requestAnimationFrame(frame);
}
const roomModal=$('roomModal');
const roomStatus=$('roomStatus');
const rooms=new Rooms(d=>{
 if(d.type==='room'){roomStatus.textContent='房间码：'+d.code+' · '+d.players.length+'/6 真人（不足6人由AI补位）';$('roomCode').value=d.code;$('roomPeople').replaceChildren();for(const p of d.players){let row=document.createElement('div');row.className='result';row.textContent=p.name+(p.peer===rooms.peer?'（你）':'')+(p.peer===d.host?' · 房主':'');$('roomPeople').append(row);}$('launchRoom').classList.toggle('hidden',d.host!==rooms.peer||d.active);$('launchRoom').disabled=d.players.length<2;}
 else if(d.type==='start'){if(rooms.racer===null)return;online=true;selected=rooms.racer;selectRacer(selected);race=new RaceSimulation(selected);scene='race';paused=false;handledFinish=false;sendClock=0;clearInput();renderer.eye=null;renderer.target=null;roomModal.classList.add('hidden');home.classList.add('hidden');ui.classList.remove('hidden');modal.classList.add('hidden');}
 else if(d.type==='snapshot'&&online){race.elapsed=d.elapsed;race.countdown=d.countdown;race.phase=d.phase;race.lastEvent=d.lastEvent;race.eventUntil=d.eventUntil;race.cars=d.cars;race.player=race.cars.find(c=>c.id===selected);race.finishedAt=race.player.finished;if(race.player.finished!==null){race.phase='finished';finish();}}
 else if(d.type==='error')roomStatus.textContent=d.message;
 else if(d.type==='disconnected'){if(online){back();roomModal.classList.remove('hidden');}roomStatus.textContent='连接已断开，请重新创建或加入房间。';}
});
$('online').onclick=()=>{roomModal.classList.remove('hidden');roomStatus.textContent='创建房间或输入朋友的房间码。需要 Node 本地服务器。';$('roomPeople').replaceChildren();$('launchRoom').classList.add('hidden');};
$('createRoom').onclick=()=>{roomStatus.textContent='正在连接…';rooms.open({type:'create',racer:selected});};
$('joinRoom').onclick=()=>{let code=$('roomCode').value.trim().toUpperCase();if(code.length!==5){roomStatus.textContent='请输入5位房间码。';return;}roomStatus.textContent='正在加入…';rooms.open({type:'join',code,racer:selected});};
$('launchRoom').onclick=()=>rooms.send({type:'start'});$('leaveRoom').onclick=()=>{rooms.close();roomModal.classList.add('hidden');};
async function startRenderer(){
  if(new URLSearchParams(location.search).get('renderer') !== 'classic'){
    try {
      const {createIslandRenderer} = await import('./island.js');
      renderer = await createIslandRenderer(canvas);
      renderer.render(race,selected,true,0,0);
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
    renderer.render(race,selected,true,0,0);
    canvas.dataset.renderer='classic';
  }
  $('loading').classList.add('hidden');
  requestAnimationFrame(frame);
}
startRenderer().catch(error=>safe(()=>{throw error;}));
