// One reusable voice per kind of aircraft. The street bus handles glass, pause and mute.
export function makeSounds(audio){
  let on=null;
  const out=()=>audio.bus.street;
  function start(c){
    const wave=(type,hz)=>{
      const o=c.createOscillator();o.type=type;o.frequency.value=hz;o.start();return o;
    };
    const voice=()=>{
      const g=c.createGain(),pan=c.createStereoPanner?.();g.gain.value=0;
      g.connect(pan??out());pan?.connect(out());return {g,pan};
    };
    const air=q=>{
      const s=audio._loopNoise(),f=c.createBiquadFilter(),v=voice();
      f.type='lowpass';f.Q.value=q;s.connect(f);f.connect(v.g);
      s.start(c.currentTime,Math.random()*1.5);return {...v,f};
    };
    const jet=air(.3),chop=air(1.2),hum=voice();
    // Four blades at 27 radians/sec. The pulse modulates both the blade noise
    // and a low engine note so it stays recognisable over the traffic bed.
    const rotor=wave('sine',17),beat=c.createGain(),motor=wave('triangle',103),body=c.createGain();
    beat.gain.value=0;rotor.connect(beat);beat.connect(chop.g.gain);
    body.gain.value=.12;motor.connect(body);body.connect(chop.g);
    const carrier=wave('sine',330),pulse=wave('sine',3),depth=c.createGain();
    depth.gain.value=8;pulse.connect(depth);depth.connect(carrier.frequency);carrier.connect(hum.g);
    return {jet,chop,rotor,beat,motor,hum,carrier,pulse,depth};
  }
  return {
    booms:0,
    update(l,quiet){
      const c=audio.ctx;if(!c||!audio.enabled)return;
      if(!on){if(quiet||l.jet+l.heli+l.ufo<.02)return;on=start(c);}
      const set=(p,v,s=.15)=>p?.setTargetAtTime(v,c.currentTime,s);
      const {jet,chop,rotor,beat,motor,hum,carrier,pulse,depth}=on;
      const j=Math.min(1,l.jet),h=l.heli,r=l.rotor??1,b=l.beam??0;
      set(jet.g.gain,quiet?0:.2*j,.3);set(jet.f.frequency,180+520*j,.4);
      set(jet.pan?.pan,l.jetPan??0);
      set(chop.pan?.pan,l.heliPan??0);set(chop.f.frequency,310+470*h);
      set(chop.g.gain,quiet?0:.14*h);set(beat.gain,quiet?0:.12*h);
      set(rotor.frequency,54/Math.PI*r);set(motor.frequency,103*r);
      set(hum.pan?.pan,l.ufoPan??0);set(hum.g.gain,quiet?0:.018*l.ufo,.09);
      set(carrier.frequency,330+95*b+520*(l.depart??0),.07);
      set(pulse.frequency,3+4*b);set(depth.gain,8+20*b);
    },
    boom(d,long){
      const c=audio.ctx;if(!c||!audio.enabled||!audio.noiseBuffer)return;this.booms++;const t=c.currentTime,k=Math.min(1,300/d);if(audio.real?.rocket(long,k,out()))return;
      for(const [type,hz,level,len] of [['lowpass',170,.5,.9],['bandpass',900,long?.05:.02,long?1.6:.5]]){const s=audio._loopNoise(),f=c.createBiquadFilter(),g=c.createGain();f.type=type;f.frequency.value=hz;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(level*k,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+len);s.connect(f);f.connect(g);g.connect(out());s.start(t,Math.random()*1.5);s.stop(t+len+.05);}
    }
  };
}
