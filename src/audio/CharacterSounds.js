import {MarketSounds} from './MarketSounds.js';
import {sideOf} from './mix.js';
import {RealSounds,TRIM} from './real.js';

// One shared channel for pictured characters. Rhythm and dialogue starts come
// from the simulation, never from an independent clock or a music loop.
export class CharacterSounds{
  constructor(audio,street,more){this.audio=audio;this.market=new MarketSounds();this.next={};this.rider=null;if(street)this.real=new RealSounds(audio,street,more);}
  play(e,player){
    const a=this.audio,c=a.ctx;
    if(!c||!a.enabled||!a.mix.people||!a.volume||a.view!=null)return false;
    const drum=e.type==='drum',talk=e.type==='murmur',hit=e.type==='whack';
    if(!drum&&!talk&&!hit)return false;
    const song=e.troupe==='garbage',d=Math.hypot(e.x-player.x,e.z-player.z),reach=song?90:drum?46:talk?16:26;
    if(!(d<reach))return false;
    const t=c.currentTime,key=song?'song':e.type;
    // A slow frame can contain many physics steps. Never stack overdue sounds.
    if(t<(this.next[key]??0))return false;
    this.next[key]=t+(talk?1.3:drum?.055:.095);
    const pan=c.createStereoPanner?.(),out=pan??a.bus.people;
    if(pan){pan.pan.value=sideOf(player,e.x,e.z);pan.connect(a.bus.people);}
    const k=(1-d/reach)**(drum?1.45:2);
    if(hit){a.impact(Math.min(.56,e.force/14)*k,'fist',out);return true;}
    if(song)this.chime(out,t,k,e.n);
    else if(talk)this.murmur(out,t,k,e.who??0);
    else{
      // A distant procession carries the drum body further than the cymbal edge.
      const air=c.createBiquadFilter(),lion=e.troupe==='lions';
      air.type='lowpass';air.Q.value=-3;air.frequency.value=900+10000*k;air.connect(out);
      if(!this.real?.drum(air,k,e.n,lion))this.drum(air,t,k,e.n,lion);
    }
    return true;
  }

  // One note of the rubbish truck's tune, from its loudspeaker: n semitones above middle C.
  chime(out,t,k,n){
    const c=this.audio.ctx,hz=261.63*2**(n/12);
    for(const [ratio,type,level] of [[1,'square',.05],[2,'triangle',.022]]){
      const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=hz*ratio;
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(k*level,t+.012);g.gain.exponentialRampToValueAtTime(.00001,t+.42);
      o.connect(g);g.connect(out);o.start(t);o.stop(t+.45);
    }
  }

  drum(out,t,k,n,lion){
    const a=this.audio,c=a.ctx,metal=n===2,rim=n===1;
    const part=(node,level,len)=>{
      const g=c.createGain();g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(k*level,t+.004);
      g.gain.exponentialRampToValueAtTime(.00001,t+len);
      node.connect(g);g.connect(out);
    };
    // The lion's smaller drum has a higher skin, a little less sustain.
    const hz=(rim?405:136)*(lion?1.24:1);
    if(!metal){
      const o=c.createOscillator();o.type=rim?'triangle':'sine';
      o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*.58,t+.085);
      part(o,rim?.155:.19,rim?.145:lion?.34:.46);o.start(t);o.stop(t+.48);
    }
    const noise=c.createBufferSource(),f=c.createBiquadFilter();
    noise.buffer=a.noiseBuffer;f.type='bandpass';f.Q.value=metal?.85:1.6;
    f.frequency.value=metal?3840:rim?1850:760;
    noise.connect(f);part(f,metal?.20:rim?.33:.24,metal?.53:rim?.11:.145);
    noise.start(t,Math.random());noise.stop(t+.56);
  }

  // Indistinct street chatter, alternating resonances and pauses. No spoken script.
  murmur(out,t,k,who){
    const a=this.audio,c=a.ctx,s=a._loopNoise(),v=c.createOscillator(),g=c.createGain();
    v.type='sawtooth';g.gain.value=.29;v.connect(g);
    const f=c.createBiquadFilter(),low=c.createBiquadFilter(),env=c.createGain();
    f.type='bandpass';f.Q.value=1.5;low.type='lowpass';low.frequency.value=1500;
    s.connect(f);g.connect(f);f.connect(low);low.connect(env);env.connect(out);
    let at=t;const id=Math.abs(who)%3;
    for(const [i,len] of [.16,.115,.245,.14,.23].entries()){
      const q=(i+id)%3;
      v.frequency.setTargetAtTime([108,129,97][id]+[10,-6,5][q],at,.027);
      f.frequency.setTargetAtTime([510,780,390][q],at,.031);
      env.gain.setValueAtTime(0,at);env.gain.linearRampToValueAtTime(k*(i===2?.47:.34),at+.034);
      env.gain.linearRampToValueAtTime(0,at+len);at+=len+(i===2?.095:.017);
    }
    s.start(t,Math.random());s.stop(at);v.start(t);v.stop(at);
  }

  // Only the closest moving half-helmet rider gets this voice. Ordinary
  // scooters remain on the traffic bus. Reuse one oscillator, including on mobile.
  update(dt,p,cars,quiet){
    const a=this.audio,c=a.ctx;if(!c||!a.enabled)return;this.real?.update(dt,p,cars,quiet);
    let v=null,d=30;
    if(!quiet&&a.mix.people&&a.volume)for(const car of cars){
      if(!car.on||car.model!=='melon'||car.v<.6||car.knock||car.halt)continue;
      const r=Math.hypot(car.x-p.x,car.z-p.z);if(r<d){v=car;d=r;}
    }
    if(!v&&!this.rider)return;
    if(!this.rider){
      const o=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter(),pan=c.createStereoPanner?.();
      g.gain.value=0;o.type='sawtooth';f.type='lowpass';o.connect(f);f.connect(g);
      if(pan){g.connect(pan);pan.connect(a.bus.people);}else g.connect(a.bus.people);
      o.start();this.rider={o,g,f,pan};
    }
    const r=this.rider,t=c.currentTime;
    if(!r.run&&this.real?.has('kinetic')){r.f.disconnect();r.air=c.createBiquadFilter();r.air.type='lowpass';r.air.frequency.value=3400;r.air.connect(r.g);r.run=this.real.round('kinetic',r.air,TRIM.rider);}
    if(!v){if(r.v)r.g.gain.setTargetAtTime(0,t,.075);r.v=null;return;}
    const radial=r.v===v&&dt>.001?(d-r.d)/dt:0;
    const shift=1-Math.max(-.07,Math.min(.07,radial/343));
    r.o.frequency.setTargetAtTime((91+Math.min(132,v.v*8.5))*shift,t,.066);
    r.run?.s.playbackRate.setTargetAtTime((.95+Math.min(.9,v.v*.055))*shift,t,.07);
    r.f.frequency.setTargetAtTime(510+Math.min(620,v.v*36),t,.1);
    r.g.gain.setTargetAtTime(.082*(1-d/30)**2,t,.075);
    if(r.pan)r.pan.pan.setTargetAtTime(sideOf(p,v.x,v.z),t,.07);
    r.v=v;r.d=d;
  }
}
