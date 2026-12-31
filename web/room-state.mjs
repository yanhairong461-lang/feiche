import {roomMode} from './dist/drift-assist.js'
import {RaceSimulation,RACERS,TRACK} from './dist/race.js'
import {command} from './dist/commands.js'
import {release} from './dist/assets62.js'
import {randomBytes} from 'node:crypto'

export const clock=()=>Math.round(performance.timeOrigin+performance.now())
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function authority(send,snapshot){
 const rooms=new Map()
 const host=r=>[...r.peers].find(q=>q.status!=='offline')
 const identify=p=>{
   p.token=randomBytes(32).toString('base64url')
   send(p,{type:'identity',peer:p.id,racer:p.racer,code:p.room.code,token:p.token})
 }
 function disconnect(p){
   const r=p.room
   if(!r)return
   p.status='offline';p.deadline=clock()+30000;p.cmd={};p.pendingBoost=false
   if(r.host===p)r.host=host(r)
   update(r)
 }
 function resume(p,m){
   const r=rooms.get(m.code)
   const q=r&&[...r.peers].find(q=>q.token===m.token&&q.id===m.peer)
   if(!q||p.room||m.release!==release||typeof m.token!=='string'||(q.status==='offline'&&clock()>q.deadline)){
     send(p,{type:'expired',message:'重连已过期，请重新加入。'});return
   }
   // A valid single-use capability takes over its own seat even across a page reload.
   r.peers.delete(q);q.room=null;q.token=null;q.socket.destroy()
   p.room=r;p.id=q.id;p.racer=q.racer;p.seq=-1
   r.peers.add(p);if(!r.host||r.host===q)r.host=p
   loading(p);identify(p);update(r)
 }
 const broadcast=(r,d)=>{for(const p of r.peers)send(p,d)}
 const notice=(p,message)=>send(p,{type:'error',message})
 const map=r=>({course:TRACK.id,revision:r.rev,release,assistMode:roomMode})
 const update=r=>broadcast(r,{type:'room',...map(r),code:r.code,host:r.host?.id,active:!!r.sim,
   phase:r.sim?.phase||'waiting',players:[...r.peers].map(p=>({
    peer:p.id,racer:p.racer,name:RACERS[p.racer].name,status:p.status
   }))})
 function loading(p){
   p.status='loading';p.deadline=clock()+45000;p.pendingBoost=false;p.cmd={};p.lastInput=0
 }
 function leave(p){
   const r=p.room
   if(!r)return
   r.peers.delete(p);p.room=null
   if(r.sim){
     const c=r.sim.cars.find(c=>c.id===p.racer)
     c.player=false;r.sim.humans.delete(c.id)
   }
   if(!r.peers.size){rooms.delete(r.code);return}
   if(r.host===p)r.host=host(r)
   update(r)
 }
 function join(p,r,wanted){
   if(!r)return notice(p,'没有找到该房间。')
   if(r.sim||r.peers.size>=6)return notice(p,'房间正在比赛或已满。')
   const available=RACERS.map((_,i)=>i).filter(i=>![...r.peers].some(q=>q.racer===i))
   p.racer=available.includes(wanted)?wanted:available[0]
   p.room=r;r.peers.add(p);r.host??=p
   loading(p)
   identify(p)
   update(r)
 }
 function start(r,p){
   if(r.host!==p||r.sim)return
   if(r.peers.size<2||[...r.peers].some(q=>q.status!=='ready'))return notice(p,'请等待所有玩家准备完成。')
   const ids=[...r.peers].map(q=>q.racer)
   r.sim=new RaceSimulation(p.racer,TRACK,ids)
   r.startAt=clock()+Math.round(r.sim.countdown*1000)
   r.serial=0;r.next=r.startAt;r.complete=false
   for(const q of r.peers){q.cmd={};q.pendingBoost=false;q.lastInput=0;q.seq=-1}
   broadcast(r,{type:'start',...map(r),startAt:r.startAt,now:clock(),grid:r.sim.cars.map(snapshot)})
   update(r)
 }
 function message(p,m){
   if(!m||typeof m!=='object')return
   p.lastSeen=clock()
   if(m.type==='ping')return send(p,{type:'pong',now:clock(),echo:m.time})
   if(m.type==='resume')return resume(p,m)
   const r=p.room
   if(m.type==='leave')return leave(p)
   if(m.type==='create'||m.type==='join'){
     if(r)return notice(p,'已经在房间内。')
     if(m.release!==release)return notice(p,'资源版本不同，请刷新页面。')
     if(m.type==='join')return join(p,rooms.get(String(m.code||'').toUpperCase()),m.racer)
     if(rooms.size>=100)return notice(p,'房间过多，请稍后重试。')
     let code
     do{code=[...randomBytes(5)].map(x=>alphabet[x%alphabet.length]).join('')}while(rooms.has(code))
     const room={code,rev:1,host:null,peers:new Set(),sim:null}
     rooms.set(code,room)
     return join(p,room,m.racer)
   }
   if(!r||m.revision!==r.rev)return
   if(m.type==='selectCourse'&&r.host===p&&(!r.sim||r.complete)){
     if(m.course!==TRACK.id)return notice(p,'本版本没有这条赛道。')
     r.rev++;r.sim=null;r.complete=false
     for(const q of r.peers)if(q.status!=='offline')loading(q)
     return update(r)
   }
   if(m.type==='ready'||m.type==='failed'){
     if(m.course!==TRACK.id||m.release!==release)return notice(p,'赛道或资源版本不符。')
     if(r.sim&&p.status==='ready')return
     p.status=m.type==='ready'?'ready':'error'
     if(p.status==='error')p.deadline=clock()+20000
     update(r)
     if(r.sim&&p.status==='ready'){
       send(p,{type:'start',...map(r),now:clock(),startAt:r.startAt,grid:r.sim.cars.map(snapshot)})
       publish(r,clock(),p)
     }
     return
   }
   if(m.type==='start')return start(r,p)
   if(m.type!=='input'||!r.sim||r.complete||p.status!=='ready')return
   if(!Number.isSafeInteger(m.seq)||m.seq<=p.seq)return
   p.seq=m.seq
   const car=r.sim.cars.find(c=>c.id===p.racer)
   if(car.excursion||(m.rescues??0)!==car.rescues){p.cmd={};p.pendingBoost=false;return}
   p.lastInput=clock()
   if(m.brake)p.pendingBoost=false
   if(m.boost===true&&!p.cmd.boost)p.pendingBoost=true
   p.cmd=command(m)
 }
 function step(r,now){
   const cmds={}
   for(const p of r.peers){
     const c=r.sim.cars.find(c=>c.id===p.racer)
     if(c.excursion){p.cmd={};p.pendingBoost=false}
     cmds[p.racer]=now-p.lastInput>500?{}:{...p.cmd,boost:p.cmd.boost||p.pendingBoost}
     p.pendingBoost=false
   }
   r.sim.step(1/60,cmds)
 }
 function publish(r,now,one){
   const sim=r.sim
   const packet={type:'snapshot',...map(r),now,startAt:r.startAt,seq:++r.serial,elapsed:sim.elapsed,
     countdown:sim.countdown,phase:sim.phase,lastEvent:sim.lastEvent,eventUntil:sim.eventUntil,cars:sim.cars.map(snapshot)}
   for(const q of one?[one]:r.peers){
     if(q.status!=='ready')continue
     if(!r.complete&&q.socket.writableLength>48*1024)continue
     send(q,{...packet,ack:q.seq})
   }
 }
 function tick(){
   const now=clock()
   for(const r of rooms.values()){
     for(const p of r.peers)if(p.status!=='ready'&&now>p.deadline){
       send(p,{type:'expired',message:'加载超时，请重新加入。'});leave(p)
     }
     if(!r.sim||r.complete)continue
     if(r.sim.phase==='countdown'){
       r.sim.countdown=Math.max(0,(r.startAt-now)/1000)
       if(now>=r.startAt){r.sim.phase='running';r.sim.event('GO!')}
     }
     let steps=0
     while(now>=r.next&&steps++<12){step(r,now);r.next+=1000/60}
     r.complete=r.sim.phase==='finished'
     if(r.complete||!r.sent||now-r.sent>=60){
       publish(r,now);r.sent=now
       if(r.complete)update(r)
     }
   }
 }
 return {tick,message,leave,disconnect}
}
