import {CityMix,readMix} from './mix.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Timbre and level are tuned together at a steady 60 km/h, separately from air speed.
export const ENGINE_LEVEL=Object.freeze({car:.86,moto:.50,scooter:.66,van:1,skate:0});
const BLIP=2.0,KNOCK=3.1,CRACK=.34;
export class AudioManager{
  constructor(){
    this.mix=readMix();this.nextHit={};this.volume=.42;this.view=null;this.position='chase';
    this.ctx=null;this.master=null;this.limiter=null;this.enabled=true;this.noiseBuffer=null;this.vehicle=null;
    this.engineFundamental=null;this.engineHarmonic=null;this.engineSub=null;this.engineGain=null;this.engineFilter=null;this.harmonicGain=null;this.subGain=null;
    this.wind=null;this.windGain=null;this.windFilter=null;this.skid=null;this.skidGain=null;this.skidFilter=null;this.nitroAir=null;this.nitroGain=null;this.nitroFilter=null;
    this.state={initialized:false,engineHz:0,engineGain:0,skidGain:0,nitroGain:0,windGain:0,drift:0};
    this.feedback={profile:'checkpoint-feedback-v1',lastKind:null,lastText:'',checkpointCues:0,successCues:0,suppressedFallbacks:0,lastCheckpoint:0};this._feedbackAt=-1e9;
    this._feedbackListener=e=>this._handleFeedback(e?.detail||{});if(typeof window!=='undefined')window.addEventListener('neon-racer-feedback',this._feedbackListener);
  }

  attachVehicle(vehicle){this.vehicle=vehicle;return this}

  async init(){
    if(this.ctx){if(this.ctx.state!=='running')await this.ctx.resume();return}
    const C=window.AudioContext||window.webkitAudioContext;if(!C){this.enabled=false;return}
    this.ctx=new C();const c=this.ctx;
    this.master=c.createGain();this.master.gain.value=this.volume;
    this.mixer=new CityMix(c,this.master,this.mix,this.view);
    this.mixer.scene(this.view,this.position);
    this.bus=this.mixer.buses;
    this.limiter=c.createDynamicsCompressor();this.limiter.threshold.value=-10;this.limiter.knee.value=12;this.limiter.ratio.value=7;this.limiter.attack.value=.003;this.limiter.release.value=.16;
    this.master.connect(this.limiter);// Keep a linear region for ordinary play and bound coincident transient peaks.
    const guard=c.createWaveShaper(),curve=new Float32Array(2049);
    for(let i=0;i<curve.length;i++){
      const x=i/1024-1,a=Math.abs(x);
      curve[i]=a<=.6?x:Math.sign(x)*(.6+.27*Math.tanh((a-.6)/.27));
    }
    guard.curve=curve;this.limiter.connect(guard);guard.connect(c.destination);
    this.noiseBuffer=this._noiseBuffer(2);
    this._engine();this._wind();this._tyres();this._skid();this._nitro();
    this.state.initialized=true;
    if(c.state==='suspended')await c.resume();
  }

  _noiseBuffer(seconds=2){const c=this.ctx,buffer=c.createBuffer(1,Math.max(1,Math.floor(c.sampleRate*seconds)),c.sampleRate),data=buffer.getChannelData(0);let last=0;for(let i=0;i<data.length;i++){const white=Math.random()*2-1;last=last*.985+white*.015;data[i]=white*.72+last*.28}return buffer}
  _loopNoise(){const s=this.ctx.createBufferSource();s.buffer=this.noiseBuffer;s.loop=true;return s}

  _engine(){
    const c=this.ctx;this.engineGain=c.createGain();this.engineGain.gain.value=.0001;this.engineFilter=c.createBiquadFilter();this.engineFilter.type='lowpass';this.engineFilter.frequency.value=620;this.engineFilter.Q.value=.65;
    this.engineFundamental=c.createOscillator();this.engineFundamental.type='triangle';this.engineFundamental.frequency.value=58;
    this.engineHarmonic=c.createOscillator();this.engineHarmonic.type='sawtooth';this.engineHarmonic.frequency.value=116;this.harmonicGain=c.createGain();this.harmonicGain.gain.value=.045;
    this.engineSub=c.createOscillator();this.engineSub.type='sine';this.engineSub.frequency.value=29;this.subGain=c.createGain();this.subGain.gain.value=.05;
    this.engineFundamental.connect(this.engineFilter);this.engineHarmonic.connect(this.harmonicGain);this.harmonicGain.connect(this.engineFilter);this.engineSub.connect(this.subGain);this.subGain.connect(this.engineFilter);this.engineFilter.connect(this.engineGain);this.engineGain.connect(this.bus.ride);
    this.engineFundamental.start();this.engineHarmonic.start();this.engineSub.start();
  }

  _wind(){const c=this.ctx;this.wind=this._loopNoise();this.windFilter=c.createBiquadFilter();this.windFilter.type='highpass';this.windFilter.frequency.value=780;this.windGain=c.createGain();this.windGain.gain.value=.0001;this.wind.connect(this.windFilter);this.windFilter.connect(this.windGain);this.windGain.connect(this.bus.road);this.wind.start()}
  _skid(){const c=this.ctx;this.skid=this._loopNoise();this.skidFilter=c.createBiquadFilter();this.skidFilter.type='bandpass';this.skidFilter.frequency.value=1250;this.skidFilter.Q.value=.75;this.skidGain=c.createGain();this.skidGain.gain.value=.0001;this.skid.connect(this.skidFilter);this.skidFilter.connect(this.skidGain);this.skidGain.connect(this.bus.road);this.skid.start()}
  _nitro(){const c=this.ctx;this.nitroAir=this._loopNoise();this.nitroFilter=c.createBiquadFilter();this.nitroFilter.type='bandpass';this.nitroFilter.frequency.value=920;this.nitroFilter.Q.value=.42;this.nitroGain=c.createGain();this.nitroGain.gain.value=.0001;this.nitroAir.connect(this.nitroFilter);this.nitroFilter.connect(this.nitroGain);this.nitroGain.connect(this.bus.road);this.nitroAir.start()}

  _tyres(){
    const c=this.ctx,n=this._loopNoise(),f=this.tyreFilter=c.createBiquadFilter(),g=this.tyreGain=c.createGain();
    f.type='bandpass';f.Q.value=.75;g.gain.value=0;
    n.connect(f);f.connect(g);g.connect(this.bus.road);n.start(0,.4);
  }

  update(speed=0,throttle=0,nitro=false,driftIntensity=null,level=1,drive={}){
    if(!this.ctx||!this.enabled)return;
    const c=this.ctx,t=c.currentTime,s=Math.max(0,Number(speed)||0),boost=nitro?1:0;
    const {id='car',rpm=0,braking=false,wet=0}=drive,board=id==='skate';
    const load=braking||board?0:clamp(Math.abs(Number(throttle)||0),0,1);
    const drift=board?0:clamp(Number(driftIntensity??this.vehicle?.driftIntensity)||0,0,1);
    // Only the motor follows revs. Air and rubber always follow ground speed.
    const rev=id==='moto'?35+rpm*150:id==='scooter'?Math.min(150,55*Math.min(1,s/14)*load+s*.9):id==='van'?s*.8:s;
    const pitch=id==='moto'?1.35:id==='scooter'?1.5:id==='van'?.72:1;
    const engineHz=(52+Math.min(212,rev*1.34)+load*34)*pitch;
    this.engineFundamental.frequency.setTargetAtTime(engineHz,t,.055);
    this.engineHarmonic.frequency.setTargetAtTime(engineHz*(id==='van'?1.501:2.015),t,.055);
    this.engineSub.frequency.setTargetAtTime(engineHz*.5,t,.07);
    // Keep engine pitch continuous when moving between the exhaust and the seat.
    const cabin=this.position==='cabin',rider=this.position==='rider';
    const cutoff=clamp(430+rev*8.5+load*950+boost*320,430,3200);
    this.engineFilter.frequency.setTargetAtTime(cabin?Math.max(350,cutoff*.42):cutoff,t,.065);
    const engineGain=board?0:level*(.028+Math.min(.085,rev/1550)+load*.044+boost*.018);
    this.engineGain.gain.setTargetAtTime(engineGain,t,.055);
    const edge=id==='moto'?.15:id==='scooter'?.09:id==='van'?.075:.105;
    this.harmonicGain.gain.setTargetAtTime((.045+load*edge)*(cabin?.38:rider?.78:1),t,.06);
    this.subGain.gain.setTargetAtTime((id==='van'?.19:id==='car'?.105:.055)*(cabin?1.85:1),t,.08);
    const air=id==='moto'||id==='scooter'?1:id==='van'?.66:.78;
    const windGain=air*(cabin?.52:rider?1.28:1)*clamp((s-24)/1680,0,.055);
    this.windGain.gain.setTargetAtTime(windGain,t,.11);
    this.windFilter.frequency.setTargetAtTime((rider?960:720)+Math.min(720,s*4.2),t,.12);
    const roll=clamp(s/65,0,1),water=clamp(wet,0,1);
    const tyreGain=board?0:roll*(.025+.046*water+(braking?.058:0));
    this.tyreGain.gain.setTargetAtTime(tyreGain,t,.065);
    this.tyreFilter.frequency.setTargetAtTime((310+roll*270+water*840+(braking?460:0))*(cabin?.74:1),t,.06);
    const skidGain=drift>.025?.008+drift*.116*clamp(s/55,.18,1):0;
    this.skidGain.gain.setTargetAtTime(skidGain,t,.035);
    this.skidFilter.frequency.setTargetAtTime(1000+Math.min(850,s*4.5),t,.06);
    const nitroGain=boost?.062+.022*clamp(s/120,0,1):0;
    this.nitroGain.gain.setTargetAtTime(nitroGain,t,.045);
    this.nitroFilter.frequency.setTargetAtTime(820+Math.min(700,s*4.5),t,.07);
    this.state={id,kmh:s,load,rpm,initialized:true,engineHz,engineGain,skidGain,nitroGain,windGain,tyreGain,drift};
  }

  setScene(view,position=this.position){this.view=view;this.position=position;this.mixer?.scene(view,position);}
  setMix(levels){this.mix=readMix(levels);this.mixer?.set(this.mix);}
  focus(duration){if(this.mix.cue&&this.volume)this.mixer?.focus(duration);}

  beep(freq=660,dur=.08,gain=.065){if(!this.ctx||!this.enabled)return;gain=Math.min(.073,gain*BLIP);if(freq>=400)this.focus(dur+.035);const o=this.ctx.createOscillator(),g=this.ctx.createGain(),t=this.ctx.currentTime;o.type='sine';o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(freq*1.16,t+dur);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.004);g.gain.setValueAtTime(gain*.85,t+dur*.46);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(this.bus.cue);o.start(t);o.stop(t+dur+.02)}

  impact(intensity=.5,kind='body',spatial=null){
    if(!this.ctx||!this.enabled)return;const c=this.ctx,t=c.currentTime,k=clamp(intensity,0,1);
    // Blows in a fight and crashes further off each keep their own gap, so neither hides the other.
    const fist=kind==='fist',out=fist?(spatial??this.bus.people):kind==='street'?this.bus.street:this.bus.road;
    if(fist||out===this.bus.street){if(t<(this.nextHit[kind]??0))return;this.nextHit[kind]=t+.09;}
    if(this.real?.impact(k,kind,out))return;
    const o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.setValueAtTime(kind==='pole'?240:105+k*35,t);o.frequency.exponentialRampToValueAtTime(31,t+.16);g.gain.setValueAtTime(KNOCK*(.012+.083*k),t);g.gain.exponentialRampToValueAtTime(.0001,t+.18);o.connect(g);g.connect(out);o.start(t);o.stop(t+.19);
    if(this.noiseBuffer){const n=c.createBufferSource(),f=c.createBiquadFilter(),ng=c.createGain();n.buffer=this.noiseBuffer;f.type='lowpass';f.frequency.value=kind==='pole'?3600:700+k*1500;ng.gain.setValueAtTime(KNOCK*(.01+.075*k),t);ng.gain.exponentialRampToValueAtTime(.0001,t+.11);n.connect(f);f.connect(ng);ng.connect(out);n.start(t);n.stop(t+.12);
      // A phone's speaker has next to nothing below 400 Hz: the crack on top is what is heard there.
      const m=c.createBufferSource(),b=c.createBiquadFilter(),mg=c.createGain(),ring=fist?.05:.09;m.buffer=this.noiseBuffer;b.type='bandpass';b.frequency.value=fist?1250:kind==='pole'?2400:1700;b.Q.value=1.1;
      mg.gain.setValueAtTime(KNOCK*(fist?.9*k+.03:CRACK*k),t);mg.gain.exponentialRampToValueAtTime(.0001,t+ring);m.connect(b);b.connect(mg);mg.connect(out);m.start(t,.5);m.stop(t+ring+.01);}
  }

  _handleFeedback(detail={}){
    const kind=String(detail.kind||'info'),text=String(detail.text||'');this.feedback.lastKind=kind;this.feedback.lastText=text;this._feedbackAt=performance.now();
    if(kind==='checkpoint'){
      const m=text.match(/^CHECKPOINT\s+(\d+)\/(\d+)/i),index=m?Number(m[1]):1,total=m?Number(m[2]):4;this.checkpoint(index,total);return;
    }
    if(kind==='milestone')this.success({fromFeedback:true});
  }

  checkpoint(index=1,total=4){
    const i=Math.max(1,Math.floor(Number(index)||1)),n=Math.max(i,Math.floor(Number(total)||4));this.feedback.checkpointCues++;this.feedback.lastCheckpoint=i;this.feedback.lastKind='checkpoint';
    const base=610+Math.min(5,i)*42;this.beep(base,.045,.038);if(i<n)setTimeout(()=>this.beep(base*1.22,.055,.032),52);
  }

  success({fromFeedback=false}={}){
    if(!fromFeedback&&performance.now()-this._feedbackAt<140){this.feedback.suppressedFallbacks++;return}
    this.feedback.successCues++;this.feedback.lastKind='milestone';this.beep(610,.07,.06);setTimeout(()=>this.beep(805,.08,.055),78);setTimeout(()=>this.beep(1040,.11,.05),158)
  }

  routeStart(routeIndex=0){
    if(!this.ctx||!this.enabled)return;
    const roots=[196,220,174],root=roots[Math.abs(Number(routeIndex)||0)%roots.length];
    this.beep(root,.075,.035);
    setTimeout(()=>this.beep(root*1.5,.085,.04),92);
    setTimeout(()=>this.beep(root*2,.11,.034),188);
  }

  finishStinger(rank='C',fresh=false){
    if(!this.ctx||!this.enabled)return;
    const roots={S:392,A:349,B:330,C:294},root=roots[String(rank||'C').toUpperCase()]||294;
    this.beep(root,.09,.048);
    setTimeout(()=>this.beep(root*1.25,.1,.045),92);
    setTimeout(()=>this.beep(root*1.5,.12,.048),188);
    if(fresh)setTimeout(()=>this.beep(root*2,.16,.052),300);
  }
  setVolume(v){this.volume=clamp(Number(v)||0,0,1);if(this.master)this.master.gain.setTargetAtTime(this.volume,this.ctx.currentTime,.018)}
  snapshot(){return{enabled:this.enabled,contextState:this.ctx?.state||'uninitialized',...this.state,feedback:{...this.feedback}}}
}
