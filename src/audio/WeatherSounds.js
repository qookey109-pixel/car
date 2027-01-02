// Rain, wind and thunder, synthesised from the shared noise loop.
export class WeatherSounds{
  constructor(audio){this.audio=audio;this.layers=null;this.cover=0;this.now='';this.rolls=0;}

  _start(){
    const a=this.audio,c=a.ctx,layer=(type,hz,q)=>{const n=a._loopNoise(),f=c.createBiquadFilter(),g=c.createGain();f.type=type;f.frequency.value=hz;f.Q.value=q;g.gain.value=0;n.connect(f);f.connect(g);g.connect(a.bus.weather);n.start(c.currentTime,Math.random()*1.5);return {f,g};};
    // A light hiss, the deeper drumming of a downpour, and a howl that follows the gusts.
    this.layers={hiss:layer('highpass',1500,.7),roar:layer('bandpass',520,.45),wind:layer('bandpass',420,3.2)};
  }

  // levels: {hiss,roar,wind}; gust 0..1; roof 0..1 under a bridge, where the hiss on the road
  // stays outside and only the dull drumming comes through. Call every frame; it only fades.
  update(levels,gust=0,roof=0){
    const a=this.audio,c=a.ctx;if(!c||!a.enabled)return;
    if(!this.layers){if(!levels.hiss&&!levels.wind)return;this._start();}
    this.cover=roof;
    const t=c.currentTime,l=this.layers;
    l.hiss.g.gain.setTargetAtTime(levels.hiss*(1-.8*roof),t,this.near?.25:.8);l.roar.g.gain.setTargetAtTime(levels.roar*(1-.6*roof),t,this.near?.25:.8);l.roar.f.frequency.setTargetAtTime(520-240*roof,t,.25);this.near=levels.hiss>0&&(this.near||l.hiss.g.gain.value>levels.hiss*.5);
    l.wind.g.gain.setTargetAtTime(levels.wind*(.25+1.15*gust)*(1-.35*roof),t,.35);l.wind.f.frequency.setTargetAtTime(300+420*gust,t,.4);
  }

  // near 1 cracks overhead, near 0 only rolls in from far away.
  // The loudest thing there is, though not by so much that one turns the phone down.
  thunder(near){
    const a=this.audio,c=a.ctx;if(!c||!a.enabled)return;this.rolls++;if(a.real?.thunder(near))return;
    const t=c.currentTime,last=2.6+(1-near)*2.2,part=(type,from,to,level,rise,ring,bumps=0)=>{level*=.28;
      const n=a._loopNoise(),f=c.createBiquadFilter(),g=c.createGain();f.type=type;f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(to,t+ring);
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(level,t+rise);
      for(let i=1;i<=bumps;i++)g.gain.linearRampToValueAtTime(level*(1-i/(bumps+1))*(.45+Math.random()*.75),t+rise+(ring-rise)*i/(bumps+1));
      g.gain.linearRampToValueAtTime(.0001,t+ring);n.connect(f);f.connect(g);g.connect(a.bus.weather);n.start(t,Math.random()*1.5);n.stop(t+ring+.05);
    };
    part('lowpass',240+near*420,85,1.5+near*2.2,.05+(1-near)*.5,last,9);
    part('bandpass',420,160,.28+near*.5,.04+(1-near)*.4,last*.8,6);
    if(near>.55)part('highpass',1900,900,.2*near,.012,.34,3);
  }
}
