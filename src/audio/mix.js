// Independent slider gains. Source trims and cabin acoustics are separate from saved preferences.
export const MIX_DEFAULTS=Object.freeze({ride:.85,road:.75,street:.65,people:.70,weather:.45,cue:.9});
export const MIX_LABELS=Object.freeze({ride:'引擎與滑板',road:'胎噪與碰撞',street:'街道與車流',people:'角色與陣頭',weather:'風雨與雷聲',cue:'提示與喇叭'});
const groups=Object.keys(MIX_DEFAULTS);
export function perspective(inside,id){
  if(!inside)return 'chase';
  return id==='car'||id==='van'?'cabin':'rider';
}
// Attenuation and low-pass cutoff at the listener. The cue bus stays clear.
const cabinLevel={ride:.92,road:.78,street:.56,people:.59,weather:.68,cue:1};
const glass={road:2750,street:1450,people:1700,weather:2100};
export function readMix(saved){
  const mix={...MIX_DEFAULTS};
  for(const key of groups)if(Number.isFinite(saved?.[key]))mix[key]=Math.min(1,Math.max(0,saved[key]));
  return mix;
}
export function sideOf(p,x,z){
  const dx=x-p.x,dz=z-p.z;
  return Math.max(-.86,Math.min(.86,(dz*p.fx-dx*p.fz)/Math.max(3,Math.hypot(dx,dz))));
}

// Fade entire buses, including one-shots already in progress. A muted group cannot be
// brought back by a scene change, a warning or a pending release envelope.
export class CityMix{
  constructor(ctx,master,levels,scene){
    this.ctx=ctx;this.buses={};this.gates={};this.shapes={};this.ducks={};
    for(const key of groups){
      const bus=this.buses[key]=ctx.createGain(),gate=this.gates[key]=ctx.createGain();
      bus.gain.value=levels[key];bus.connect(gate);
      let tail=gate;
      if(key==='people'||key==='street'||key==='weather'||key==='road'){
        const filter=this.shapes[key]=ctx.createBiquadFilter();
        filter.type='lowpass';filter.frequency.value=Math.min(20000,ctx.sampleRate*.47);filter.Q.value=-3;
        gate.connect(filter);tail=filter;
      }
      if(key!=='cue'){
        const duck=this.ducks[key]=ctx.createGain();tail.connect(duck);tail=duck;
      }
      tail.connect(master);
    }
    this.weather=levels.weather;
    this.roof=ctx.createGain();this.roof.gain.value=0;this.roof.connect(this.ducks.weather);
    this.scene(scene,'chase',true);
  }
  // Roof rain bypasses the glass filter, but must still follow every scene change.
  setRoof(){
    const on=this.view==null&&this.position==='cabin';
    this.roof.gain.setTargetAtTime(on?this.weather:0,this.ctx.currentTime,.022);
  }
  set(levels){
    this.weather=levels.weather;this.setRoof();
    for(const k of groups)this.buses[k].gain.setTargetAtTime(levels[k],this.ctx.currentTime,.022);
  }
  scene(view,position='chase',initial=false){
    if(!initial&&this.view===view&&this.position===position)return;
    this.view=view;this.position=position;
    const cabin=position==='cabin';
    const t=this.ctx.currentTime;
    this.setRoof();
    for(const k of groups){
      const gain=this.gates[k].gain;
      const on=view==null||view==='result'&&k==='cue';
      const target=on?(cabin?cabinLevel[k]:1):0;
      if(initial)gain.value=target;
      else gain.setTargetAtTime(target,t,on?.045:.012);
      const f=this.shapes[k];
      if(f)f.frequency.setTargetAtTime(cabin?glass[k]:Math.min(20000,this.ctx.sampleRate*.47),t,.075);
    }
  }
  // Give an important cue space without boosting it. Only one envelope per group.
  focus(seconds){
    const t=this.ctx.currentTime,until=t+seconds;
    if(until<=(this.until??-1))return;
    this.until=until;
    for(const [k,node] of Object.entries(this.ducks)){
      const p=node.gain;
      if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(t);
      else{const v=p.value;p.cancelScheduledValues(t);p.setValueAtTime(v,t);}
      p.setTargetAtTime(k==='ride'?.81:k==='road'?.76:.6,t,.018);
      p.setTargetAtTime(1,until,.14);
    }
  }
}
