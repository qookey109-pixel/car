// The ambulance that comes for whoever was knocked down hard. One of the cars the player cannot
// see becomes an ambulance some streets away and drives over by the ordinary rules of the road,
// lights going, everybody else making way. Two of its crew roll a stretcher over, lift the
// person onto it, roll it back and off they go. Someone who only sat down gets up without help,
// and so does everybody for whom no ambulance can get through. Whoever bleeds is bandaged first.
// Plain numbers only, so it runs under node.
import {distance,distanceToSegment} from '../sanchong/courses.js';
import {BASES,arrived,headFor,makeDispatch,nearest,park} from './dispatch.js';

export const CALL=Object.freeze({after:2.2,wait:75,near:32,walk:80,each:3,far:300});   // s before it sets off, s someone lies at most, m from a street, m the crew walk, people a trip, m of driving
const TREAT=2.4,LIFT=.9,HIGH=.64,BACK=[1.5,.15,-.12,.12,-.35];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const CREW=[{skin:0xdca680,hair:'short',hairHex:0x1d1816},{woman:true,skin:0xe6b48f,hair:'pony',hairHex:0x241c1a}].map(o=>({top:0xe8642a,bottom:0x26324a,shoe:0x1c1e22,sleeve:'long',cuffs:0xdfe6e8,gloves:0x9fc8dc,mask:0xd6e8ee,hat:['cap',0x26324a],gear:[['vest',0xe8642a,0xe6ecee],['belt',0x1c1e22]],...o}));
const SAY=['忍一下喔，馬上送醫院！','深呼吸，我們來了','來，一二三，抬！','沒事沒事，放輕鬆'];

export const touching=(line,p)=>{let d=1e9;for(let i=1;i<line.length;i++)d=Math.min(d,distanceToSegment(p,line[i-1],line[i]));return d;};
// Every lane from which the scene can be driven to: how far it still is and which turn to take.
// Also for the fire brigade (fire.js). fits(lane): may it stop there?
export function makeRoutes(lanes,sample,fits=()=>true){
  let before=null;
  return p=>{
    if(!before){before=new Map(lanes.map(l=>[l,[]]));for(const l of lanes)for(const k of l.next)before.get(k.to).push(k);}
    const from=lanes.filter(fits).map(l=>({l,d:touching(l.path.points,p)})).filter(o=>o.d<CALL.near).sort((a,b)=>a.d-b.d).slice(0,2),out=[];
    for(const {l,d} of from){
      let s=0,best=1e9;for(let u=0;u<=l.path.length;u+=1){const q=distance(sample(l.path,u,{}),p);if(q<best){best=q;s=u;}}
      if(d>from[0].d+9)continue;
      // Past somebody beside the lane, so that the doors open towards them; short of one lying in it.
      const stop=best>2&&s+4.8<l.path.length-1?s+4.8:Math.max(Math.min(4,l.path.length*.5),s-6.2),way=new Map(),far=new Map([[l,stop]]),open=[l];
      while(open.length){
        open.sort((a,b)=>far.get(b)-far.get(a));const lane=open.pop(),D=far.get(lane);if(D>CALL.far)break;
        for(const k of before.get(lane)){const e=D+k.path.length+k.from.path.length;if(e<(far.get(k.from)??1e9)&&k.from!==l){if(!far.has(k.from))open.push(k.from);far.set(k.from,e);way.set(k.from,k);}}
      }
      out.push({lane:l,stop,way,far});
    }
    return out;
  };
}

// most: ambulances at once. drivers, knocks, cast: what town.js made. gone(w, player): somebody
// new takes the place of whoever was taken away.
export function makeRescue({cars,walkers,lanes,sample,drivers,knocks,cast,reach,rand,gone,most=1}){
  const units=[],props=[];let time=0,events=[];
  const lying=w=>w.on&&w.fall?.hurt,seen=(p,player)=>{const dx=p.x-player.x,dz=p.z-player.z,d=Math.hypot(dx,dz);return d<reach*(dx*player.fx+dz*player.fz>d*.55?.8:.36);};
  const release=w=>{const f=w.fall;if(!f)return;f.hurt=false;if(f.stage==='held'){f.stage='rest';f.t=9;f.y=0;f.from=f.pose;f.vx=f.vz=0;}};
  const routes=makeRoutes(lanes,sample),dispatch=makeDispatch(lanes,sample);
  // Puts an ambulance on the road out of sight, as near as that allows.
  function send(u,player){
    const at=u.patients[0]??u.at,spots=[];
    const spare=cars.filter(v=>v.kind==='car'&&!v.knock&&!v.call&&!v.siren&&(!v.on||seen(v,player)===false)).sort((a,b)=>a.on-b.on||distance(b,player)-distance(a,player))[0];
    if(!spare)return false;
    // From the hospital: out of its door where that is near, else along the road that leads from it.
    for(const base of nearest(BASES.hospital,at)){
      const D=dispatch.from(base,at,player,{reach,back:0});if(!D?.goal)continue;
      const goal={way:D.way,lane:D.goal.lane,s:D.goal.s,far:true};
      for(const c of D.cands)if(drivers.send(spare,'ambulance',c.lane,c.s,goal)){Object.assign(u,{v:spare,call:spare.call,base,stage:'drive',t:0,slow:0});return true;}
    }
    for(const r of routes(at))for(const [lane,D] of r.far)for(let s=lane===r.lane?r.stop-26:lane.path.length-7;s>3;s-=9){
      const p=sample(lane.path,s,{}),left=D-s;if(left<30||left>CALL.far||distance(p,player)>reach*1.02||seen(p,player))continue;spots.push({r,lane,s,left});
    }
    spots.sort((a,b)=>a.left-b.left);
    for(const {r,lane,s} of spots)if(drivers.send(spare,'ambulance',lane,s,{way:r.way,lane:r.lane,s:r.stop})){u.v=spare;u.call=spare.call;u.stage='drive';u.t=u.slow=0;return true;}
    return false;
  }
  function off(u){
    for(const w of u.patients)release(w);for(const c of u.crew){c.on=false;const i=knocks.riders.indexOf(c);if(i>=0)knocks.riders.splice(i,1);}u.crew=[];
    if(u.bed){const i=props.indexOf(u.bed);if(i>=0)props.splice(i,1);u.bed=null;}
    if(u.v&&u.v.call===u.call){u.v.call=null;if(u.v.halt)Object.assign(u.v.halt,{stage:'out',t:0});}
    units.splice(units.indexOf(u),1);
  }
  const door=v=>({x:v.x-v.fx*(v.length/2+1.5),z:v.z-v.fz*(v.length/2+1.5)});
  // Where to head for next on the way to a place: round the ambulance, not through it.
  function round(v,b,to){
    const L=v.length/2,W=v.width/2+.5,put=(a,c)=>({x:v.x+v.fx*a-v.fz*c,z:v.z+v.fz*a+v.fx*c}),of=p=>{const x=p.x-v.x,z=p.z-v.z;return [x*v.fx+z*v.fz,z*v.fx-x*v.fz];},[a,c]=of(b),[p,q]=of(to);let hit=false;
    for(let k=0;k<=1&&!hit;k+=.04)hit=Math.abs(a+(p-a)*k)<L+.4&&Math.abs(c+(q-c)*k)<W;
    if(!hit)return to;const side=Math.abs(c)>=W+.1?Math.sign(c):q<-1?-1:1;
    return Math.abs(c)<W+.1?put((a<0?-1:1)*(L+1.1),side*(W+.4)):put((p<0?-1:1)*(L+1.1),side*(W+.4));
  }
  // The two walk at either end of the stretcher.
  function flank(u,dt){
    let late=0;const b=u.bed,fx=-Math.sin(b.yaw),fz=-Math.cos(b.yaw);
    u.crew.forEach((c,i)=>{const e=i?-1.38:1.38,x=b.x+fx*e,z=b.z+fz*e,d=Math.hypot(x-c.x,z-c.z),q=Math.min(1,dt*9,6*dt/(d||1)),v=d*q/dt;late=Math.max(late,d);c.x+=(x-c.x)*q;c.z+=(z-c.z)*q;c.yaw+=wrap(b.yaw-c.yaw)*Math.min(1,dt*8);c.phase+=v*dt*4.2;c.moves=v>.25?null:{name:'look',t:time};});return late;
  }
  function roll(u,goal,dt,pace){
    const b=u.bed,to=round(u.v,b,goal),x=b.x,z=b.z;
    // Not before both have hold of it.
    if(flank(u,dt)>1&&u.t<2.5)return false;
    // Round the corner of a wall as people do; after a while straight on, so that nobody waits for ever.
    if(u.t<9)knocks.walk(b,to.x,to.z,dt,pace);else{const d=distance(b,to)||1,s=Math.min(d,pace*dt);b.x+=(to.x-b.x)/d*s;b.z+=(to.z-b.z)/d*s;b.yaw+=wrap(Math.atan2(-(to.x-b.x),-(to.z-b.z))-b.yaw)*Math.min(1,dt*8);}
    return distance(b,goal)<.35||distance(b,{x,z})<1e-4&&u.t>9;
  }
  const next=(u,stage)=>{u.stage=stage;u.t=0;};
  const carry=(u,w)=>{const b=u.bed;w.x=b.x;w.z=b.z;w.yaw=b.yaw;w.fall.y=HIGH;w.fall.pose=BACK;};
  function step(u,dt,player){
    u.t+=dt;u.age+=dt;dt_=dt;if(u.stage==='back'||u.stage==='unload')return homeward(u,player);
    u.patients=u.patients.filter(lying);const v=u.v,w=u.patients[0];
    if(u.stage==='call'){
      if(!w)return off(u);if(u.t<CALL.after)return;
      if(send(u,player)){if(!u.told){u.told=true;events.push({type:'ambulance',x:v?.x??u.v.x,z:v?.z??u.v.z});}}else if(++u.tries>5)off(u);else u.t=CALL.after-1.5;
      return;
    }
    // Rammed off the road for good, or gone round the corner: another one, once or twice.
    if(v.call!==u.call){if(u.stage==='drive'&&w&&++u.tries<4){next(u,'call');return;}return off(u);}
    if(u.stage==='drive'){
      if(!w)return off(u);const d=distance(v,w);u.slow=v.v<.4&&!v.knock?u.slow+dt:0;
      if(!v.link&&!v.knock&&u.slow>(d<16?.4:d<24?2.5:d<45?6:11)&&d<CALL.walk){
        v.halt={stage:'stand',t:0,stay:1e9};const q=door(v);
        u.bed={on:true,...q,y:0,yaw:Math.atan2(v.fx,v.fz),tilt:0,phase:0,wears:{prop:'stretcher'}};props.push(u.bed);
        u.crew=CREW.map((wears,i)=>({rider:true,crew:true,on:true,x:q.x+(i?.7:-.7)*v.fz,z:q.z-(i?.7:-.7)*v.fx,yaw:u.bed.yaw,wears,tint:0xffffff,tall:i?.95:1.02,phase:i,pace:1.5,mode:'crew',still:false,fall:null,mind:{}}));knocks.riders.push(...u.crew);next(u,'go');
      }else if((u.slow>14&&d>=CALL.walk||u.t>50)&&!seen(v,player)){v.call=null;u.slow=0;if(++u.tries<4)next(u,'call');else off(u);}
      return;
    }
    // Knocked about meanwhile, it stays where it ended up.
    if(!v.knock&&!v.halt)v.halt={stage:'stand',t:0,stay:1e9};
    if(u.stage==='go'){
      if(!w)return next(u,'home');
      const dx=u.bed.x-w.x,dz=u.bed.z-w.z,d=Math.hypot(dx,dz)||1,to={x:w.x+dx/d*1.15,z:w.z+dz/d*1.15};
      if(d<1.35||roll(u,to,dt,d>15?4.4:3)){u.axis=w.yaw;u.side=[0,1].map(i=>{const c=u.crew[i];return {x:c.x,z:c.z,yaw:c.yaw};});if(cast)cast.tell(u.crew[0],SAY[Math.floor(rand()*SAY.length)]);next(u,'treat');}
    }else if(u.stage==='treat'){
      if(!w)return next(u,'home');
      const f=w.fall,k=ease(u.t/.7),hx=Math.sin(u.axis),hz=Math.cos(u.axis);f.hurt=true;f.vx=f.vz=0;
      // One kneels at each side.
      u.crew.forEach((c,i)=>{const e=i?-1:1,g={x:w.x+hz*.72*e,z:w.z-hx*.72*e},p=u.side[i];c.x=p.x+(g.x-p.x)*k;c.z=p.z+(g.z-p.z)*k;const yaw=Math.atan2(-(w.x-c.x),-(w.z-c.z));c.yaw+=wrap(yaw-c.yaw)*Math.min(1,dt*8);if(k<1)c.phase+=dt*8;c.moves=k<1?null:{name:'tend',t:u.t+i};});
      if(u.t>1.1&&f.front){f.front=false;f.turn=w.yaw=wrap(w.yaw+Math.PI);f.pose=f.from=BACK;}
      if(u.t>TREAT){cast?.patch?.(w);u.from={x:w.x,z:w.z,yaw:w.yaw,pose:f.pose};f.stage='held';f.y=0;u.side=u.crew.map(c=>({x:c.x,z:c.z}));next(u,'lift');}
    }else if(u.stage==='lift'){
      if(!w)return next(u,'home');
      const k=ease(u.t/LIFT),b=u.bed,o=u.from;w.x=o.x+(b.x-o.x)*k;w.z=o.z+(b.z-o.z)*k;w.yaw=o.yaw+wrap(b.yaw-o.yaw)*k;w.fall.pose=o.pose.map((q,i)=>q+(BACK[i]-q)*k);w.fall.y=HIGH*Math.min(1,k*1.25);
      u.crew.forEach((c,i)=>{const s=u.side[i];c.x=s.x+(b.x-o.x)*k*.45;c.z=s.z+(b.z-o.z)*k*.45;c.moves={name:'heave',t:u.t,len:LIFT};});if(k>=1)next(u,'home');
    }else if(u.stage==='home'){
      const held=w?.fall.stage==='held',there=roll(u,door(v),dt,distance(u.bed,v)>18?held?3.2:4.4:held?2.1:3);if(held)carry(u,w);
      if(there)next(u,'in');
    }else if(u.stage==='in'||u.stage==='out'){
      // Up into the back, feet first; and out again when there is somebody else to fetch.
      const into=u.stage==='in',b=u.bed,k=ease(into?u.t/.8:1-u.t/.8),q=door(v),held=into&&w?.fall.stage==='held',pull=Math.min(1,dt*7);b.yaw+=wrap(Math.atan2(-v.fx,-v.fz)-b.yaw)*Math.min(1,dt*6);b.x+=(q.x+v.fx*k*1.7-b.x)*pull;b.z+=(q.z+v.fz*k*1.7-b.z)*pull;b.y=.28*k;flank(u,dt);
      if(held){carry(u,w);w.fall.y=HIGH+b.y;}if(u.t<1)return;if(!into)return next(u,'go');
      if(held){w.fall=null;w.y=0;u.taken++;gone(w,player);u.patients.shift();events.push({type:'taken'});}
      if(u.taken<CALL.each&&u.patients[0]&&distance(u.patients[0],v)<45)next(u,'out');else if(u.base&&u.taken)back(u);else off(u);
    }
  }
  const clearCrew=u=>{for(const c of u.crew){c.on=false;const i=knocks.riders.indexOf(c);if(i>=0)knocks.riders.splice(i,1);}u.crew=[];if(u.bed){const i=props.indexOf(u.bed);if(i>=0)props.splice(i,1);u.bed=null;}};
  // Home with the lights still going.
  function back(u){
    clearCrew(u);u.patients=[];const call=headFor(dispatch,drivers,u.v,u.base);if(!call)return off(u);u.call=call;next(u,'back');
  }
  function homeward(u,player){
    const v=u.v;if(v.call!==u.call||!v.on)return off(u);
    if(u.stage==='back'){
      // Out of sight and far away: it is as good as there.
      if(distance(v,player)>reach*1.3||u.t>150&&!seen(v,player)){v.on=false;return off(u);}
      if(!arrived(v))return;if(!seen(v,player)){v.on=false;return off(u);}
      park(v);const q=door(v);u.bed={on:true,...q,y:0,yaw:Math.atan2(v.fx,v.fz),tilt:0,phase:0,wears:{prop:'stretcher'}};props.push(u.bed);
      u.crew=CREW.map((wears,i)=>({rider:true,crew:true,on:true,x:q.x+(i?.7:-.7)*v.fz,z:q.z-(i?.7:-.7)*v.fx,yaw:u.bed.yaw,wears,tint:0xffffff,tall:i?.95:1.02,phase:i,pace:1.5,mode:'crew',still:false,fall:null,mind:{}}));knocks.riders.push(...u.crew);next(u,'unload');
    }else{
      // Wheeled in at the hospital's door.
      const dx=u.base.x-v.x,dz=u.base.z-v.z,d=Math.hypot(dx,dz)||1,way=Math.min(d,11),in_={x:v.x+dx/d*way,z:v.z+dz/d*way};
      if(roll(u,in_,dt_,2.4)||u.t>14)off(u);
    }
  }
  let dt_=0;
  return {
    units,props,get events(){return events;},
    clear(){for(const u of [...units])off(u);props.length=0;events=[];},
    step(dt,player){
      time+=dt;
      for(const w of walkers){
        const f=w.fall;if(!w.on||!f)continue;
        if(f.hurt===undefined){
          // Whoever plays in a park has the others there to help them up.
          f.hurt=f.thrown&&(!w.play||w.fetch)&&cars.some(v=>v.kind==='car')&&lanes.some(l=>touching(l.path.points,w)<CALL.near);f.waits=0;
        }else if(f.hurt&&(f.waits+=dt)>CALL.wait&&!units.some(u=>u.bed&&u.patients[0]===w))release(w);
        if(f.hurt&&f.waits>.6&&!units.some(u=>u.patients.includes(w))){
          const u=units.find(u=>u.taken+u.patients.length<CALL.each&&!['in','back','unload'].includes(u.stage)&&distance(w,u.patients[0]??u.v??w)<32);
          if(u)u.patients.push(w);else if(units.filter(u=>u.stage!=='back'&&u.stage!=='unload').length<most)units.push({patients:[w],crew:[],bed:null,v:null,call:null,stage:'call',t:0,age:0,slow:0,tries:0,taken:0});
        }
      }
      for(const u of [...units])step(u,dt,player);
    },
    drain(){const out=events;events=[];return out;}
  };
}
