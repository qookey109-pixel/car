import {sideOf} from './mix.js';
// The sound of the street around the car, with a synthesised fallback: distant traffic, the
// market crowd, passing engines, horns, night crickets and the temple bell.
const near=(d,full,none)=>Math.max(0,Math.min(1,(none-d)/(none-full)));

export class StreetSounds{
  // audio: the AudioManager whose context, noise and volume are shared.
  constructor(audio){this.audio=audio;this.ready=false;this.places={temple:null};this.levels={bed:0,crowd:0,crickets:0,passing:0};this.bellAt=6;this.scanAt=0;this.crowd=0;this.bells=0;}

  setPlaces(layout,markets){
    this.temples=[layout.landmark,...(layout.landmarks??[])].filter(l=>l?.kind==='temple'||l?.kind==='palace');
    this.markets=markets;this.places.temple=null;
    this.crowd=0;this.scanAt=0;
  }

  _start(){
    const a=this.audio,c=a.ctx;this.ready=true;
    const layer=(type,freq,q,out=a.bus.street)=>{const n=a._loopNoise(),f=c.createBiquadFilter(),g=c.createGain();f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.value=0;n.connect(f);f.connect(g);g.connect(out);n.start(c.currentTime,Math.random()*1.5);return {f,g};};
    this.bed=layer('lowpass',210,.4);
    this.crowdPan=c.createStereoPanner?.();this.crowdPan?.connect(a.bus.street);
    // Many voices at once: a band of noise that swells unevenly.
    this.talk=[[430,1.6,2.7],[720,2.2,3.9]].map(([f,q,rate])=>{const l=layer('bandpass',f,q,this.crowdPan),o=c.createOscillator(),g=c.createGain();o.frequency.value=rate;g.gain.value=0;o.connect(g);g.connect(l.g.gain);o.start();return {...l,swell:g};});
    this.cricket=c.createOscillator();this.cricket.frequency.value=4350;
    const beat=c.createOscillator(),depth=c.createGain(),chirp=this.chirp=c.createGain();this.cricketGain=c.createGain();this.cricketGain.gain.value=0;
    beat.type='square';beat.frequency.value=17;depth.gain.value=.5;chirp.gain.value=.5;beat.connect(depth);depth.connect(chirp.gain);
    this.cricket.connect(chirp);chirp.connect(this.cricketGain);this.cricketGain.connect(a.bus.street);this.cricket.start();beat.start();
    this.voices=Array.from({length:3},()=>{
      const o=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain(),pan=c.createStereoPanner?.();
      o.type='sawtooth';f.type='lowpass';f.frequency.value=500;g.gain.value=0;o.connect(f);f.connect(g);if(pan){g.connect(pan);pan.connect(a.bus.street);}else g.connect(a.bus.street);o.start();
      return {o,f,g,pan};
    });
    // Two notes in turn, for an ambulance or a patrol car in a hurry.
    this.siren=c.createOscillator();this.siren.type='triangle';this.sirenGain=c.createGain();this.sirenGain.gain.value=0;this.siren.connect(this.sirenGain);this.sirenPan=c.createStereoPanner?.();
    if(this.sirenPan){this.sirenGain.connect(this.sirenPan);this.sirenPan.connect(a.bus.cue);}
    else this.sirenGain.connect(a.bus.cue);
    this.siren.start();
  }

  // player: {x,z,fx,fz}; quiet while paused. Call once per frame.
  update(dt,player,cars,mode,quiet=false){
    const a=this.audio,c=a.ctx;
    if(!c||!a.enabled)return;
    if(!this.ready)this._start();
    const t=c.currentTime,set=(p,v,s=.25)=>p.setTargetAtTime(v,t,s),night=mode==='night';
    this.scanAt-=dt;
    if(this.scanAt<=0){
      this.scanAt=.3;
      let best=80;this.places.temple=null;
      for(const l of this.temples??[]){
        const r=Math.hypot(l.x-player.x,l.z-player.z);
        if(r<best){best=r;this.places.temple={x:l.x,z:l.z,big:l.kind==='palace'};}
      }
    }
    const on=quiet?0:1,l=this.levels;
    const market=this.characters?.market;
    if(this.markets)market?.update(dt,this.markets,player);
    this.crowd=market?.crowd??0;
    l.crowd=on*(market?.gain??0);
    l.bed=on*(night?.05:.085);l.crickets=on*(night?1:0)*(1-this.crowd)*.006*(.62+.38*Math.sin(t*2.1));
    set(this.bed.g.gain,l.bed);
    if(this.crowdPan)set(this.crowdPan.pan,market?.balance??0,.16);
    for(const v of this.talk){set(v.g.gain,l.crowd);set(v.swell.gain,l.crowd*.45);}
    set(this.cricketGain.gain,l.crickets);
    // The nearest moving vehicles each get a voice, placed left or right.
    const close=cars.filter(v=>v.on&&v.v>.6&&(!this.characters||v.model!=='melon')).map(v=>({v,d:Math.hypot(v.x-player.x,v.z-player.z)})).filter(e=>e.d<34).sort((p,q)=>p.d-q.d).slice(0,3);
    l.passing=0;
    // Keep each passing vehicle on its channel when two distances cross.
    for(const voice of this.voices){
      voice.next=close.find(e=>e.v===voice.car);
      if(voice.next)voice.next.used=true;
    }
    this.voices.forEach(voice=>{
      const e=voice.next??close.find(e=>!e.used);
      if(e)e.used=true;
      if(!e||quiet){voice.car=null;return set(voice.g.gain,0,.12);}
      const small=e.v.kind==='scooter',heavy=e.v.kind==='bus'||e.v.kind==='truck';
      const side=sideOf(player,e.v.x,e.v.z),gain=(e.v.quiet?.016:.069)/(1+e.d*e.d/50);
      const radial=voice.car===e.v&&dt>.001?(e.d-voice.distance)/dt:0;
      voice.car=e.v;voice.distance=e.d;
      const pitch=1-Math.max(-.065,Math.min(.065,radial/343));
      l.passing=Math.max(l.passing,gain);
      set(voice.o.frequency,pitch*(small?74+e.v.v*9:heavy?32+e.v.v*3.1:44+e.v.v*4.5),.08);set(voice.f.frequency,small?900:heavy?360:480,.1);set(voice.g.gain,gain*(small?.8:1),.1);
      if(voice.pan)set(voice.pan.pan,Math.max(-.85,Math.min(.85,side)),.1);
    });
    this.characters?.update(dt,player,cars,quiet);
    let wail=110,closest=null;
    for(const v of cars)if(v.on&&v.siren&&!v.knock&&!v.halt){
      const d=Math.hypot(v.x-player.x,v.z-player.z);
      if(d<wail){wail=d;closest=v;}
    }
    l.siren=quiet?0:.079*near(wail,8,110)**2;
    set(this.sirenGain.gain,l.siren,.12);
    if(l.siren){
      const radial=closest===this.previous&&dt>.001?(wail-this.range)/dt:0;
      const m=closest.model;
      const hz=m==='fire'?(t%.84<.42?520:685):m==='police'||m==='patrol'?890+210*Math.sin(8*t):t%1.3<.65?770:960;
      set(this.siren.frequency,hz*(1-Math.max(-.06,Math.min(.06,radial/343))),.024);
      if(this.sirenPan)set(this.sirenPan.pan,sideOf(player,closest.x,closest.z),.075);
      if(wail<32&&t>=(this.nextFocus??0)){a.focus(.34);this.nextFocus=t+.3;}
    }
    this.previous=closest;this.range=wail;
    const temple=this.places.temple;
    if(!quiet&&temple){
      this.bellAt-=dt;
      if(this.bellAt<=0){const d=Math.hypot(temple.x-player.x,temple.z-player.z);if(d<80){this.bell(near(d,12,80),temple.big,sideOf(player,temple.x,temple.z));this.bellAt=15;}else this.bellAt=1;}
    }
  }

  bell(k,big,side){
    const c=this.audio.ctx,t=c.currentTime,root=big?146:294;this.bells++;
    const pan=c.createStereoPanner?.();
    if(pan){pan.pan.value=side;pan.connect(this.audio.bus.street);}
    for(const [ratio,level,ring] of [[1,.05,4.5],[2.01,.028,3.2],[2.74,.02,2.2],[5.37,.008,1]]){
      const o=c.createOscillator(),g=c.createGain();o.frequency.value=root*ratio;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,level*k),t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+ring);
      o.connect(g);g.connect(pan??this.audio.bus.street);o.start(t);o.stop(t+ring+.05);
    }
  }

  // e: whose it is and how far; without it the player's own. No two are tuned quite alike, or
  // several at once would add up to one very loud one.
  horn({d=0,big=false,small=false,long=false,x,z}={},player){
    const c=this.audio.ctx,k=.036/(1+d*d/160),off=.985+Math.random()*.03;if(!c||!this.audio.enabled||k<.001)return;
    const pan=player&&Number.isFinite(x)&&Number.isFinite(z)&&c.createStereoPanner?.(),out=pan||this.audio.bus.cue;
    if(pan){pan.pan.value=sideOf(player,x,z);pan.connect(this.audio.bus.cue);}
    if(this.audio.real?.honk(k,{big,small,long},out))return;
    const t=c.currentTime,f=c.createBiquadFilter(),g=c.createGain(),stay=long?.7:.24;f.type='lowpass';f.frequency.value=1700;
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(k,t+.02);g.gain.setValueAtTime(k,t+stay);g.gain.exponentialRampToValueAtTime(.0001,t+stay+.08);f.connect(g);g.connect(out);
    for(const hz of big?[196,247]:small?[523,554]:[392,494]){const o=c.createOscillator();o.type='sawtooth';o.frequency.value=hz*off;o.connect(f);o.start(t);o.stop(t+stay+.1);}
  }
}
