// Wheels on the road, metal on metal and the clack of the board, all synthesised.
export class SkateSounds{
  constructor(audio){this.audio=audio;this.ready=false;this.levels={roll:0,grind:0};}
  _start(){
    const a=this.audio,c=a.ctx;this.ready=true;
    const layer=(type,freq,q)=>{const n=a._loopNoise(),f=c.createBiquadFilter(),g=c.createGain();f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.value=0;n.connect(f);f.connect(g);g.connect(a.master);n.start(c.currentTime,Math.random()*1.5);return {f,g};};
    this.roll=layer('bandpass',420,.7);this.grind=layer('bandpass',2900,2.4);
  }
  // Call once per frame; with on false everything falls silent.
  update(on,{speed=0,mode='roll'}={}){
    const a=this.audio,c=a.ctx;if(!c||!a.enabled||!on&&!this.ready)return;if(!this.ready)this._start();
    const t=c.currentTime,l=this.levels;l.roll=on&&mode==='roll'?Math.min(.17,speed*.018):0;l.grind=on&&mode==='grind'?.12:0;
    this.roll.g.gain.setTargetAtTime(l.roll,t,.03);this.roll.f.frequency.setTargetAtTime(300+speed*38,t,.06);this.grind.g.gain.setTargetAtTime(l.grind,t,.02);
    // No engine on this one.
    if(on)a.engineGain?.gain.setTargetAtTime(.0001,t,.03);
  }
  // A short dry knock: high for the pop, low for landing.
  clack(freq=900,gain=.12){
    const a=this.audio,c=a.ctx;if(!c||!a.enabled||!a.noiseBuffer)return;const t=c.currentTime,n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
    n.buffer=a.noiseBuffer;f.type='bandpass';f.frequency.value=freq;f.Q.value=1.4;g.gain.setValueAtTime(gain*(freq<1000?5:3),t);g.gain.exponentialRampToValueAtTime(.0001,t+.09);n.connect(f);f.connect(g);g.connect(a.master);n.start(t,Math.random());n.stop(t+.1);
  }
}
