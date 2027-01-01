// The sound of the street around the car, all synthesised: distant traffic, the
// market crowd, passing engines, horns, night crickets and the temple bell.
const near=(d,full,none)=>Math.max(0,Math.min(1,(none-d)/(none-full)));

export class StreetSounds{
  // audio: the AudioManager whose context, noise and volume are shared.
  constructor(audio){this.audio=audio;this.ready=false;this.places={market:[],temple:null};this.levels={bed:0,crowd:0,crickets:0,passing:0};this.bellAt=6;this.scanAt=0;this.crowd=0;this.bells=0;}

  setPlaces(layout){
    const temple=layout.landmark??(layout.landmarks??[]).find(l=>l.kind!=='school');
    this.places={market:layout.buildings.filter(b=>b.look==='market'),temple:temple?{x:temple.x,z:temple.z,big:Boolean(layout.landmarks)}:null};
    this.crowd=0;this.scanAt=0;
  }

  _start(){
    const a=this.audio,c=a.ctx;this.ready=true;
    const layer=(type,freq,q)=>{const n=a._loopNoise(),f=c.createBiquadFilter(),g=c.createGain();f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.value=0;n.connect(f);f.connect(g);g.connect(a.master);n.start(c.currentTime,Math.random()*1.5);return {f,g};};
    this.bed=layer('lowpass',210,.4);
    // Many voices at once: a band of noise that swells unevenly.
    this.talk=[[430,1.6,2.7],[720,2.2,3.9]].map(([f,q,rate])=>{const l=layer('bandpass',f,q),o=c.createOscillator(),g=c.createGain();o.frequency.value=rate;g.gain.value=0;o.connect(g);g.connect(l.g.gain);o.start();return {...l,swell:g};});
    this.cricket=c.createOscillator();this.cricket.frequency.value=4350;
    const beat=c.createOscillator(),depth=c.createGain(),chirp=c.createGain();this.cricketGain=c.createGain();this.cricketGain.gain.value=0;
    beat.type='square';beat.frequency.value=17;depth.gain.value=.5;chirp.gain.value=.5;beat.connect(depth);depth.connect(chirp.gain);
    this.cricket.connect(chirp);chirp.connect(this.cricketGain);this.cricketGain.connect(a.master);this.cricket.start();beat.start();
    this.voices=Array.from({length:3},()=>{
      const o=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain(),pan=c.createStereoPanner?.();
      o.type='sawtooth';f.type='lowpass';f.frequency.value=500;g.gain.value=0;o.connect(f);f.connect(g);if(pan){g.connect(pan);pan.connect(a.master);}else g.connect(a.master);o.start();
      return {o,f,g,pan};
    });
    // Two notes in turn, for an ambulance or a patrol car in a hurry.
    this.siren=c.createOscillator();this.siren.type='triangle';this.sirenGain=c.createGain();this.sirenGain.gain.value=0;this.siren.connect(this.sirenGain);this.sirenGain.connect(a.master);this.siren.start();
  }

  // player: {x,z,fx,fz}; quiet while paused. Call once per frame.
  update(dt,player,cars,mode,quiet=false){
    const a=this.audio,c=a.ctx;
    if(!c||!a.enabled)return;
    if(!this.ready)this._start();
    const t=c.currentTime,set=(p,v,s=.25)=>p.setTargetAtTime(v,t,s),night=mode==='night';
    this.scanAt-=dt;
    if(this.scanAt<=0){
      this.scanAt=.3;let d=1e9;
      for(const b of this.places.market)d=Math.min(d,Math.hypot(b.x-player.x,b.z-player.z));
      this.crowd=near(d,9,48);
    }
    const on=quiet?0:1,l=this.levels;
    l.bed=on*(night?.05:.085);l.crowd=on*this.crowd*(night?.075:.055);l.crickets=on*(night?1:0)*(1-this.crowd)*.0045;
    set(this.bed.g.gain,l.bed);
    for(const v of this.talk){set(v.g.gain,l.crowd);set(v.swell.gain,l.crowd*.45);}
    set(this.cricketGain.gain,l.crickets);
    // The nearest moving vehicles each get a voice, placed left or right.
    const close=cars.filter(v=>v.on&&v.v>.6).map(v=>({v,d:Math.hypot(v.x-player.x,v.z-player.z)})).filter(e=>e.d<34).sort((p,q)=>p.d-q.d);
    l.passing=0;
    this.voices.forEach((voice,i)=>{
      const e=close[i];
      if(!e||quiet)return set(voice.g.gain,0,.12);
      const small=e.v.kind==='scooter',side=((e.v.x-player.x)*-player.fz+(e.v.z-player.z)*player.fx)/Math.max(3,e.d),gain=(e.v.quiet?.012:.05)/(1+e.d*e.d/50);
      l.passing=Math.max(l.passing,gain);
      set(voice.o.frequency,small?74+e.v.v*9:44+e.v.v*4.5,.08);set(voice.f.frequency,small?900:420,.1);set(voice.g.gain,gain*(small?.8:1),.1);
      if(voice.pan)set(voice.pan.pan,Math.max(-.85,Math.min(.85,side)),.1);
    });
    let wail=1e9;for(const v of cars)if(v.on&&v.siren&&!v.knock&&!v.halt)wail=Math.min(wail,Math.hypot(v.x-player.x,v.z-player.z));
    l.siren=quiet?0:.022*near(wail,8,110)**2;set(this.sirenGain.gain,l.siren,.15);if(l.siren)set(this.siren.frequency,t%1.3<.65?770:960,.01);
    const temple=this.places.temple;
    if(!quiet&&temple){
      this.bellAt-=dt;
      if(this.bellAt<=0){const d=Math.hypot(temple.x-player.x,temple.z-player.z);if(d<80){this.bell(near(d,12,80),temple.big);this.bellAt=15;}else this.bellAt=1;}
    }
  }

  bell(k,big){
    const c=this.audio.ctx,t=c.currentTime,root=big?146:294;this.bells++;
    for(const [ratio,level,ring] of [[1,.05,4.5],[2.01,.028,3.2],[2.74,.02,2.2],[5.37,.008,1]]){
      const o=c.createOscillator(),g=c.createGain();o.frequency.value=root*ratio;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,level*k),t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+ring);
      o.connect(g);g.connect(this.audio.master);o.start(t);o.stop(t+ring+.05);
    }
  }

  // A procession's drum (0 the skin, 1 its rim) and cymbals (2), d metres away.
  drum({d=0,n=0}={}){
    const a=this.audio,c=a.ctx,k=(n===2?.03:.1)/(1+d*d/200);if(!c||!a.enabled||k<.002)return;const t=c.currentTime,g=c.createGain(),len=n===2?.34:n?.09:.3;
    g.gain.setValueAtTime(k,t);g.gain.exponentialRampToValueAtTime(.0001,t+len);g.connect(a.master);
    if(n===2){const s=a._loopNoise(),f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=5200;f.Q.value=.8;s.connect(f);f.connect(g);s.start(t,Math.random());s.stop(t+len);return;}
    const o=c.createOscillator();o.type=n?'triangle':'sine';o.frequency.setValueAtTime(n?420:128,t);o.frequency.exponentialRampToValueAtTime(n?260:58,t+len*.6);o.connect(g);o.start(t);o.stop(t+len+.02);
  }

  // e: whose it is and how far; without it the player's own. No two are tuned quite alike, or
  // several at once would add up to one very loud one.
  horn({d=0,big=false,small=false,long=false}={}){
    const c=this.audio.ctx,k=.024/(1+d*d/160),off=.985+Math.random()*.03;if(!c||!this.audio.enabled||k<.001)return;
    const t=c.currentTime,f=c.createBiquadFilter(),g=c.createGain(),stay=long?.7:.24;f.type='lowpass';f.frequency.value=1700;
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(k,t+.02);g.gain.setValueAtTime(k,t+stay);g.gain.exponentialRampToValueAtTime(.0001,t+stay+.08);f.connect(g);g.connect(this.audio.master);
    for(const hz of big?[196,247]:small?[523,554]:[392,494]){const o=c.createOscillator();o.type='sawtooth';o.frequency.value=hz*off;o.connect(f);o.start(t);o.stop(t+stay+.1);}
  }
}
