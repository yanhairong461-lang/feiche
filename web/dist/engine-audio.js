import {clamp,mod,TRACK} from './race.js';

// Each spectrum describes a repeating crank cycle. Odd partials carry irregular firing,
// while the brighter second layer follows induction, motor or turbine speed.
const engines=[
  {order:2, partials:[.68,.26,1,.21,.5,.13,.35,.18,.2], overtone:2.03, tone:'triangle', cutoff:1800, air:.37},
  {order:3, partials:[1,.17,.05,.18,.04], overtone:3.01, tone:'sine', cutoff:3200, air:.12},
  {order:1.5, partials:[.66,1,.35,.47,.18,.32,.28,.06,.23,.13], overtone:3.98, tone:'sawtooth', cutoff:2550, air:.58},
  {order:2.4, partials:[1,.23,.55,.12,.09], overtone:1.51, tone:'sine', cutoff:1400, air:.21},
  {order:1, partials:[.42,1,.74,.54,.2,.48,.31,.13,.19,.1,.15], overtone:2.01, tone:'triangle', cutoff:1100, air:.73},
  {order:2.5, partials:[.81,.55,.15,.27,.09,.12,.06], overtone:2.49, tone:'sine', cutoff:2800, air:.47}
];

function set(param,value,now,tau=.035){
  param.setTargetAtTime(value,now,tau);
}
function gain(ctx,out,level=0){
  const node=ctx.createGain();
  node.gain.value=level;
  node.connect(out);
  return node;
}
function filter(ctx,out,type,hz,q){
  const node=ctx.createBiquadFilter();
  node.type=type;
  node.frequency.value=hz;
  node.Q.value=q;
  node.connect(out);
  return node;
}
function loop(ctx,buffer,out,offset){
  const source=ctx.createBufferSource();
  source.buffer=buffer;
  source.loop=true;
  source.connect(out);
  source.start(0,offset);
}

function motor(ctx,out,spec){
  const panner=ctx.createStereoPanner();
  panner.connect(out);
  const level=gain(ctx,panner);
  const intake=filter(ctx,level,'lowpass',500,.68);
  const crank=ctx.createOscillator();
  const imag=Float32Array.from([0,...spec.partials]);
  crank.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(imag.length),imag));
  crank.frequency.value=40;
  // Small irregular timing variations at idle and the beating of paired cylinders.
  const flutter=ctx.createOscillator();
  const wobble=gain(ctx,crank.detune);
  flutter.frequency.value=4+spec.order;
  flutter.connect(wobble);
  flutter.start();
  crank.connect(intake);
  crank.start();
  const whine=ctx.createOscillator();
  whine.type=spec.tone;
  const harmonics=gain(ctx,intake);
  whine.connect(harmonics);
  whine.start();
  // The longer firing cycle adds body under load, with less rumble on electric cars.
  const exhaust=ctx.createOscillator();
  const chest=gain(ctx,intake);
  const cycle=Float32Array.from([0,1,.17,spec.air*.81,.09,spec.air*.35]);
  exhaust.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(cycle.length),cycle));
  exhaust.connect(chest);
  flutter.connect(exhaust.detune);
  exhaust.start();
  return (car,own,distance,pan,doppler,now)=>{
    const rpm=car.rpm;
    const hz=spec.order*rpm/60*doppler;
    const drive=car.shift>0 ? .25 : 1;
    set(wobble.gain,5+spec.air*(rpm<2000 ? 42 : 13),now);
    set(flutter.frequency,4+spec.order+rpm/1650,now);
    const power=car.load*.68+car.throttle*.32;
    const volume=own ? .235 : .092/(1+(distance/6)**2);
    set(panner.pan,pan,now);
    set(level.gain,car.finished!=null||distance>38?0:volume*(.34+.58*power+.16*rpm/9000)*drive,now,.019);
    set(crank.frequency,hz,now,.022);
    set(exhaust.frequency,hz*.5,now,.031);
    set(chest.gain,(.08+spec.air*.62)*(.32+power+.22*car.brake),now,.045);
    set(whine.frequency,hz*spec.overtone,now,.028);
    set(harmonics.gain,.045+(.27-.16*spec.air)*power+(car.boost>0 ? .12 : 0),now);
    set(intake.frequency,Math.min(6400,300+hz*2+power*spec.cutoff)/(1+distance*.038),now);
  };
}

export function createMixer(ctx,destination=ctx.destination){
  const limit=ctx.createDynamicsCompressor();
  limit.threshold.value=-11;
  limit.ratio.value=5;
  limit.attack.value=.004;
  limit.release.value=.14;
  // Round off overlapping exhaust and collision transients above half scale.
  const output=ctx.createWaveShaper();
  output.curve=Float32Array.from({length:2049},(_,i)=>{
    const x=i/1024-1;
    if(Math.abs(x)<=.5)return x;
    return Math.sign(x)*(.5+.42*Math.tanh((Math.abs(x)-.5)/.42));
  });
  limit.connect(output);
  output.connect(destination);
  const main=gain(ctx,limit);
  const motors=engines.map(spec=>motor(ctx,main,spec));
  const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  const air=gain(ctx,main),rubber=gain(ctx,main),jet=gain(ctx,main),induction=gain(ctx,main);
  const wind=filter(ctx,air,'lowpass',700,.65);
  const squeal=filter(ctx,rubber,'bandpass',1100,4);
  const hiss=filter(ctx,jet,'bandpass',1700,.75);
  const throat=filter(ctx,induction,'bandpass',350,1.1);
  [wind,squeal,hiss,throat].forEach((node,i)=>loop(ctx,noise,node,i*.37));
  function transient(hz,end,amount,length,tonal=false){
    const now=ctx.currentTime;
    const envelope=gain(ctx,main);
    envelope.gain.setValueAtTime(0,now);
    envelope.gain.linearRampToValueAtTime(amount,now+.007);
    envelope.gain.exponentialRampToValueAtTime(.0001,now+length);
    const source=tonal?ctx.createOscillator():ctx.createBufferSource();
    if(!tonal)source.buffer=noise;
    const output=tonal?envelope:filter(ctx,envelope,'lowpass',hz,1.2);
    source.connect(output);
    const frequency=tonal?source.frequency:output.frequency;
    frequency.setValueAtTime(hz,now);
    frequency.exponentialRampToValueAtTime(end,now+length);
    source.start(now);
    source.stop(now+length+.01);
  }
  const thrust=gain(ctx,main);
  const turbine=ctx.createOscillator();
  turbine.type='triangle';
  turbine.connect(thrust);
  turbine.start();
  let previous,active=false,lastUpdate=-1;
  return {
    quiet(){
      if(active)set(main.gain,0,ctx.currentTime,.012);
      active=false;
    },
    update(race){
      const p=race.player,now=ctx.currentTime;
      if(active&&now-lastUpdate<.012)return;
      lastUpdate=now;
      if(!active)set(main.gain,.86,now,.02);
      active=true;
      if(previous?.race!==race){
        previous={race,hits:p.hits,shifts:p.shifts,gear:p.gear,throttle:0,boost:false,pop:false};
        transient(1900,240,.38,.36);
        transient(42,142*engines[p.id].order,.15,.47,true);
      }
      for(const c of race.cars){
        const own=c.id===p.id;
        const gap=mod(c.s-p.s+TRACK.length*.5,TRACK.length)-TRACK.length*.5;
        const side=p.lat-c.lat;
        const distance=Math.hypot(gap,side);
        const closing=(p.vel-c.vel)*gap/Math.max(1,distance);
        motors[c.id](c,own,distance,side/Math.hypot(distance,2),clamp(1+closing/270,.9,1.11),now);
      }
      const speed=p.id===0?Math.pow(clamp(Math.abs(p.vel)/88,0,1),.67):clamp(Math.abs(p.vel)/31,0,1);
      set(air.gain,.35*speed**2,now,.11);
      set(wind.frequency,360+speed*1100,now);
      const scrub=p.traction||0;
      set(rubber.gain,p.skid*(.25+.21*scrub),now,.044);
      set(squeal.frequency,580+speed*570+scrub*270+Math.sin(now*32)*(23+39*scrub),now);
      const voice=engines[p.id];
      const bite=Math.max(0,p.throttle-previous.throttle);
      set(induction.gain,(p.load*.4+bite*.18)*voice.air,now,.025);
      set(throat.frequency,130+voice.order*36+p.rpm*(.048+.063*voice.air),now);
      if(bite>.5&&p.gear>0)transient(360,1600,.11*voice.air,.16);
      previous.throttle=p.throttle;
      const firing=p.boost>0;
      const pressure=Math.min(1,p.boost/.24);
      set(thrust.gain,firing ? .084+.041*pressure : 0,now,firing ? .035 : .086);
      set(turbine.frequency,54+43*speed+17*pressure,now,.041);
      set(jet.gain,firing ? .14+.105*pressure : 0,now,.048);
      set(hiss.frequency,960+speed*1760+pressure*620,now);
      if(firing&&!previous.boost){
        transient(430,5200,.39,.38);
        transient(67,165,.19,.26,true);
      }
      if(!firing&&previous.boost)transient(1900,210,.21,.33);
      if(p.shifts!==previous.shifts){
        const down=p.gear>0&&p.gear<previous.gear;
        transient(down?820:1500,105,down ? .18:.24,.115);
        if(down){
          const pulse=Math.max(60,p.rpm*voice.order/60);
          transient(pulse*.83,pulse*1.23,.047+voice.air*.055,.19,true);
        }
      }
      previous.gear=p.gear;
      if(p.pop>0&&!previous.pop){
        transient(2250,170,.35,.125);
        transient(129,49,.18,.11,true);
      }
      if(p.hits!==previous.hits){
        transient(3200,210,p.impact*.61,.16);
        transient(166,42,p.impact*.38,.15,true);
      }
      previous.boost=p.boost>0;
      previous.pop=p.pop>0;
      previous.hits=p.hits;
      previous.shifts=p.shifts;
    }
  };
}

export function raceAudio(button){
  let context,mixer,muted=false;
  function unlock(){
    if(muted||document.hidden)return;
    try{
      if(!context){
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio)throw Error('Web Audio unavailable');
        context=new Audio();
        mixer=createMixer(context);
        const pulse=context.createBufferSource();
        pulse.buffer=context.createBuffer(1,1,context.sampleRate);
        pulse.connect(context.destination);
        pulse.start();
      }
      if(context.state!=='running')context.resume().catch(()=>{});
    }catch(error){
      console.warn('赛车音效初始化失败',error);
      muted=true;
      button.textContent='音频不可用';
      button.disabled=true;
      context?.close().catch(()=>{});
    }
  }
  function suspend(){
    play.stopPreview();
    mixer?.quiet();
    if(context?.state==='running')context.suspend().catch(()=>{});
  }
  button.onclick=()=>{
    muted=!muted;
    button.textContent=muted?'静音':'音效';
    button.setAttribute('aria-pressed',String(!muted));
    if(muted)suspend();
    else unlock();
  };
  for(const event of ['pointerdown','touchend','keydown','click']){
    window.addEventListener(event,()=>{
      if(!context||context.state!=='running')unlock();
    },{capture:true,passive:true});
  }
  window.addEventListener('pagehide',suspend);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)suspend();
    else if(context)unlock();
  });
  window.addEventListener('pageshow',()=>{if(context)unlock()});
  const play=(race,playing)=>{
    if(!mixer)return;
    if(playing&&!document.hidden&&!muted&&context.state==='running')mixer.update(race);
    else mixer.quiet();
  };

  let active;
  play.stopPreview=()=>{
    if(!active)return;
    const t=context.currentTime;
    active.bus.gain.cancelAndHoldAtTime?.(t);
    active.bus.gain.setTargetAtTime(0,t,.009);
    active.osc.stop(t+.045);active=null;
  };
  play.preview=id=>{
    unlock();
    if(!context||muted||document.hidden)return;
    play.stopPreview();
    const v=engines[id],t=context.currentTime,base=[53,124,76,89,37,99][id];
    const osc=context.createOscillator(),bus=context.createGain();
    const harmonics=Float32Array.from([0,...v.partials]);
    osc.setPeriodicWave(context.createPeriodicWave(new Float32Array(harmonics.length),harmonics));
    osc.frequency.setValueAtTime(base,t);
    osc.frequency.exponentialRampToValueAtTime(base*(1.64+v.order*.42),t+.18);
    osc.frequency.exponentialRampToValueAtTime(base*.87,t+.68);
    bus.gain.setValueAtTime(0,t);bus.gain.linearRampToValueAtTime(.113,t+.053);
    bus.gain.exponentialRampToValueAtTime(.0001,t+.81);
    osc.connect(bus).connect(context.destination);
    active={osc,bus};
    osc.onended=()=>{if(active?.osc===osc)active=null;osc.disconnect();bus.disconnect()};
    osc.start(t);osc.stop(t+.84);
  };
  return play;
}
