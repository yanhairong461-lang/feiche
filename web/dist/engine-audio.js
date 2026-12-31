import {asset} from './assets62.js';
import {clamp,mod,TRACK,RACERS} from './race.js';

import {engines} from './voices.js';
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
  return source;
}

function motor(ctx,out,spec,record){
  const stems=[];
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
  crank.connect(gain(ctx,intake,spec.electric?.46:.57));
  // One decoded buffer per file. Unheard opponents retain only the procedural voice.
  for(const [i,key] of spec.samples.entries()){
    record(key,buffer=>{
      const bus=gain(ctx,intake);
      const source=loop(ctx,buffer,bus,0);
      stems.push({source,bus,i});
    });
  }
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
  const render=(car,own,distance,pan,doppler,now)=>{
    const rpm=car.rpm;
    const hz=spec.order*rpm/60*doppler;
    const drive=!spec.electric&&car.shift>0 ? .35 : 1;
    set(wobble.gain,5+spec.air*(rpm<2000 ? 42 : 13),now);
    set(flutter.frequency,4+spec.order+rpm/1650,now);
    const power=car.load*.68+car.throttle*.32;
    const rev=clamp((rpm-750)/(spec.redline-750),0,1);
    const pos=rev*(spec.samples.length-1);
    for(const {source,bus,i} of stems){
      const weight=Math.cos(Math.min(1,Math.abs(pos-i))*Math.PI/2);
      set(bus.gain,own?weight*(1.24+.47*power):0,now,.055);
      const pitch=spec.electric?.51+rev*1.35:.87+rev*.39+(pos-i)*.24;
      set(source.playbackRate,clamp(pitch,.44,1.72),now,.043);
    }
    const volume=own ? .235 : .092/(1+(distance/6)**2);
    set(panner.pan,pan,now);
    set(level.gain,car.finished!=null||distance>38?0:volume*(.34+.58*power+.16*rpm/9000)*drive,now,.019);
    set(crank.frequency,hz,now,.022);
    set(exhaust.frequency,hz*.5,now,.031);
    const pulse=car.id===3?.37+.24*Math.sin(now*31):0;
    set(chest.gain,(.08+spec.air*.62+pulse)*(.32+power+.22*car.brake),now,.021);
    set(whine.frequency,hz*spec.overtone,now,.028);
    set(harmonics.gain,.045+(.27-.16*spec.air)*power+(car.boost>0 ? .12 : 0),now);
    set(intake.frequency,Math.min(6400,300+hz*2+power*spec.cutoff)/(1+distance*.038),now);
  };
  render.silence=now=>set(level.gain,0,now,.009);
  return render;
}

// Offline uses exact impulses. Network snapshots have only the authoritative
// hit counter, point and normal severity, so reconstruct a bounded approximation.
export function contactSound(c,near){
  const e=c.soundHit,other=e?.other??near;
  const m=RACERS[c.id].mass,n=RACERS[other]?.mass??m;
  const closing=e?.closing??c.impact*9*Math.sqrt(m);
  const impulse=e?.impulse??closing*m*n/(m+n);
  const side=Math.abs(c.hitX)>.85;
  const shell=other==null?'rail':side&&Math.abs(c.hitZ)>.54?'rubber':
    Math.max(m,n)>1.2?'chassis':[c.id,other].every(i=>engines[i].shell==='composite')?'composite':'metal';
  const strength=clamp(.046*closing+.087*impulse,.07,1);
  return {shell,strength,side,pan:clamp(-c.hitX*.59,-.84,.84),
    hz:({rubber:440,composite:3250,chassis:930,metal:2300,rail:1250})[shell],
    bass:Math.sqrt(m*n)*(shell==='chassis'?1.32:side?.73:1)};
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
  const engineBus=gain(ctx,main,1),effects=gain(ctx,main,1);
  const pending=[],missing=[];
  let master=.86;
  function record(key,install){
    pending.push(fetch(new URL(asset('./assets/audio5/'+key+'.wav'),import.meta.url))
      .then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()})
      .then(data=>ctx.decodeAudioData(data)).then(install)
      .catch(()=>{missing.push(key);console.warn('Missing engine layer',key)}));
  }
  const motors=engines.map(spec=>motor(ctx,engineBus,spec,record));
  const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  const air=gain(ctx,effects),rubber=gain(ctx,effects),jet=gain(ctx,effects),induction=gain(ctx,engineBus);
  const wind=filter(ctx,air,'lowpass',700,.65);
  const squeal=filter(ctx,rubber,'bandpass',1100,4);
  const hiss=filter(ctx,jet,'bandpass',1700,.75);
  const throat=filter(ctx,induction,'bandpass',350,1.1);
  [wind,squeal,hiss,throat].forEach((node,i)=>loop(ctx,noise,node,i*.37));
  const tire=gain(ctx,effects),scrape=gain(ctx,effects);
  const rub=filter(ctx,scrape,'bandpass',700,.87);
  loop(ctx,noise,rub,.82);
  let tread,steel;
  record('tire',b=>{tread=loop(ctx,b,tire,0)});
  record('steel',b=>{steel=b});
  const impactPan=ctx.createStereoPanner();
  impactPan.connect(effects);
  function transient(hz,end,amount,length,tonal=false,bus=effects){
    const now=ctx.currentTime;
    const envelope=gain(ctx,bus);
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
  function strike(c,other,attenuation,pan,now){
    const hit=contactSound(c,other),a=hit.strength*attenuation;
    set(impactPan.pan,pan??hit.pan,now,.004);
    transient(hit.hz,170,a*.56,.075+.12*a,false,impactPan);
    transient(131/hit.bass,42,a*hit.bass*.32,.17+.07*a,true,impactPan);
    if(steel&&(hit.shell==='metal'||hit.shell==='chassis')){
      const src=ctx.createBufferSource();
      src.buffer=steel;src.playbackRate.value=.99/hit.bass;
      const level=gain(ctx,impactPan,.44*a);
      src.connect(level);src.onended=()=>level.disconnect();src.start(now);
    }
  }
  const thrust=gain(ctx,effects);
  const turbine=ctx.createOscillator();
  turbine.type='triangle';
  turbine.connect(thrust);
  turbine.start();
  let previous,active=false,lastUpdate=-1,entry=null;
  // Share the six decoded recording sets and limiter. Display audio never
  // drives race events or creates a new source for each avatar selection.
  function endEntry(){
    if(entry===null)return;
    const now=ctx.currentTime;
    motors[entry].silence(now);
    set(tire.gain,0,now,.012);
    set(rubber.gain,0,now,.012);
    set(main.gain,0,now,.014);
    entry=null;
  }
  return {
    ready:Promise.all(pending).then(()=>missing),
    volume(all,engine,fx){
      master=all*.86;
      if(active)set(main.gain,master,ctx.currentTime);
      set(engineBus.gain,engine,ctx.currentTime);
      set(effects.gain,fx,ctx.currentTime);
    },
    endEntry,
    arrival(car){
      const now=ctx.currentTime,v=engines[car.id];
      if(entry!==car.id){
        endEntry();
        motors.forEach(m=>m.silence(now));
        for(const bus of [air,rubber,jet,induction,tire,scrape,thrust])set(bus.gain,0,now,.008);
        previous=null;active=false;entry=car.id;
      }
      const drive=clamp(car.vel/2.5,0,1);
      const idle=v.electric?.095:.24;
      set(main.gain,master*(idle+drive*(.92-idle))/(1+.093*car.distance),now,.052);
      motors[car.id](car,true,car.distance,car.pan,1+.009*car.vel,now);
      const scrub=clamp((car.slip*2.53+Math.abs(car.frontAngle)*.24)*drive,0,.64);
      set(tire.gain,scrub*.21,now,.046);
      if(tread)set(tread.playbackRate,v.tire*(.79+.33*drive),now,.06);
      set(squeal.frequency,v.tire*(670+480*drive),now);
      set(rubber.gain,scrub*.18,now,.035);
    },
    quiet(){
      if(active)set(main.gain,0,ctx.currentTime,.012);
      active=false;
    },
    update(race){
      endEntry();
      const p=race.player,now=ctx.currentTime;
      if(active&&now-lastUpdate<.012)return;
      lastUpdate=now;
      if(!active)set(main.gain,master,now,.02);
      active=true;
      if(previous?.race!==race){
        previous={race,counts:Object.fromEntries(race.cars.map(c=>[c.id,c.hits])),lastContact:-1,severity:0,lastHit:-1,shifts:p.shifts,gear:p.gear,throttle:0,boost:false,pop:false};
        if(!engines[p.id].electric)transient(1900,240,.38,.36);
        else transient(380,1350,.09,.48,true);
        transient(42,142*engines[p.id].order,.15,.47,true);
      }
      const nearby=[];
      for(const c of race.cars){
        const own=c.id===p.id;
        const gap=mod(c.s-p.s+TRACK.length*.5,TRACK.length)-TRACK.length*.5;
        const side=p.lat-c.lat;
        const distance=Math.hypot(gap,side);
        const closing=(p.vel-c.vel)*gap/Math.max(1,distance);
        nearby.push({c,own,distance,side,closing,score:own?-100:distance-clamp(closing*.17,0,7)});
      }
      nearby.sort((a,b)=>a.score-b.score);
      for(const [i,{c,own,distance,side,closing}] of nearby.entries()){
        motors[c.id](c,own,i<4?distance:99,side/Math.hypot(distance,2),clamp(1+closing/270,.9,1.11),now);
      }
      const speed=Math.pow(clamp(Math.abs(p.vel)/88,0,1),.72);
      set(air.gain,.35*speed**2,now,.11);
      set(wind.frequency,360+speed*1100,now);
      const scrub=p.traction||0;

      const voice=engines[p.id];
      const slide=Math.abs(Math.sin(p.slip)*p.vel);
      const friction=clamp((.45*p.skid+.55*slide/10)*Math.sqrt(RACERS[p.id].mass),0,1);
      const ground=p.surface??(p.excursion?'grass':'asphalt');
      const asphalt=ground==='asphalt',grass=ground==='grass';
      const pitch=voice.tire*(.81+.29*speed+.18*scrub);
      set(rubber.gain,p.drop>.15?0:friction*(asphalt?.32:.54)+(asphalt?0:.17*speed),now,.052);
      set(squeal.frequency,(asphalt?960:grass?330:1860)*pitch+Math.sin(now*32)*36,now);
      set(squeal.Q,asphalt?4:grass?.78:1.4,now);
      set(tire.gain,asphalt?.41*friction**1.5:0,now,.07);
      if(tread)set(tread.playbackRate,pitch,now);
      const bite=Math.max(0,p.throttle-previous.throttle);
      set(induction.gain,(p.load*.4+bite*.18)*voice.air,now,.025);
      set(throat.frequency,130+voice.order*36+p.rpm*(.048+.063*voice.air),now);
      if(bite>.5&&p.gear>0)transient(360,1600,.11*voice.air,.16);
      const lift=previous.throttle-p.throttle;
      if(lift>.48&&p.rpm>2750){
        if(p.id===2)transient(6300,740,.27,.43);
        else if(voice.electric)transient(900*voice.jet,315,.061,.24,true);
        else transient(540,95,.17*voice.air,.25);
      }
      previous.throttle=p.throttle;
      const firing=p.boost>0;
      const pressure=Math.min(1,p.boost/.24);
      const surge=voice.electric?1+.28*Math.sin(now*(p.id===3?29:59)):1;
      set(thrust.gain,firing ? surge*(.084+.041*pressure) : 0,now,firing ? .035 : .086);
      set(turbine.frequency,voice.jet*(54+43*speed+17*pressure),now,.041);
      set(jet.gain,firing ? .089+.068*pressure : 0,now,.048);
      set(hiss.frequency,voice.jet*(960+speed*1760+pressure*620),now);
      if(firing&&!previous.boost){
        transient(430*voice.jet,4900*voice.jet,.39,.38/voice.jet);
        transient(67*voice.jet,165*voice.jet,.19,.26,true);
        if(voice.electric)transient(260*voice.jet,865*voice.jet,.085,.38,true);
        else if(p.id===0||p.id===4)transient(118,39,.17,.32,true);
      }
      if(!firing&&previous.boost)transient(1900*voice.jet,210*voice.jet,.21,.33);
      if(!voice.electric&&p.shifts!==previous.shifts){
        const down=p.gear>0&&p.gear<previous.gear;
        transient(down?820:1500,105,down ? .18:.24,.115);
        if(down){
          const pulse=Math.max(60,p.rpm*voice.order/60);
          transient(pulse*.83,pulse*1.23,.047+voice.air*.055,.19,true);
        }
      }
      previous.gear=p.gear;
      if(!voice.electric&&p.pop>0&&!previous.pop){
        transient(2250,170,.35,.125);
        transient(129,49,.18,.11,true);
      }
      let best,peak=0;
      for(const {c,distance,side,own} of nearby){
        const fresh=previous.counts[c.id]!==c.hits;
        previous.counts[c.id]=c.hits;
        if(!fresh||c.hitTime>.19||distance>17)continue;
        const attenuation=own?1:.43/(1+(distance/6)**2);
        const priority=own?2:attenuation*c.impact;
        if(priority<=peak)continue;
        peak=priority;
        const peer=own?nearby.find(n=>!n.own&&n.distance<4.3&&n.c.hitTime<.21)?.c.id:
          distance<4.3?p.id:undefined;
        best=[c,peer,attenuation,own?null:side/Math.hypot(2,distance)];
      }
      // A continuous squeeze can produce several physics hits. Retrigger
      // only after separation or a genuinely stronger impulse.
      if(best&&now-previous.lastHit>.205&&(now-previous.lastContact>.26||best[0].impact>previous.severity+.22)){
        strike(...best,now);
        previous.lastHit=now;
      }
      if(best){previous.lastContact=now;previous.severity=best[0].impact}
      const rubbing=(p.scrapeTime??p.hitTime)<.11;
      set(scrape.gain,rubbing?.29*clamp((p.scrapeSpeed??Math.abs(p.vel))/13,.09,1):0,now,rubbing?.032:.075);
      set(rub.frequency,380+740*speed+330*Math.abs(p.hitX),now);
      previous.boost=p.boost>0;
      previous.pop=p.pop>0;

      previous.shifts=p.shifts;
    }
  };
}

export function raceAudio(button){
  let context,mixer,muted=false;
  const sliders=[...document.querySelectorAll('#mix input')];
  function levels(){return sliders.map(input=>Number(input.value)/100)}
  sliders.forEach(input=>{
    const key='turbo-mix-'+input.id;
    try{input.value=localStorage.getItem(key)??input.value}catch{}
    input.oninput=()=>{
      mixer?.volume(...levels());
      try{localStorage.setItem(key,input.value)}catch{}
    };
  });
  function unlock(){
    if(muted||document.hidden)return;
    try{
      if(!context){
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio)throw Error('Web Audio unavailable');
        context=new Audio();
        mixer=createMixer(context);
        mixer.volume(...levels());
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

  let focused=true;
  window.addEventListener('blur',()=>{focused=false;play.stopPreview()});
  window.addEventListener('focus',()=>{focused=true;if(context)unlock()});
  play.preload=()=>mixer?.ready||Promise.resolve([]);
  play.stopPreview=()=>mixer?.endEntry();
  play.preview=state=>{
    if(!focused||muted||document.hidden||context?.state!=='running')return;
    mixer.arrival(state);
  };
  return play;
}
