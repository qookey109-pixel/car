// What each of the player's rides says when the horn is pressed. Four horns are made on the
// spot from their own notes; on the board there is no horn, so the rider shouts.
//
// tones: notes in Hz; wave; ring: where the housing resonates [Hz, dB, Q]; dull: everything
// above is taken off; beats: [start, length] in seconds; swell: how fast it speaks.
export const HORNS=Object.freeze({
  // Two bright notes, one firm press.
  car:{tones:[440,554],wave:'sawtooth',ring:[2300,9,1.1],dull:5200,beats:[[0,.42]],swell:.012,gain:.074},
  // One rough note, short then long: two discs a hair apart.
  moto:{tones:[349,355],wave:'square',ring:[1350,8,1.4],dull:3100,beats:[[0,.12],[.19,.34]],swell:.008,gain:.06},
  // Thin and nasal, two quick pips.
  scooter:{tones:[698],wave:'sawtooth',ring:[2900,13,2.4],dull:4600,thin:900,beats:[[0,.1],[.16,.1]],swell:.005,gain:.042},
  // Low, wide and slow to start.
  van:{tones:[220,277],wave:'sawtooth',ring:[620,7,.9],dull:1500,beats:[[0,.85]],swell:.055,sag:.94,gain:.085}
});
export const hornLength=id=>{const b=HORNS[id].beats.at(-1);return b[0]+b[1]+.08;};

// Plays one horn into `out` at time t. Also used by the test to write it to a file.
export function sound(c,out,id,t=c.currentTime,{gain=1,pitch=1}={}){
  const h=HORNS[id],env=c.createGain(),ring=c.createBiquadFilter(),dull=c.createBiquadFilter(),end=t+hornLength(id);
  ring.type='peaking';[ring.frequency.value,ring.gain.value,ring.Q.value]=h.ring;dull.type='lowpass';dull.frequency.value=h.dull;dull.Q.value=.6;
  env.gain.setValueAtTime(0,t);
  for(const [at,len] of h.beats){const a=t+at,b=a+len;env.gain.setValueAtTime(0,a);env.gain.linearRampToValueAtTime(h.gain*gain,a+h.swell);env.gain.setValueAtTime(h.gain*gain*.92,b);env.gain.linearRampToValueAtTime(0,b+.045);}
  ring.connect(dull);let last=dull;
  if(h.thin){const f=c.createBiquadFilter();f.type='highpass';f.frequency.value=h.thin;dull.connect(f);last=f;}
  last.connect(env);env.connect(out);
  h.tones.forEach((hz,i)=>{
    const o=c.createOscillator(),g=c.createGain();o.type=h.wave;g.gain.value=(i?.85:1)/h.tones.length;
    // A heavy membrane comes up to pitch.
    if(h.sag){o.frequency.setValueAtTime(hz*pitch*h.sag,t);o.frequency.exponentialRampToValueAtTime(hz*pitch,t+.09);}else o.frequency.value=hz*pitch;
    o.connect(g);g.connect(ring);o.start(t);o.stop(end);
  });
  return end;
}

// Shouts take turns: Taiwanese, then something else, never the same clip twice running.
export function makeTurns(names,random=Math.random){
  const groups=[names.filter(n=>n.startsWith('taigi')),names.filter(n=>!n.startsWith('taigi'))].filter(g=>g.length),bags=groups.map(()=>[]),lasts=[];let turn=0;
  return ()=>{
    if(!groups.length)return null;
    const k=turn++%groups.length,bag=bags[k];
    if(!bag.length){bag.push(...groups[k]);for(let i=bag.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}if(bag.length>1&&bag.at(-1)===lasts[k])bag.unshift(bag.pop());}
    return lasts[k]=bag.pop();
  };
}

// Fixed trims for the six shipped recordings. Leave future takes at unity.
const voiceTrim={coming:1.3,'fuck-1':.84,'fuck-2':.96,'fuck-3':1.09,'fuck-4':1.06,'watch-out':1.2};
export function makeHorn(audio,urls={},{voice=.2}={}){
  const next=makeTurns(Object.keys(urls)),clips=new Map();let until=0,talking=null,asked=0;
  const clip=name=>{
    if(!clips.has(name))clips.set(name,fetch(urls[name]).then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer();}).then(b=>audio.ctx.decodeAudioData(b)).catch(()=>{clips.delete(name);return null;}));
    return clips.get(name);
  };
  const ready=()=>audio.ctx&&audio.enabled;
  return {
    said:null,sound,
    cancel(){asked++;until=0;try{talking?.stop();}catch{}talking=null;},
    warm(){if(ready())for(const n of Object.keys(urls))clip(n);},
    async press(id){
      if(!ready())return false;const c=audio.ctx;
      if(id!=='skate'){if(c.currentTime<until)return false;audio.focus(hornLength(id)*.75);until=(audio.real?.horn(id)||sound(c,audio.bus.cue,id))-.05;return true;}
      this.warm();const name=next(),mine=++asked,at=performance.now(),buffer=name&&await clip(name);
      // A shout that took too long to arrive is no use any more.
      if(!buffer||mine!==asked||performance.now()-at>1200)return false;
      try{talking?.stop();}catch{/* had ended */}
      const s=c.createBufferSource(),g=c.createGain();s.buffer=buffer;g.gain.value=voice*(voiceTrim[name]??1);s.connect(g);g.connect(audio.bus.cue);audio.focus(Math.min(1,buffer.duration));s.start();talking=s;this.said=name;return true;
    }
  };
}
