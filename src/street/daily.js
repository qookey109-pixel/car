// The rest of the day's round, by the clock: shop fronts where people queue for breakfast and for a
// lunch box, the school gate in the morning and at home time, the street sweeper at dawn, shutters
// coming down at night, a police check after dark, and the tow truck for a car left where it must
// not be or one that has been run into. Plain numbers only.
import {distance} from '../sanchong/courses.js';
import {CLOCK,during,onWorkdays} from '../city/clock.js';
import {kindOf} from '../city/shops.js';
import {inSight,makeBorrow} from './borrow.js';
import {arrived,beside,leave,park,person,step,turnTo} from './dispatch.js';

// When each goes on, as [from, to] in minutes of the day.
export const DAILY=Object.freeze({
  breakfast:[330,630],lunch:[690,810],sweep:[300,420],schoolIn:[420,480],schoolOut:[960,1040],
  check:[1380,90],shut:[1380,300],towing:[780,1020],
});
const now_=([a,b])=>during(a,b);
const ORDER={breakfast:['蛋餅一份！','大冰奶帶走','燒餅夾蛋','老闆，飯糰不要辣','好了喔，趁熱吃'],lunch:['排骨便當兩個','雞腿飯，飯少一點','今天的滷蛋呢','內用還外帶？','下一位！']};
const HELLO=['同學，走路不要看手機','快快快，要遲到了','停一下喔，讓小朋友過','阿嬤在這裡！','今天有沒有乖？','回家寫功課喔','安全帽戴好'];
const CHECK=['大哥，吹一下','證件借看一下','好，慢走','安全帽扣好喔','喝酒不要騎車'];
const OWNER=['欸！我的車！','我才停一下下！','可以不要拖嗎？','罰單我收下了啦…'];
const EAT=['breakfast','food'];

export function makeDaily({cars,walkers,lanes,sample,drivers,knocks,cast,layout,reach,rand,small=false,stepAside,dispatch,police,arcade=()=>0}){
  const pick=l=>l[Math.floor(rand()*l.length)],props=[],lines=new Map(),shutters=new Map(),folk=makeBorrow({walkers,knocks,cast,stepAside});
  let time=0,serial=0,scan=0,school=null,sweep=[],check=null,tow=null,towWait=40,crashWait=5;
  const look=(kinds,seat)=>cast.make(90000+serial++,seat??pick(kinds));
  const make=(p,kinds,more={},bag=false)=>{const w=look(kinds),gear=(w.wears.gear??[]).filter(([g])=>!['stroller','trolley','dog','cane','umbrella'].includes(g));return person(knocks,p,{...w.wears,gear:bag?[...gear,['bags',0xf4f1ea,0xf4f1ea,0]]:gear},{tall:w.tall,clear:true,...more});};
  const drop=c=>leave(knocks,c);
  // The middle of a shop's front, and which way is out and along.
  const front=(b,out)=>{const ox=Math.sin(b.yaw),oz=Math.cos(b.yaw),d=b.d/2+out;return {x:b.x+ox*d,z:b.z+oz*d,ox,oz,ux:oz,uz:-ox};};
  const shopsNear=(player,r)=>(layout.buildings??[]).filter(b=>b.sign>=0&&!b.shutter&&Math.abs(b.x-player.x)<r&&Math.abs(b.z-player.z)<r&&distance(b,player)<r);

  // ---- Queues.
  function queues(dt,player){
    const meal=now_(DAILY.breakfast)?'breakfast':now_(DAILY.lunch)?'lunch':null;
    for(const [b,q] of lines)if(q.meal!==meal||distance(b,player)>110){for(const c of q.line)drop(c);for(const c of q.off)drop(c);lines.delete(b);}
    if(meal&&scan===0&&lines.size<(small?1:2))for(const b of shopsNear(player,70).filter(b=>EAT.includes(kindOf(b.sign))&&!lines.has(b)).sort((a,b_)=>distance(a,player)-distance(b_,player))){
      if([...lines.keys()].some(o=>distance(o,b)<25))continue;const q={meal,at:front(b,.55),line:[],off:[],next:0,serve:0};lines.set(b,q);
      if(!inSight(b,player,reach))for(let i=0,n=2+Math.floor(rand()*3);i<n;i++)join(q,true);break;
    }
    for(const q of lines.values()){
      const {at}=q,spot=i=>({x:at.x+at.ux*i*.75,z:at.z+at.uz*i*.75});
      if((q.next-=dt)<0){q.next=3+rand()*5;if(q.line.length<(small?4:6))join(q,false);}
      q.line.forEach((c,i)=>{if(step(knocks,c,spot(i),dt,1.3)){turnTo(c,i?spot(i-1):{x:c.x-at.ox,z:c.z-at.oz},dt);c.moves={name:i?['phone','look','folded','watch'][c.n%4]:'pay',t:i?time+c.n:q.serve,len:3};}});
      const first=q.line[0];
      if(first&&distance(first,at)<.4){if((q.serve+=dt)>4){q.serve=0;q.line.shift();first.wears={...first.wears,gear:[...first.wears.gear,['bags',0xf4f1ea,0xf4f1ea,0]]};first.to={x:at.x+at.ox*1.2-at.ux*14,z:at.z+at.oz*1.2-at.uz*14};first.age=0;q.off.push(first);if(rand()<.4)cast.tell(first,pick(ORDER[q.meal]));}}
      walkOff(q.off,dt);
    }
    function join(q,there){const i=q.line.length,{at}=q,p={x:at.x+at.ux*(there?i*.75:i*.75+7),z:at.z+at.uz*(there?i*.75:i*.75+7)};const c=make(p,['office','student','ol','uncle','granny','housewife','worker','college','mover','teacher'],{n:serial});q.line.push(c);}
  }
  function walkOff(list,dt,most=14){for(let i=list.length-1;i>=0;i--){const c=list[i];if((c.wait=(c.wait??0)-dt)>0)continue;if(step(knocks,c,c.to,dt,c.speed??1.3)||(c.age=(c.age??0)+dt)>most){drop(c);list.splice(i,1);}}}

  // ---- The school gate, on working days.
  function endSchool(){if(!school)return;for(const c of [...school.kids,...school.grown])drop(c);school=null;}
  function gate(dt,player){
    const part=onWorkdays()?now_(DAILY.schoolIn)?'in':now_(DAILY.schoolOut)?'out':null:null;
    if(school&&(school.part!==part||distance(school.l,player)>120))endSchool();
    if(!school){
      if(!part||scan!==0)return;const l=(layout.landmarks??[]).filter(l=>l.kind==='school'&&l.stop&&distance(l.stop,player)<85).sort((a,b)=>distance(a.stop,player)-distance(b.stop,player))[0];if(!l)return;
      const dx=l.stop.x-l.x,dz=l.stop.z-l.z,d=Math.hypot(dx,dz)||1,ox=dx/d,oz=dz/d;
      school={l,part,ox,oz,ux:-oz,uz:ox,gate:{x:l.x+ox*.9,z:l.z+oz*.9},over:{x:l.stop.x+ox*5.5,z:l.stop.z+oz*5.5},kids:[],grown:[],next:1,phase:0,hold:0};
      const s=school;s.guard=make({x:l.stop.x-s.ox*2.6+s.ux*1.6,z:l.stop.z-s.oz*2.6+s.uz*1.6},[],{},false);const w=look([],'guide');s.guard.wears=w.wears;s.guard.clear=false;s.grown.push(s.guard);
      if(part==='out')for(let i=0;i<(small?3:6);i++){const c=make({x:s.gate.x+ox*.8+s.ux*(i-2.5)*1.3,z:s.gate.z+oz*.8+s.uz*(i-2.5)*1.3},['parent','granny','uncle','housewife','office','ol'],{n:i});s.grown.push(c);}
    }
    const s=school,side={x:s.l.stop.x+s.ux*1.6-s.ox*2.6,z:s.l.stop.z+s.uz*1.6-s.oz*2.6},middle={x:s.l.stop.x+s.ux*1.6,z:s.l.stop.z+s.uz*1.6};
    // The volunteer steps out with the flag while children are over the road, and back to let traffic go.
    s.phase=(s.phase+dt)%26;const over=s.phase<14,g=s.guard;
    if(step(knocks,g,over?middle:side,dt,1.6)){turnTo(g,{x:g.x+s.ux,z:g.z+s.uz},dt);g.moves={name:'direct',t:time,len:3};}
    if(over&&g.said!==true){g.said=true;if(rand()<.5)cast.tell(g,pick(HELLO.slice(0,3)));}else if(!over)g.said=false;
    if((s.next-=dt)<0&&s.kids.length<(small?5:10)){
      s.next=1.1+rand()*1.5;const across=(rand()-.5)*1.6,home=s.part==='out',from=home?s.gate:{x:s.over.x+s.ux*across,z:s.over.z+s.uz*across};
      const c=make(from,['student','junior','pupil'],{pace:1.4,n:serial},false),way=[{x:s.l.stop.x+s.ux*across,z:s.l.stop.z+s.uz*across}];
      if(home){const grown=pick(s.grown.slice(1));c.way=grown?[{x:grown.x-s.ox*.5,z:grown.z-s.oz*.5},{x:grown.x+s.ux*(across<0?-14:14),z:grown.z+s.uz*(across<0?-14:14)}]:[...way,s.over];}
      else c.way=[{x:s.over.x+s.ux*across*.5-s.ox*.4,z:s.over.z+s.uz*across*.5-s.oz*.4},{x:s.l.stop.x+s.ux*across-s.ox*3.2,z:s.l.stop.z+s.uz*across-s.oz*3.2},s.gate];
      s.kids.push(c);
    }
    for(let i=s.kids.length-1;i>=0;i--){
      const c=s.kids[i],to=c.way[0];if(!to){drop(c);s.kids.splice(i,1);continue;}
      // Nobody steps into the road before the volunteer is out there.
      if(s.part==='in'&&c.way.length===2&&!over&&distance(c,{x:s.l.stop.x,z:s.l.stop.z})>2.4){c.moves={name:'look',t:time+c.n,len:3};continue;}
      c.age=(c.age??0)+dt;if(step(knocks,c,to,dt,c.pace)||c.age>40)c.way.shift();
    }
    for(const c of s.grown.slice(1))if(step(knocks,c,c,dt)){turnTo(c,s.gate,dt);c.moves={name:['phone','look','watch','folded'][c.n%4],t:time+c.n,len:4};}
  }

  // ---- The sweeper, before the town is up.
  function broom(dt,player){
    const on=now_(DAILY.sweep);
    for(let i=sweep.length-1;i>=0;i--){const c=sweep[i];if(!on||distance(c,player)>90){drop(c);sweep.splice(i,1);continue;}c.t+=dt;const s=c.t%7;if(s<5)c.moves={name:'sweep',t:c.t,len:4};else step(knocks,c,{x:c.x+c.ux,z:c.z+c.uz},dt,.8);}
    if(on&&scan===0&&sweep.length<(small?1:2)){const b=shopsNear(player,55).find(b=>!sweep.some(c=>distance(c,b)<25)&&distance(b,player)>12);if(b){const at=front(b,1.1),c=make(at,[],{t:rand()*5,ux:at.ux,uz:at.uz});c.wears=look([],'cleaner').wears;sweep.push(c);}}
  }

  // ---- Shutters down for the night, one shop after another.
  function shut(dt,player){
    const on=now_(DAILY.shut);
    for(const [b,s] of shutters)if(!on||distance(b,player)>100){const i=props.indexOf(s.prop);if(i>=0)props.splice(i,1);if(s.keeper)drop(s.keeper);shutters.delete(b);}
    if(on&&scan===0){
      const open=shopsNear(player,60).filter(b=>!shutters.has(b)&&!EAT.slice(0,1).includes(kindOf(b.sign))&&kindOf(b.sign)!=='conv').sort((a,b_)=>distance(a,player)-distance(b_,player));
      for(const b of open.slice(0,shutters.size<4?3:1)){
        if(shutters.size>=(small?5:10))break;const at=front(b,-arcade(b)+.09),prop={on:true,x:at.x,z:at.z,y:0,yaw:b.yaw+Math.PI,tilt:0,wears:{prop:'shutter',with:[Math.min(4.6,b.w-.35)]}},s={prop,t:1,keeper:null};
        // In sight it is pulled down by whoever keeps the shop.
        if(inSight(b,player,reach)&&![...shutters.values()].some(o=>o.keeper)){s.t=0;prop.y=2.5;const p=front(b,-arcade(b)+.5);s.keeper=make(p,['vendor','uncle','housewife','boss']);s.keeper.yaw=b.yaw;}
        shutters.set(b,s);props.push(prop);
      }
    }
    for(const s of shutters.values()){if(s.t>=1)continue;s.t+=dt/3;s.prop.y=2.5*Math.max(0,1-s.t);if(s.keeper)s.keeper.moves={name:'shove',t:time,len:3};if(s.t>=1&&s.keeper){drop(s.keeper);s.keeper=null;}}
  }

  // ---- The police check after dark: by the kerb, a car and two officers, and now and then a scooter is waved in.
  function endCheck(){if(!check)return;for(const c of check.officers)drop(c);const {v}=check;if(v&&v.call===check.call){v.call=null;v.siren=false;v.halt=null;v.on=false;}check=null;}
  function checkpoint(dt,player){
    const on=now_(DAILY.check);
    if(check&&(!on||distance(check.v,player)>130||check.v.call!==check.call))endCheck();
    if(!check){
      if(!on||scan!==0)return;const v=spare(player,'car');if(!v)return;
      // A stretch of kerb out of sight: a main road first, a street failing that.
      const spots=[];for(const l of lanes){if(l.path.length<30||l.look!=='main'&&l.look!=='street')continue;for(const s of [l.path.length*.5,l.path.length*.25,l.path.length*.75]){const q=sample(l.path,s,{}),d=distance(q,player);if(d<130&&!inSight(q,player,reach))spots.push({l,s,rank:(l.look==='main'?0:1000)+d});}}
      spots.sort((a,b)=>a.rank-b.rank);
      let lane=null,s=0,call=null;for(const o of spots.slice(0,8)){const c={way:new Map(),lane:o.l,s:o.s,far:true};if(drivers.send(v,'police',o.l,o.s,c)){lane=o.l;s=o.s;call=c;break;}}
      if(!lane)return;
      kerb(v,lane,s);v.siren=true;park(v);check={v,call:v.call,lane,s,officers:[],seen:new WeakSet(),held:null};
      for(const i of [0,1]){const c=make({x:v.x+v.fx*(i?7:4),z:v.z+v.fz*(i?7:4)},[],{n:i});c.wears={...look([],'guard').wears};check.officers.push(c);}
    }
    const {v,lane,s}=check,[a,b]=check.officers;
    a.moves={name:'direct',t:time,len:3};turnTo(a,{x:a.x-v.fx*5,z:a.z-v.fz*5},dt);b.moves={name:check.held?'point':'look',t:time,len:4};
    if(check.held){const h=check.held;if(h.halt?.stage==='stand'&&!h.said){h.said=true;cast.tell(b,pick(CHECK));}if(!h.halt||!h.on){h.said=false;check.held=null;}return;}
    for(const o of cars){if(!o.on||o.knock||o.call||o.halt||o.link||o.lane!==lane||o.kind!=='scooter'||check.seen.has(o)||o.s<s-22||o.s>s-12)continue;check.seen.add(o);if(rand()<.55){o.halt={stage:'in',t:0,stay:3.5};check.held=o;cast.tell(a,'前面靠邊');break;}}
  }

  const spare=(player,kind)=>cars.filter(v=>v.kind===kind&&!v.knock&&!v.call&&!v.siren&&!v.towed&&!v.halt&&(!v.on||!inSight(v,player,reach))).sort((a,b)=>a.on-b.on||distance(b,player)-distance(a,player))[0];
  // Set against the kerb.
  function kerb(v,lane,s){const p=sample(lane.path,s,{}),off=lane.road.half*(lane.look==='main'?.56:.5)-v.width/2-.05;v.lat=v.goal=off;v.x=p.x-p.fz*off;v.z=p.z+p.fx*off;v.fx=p.fx;v.fz=p.fz;}

  // ---- The tow truck.
  function endTow(){
    if(!tow)return;const {v,truck,crew}=tow;for(const c of crew)drop(c);if(tow.owner)drop(tow.owner);
    if(truck&&truck.call===tow.truckCall){truck.call=null;if(truck.halt)Object.assign(truck.halt,{stage:'out',t:0,stay:0});}
    if(v){v.towed=v.carried=false;v.lift=0;v.on=false;if(v.call===tow.call)v.call=null;}tow=null;towWait=140+rand()*90;
  }
  function wreck(player){
    return cars.find(v=>v.on&&v.kind==='car'&&!v.call&&!v.towed&&v.knock?.stage==='wait'&&v.knock.t>.6&&distance(v,player)<60);
  }
  function parked(player){
    const v=spare(player,'car');if(!v)return;
    for(let n=0;n<30;n++){const l=lanes[Math.floor(rand()*lanes.length)];if(l.look==='lane'||l.look==='market'||l.path.length<40)continue;const s=l.path.length*(.35+rand()*.3),p=sample(l.path,s,{}),d=distance(p,player);if(d>110||d<30||inSight(p,player,reach))continue;
      if(!drivers.send(v,'sedan',l,s,{way:new Map(),lane:l,s,far:true}))continue;kerb(v,l,s);v.towed=true;tow={v,call:v.call,truck:null,crew:[],stage:'wait',t:0,age:0,slow:0,parked:true};return;}
  }
  function fetch(player){
    const {v}=tow,truck=spare(player,'truck')??spare(player,'car');if(!truck)return false;
    // On the same lane, short of it.
    const goal=Math.max(4,v.s-(v.length+6.6)/2-.9),R=dispatch.ways(sample(v.lane.path,goal,{}),{limit:420,back:0,only:v.lane});if(!R)return false;R.goals.set(v.lane,goal);
    const spots=[];for(const [lane,D] of R.far){const at=D-R.far.get(v.lane)+goal;for(let s=4;s<lane.path.length-6;s+=12){const left=lane===v.lane?goal-s:at-s;if(left<30||left>220||inSight(sample(lane.path,s,{}),player,reach))continue;spots.push({lane,s,left});}}
    spots.sort((a,b)=>Math.abs(a.left-90)-Math.abs(b.left-90));
    for(const c of spots.slice(0,10)){const call={way:R.way,lane:v.lane,s:goal,far:true};if(drivers.send(truck,'tow',c.lane,c.s,call)){Object.assign(tow,{truck,truckCall:truck.call,stage:'drive',t:0,slow:0});return true;}}
    return false;
  }
  function towing(dt,player){
    if(!tow){
      // Run into: the police first, then the truck.
      if((crashWait-=dt)<0){const v=wreck(player);if(v){crashWait=75;v.knock=null;v.struck=false;v.towed=true;tow={v,call:v.call,truck:null,crew:[],stage:'police',t:0,age:0,slow:0,parked:false};police?.accident(v);return;}}
      if((towWait-=dt)<0){towWait=15;if(now_(DAILY.towing))parked(player);}
      return;
    }
    const u=tow,{v}=u;u.t+=dt;u.age+=dt;
    if(!v.on||u.age>170||distance(v,player)>reach*1.35&&u.age>4)return endTow();
    if(u.stage==='police'){if(u.t>3&&(!police?.now||police.now.stage==='look'||police.now.stage==='walk'||u.t>45)){u.stage='wait';u.t=0;}return;}
    if(u.stage==='wait'){if(u.t>1){if(fetch(player))return;u.t=-3;u.tries=(u.tries??0)+1;if(u.tries>4)endTow();}return;}
    const truck=u.truck;if(truck.call!==u.truckCall||!truck.on)return endTow();
    if(u.stage==='drive'){
      u.slow=truck.v<.4&&!truck.knock?u.slow+dt:0;
      if(!truck.link&&!truck.knock&&(arrived(truck)||u.slow>3&&distance(truck,v)<16)){
        park(truck);u.stage='hook';u.t=0;
        u.crew=[make(beside(truck,-1,truck.width/2+.6),[])];u.crew[0].wears=look([],'mechanic').wears;cast.tell(u.crew[0],'這台紅線，拖走喔');
        if(u.parked)u.owner=make({x:v.x-v.fz*5+v.fx*2,z:v.z+v.fx*5+v.fz*2},['office','uncle','ol','college','housewife']);
      }else if(u.slow>30)endTow();
      return;
    }
    if(!truck.knock&&!truck.halt&&u.stage!=='away')park(truck);
    const o=u.owner;
    if(o){if(step(knocks,o,{x:v.x-v.fz*1.6,z:v.z+v.fx*1.6},dt,2.6)){turnTo(o,u.crew[0]??v,dt);o.moves={name:u.stage==='away'?'headshake':'scold',t:time,len:3};}if(!o.said&&u.stage==='hook'&&u.t>1.5){o.said=true;cast.tell(o,pick(OWNER));}}
    if(u.stage==='hook'){
      const c=u.crew[0];if(step(knocks,c,beside(v,.3,v.width/2+.55),dt,1.8)){turnTo(c,v,dt);c.moves={name:'fix',t:time,len:3};}
      if(u.t>6){u.stage='lift';u.t=0;v.carried=true;u.from={x:v.x,z:v.z,fx:v.fx,fz:v.fz};}
    }else if(u.stage==='lift'){
      // Winched up onto the truck's back.
      const k=Math.min(1,u.t/3),e=k*k*(3-2*k),to=beside(truck,.9,0);v.x=u.from.x+(to.x-u.from.x)*e;v.z=u.from.z+(to.z-u.from.z)*e;const fx=u.from.fx+(truck.fx-u.from.fx)*e,fz=u.from.fz+(truck.fz-u.from.fz)*e,l=Math.hypot(fx,fz)||1;v.fx=fx/l;v.fz=fz/l;v.lift=1.15*Math.min(1,k*2);
      if(k>=1){u.stage='board';u.t=0;}
    }else if(u.stage==='board'||u.stage==='away'){
      const to=beside(truck,.9,0);Object.assign(v,{x:to.x,z:to.z,fx:truck.fx,fz:truck.fz,lift:1.15});
      if(u.stage==='board'){const c=u.crew[0];if(!c||step(knocks,c,beside(truck,-truck.length/2+1,truck.width/2+.3),dt,2)||u.t>8){if(c)drop(c);u.crew=[];truck.call=null;u.truckCall=null;if(truck.halt)Object.assign(truck.halt,{stage:'out',t:0,stay:0});u.stage='away';u.t=0;}}
      else if(u.t>6&&!inSight(truck,player,reach)){truck.on=false;endTow();}
      else if(u.t>60)endTow();
    }
  }
  return {
    props,people:folk,lines,shutters,get school(){return school;},get sweep(){return sweep;},get check(){return check;},get tow(){return tow;},
    clear(){for(const q of lines.values())for(const c of [...q.line,...q.off])drop(c);lines.clear();endSchool();for(const c of sweep)drop(c);sweep=[];for(const s of shutters.values())if(s.keeper)drop(s.keeper);shutters.clear();props.length=0;endCheck();endTow();towWait=40;crashWait=5;scan=0;},
    step(dt,player){
      time+=dt;scan=(scan+dt)>1?0:scan+dt;
      if(CLOCK.minute!==null){queues(dt,player);gate(dt,player);broom(dt,player);shut(dt,player);checkpoint(dt,player);}
      towing(dt,player);
    },
    drain:()=>[]
  };
}
