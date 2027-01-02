// The police come when the 8+9 fight. Somebody rings, a patrol car sets out from the nearest real
// station by the ordinary lanes, two officers get out and walk over. Whoever sees them runs; some
// are caught, walked to the car and driven back to the station. Plain numbers only.
import {distance} from '../sanchong/courses.js';
import {inSight} from './borrow.js';
import {BASES,arrived,beside,headFor,leave,nearest,park,person,step,turnTo} from './dispatch.js';

const OFFICERS=[{skin:0xdca680,hair:'crop',hairHex:0x1d1816},{woman:true,skin:0xe6b48f,hair:'pony',hairHex:0x241c1a}].map(o=>({top:0x9fb6d8,sleeve:'short',bottom:0x1f2a44,shoe:0x15171a,hat:['cap',0x1f2a44,{badge:0xd8b24a}],gear:[['belt',0x15171a],['chest',0xd8b24a],['vest',0x27365a,0xd9dde0],['baton',0x22262a]],...o}));
const NOTES=['有沒有人受傷？','行照駕照借看一下','先拍照存證喔','這台叫拖吊車來'];
const RING=['喂，110嗎？廟口有人打架！','快報警！他們打起來了！','警察局嗎？這裡有人輸贏！'],HALT=['警察！通通不要動！','手上東西放下！','還跑！站住！'],FLEE=['條子來了，閃！','警察來了！快跑！'],CUFF=['上車，回所裡講','有話到派出所說','自己走，不用扶'],SORRY=['我只是路過啦…','大哥我錯了','可以先打給我阿嬤嗎','拖鞋掉了啦'];
// most: how far off they set out; ring: seconds into a quarrel before anybody calls; rest: between two calls.
export const POLICE=Object.freeze({ring:2,most:200,rest:45,drive:75});

export function makePolice({cars,walkers,lanes,sample,drivers,knocks,cast,reach,rand,dispatch}){
  let now=null,wait=0,seen=0,events=[];const pick=l=>l[Math.floor(rand()*l.length)];
  // A fight the police have not heard of yet.
  const trouble=()=>{for(const w of walkers){const s=w.play;if(s?.brawl&&!s.dead&&!s.called&&(s.brawl.phase==='words'||s.brawl.phase==='fight'))return s;}return null;};
  const release=()=>{if(!now)return;for(const c of [...now.crew,...now.held])leave(knocks,c);const {v}=now;if(v&&v.call&&v.call===now.call){v.call=null;v.siren=false;if(v.halt)Object.assign(v.halt,{stage:'out',t:0,stay:0});}if(now.scene?.brawl)now.scene.brawl.hold=false;now=null;wait=POLICE.rest;};
  function send(u,player){
    const at=u.scene.spot,spare=cars.filter(v=>v.kind==='car'&&!v.knock&&!v.call&&!v.siren&&!v.open&&(!v.on||!inSight(v,player,reach))).sort((a,b)=>a.on-b.on||distance(b,player)-distance(a,player))[0];
    if(!spare)return false;
    for(const base of nearest(BASES.police,at,3)){
      const D=dispatch.from(base,at,player,{most:POLICE.most,reach,back:9});if(!D||!D.goal)continue;
      for(const c of D.cands)if(drivers.send(spare,'police',c.lane,c.s,{way:D.way,lane:D.goal.lane,s:D.goal.s,far:true})){Object.assign(u,{v:spare,call:spare.call,base,stage:'drive',t:0,slow:0});spare.siren=true;return true;}
    }
    return false;
  }
  function out(u){
    const v=u.v;park(v);u.crew=OFFICERS.map((wears,i)=>person(knocks,beside(v,-.3,i?v.width/2+.6:-(v.width/2+.6)),wears,{tall:i?.96:1.03}));u.stage='go';u.t=0;
  }
  function raid(u){
    const s=u.scene,lead=u.crew[0];
    // At an accident there is nobody to chase: they look it over and write it down.
    if(s.accident){cast.tell(lead,pick(NOTES));u.stage='look';u.t=0;return;}cast.tell(lead,pick(HALT));
    const free=s.cast.filter(w=>w.on&&!w.fall&&w.mind).sort((a,b)=>distance(a,lead)-distance(b,lead));
    // Now and then they all get away.
    const n=rand()<.3?0:Math.min(free.length,rand()<.5?1:2),took=free.slice(0,n);
    s.brawl.raid(lead,took);if(free[n])cast.tell(free[n],pick(FLEE));
    u.held=took.map(w=>{w.on=false;w.away=140+rand()*80;return person(knocks,w,{...w.wears,gear:(w.wears.gear??[]).filter(([g])=>!['blade','bat','pole','lid','slipper','phone','umbrella','cup'].includes(g))},{tall:w.tall,yaw:w.yaw});});
    u.stage=u.held.length?'catch':'look';u.t=0;
  }
  // Walking with the hands behind.
  const cuffed=(c,t)=>{c.moves={name:'cuffed',t,len:3};};
  function run(u,dt,player){
    u.t+=dt;u.age+=dt;const {v,scene:s}=u;
    if(u.age>240)return release();
    if(u.stage==='call'){
      if(s.dead)return release();if(u.t<POLICE.ring)return;
      if(send(u,player)){events.push({type:'police',x:s.spot.x,z:s.spot.z});return;}
      u.t=0;if(++u.tries>4)release();return;
    }
    if(!v||v.call!==u.call||!v.on)return release();
    if(u.stage==='drive'){
      const d=distance(v,s.spot);if(d<90&&s.brawl)s.brawl.hold=true;u.slow=v.v<.4&&!v.knock?u.slow+dt:0;
      if(s.dead)return home(u);
      if(!v.link&&!v.knock&&(arrived(v)||u.slow>(d<18?.4:d<30?3:9))&&d<48){out(u);return;}
      if(u.t>POLICE.drive||u.slow>14&&!inSight(v,player,reach))release();
      return;
    }
    if(!v.knock&&!v.halt&&u.stage!=='back')park(v);
    if(u.stage==='go'){
      if(s.dead)return home(u);
      let close=false;u.crew.forEach((c,i)=>{const to={x:s.spot.x+(i?.9:-.9),z:s.spot.z+(i?.5:-.5)};step(knocks,c,to,dt,u.t<1?1.8:3);close||=distance(c,s.spot)<(s.spot.r??3)+4;});
      // Seen coming: or, where a wall is in the way, heard.
      if(close||u.t>14)raid(u);
    }else if(u.stage==='look'){
      for(const [i,c] of u.crew.entries()){c.moves={name:i?'look':'point',t:u.t,len:4};}
      if(u.t>(s.accident?9:5)){u.stage='walk';u.t=0;}
    }else if(u.stage==='catch'){
      let done=true;u.held.forEach((h,i)=>{const c=u.crew[i%u.crew.length],d=distance(c,h),to={x:h.x+(c.x-h.x)/(d||1)*.7,z:h.z+(c.z-h.z)/(d||1)*.7};cuffed(h,u.t);if(d>.95){done=false;step(knocks,c,to,dt,3.4);}else{c.moves={name:'tend',t:u.t,len:3};turnTo(c,h,dt);}});
      if(done&&u.t>1.4||u.t>9){cast.tell(u.held[0],pick(SORRY));cast.tell(u.crew[0],pick(CUFF));u.stage='walk';u.t=0;}
    }else if(u.stage==='walk'){
      // To the back doors; in they go one after the other.
      const doors=[beside(v,.6,v.width/2+.45),beside(v,.6,-(v.width/2+.45))];let left=0;
      u.held.forEach((h,i)=>{if(!h.on)return;left++;if(step(knocks,h,doors[i%2],dt,1.25)||u.t>25)leave(knocks,h);else cuffed(h,u.t+i);});
      u.crew.forEach((c,i)=>{if(!c.on)return;const h=u.held[i];if(h?.on){const d=distance(c,h);if(d>1)step(knocks,c,h,dt,1.5);return;}left++;if(step(knocks,c,doors[i%2],dt,1.6)||u.t>25)leave(knocks,c);});
      if(!left)home(u);
    }else if(u.stage==='back'){
      const d=distance(v,player);
      if(d>reach*1.3){v.on=false;return release();}
      if(arrived(v)||u.t>110&&!inSight(v,player,reach)){
        if(!inSight(v,player,reach)){v.on=false;return release();}
        park(v);u.stage='book';u.t=0;
        u.crew=OFFICERS.map((wears,i)=>person(knocks,beside(v,-.3,i?v.width/2+.6:-(v.width/2+.6)),wears,{tall:i?.96:1.03}));
        u.held=u.held.map((h,i)=>person(knocks,beside(v,.7,(i?-1:1)*(v.width/2+.5)),h.wears,{tall:h.tall}));
      }
    }else if(u.stage==='book'){
      // In at the station door.
      const dx=u.base.x-v.x,dz=u.base.z-v.z,d=Math.hypot(dx,dz)||1,door={x:v.x+dx/d*Math.min(d,11),z:v.z+dz/d*Math.min(d,11)};let left=0;
      u.held.forEach((h,i)=>{if(!h.on)return;left++;cuffed(h,u.t+i);if(step(knocks,h,door,dt,1.15))leave(knocks,h);});
      u.crew.forEach((c,i)=>{if(!c.on)return;left++;const h=u.held[i]?.on?u.held[i]:null;if(h){if(distance(c,h)>1)step(knocks,c,h,dt,1.35);}else if(step(knocks,c,door,dt,1.35))leave(knocks,c);});
      if(!left||u.t>20)release();
    }
  }
  // Everybody in, and back to the station.
  function home(u){
    const {v}=u;for(const c of [...u.crew])leave(knocks,c);u.crew=[];if(u.scene?.brawl)u.scene.brawl.hold=false;
    const call=headFor(dispatch,drivers,v,u.base);if(!call)return release();u.call=call;v.siren=false;u.stage='back';u.t=0;
  }
  return {
    // Called out to a wreck (daily.js): v is what was run into.
    accident(v){
      if(now||!BASES.police.length)return false;
      now={scene:{spot:{x:v.x,z:v.z,r:2},accident:true,dead:false,brawl:null,cast:[]},stage:'call',t:0,age:0,tries:0,slow:0,v:null,call:null,crew:[],held:[]};return true;
    },
    get now(){return now;},props:[],
    clear(){if(now)release();wait=0;events=[];},
    step(dt,player){
      if(now)return run(now,dt,player);
      if(wait>0){wait-=dt;return;}if((seen+=dt)<.5)return;seen=0;if(!BASES.police.length)return;
      const s=trouble();if(!s)return;s.called=true;
      now={scene:s,stage:'call',t:0,age:0,tries:0,slow:0,v:null,call:null,crew:[],held:[]};
      const who=walkers.filter(w=>w.on&&!w.play&&!w.fall&&!w.nimble&&distance(w,s.spot)<30).sort((a,b)=>distance(a,s.spot)-distance(b,s.spot))[0];if(who)cast.tell(who,pick(RING));
    },
    drain(){const o=events;events=[];return o;}
  };
}
