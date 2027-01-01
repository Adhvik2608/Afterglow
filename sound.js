import {fieldAudio} from './field-audio.js'
import {tracks} from './radio.js'
import {L, clamp} from './circuit.js'

const titles=['98.5 Synth · Signal Rush','98.5 Synth · Black Ice','98.5 Synth · Palm Relay','GP live','Rain room','Bay scanner','Radio off']
const ignore=()=>{}

// A fixed graph for the whole session. No per-impact buffer decoding or
// oscillator creation. The radio streams one compressed track at a time.
export function createAudio(settings,toast){
  let fxBus,ambientBus,limitNode,roomSend,roomDelay
  let field,ctx,master,bus,engine,intake,gearbox,turbo,tyres,rain,wind,filter,opponent,pan,siren
  let playing=null,idx=settings.station||0,lastTrack=-1,radioOn=false,wanted=false
  let muted=false,live=false,lastGear=0,lastLanding=-1,wasBoost=false,lastBeat=-10,lastFrame=-10
  let prevRace=null,toneCursor=0,noiseCursor=0,air=null
  let heldPlace=0,pendingPlace=0,placeSince=0,placeReady=0,lastPush=-10,ventArmed=false
  const tones=new Array(4),bursts=new Array(3)

  function source(dest,type,shape,frequency,q=1){
    const volume=ctx.createGain()
    volume.gain.value=0
    volume.connect(dest)
    let node,fx
    if(type==='noise'){
      node=ctx.createBufferSource()
      node.buffer=air
      node.loop=true
      fx=ctx.createBiquadFilter()
      fx.type=shape
      fx.frequency.value=frequency
      fx.Q.value=q
      node.connect(fx)
      fx.connect(volume)
      node.start(0,Math.random()*.96)
    }else{
      node=ctx.createOscillator()
      if(shape)node.setPeriodicWave(shape)
      else node.type=type
      node.frequency.value=frequency
      node.connect(volume)
      node.start()
    }
    return {gain:volume.gain,hz:fx?fx.frequency:node.frequency,node,lastHz:frequency,lastGain:0}
  }
  function setup(){
    if(!ctx){
      const WebAudio=window.AudioContext||window.webkitAudioContext
      if(!WebAudio)return
      try{ctx=new WebAudio({latencyHint:'interactive'})}catch{return}
      master=ctx.createGain()
      muted=!!settings.mute
      master.gain.value=muted?0:.455
      const limiter=ctx.createDynamicsCompressor()
      limiter.threshold.value=-8;limiter.ratio.value=9
      limiter.knee.value=4;limiter.attack.value=.004;limiter.release.value=.12
      master.connect(limiter);limitNode=limiter;limiter.connect(ctx.destination)
      fxBus=ctx.createGain();fxBus.connect(master)
      bus=ctx.createGain();bus.gain.value=0;bus.connect(fxBus)
      ambientBus=ctx.createGain();ambientBus.connect(master)
      if(ctx.createDelay&&ctx.createChannelMerger){
        roomSend=ctx.createGain();roomSend.gain.value=0
        roomDelay=ctx.createDelay(.1);roomDelay.delayTime.value=.018
        ambientBus.connect(roomDelay);roomDelay.connect(roomSend)
        const rear=ctx.createChannelMerger(6);roomSend.connect(rear,0,4);roomSend.connect(rear,0,5);rear.connect(ctx.destination)
      }
      // One 128 KiB mono buffer shared by all wind, road and transient voices.
      air=ctx.createBuffer(1,32768,24000)
      const samples=air.getChannelData(0)
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
      // Uneven harmonic firing pulses with a lower intake resonance. Keep the
      // high band soft so long throttle sections don't create a piercing tone.
      const firing=ctx.createPeriodicWave(
        new Float32Array([0,0,.12,0,.09,.11,-.07,0,.06,.16,0,.05,.13,0,0,.08,.02]),
        new Float32Array([0,.24,.48,1,.32,.25,.60,.12,.08,.29,.05,.12,.19,0,.06,.04,.04])
      )
      filter=ctx.createBiquadFilter();filter.type='lowpass';filter.Q.value=.45
      filter.frequency.value=1900;filter.connect(bus)
      engine=source(filter,'custom',firing,39)
      intake=source(filter,'custom',firing,19)
      siren=source(bus,'triangle',null,720)
      gearbox=source(bus,'sine',null,235)
      turbo=source(bus,'sine',null,430)
      wind=source(ambientBus,'noise','lowpass',510,.7)
      rain=source(ambientBus,'noise','highpass',3300,.48)
      tyres=source(bus,'noise','bandpass',925,2.8)
      pan=ctx.createStereoPanner?ctx.createStereoPanner():ctx.createGain()
      pan.connect(bus)
      opponent=source(pan,'custom',firing,65)
      for(let j=0;j<tones.length;j++)tones[j]=source(fxBus,'sine',null,440)
      for(let j=0;j<bursts.length;j++)bursts[j]=source(fxBus,'noise','lowpass',700,.45)
      field=fieldAudio(ctx,bus,source,adjust,noise,note,filter)
      playing=new Audio()
      playing.volume=.32
      playing.preload='none'
      playing.onended=autoNext;mix()
    }
    if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(ignore)
    if(wanted&&playing.paused)startRadio()
  }

  function autoNext(){next(false)}
  function startRadio(){
    if(!playing||idx>=tracks.length)return
    if(lastTrack!==idx){playing.src=tracks[idx];lastTrack=idx}
    playing.play()?.catch(ignore)
  }
  function radio(enable){
    if(enable===wanted)return
    wanted=enable
    if(enable)startRadio()
    else if(playing)playing.pause()
  }
  let duck=1,lastLine='',nextVoice=0,voice=null,voiceUntil=0
  function next(report=true,select=-1){
    if(report&&!settings.radio){toast('Radio disabled in settings');return}
    idx=select>=0?select:(idx+1)%(report?titles.length:tracks.length)
    settings.station=idx;nextVoice=0;lastLine=''
    if(idx>=tracks.length)radio(false)
    else if(wanted)startRadio()
    else if(radioOn&&settings.radio&&!settings.mute)radio(true)
    if(report)toast(titles[idx])
  }
  function announce(line,t,onHud=false){
    if(!line||t<voiceUntil)return
    if(settings.subtitles&&!onHud)toast(line)
    voiceUntil=t+2.25
    if(!window.speechSynthesis||!settings.radio||idx!==3&&idx!==5||speechSynthesis.speaking)return
    voice=voice||speechSynthesis.getVoices().find(v=>v.localService&&v.lang.startsWith('en'))
    if(!voice)return
    const msg=new SpeechSynthesisUtterance(line)
    msg.voice=voice;msg.rate=1.09;msg.volume=.58*(settings.speech??100)/100
    speechSynthesis.speak(msg)
  }
  function comms(g,t){
    if(g.comms&&t>=voiceUntil){
      announce(g.comms,t,g.alertTime>0&&g.alert===g.comms);g.comms=''
    }
    if(t<nextVoice||!settings.radio||t<voiceUntil||g.garage||g.photo||g.time<0)return
    nextVoice=t+11
    if(idx===3){
      announce(g.roam?'Speed check. '+Math.round(g.v*3.6)+' kilometres per hour.':'Lap '+g.lap+'. Position '+g.place+'. '+(g.drs?'DRS is open.':g.p<=6?'Watch the standing water.':'Track is dry.'),t)
    }else if(idx===5){
      const line=g.siren?'Patrol units in pursuit.':g.roam?(g.rain>.3?'Bay dispatch. Slick streets along the waterfront.':'All clear on the coastal route.'):'Race control. Sector '+(Math.floor((g.s%L)/L*3)+1)+' is green.'
      if(line!==lastLine){lastLine=line;noise(t,1950,900,.09,.2);announce(line,t)}
    }
  }
  // Steal the oldest transient voice, cancelling only its own envelopes.
  function trigger(bank,index,at,from,to,level,length,attack=.004){
    const voice=bank[index],amplitude=voice.gain,pitch=voice.hz
    pitch.cancelScheduledValues(at);pitch.setValueAtTime(from,at)
    pitch.exponentialRampToValueAtTime(to,at+length)
    amplitude.cancelScheduledValues(at)
    amplitude.setValueAtTime(.0001,at)
    amplitude.linearRampToValueAtTime(level,at+attack)
    amplitude.exponentialRampToValueAtTime(.0001,at+length)
    amplitude.setValueAtTime(0,at+length+.001)
  }
  function note(at,from,to,level,length){
    trigger(tones,toneCursor,at,from,to,level,length)
    toneCursor=(toneCursor+1)%tones.length
  }
  function noise(at,hz,to,level,length,attack){
    trigger(bursts,noiseCursor,at,hz,to,level,length,attack)
    noiseCursor=(noiseCursor+1)%bursts.length
  }
  // Require a settled order before acknowledging an overtake. Consecutive
  // passes become one net change, and a brief nose ahead makes no sound.
  function raceFeedback(g,t,newRace){
    if(newRace||g.time<0||g.finished){
      pendingPlace=heldPlace=g.place
      placeSince=placeReady=t
      lastPush=-10
      ventArmed=false
      return
    }
    if(!wasBoost&&g.boosting&&t-lastPush>.64){
      // A brief chassis impulse under an air rush that opens as turbo spools.
      note(t,154,39,.20,.255)
      noise(t,460,6200,.155,.37,.114)
      lastPush=t
      ventArmed=true
      placeReady=Math.max(placeReady,t+.27)
    }else if(wasBoost&&!g.boosting&&ventArmed){
      if(t-lastPush>.22)noise(t,4900,880,.122,.37)
      ventArmed=false
    }
    if(pendingPlace!==g.place){
      pendingPlace=g.place
      placeSince=t
    }
    if(heldPlace===pendingPlace||t-placeSince<.16||t<placeReady)return
    const gained=pendingPlace<heldPlace
    heldPlace=pendingPlace
    if(g.v<6)return
    // A rising or falling transmission chirp with a soft pneumatic tail.
    noise(t,gained?1150:5100,gained?6500:600,.13,.236,.052)
    note(t+.029,gained?515:930,gained?1750:265,gained?.105:.078,.185)
    placeReady=t+.88
  }
  function sfx(name){
    if(!ctx||settings.mute)return
    const t=ctx.currentTime
    switch(name){
      case 'bullseye':note(t,650,1850,.115,.14);noise(t,850,4600,.19,.12,.045);break
      case 'charge':note(t,400,900,.098,.11);break
      case 'lost':note(t,180,97,.069,.14);break
      case 'finish':
        note(t,625,650,.18,.22);note(t+.105,935,935,.15,.28);note(t+.22,1240,1240,.14,.62)
        break
      case 'lap':
        placeReady=Math.max(placeReady,t+.38)
        note(t,770,770,.14,.17);note(t+.09,1150,1150,.12,.32)
        break
      case 'horn':
        note(t,412,409,.083,.29);note(t,510,509,.061,.28)
        noise(t,1150,630,.033,.13)
        break
      case 'bikeHorn':note(t,637,620,.083,.16);note(t,773,764,.044,.15);break
      case 'bodyContact':noise(t,610,104,.108,.19);note(t,91,43,.085,.12);break
      case 'shunt':noise(t,2050,126,.16,.32);note(t,104,46,.16,.17);break
      case 'crash':
        placeReady=Math.max(placeReady,t+.34)
        noise(t,2800,98,.48,.49);noise(t+.034,5100,940,.14,.23)
        note(t,116,31,.44,.34);note(t+.03,306,105,.09,.21)
        break
      case 'tick':note(t,533,520,.19,.18);break
      case 'go':note(t,1066,1066,.23,.41);noise(t,2100,590,.13,.28);break
      case 'stage':noise(t,750,4400,.16,.32);note(t,332,879,.09,.23);break
      case 'enter':note(t,237,60,.23,.32);noise(t,1530,360,.17,.19);break
      case 'click':note(t,812,406,.085,.068);break
    }
  }

  function adjust(voice,hz,level,t,tau=.046){
    if(level>0&&Math.abs(voice.lastHz-hz)>.06){
      voice.lastHz=hz;voice.hz.setTargetAtTime(hz,t,tau)
    }
    if(voice.lastGain!==level){
      voice.lastGain=level;voice.gain.setTargetAtTime(level,t,tau)
    }
  }
  // Reuse the race opponent voice in the city. Only the nearest engine
  // occupies it. Project relative velocity onto the line to the listener.
  function streetEngine(g,t,listener){
    const car=!g.garage&&!g.room&&listener?.nearest
    if(!car){adjust(opponent,65,0,t,.14);return}
    const dist=(car.x-g.x)**2+(car.z-g.z)**2
    const r=Math.sqrt(dist)+.6,x=(car.x-g.x)/r,z=(car.z-g.z)/r
    const a=listener.heading
    const vx=g.walking?g.character.vx:g.speed*Math.sin(g.a)+g.slide*Math.cos(g.a)
    const vz=g.walking?g.character.vz:-g.speed*Math.cos(g.a)+g.slide*Math.sin(g.a)
    const closing=(vx-car.v*Math.sin(car.a))*x+(vz+car.v*Math.cos(car.a))*z
    if(pan.pan)pan.pan.setTargetAtTime(clamp(x*Math.cos(a)+z*Math.sin(a),-1,1),t,.068)
    const rev=clamp(Math.abs(car.v)/19,0,1),load=car.brake?.48:1
    const hz=(car.bike?74+rev*69:35+rev*40)*(1+clamp(closing,-50,50)/343)
    adjust(opponent,hz,(.036+.13*rev)*load*listener.through/(1+.019*dist),t,.076)
  }
  function rival(g,t,listener){
    if(g.roam){streetEngine(g,t,listener);return}
    let best=43*43,other=null,x=0,z=0
    for(let i=1;i<g.grid.length;i++){
      const car=g.grid[i]
      let d=car.s-g.s
      if(d>L*.5||d< -L*.5)d-=Math.round(d/L)*L
      const offset=car.x-g.x,dist=d*d+offset*offset
      if(dist<best){best=dist;x=offset;z=d;other=car}
    }
    if(!other){
      adjust(opponent,65,0,t,.096)
      return
    }
    const distance=Math.sqrt(best)+1.3
    const velocity=other.v,closing=clamp((g.v-velocity)*z/distance,-50,50)
    const rpm=clamp(velocity/85,0,1),load=other.brake>.12?.54:1
    const shift=1+closing/343
    const hz=(40+rpm*82+(velocity%11.6)*1.95)*shift
    if(pan.pan)pan.pan.setTargetAtTime(clamp(x*1.8/distance,-1,1),t,.061)
    const pass=clamp(Math.abs(g.v-velocity)/20,0,1)/(1+best*.024)
    adjust(opponent,hz,(.040+.112*rpm+.062*pass)*load/(1+best*.017),t,.051)
  }

  function mix(){
    if(!ctx||!playing)return
    const t=ctx.currentTime
    fxBus.gain.setTargetAtTime((settings.effects??100)/100,t,.018)
    ambientBus.gain.setTargetAtTime(live?(settings.ambience??100)/100:0,t,.02)
    playing.volume=.32*Math.max(0,duck)*(settings.music??100)/100
    limitNode.threshold.value=settings.output==='headphones'?-15:-8
    if(roomSend){
      const surround=settings.output==='surround'&&ctx.destination.maxChannelCount>=6
      try{ctx.destination.channelCount=surround?6:Math.min(2,ctx.destination.maxChannelCount||2)}catch{}
      roomSend.gain.value=surround?.36:0
    }
  }
  function update(g,blocked){
    if(!ctx)return
    const t=ctx.currentTime
    if(muted!==!!settings.mute){
      duck=-1
      muted=!!settings.mute
      master.gain.setTargetAtTime(muted?0:.455,t,.018)
    }
    const active=!!g?.grid&&!blocked&&!muted
    if(live!==active){
      live=active;mix()
      bus.gain.setTargetAtTime(live?1:0,t,.04)
      lastFrame=-10
    }
    radioOn=active&&g.time>=0&&!g.garage
    radio(radioOn&&!!settings.radio&&idx<tracks.length)
    if(!active){prevRace=null;return}
    // Ramp AudioParams on the audio thread. The control rate is capped at
    // 40 Hz even when rendering much faster, avoiding unbounded automation.
    if(t-lastFrame<.025)return
    lastFrame=t
    comms(g,t)
    const amount=(g.duck??1)*(t<voiceUntil?.38:1)*(g.director?.active?.45:1)
    if(duck!==amount){duck=amount;master.gain.setTargetAtTime(.455*duck,t,.058);playing.volume=.32*duck*(settings.music??100)/100}
    const velocity=g.v, speed=clamp(velocity/92,0,1), gear=g.gear??(velocity<.5?0:Math.min(8,1+Math.floor(velocity/11.6)))
    const rpm=clamp(g.rpm??(speed*.58+(velocity%11.6)*.036),0,1)
    const load=g.time<0?.17:g.finished?.14:g.throttle||0
    const engineTone=g.vehicle?.audio
    const pitch=(36+rpm*103+load*6)*(engineTone?.pitch??1)*(1+.005*Math.sin(t*58)+.003*Math.sin(t*101))
    const newRace=prevRace!==g
    if(g.landedAt!==lastLanding&&g.landingSpeed>1.1&&g.time-g.landedAt<.18&&!g.garage){
      lastLanding=g.landedAt
      const slam=.24*clamp(g.landingSpeed/9,0,1)
      noise(t,750,105,slam,.21)
      note(t,98,38,slam,.15)
      noise(t+.056,2800,240,slam*.37,.14)
    }
    if(!newRace&&gear!==lastGear&&gear>0&&lastGear>0&&t-lastBeat>.115){
      const up=gear>lastGear
      noise(t,up?2250:980,145,up?.21:.16,.116)
      note(t,up?126:84,up?48:158,.145,.118)
      lastBeat=t
    }
    raceFeedback(g,t,newRace)
    lastGear=gear;wasBoost=g.boosting;prevRace=g
    const cutoff=g.finished?.64:1
    const torque=(.116+load*.122+speed*.045)*cutoff*(g.walking?.06:1)
    filter.frequency.setTargetAtTime((658+rpm*1300+load*1180)*(engineTone?.brightness??1),t,.04)
    adjust(engine,pitch,torque,t,.032)
    adjust(intake,pitch*.502+.42,(engineTone?.intake??.67)*torque,t,.039)
    adjust(siren,795+284*Math.sin(t*5.7),g.siren?g.siren*.136:0,t,.025)
    adjust(gearbox,160+rpm*522,g.walking?0:.011+speed*.011,t)
    adjust(turbo,520+rpm*780+speed*201,g.boosting?.038:(engineTone?.whistle||0)*(g.spool||0),t,.082)
    const wet=g.roam?g.rain>.25:g.p<=6
    const outside=g.room?.13:1
    adjust(wind,380+1540*speed,outside*(.035+.182*speed*speed),t,.128)
    adjust(rain,3100+speed*820,outside*(settings.radio&&idx===4?.112:wet?.028+.023*speed:0),t,.142)
    const friction=clamp((g.scrub||0)*1.2+(g.brake||0)*.35+(g.onKerb?.42:0),0,1)
    const film=g.roam?g.wetness??g.rain??0:0
    const rough=g.roughness||0,rolling=speed*(rough*.19+film*.119)
    const tread=g.loose?g.surface==='Sand'?410:g.surface==='Grass'?1360:890:510+film*590
    const scuff=(g.loose?.54:1)*friction*speed*.43+(g.burnout||0)*.137
    adjust(tyres,tread+speed*570+Math.sin(t*36)*37,g.walking||g.airborne?0:rolling+scuff,t,.054)
    rival(g,t,field(g,t))
  }

  function dispose(){
    if(!ctx)return
    playing.pause();playing.onended=null;playing.removeAttribute('src');playing.load()
    field=null;ctx.close().catch(ignore);ctx=null;prevRace=null;playing=null
    master=bus=engine=intake=gearbox=turbo=tyres=rain=wind=filter=opponent=pan=air=null
    bursts.fill(null);tones.fill(null)
    live=wanted=radioOn=false;lastTrack=-1;lastBeat=lastFrame=-10
  }
  return {setup,sfx,next,update,dispose,mix}
}
