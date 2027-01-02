import {sideOf} from './mix.js';

const level={morning:.095,dusk:.105,night:.12};

// Follow the actual open stalls. The simulation can defer closing or keep a race route clear.
export class MarketSounds{
  constructor(){this.wait=0;}

  mix(street,gain,set){
    if(!street.talk){
      const a=street.audio,c=a.ctx;
      street.crowdPan=c.createStereoPanner?.();street.crowdPan?.connect(a.bus.street);
      // Many voices at once: a band of noise that swells unevenly.
      street.talk=[[430,1.6,2.7],[720,2.2,3.9]].map(([f,q,rate])=>{const l=street.layer('bandpass',f,q,street.crowdPan),o=c.createOscillator(),g=c.createGain();o.frequency.value=rate;g.gain.value=0;o.connect(g);g.connect(l.g.gain);o.start();return {...l,swell:g};});
    }
    if(street.crowdPan)set(street.crowdPan.pan,this.balance??0,.16);
    for(const v of street.talk){set(v.g.gain,gain);set(v.swell.gain,gain*.45);}
  }

  update(dt,markets,p){
    this.wait-=dt;
    if(this.wait>0&&this.version===markets.version&&this.markets===markets)return;
    this.wait=.16;this.version=markets.version;this.markets=markets;
    let near=48,weight=0,balance=0;
    this.session=null;
    for(const s of markets.near(p,54)){
      if(!s.open)continue;
      for(const o of s.stalls){
        const d=Math.hypot(o.x-p.x,o.z-p.z);
        if(d>=48)continue;
        const w=(1-d/48)**2;
        weight+=w;balance+=w*sideOf(p,o.x,o.z);
        if(d<near){near=d;this.session=s.open;}
      }
    }
    this.balance=weight ? .72*balance/weight : 0;
    this.crowd=Math.min(1,(48-near)/39);
    // A single open stall should not sound like a packed street.
    this.gain=this.crowd*(level[this.session]??0)*(.65+.35*Math.min(1,weight/12));
  }
}
