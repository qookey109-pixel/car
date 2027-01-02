// Recordings in place of the made-up sounds (src/audio/real/*.mp3, cut by scripts/real-sounds.py).
// Fetched once the player has touched something, so the first picture never waits for them. Each
// sound goes through the same gains and buses as the made-up one it replaces, which plays until
// the recording is there and stays if it never comes: levels, mix, seat and pause keep their say.
import TAKES from './real/takes.js';
import {sideOf} from './mix.js';

// Filled in by city/signature.js, so this file also runs under node.
export const URLS={};
const PACK={};for(const [pack,all] of Object.entries(TAKES))for(const name in all)PACK[name]=pack;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),any=l=>l[Math.floor(Math.random()*l.length)];
const series=id=>Object.entries(TAKES.ride).filter(([n])=>n.startsWith(id)&&n.length===id.length+1).map(([name,[,,m]])=>({name,base:m.rpm,mid:m.mid??m.rpm}));
export const ENGINES=Object.freeze({car:series('car'),van:series('van'),moto:series('moto'),scooter:series('scooter')});
// What brings each recording to the level of the made-up sound it stands for.
export const TRIM={car:2.6,van:2,moto:1.95,scooter:1.68,skid:1.2,insects:3.2,hiss:3.2,roar:1,wind:.6,traffic:2,rider:2.4,horn:.22,honk:4,crash:.27,fist:.42,thunder:.8,drum:.24,rim:.15,cymbal:.15,dog:.3,cat:.22,bird:.05,rocket:.3,rush:.3,roof:.42};

// Centre frequency and boost of the structure heard from each seat.
const BODY={car:[112,4],van:[88,5],moto:[205,3.5],scooter:[290,2.5]};
// km/h in, turns a minute out. Remember the gear between calls.
const TOPS={car:[38,68,105,150,215],van:[16,30,48,74]};
export function turnsOf(id,{kmh=0,load=0,rpm=0},s={}){
  if(id==='moto')return 1150+clamp(rpm,0,1.05)*5900;
  // A belt keeps a scooter's engine near its best speed for as long as it pulls.
  if(id==='scooter')return 1700+clamp(kmh/9)*(900+load*1700)+kmh*18;
  const tops=TOPS[id]??TOPS.car,[idle,full]=id==='van'?[820,3250]:[800,5400],at=g=>idle*.55+kmh/tops[g]*(full-idle*.55);
  s.gear=Math.min(s.gear??0,tops.length-1);
  while(s.gear<tops.length-1&&at(s.gear)>full*(.44+.4*load))s.gear++;
  while(s.gear>0&&at(s.gear-1)<full*(.3+.36*load))s.gear--;
  // Blend out the launch revs instead of dropping 740 rpm at 8 km/h.
  return Math.max(idle,at(s.gear)+load*(160+740*clamp(1-kmh/12)));
}
// How much of each recording is heard at that speed: two neighbours at most, equally loud together.
export function blend(takes,rpm){
  const out=takes.map(()=>0),last=takes.length-1;
  if(rpm<=takes[0].mid)out[0]=1;else if(rpm>=takes[last].mid)out[last]=1;
  else{const i=takes.findIndex((t,n)=>rpm<takes[n+1].mid),a=takes[i].mid,b=takes[i+1].mid,u=clamp((Math.log(rpm/a)/Math.log(b/a)-.2)/.6)*Math.PI/2;out[i]=Math.cos(u);out[i+1]=Math.sin(u);}
  return out;
}

export class RealSounds{
  // more(): {pets,sky} as far as they have been loaded.
  constructor(audio,street,more=()=>({}),{fetcher=url=>fetch(url)}={}){
    Object.assign(this,{audio,street,more,fetcher,packs:{},tries:{},taken:new Set(),next:{},played:0});audio.real=this;
    this.mute=globalThis.navigator?.connection?.saveData===true;
  }
  // ---- Files.
  load(pack){
    const c=this.audio.ctx;if(this.packs[pack]!==undefined||this.mute||(this.tries[pack]??0)>2||c.currentTime<(this.next[pack]??0))return;
    this.packs[pack]=null;
    this.fetcher(URLS[pack]).then(r=>{if(!r.ok)throw new Error(String(r.status));return r.arrayBuffer();}).then(b=>c.decodeAudioData(b)).then(b=>{this.packs[pack]=b;})
      .catch(()=>{delete this.packs[pack];this.tries[pack]=(this.tries[pack]??0)+1;this.next[pack]=c.currentTime+15;});
  }
  has(name){return Boolean(this.packs[PACK[name]]);}
  source(name,loop){
    const s=this.audio.ctx.createBufferSource(),[at,len]=TAKES[PACK[name]][name];s.buffer=this.packs[PACK[name]];
    if(loop){s.loop=true;s.loopStart=at;s.loopEnd=at+len;}
    return s;
  }
  // A recording that goes round for as long as it is needed. Starts anywhere in it.
  round(name,out,gain=1){
    const c=this.audio.ctx,s=this.source(name,true),g=c.createGain(),[at,len]=TAKES[PACK[name]][name];
    g.gain.value=0;if(gain)g.gain.setTargetAtTime(gain,c.currentTime,.035);
    s.connect(g);g.connect(out);s.start(c.currentTime,at+Math.random()*len);
    return {s,g,stop(){s.stop(c.currentTime+.3);g.gain.setTargetAtTime(0,c.currentTime,.05);}};
  }
  // One that is heard once. Answers how long it lasts.
  once(name,out,gain,{rate=1,after=0}={}){
    const c=this.audio.ctx,s=this.source(name),g=c.createGain(),[at,len]=TAKES[PACK[name]][name];
    s.playbackRate.value=rate;g.gain.value=gain;s.connect(g);g.connect(out);s.start(c.currentTime+after,at,len);this.played++;return len/rate+after;
  }
  // In place of a made-up layer: whatever fed its gain is taken off, the recording put on.
  swap(key,name,from,gain){
    if(this.taken.has(key)||!from||!gain||!this.has(name))return;
    this.taken.add(key);from.disconnect();this.round(name,gain,TRIM[key]);
  }

  // ---- Once a frame, after the street has set its gains.
  update(dt,player,cars,quiet){
    const a=this.audio,c=a.ctx;if(!c||!a.enabled||c.state!=='running')return;
    this.load('ride');if(this.packs.ride||this.tries.ride)this.load('town');
    const {pets,sky}=this.more(),st=this.street;if(sky?.layers)this.load('sky');
    if(!quiet)this.engine(dt);
    this.seat(sky);this.swap('skid','skid',a.skidFilter,a.skidGain);
    if(st.ready){
      if(!this.taken.has('insects')&&this.has('insects')){this.swap('insects','insects',st.chirp,st.cricketGain);}
      this.traffic(st.voices,quiet);
    }
    if(sky?.layers){const l=sky.layers;this.swap('hiss','drizzle',l.hiss.f,l.hiss.g);this.swap('roar','pour',l.roar.f,l.roar.g);this.swap('wind','gale',l.wind.f,l.wind.g);}
    if(pets&&!quiet)this.animals(pets,player);
  }

  // ---- The player's own engine, through the gain that the made-up one had.
  engine(dt){
    const a=this.audio,c=a.ctx,d=a.state,id=d.id,t=c.currentTime;if(!this.has('car0')||!a.engineGain)return;
    if(!ENGINES[id]){
      for(const l of this.loops??[])l.stop();
      this.loops=null;this.id=null;return;
    }
    if(!this.tone){
      a.engineFilter.disconnect();const f=this.tone=c.createBiquadFilter();f.type='lowpass';f.Q.value=-3;f.frequency.value=2500;
      const b=this.body=c.createBiquadFilter();b.type='peaking';b.Q.value=.8;b.gain.value=0;f.connect(b);b.connect(a.engineGain);
    }
    if(this.id!==id){
      for(const l of this.loops??[])l.stop();
      this.id=id;this.gear={};this.rpm=0;this.loops=ENGINES[id].map(k=>this.round(k.name,this.tone,0));
    }
    const want=turnsOf(id,d,this.gear);this.rpm=this.rpm?this.rpm+(want-this.rpm)*(1-Math.exp(-dt/.096)):want;
    const takes=ENGINES[id],loud=blend(takes,this.rpm);
    for(const [i,l] of this.loops.entries()){l.s.playbackRate.setTargetAtTime(clamp(this.rpm/takes[i].base,.25,3),t,.03);l.g.gain.setTargetAtTime(loud[i]*TRIM[id],t,.04);}
    // Behind the car one hears the exhaust, bright and open. In the seat the engine comes through
    // the floor: dark and full. On two wheels it is right between the knees, close and rough.
    const at=a.position,cabin=at==='cabin',rider=at==='rider';
    this.tone.frequency.setTargetAtTime(cabin?330+d.load*300+this.rpm*.05:(rider?1300:1900)+d.load*(rider?2600:5200)+this.rpm*.5,t,.07);
    const [hz,db]=BODY[id];
    this.body.frequency.setTargetAtTime(hz,t,.1);
    this.body.gain.setTargetAtTime(cabin||rider?db:0,t,.1);
  }

  // ---- What is only heard from the seat: rain on the roof over one's head, the wind about the
  // ears of a rider. Horns outside come through the glass.
  seat(sky){
    const a=this.audio,c=a.ctx,t=c.currentTime,cabin=a.position==='cabin',on=a.view==null,kmh=a.state.kmh??0;
    if(this.has('rush')){
      this.rush??=this.round('rush',a.bus.road,0);
      const k=clamp((kmh-8)/72);
      this.rush.s.playbackRate.setTargetAtTime(.8+.4*k,t,.14);
      this.rush.g.gain.setTargetAtTime(a.position==='rider'?TRIM.rush*k**1.4:0,t,.12);
    }
    // Roof taps originate inside the glass. The mixer owns their gate even when map frames stop.
    if(sky?.layers&&this.has('roof')){
      this.roof??=this.round('roof',a.mixer.roof,0);
      const rain=clamp(sky.layers.roar.g.gain.value*3+sky.layers.hiss.g.gain.value*2);
      this.roof.g.gain.setTargetAtTime(cabin&&on?TRIM.roof*rain*(1-sky.cover):0,t,.1);
    }
  }
  glass(out,own){
    if(this.audio.position!=='cabin')return out;const f=this.audio.ctx.createBiquadFilter();f.type='lowpass';f.Q.value=-3;f.frequency.value=own?1500:900;f.connect(out);return f;
  }

  // ---- What drives past: the same three voices, each with the engine of what it stands for.
  traffic(voices,quiet){
    if(!this.has('vespa')||!this.has('car1'))return;
    const c=this.audio.ctx,t=c.currentTime;
    for(const v of voices){
      if(!v.air){v.f.disconnect();v.air=c.createBiquadFilter();v.air.type='lowpass';v.air.Q.value=-3;v.air.frequency.value=2600;v.air.connect(v.g);}
      const e=v.car;
      if(!e||quiet){v.run?.stop();v.run=null;v.for=null;continue;}
      if(v.for!==e||v.kind!==e.kind){
        v.run?.stop();v.for=e;v.kind=e.kind;const small=e.kind==='scooter',heavy=e.kind==='bus'||e.kind==='truck',n=small?(e.slot??e.id??Math.floor(e.x*7)):0;
        const name=small?(Math.abs(n)%2?'kinetic':'vespa'):heavy?'van1':'car1';v.base=TAKES[PACK[name]][name][2].rpm;v.small=small;v.heavy=heavy;
        v.run=this.round(name,v.air,0);v.was=null;v.run.g.gain.setTargetAtTime(TRIM.traffic*(small?1:.8),t,.06);
      }
      const d=v.distance,pass=v.was==null||v.at===t?0:clamp((d-v.was)/(t-v.at),-22,22);v.was=d;v.at=t;
      const turns=v.small?2300+e.v*150:v.heavy?850+e.v*85:950+e.v*95;
      v.run.s.playbackRate.setTargetAtTime(clamp(turns/v.base,.4,2.4)*(1-pass/343),t,.1);v.air.frequency.setTargetAtTime(5200/(1+d/14),t,.15);
    }
  }

  // ---- Heard once. Each answers false while its recording is missing, and the made-up one plays.
  impact(k,kind,out){
    if(!this.has('metal0'))return false;const r=()=>.93+Math.random()*.14;
    if(kind==='fist'){this.once(any(['fist','body']),out,TRIM.fist*k,{rate:r()});return true;}
    const g=TRIM.crash*(.12+.88*k);
    if(k<.22)this.once(any(['plastic0','plastic1']),out,g,{rate:r()});
    else{this.once(any(['metal0','metal1']),out,g,{rate:(kind==='pole'?1.22:1)*r()});if(k>.34)this.once('body',out,g*.7,{rate:.8});}
    if(k>.55)this.once('debris',out,g*.5,{after:.05});if(k>.8&&kind!=='street')this.once('glass',out,g*.45,{after:.04});
    return true;
  }
  // The player's own. Answers the time it is over.
  horn(id){const name='horn-'+id;return this.has(name)?this.audio.ctx.currentTime+this.once(name,this.glass(this.audio.bus.cue,true),TRIM.horn):0;}
  // Somebody else's: k is how loud it should be, by distance.
  honk(k,{big,small,long},out){
    if(!this.has('horn-car'))return false;out=this.glass(out);const r=.95+Math.random()*.1,name=big?'horn-car':small?any(['horn-scooter','horn-moto','horn-van']):any(['horn-car','horn-mini','horn-short']),len=this.once(name,out,TRIM.honk*k,{rate:big?r*.66:r});
    if(long)this.once(name,out,TRIM.honk*k,{rate:big?r*.66:r,after:len*.8});return true;
  }
  thunder(near){
    if(!this.has('thunder0'))return false;
    this.once(near>.5?'thunder0':'thunder1',this.audio.bus.weather,TRIM.thunder*(.3+.7*near),{rate:.9+Math.random()*.15});return true;
  }
  drum(out,k,n,lion){
    if(!this.has('drum0'))return false;
    if(n===2)this.once(any(['cymbal0','cymbal1']),out,TRIM.cymbal*k,{rate:lion?1.12:1});
    else if(n===1)this.once(any(['rim0','rim1']),out,TRIM.rim*k,{rate:lion?1:.8});
    else{this.once(any(['drum0','drum1','drum2']),out,TRIM.drum*k,{rate:(lion?1.5:1.1)*(.98+Math.random()*.04)});this.once(any(['skin0','skin1']),out,TRIM.drum*k*.5,{rate:lion?1.25:1});}
    return true;
  }
  rocket(long,gain,out){if(!this.has('rocket0'))return false;this.once(long?'rocket0':'rocket1',out,TRIM.rocket*gain,{rate:.9+Math.random()*.2});return true;}

  // ---- Dogs that bark when they are seen to, cats with something to say, birds on the ground.
  animals(pets,player){
    const a=this.audio,t=a.ctx.currentTime;if(!this.has('dog0')||!a.mix.street||!a.volume)return;
    // Pick the nearest eligible animal per species before spending its cooldown.
    let dog,cat,bird,bark=42,meow=20,song=26;
    for(const p of pets.list){
      if(p.kind==='dog'){
        if(p.pose!=='bark'){p.heard=0;continue;}
        if(t<(p.heard??0)||t<(this.next.bark??0))continue;
        const d=Math.hypot(p.x-player.x,p.z-player.z);
        if(d<bark){dog=p;bark=d;}
      }else if(p.kind==='cat'){
        if(!['arch','up','bark'].includes(p.pose)){p.heard=0;continue;}
        if(p.heard||t<(this.next.meow??0))continue;
        const d=Math.hypot(p.x-player.x,p.z-player.z);
        if(d<meow){cat=p;meow=d;}
      }else if((p.kind==='sparrows'||p.kind==='cage'&&p.sing)&&t>=(this.next.bird??0)){
        const d=Math.hypot(p.x-player.x,p.z-player.z);
        if(d<song){bird=p;song=d;}
      }
    }
    const say=(p,kind,count,k,pitch=1)=>{
      const pan=a.ctx.createStereoPanner?.();
      if(pan){pan.pan.value=sideOf(player,p.x,p.z);pan.connect(a.bus.street);}
      const last=this.lastCall??={};
      let i=Math.floor(Math.random()*count);
      if(i===last[kind])i=(i+1)%count;
      last[kind]=i;
      this.once(kind+i,pan??a.bus.street,TRIM[kind]*(1-k)**1.6,{rate:pitch*(.95+Math.random()*.1)});
    };
    if(dog){
      say(dog,'dog',4,bark/42,clamp(1.45-dog.size*.9,.85,1.35));
      dog.heard=t+.95+Math.random()*.8;this.next.bark=t+.3;
    }
    if(cat){
      cat.heard=1;
      if(cat.pose!=='up'||Math.random()<.5){
        say(cat,'cat',3,meow/20,cat.look?.build==='kitten'?1.2:1);this.next.meow=t+2.5;
      }
    }
    if(bird){say(bird,'bird',3,song/26);this.next.bird=t+1.6+Math.random()*3;}
  }
}
