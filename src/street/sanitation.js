// The rubbish truck keeps its hours. It comes along playing its tune, stops every so far, and the
// neighbours come out of their doors with bags, hand them up and go back in. The recycling truck
// follows it. Plain numbers only.
import {distance} from '../sanchong/courses.js';
import {CLOCK,weekdayOf} from '../city/clock.js';
import {inSight} from './borrow.js';
import {arrived,beside,leave,park,person,step,turnTo} from './dispatch.js';

// Minutes of the day it sets out, how many corners it stops at, how far apart and how long.
export const ROUNDS=Object.freeze({at:[570,1020,1140,1260],stops:3,next:60,stay:24});
// Für Elise (Beethoven, long out of copyright), [semitones from middle C, beats], as the trucks play it.
export const TUNE=Object.freeze([[16,1],[15,1],[16,1],[15,1],[16,1],[11,1],[14,1],[12,1],[9,3],[null,1],[0,1],[4,1],[9,1],[11,3],[null,1],[4,1],[8,1],[11,1],[12,3],[null,1],[4,1],[16,1],[15,1],[16,1],[15,1],[16,1],[11,1],[14,1],[12,1],[9,3],[null,1],[0,1],[4,1],[9,1],[11,3],[null,1],[4,1],[12,1],[11,1],[9,4],[null,3]]);
const BEAT=.24,BAGS=[0xef9ab5,0xd9e4ea,0xef9ab5,0x8fb7d8];
const CALLS=['垃圾車來了！快點！','等一下！我還有一包！','廚餘倒這邊喔','紙類給後面那台','今天怎麼這麼準時','阿伯，幫我丟一下'];

export function makeSanitation({cars,lanes,sample,drivers,knocks,cast,layout,reach,rand,dispatch}){
  let now=null,idle=0,last=null,note=0,beat=0,events=[];const pick=l=>l[Math.floor(rand()*l.length)];
  // Did the clock pass one of the hours, or, where it stands still, has it been long enough?
  function due(dt){
    const m=CLOCK.minute;idle+=dt;
    // As in the real streets, no collection on Wednesdays and Sundays.
    if(m===null||[0,3].includes(weekdayOf(m)))return false;const t=(m%1440+1440)%1440,was=last;last=t;
    if(was===null)return false;
    return ROUNDS.at.some(h=>(was<h&&t>=h||t<was&&(h>was||h<=t))&&idle>20);
  }
  // A place to stop on the street ahead of v or of the player, metres further on.
  function onward(lane,s,far){
    for(let n=0;n<12;n++){if(lane.path.length-s-6>=far)return {lane,s:s+far};far-=Math.max(0,lane.path.length-s);const k=lane.next.find(q=>Math.abs(q.turn)<.5&&q.to.look!=='lane')??lane.next.find(q=>q.to.look!=='lane')??lane.next[0];if(!k)break;far-=k.path.length;lane=k.to;s=0;if(far<8)far=8;}
    return {lane,s:Math.max(4,lane.path.length-10)};
  }
  const callTo=stop=>{const R=dispatch.ways(sample(stop.lane.path,stop.s,{}),{limit:900,back:0});if(!R)return null;return {way:R.way,lane:stop.lane,s:stop.s,far:true};};
  const spare=(player,not)=>cars.filter(v=>v!==not&&(v.kind==='truck'||v.kind==='car')&&!v.knock&&!v.call&&!v.siren&&!v.open&&(!v.on||!inSight(v,player,reach))).sort((a,b)=>(b.kind==='truck')-(a.kind==='truck')||a.on-b.on||distance(b,player)-distance(a,player))[0];
  function start(player){
    // A street near the player with room to stand in, set out on from out of sight behind it.
    const near=[];for(const l of lanes){if(l.look==='lane'||l.look==='market'||l.path.length<30)continue;const p=sample(l.path,l.path.length*.4,{}),d=distance(p,player);if(d<75&&d>8)near.push({l,s:l.path.length*.4,d,p});}
    near.sort((a,b)=>a.d-b.d);const v=spare(player);if(!v)return false;
    for(const goal of near.slice(0,6)){
      const R=dispatch.ways(goal.p,{limit:420,back:0});if(!R)continue;const end=R.goals.has(goal.l)?goal.l:null;if(!end)continue;
      const spots=[];for(const [lane,D] of R.far)for(let s=5;s<lane.path.length-8;s+=10){const left=D-s;if(left<25||left>260)continue;const p=sample(lane.path,s,{});if(!inSight(p,player,reach))spots.push({lane,s,left});}
      spots.sort((a,b)=>Math.abs(a.left-110)-Math.abs(b.left-110));
      for(const c of spots.slice(0,10))if(drivers.send(v,'garbage',c.lane,c.s,{way:R.way,lane:end,s:R.goals.get(end),far:true})){now={v,call:v.call,stage:'drive',t:0,age:0,slow:0,stops:0,folk:[],tail:null,tailCall:null,done:new Set()};idle=0;note=0;beat=0;return true;}
    }
    return false;
  }
  // The recycling truck joins once the first has stopped.
  function follow(player){
    const t=spare(player,now.v);if(!t)return;const R=dispatch.ways(beside(now.v,0,0),{limit:260,back:14});if(!R)return;
    for(const [lane,D] of R.far)for(let s=5;s<lane.path.length-8;s+=10){const left=D-s;if(left<30||left>200)continue;if(inSight(sample(lane.path,s,{}),player,reach))continue;const goal=R.goal(lane);if(goal&&drivers.send(t,'recycle',lane,s,{way:R.way,lane:goal.lane,s:goal.s,far:true})){now.tail=t;now.tailCall=t.call;return;}}
  }
  // Out of the doors near where it stands.
  function gather(player){
    const v=now.v,doors=(layout.buildings??[]).filter(b=>Math.abs(b.x-v.x)<30&&Math.abs(b.z-v.z)<30&&!b.mark).map(b=>({x:b.x+Math.sin(b.yaw)*(b.d/2+.25),z:b.z+Math.cos(b.yaw)*(b.d/2+.25)})).filter(p=>{const d=distance(p,v);return d>4&&d<22;});
    doors.sort((a,b)=>distance(a,v)-distance(b,v));const n=Math.min(doors.length,3+Math.floor(rand()*4));
    for(let i=0;i<n;i++){
      const door=doors[Math.floor(i*doors.length/n)],w=cast.make(70000+now.stops*11+i,pick(['housewife','uncle','granny','office','parent','shopper','elder','college','ol','chief'])),hex=BAGS[Math.floor(rand()*BAGS.length)];
      const c=person(knocks,door,{...w.wears,gear:[...(w.wears.gear??[]).filter(([g])=>!['phone','umbrella','handbag','stroller','cane','board','books','briefcase','dog','trolley','bags'].includes(g)),['bags',hex,hex,i%2]]},{tall:w.tall,door,wait:i*1.3,stage:'come'});
      now.folk.push(c);
    }
  }
  const drop=c=>{if(!c.on)return;c.wears={...c.wears,gear:c.wears.gear.filter(([g])=>g!=='bags')};};
  function neighbours(dt){
    const {v}=now,standing=now.stage==='stand';
    for(let i=now.folk.length-1;i>=0;i--){
      const c=now.folk[i];if(!c.on){now.folk.splice(i,1);continue;}
      if((c.wait-=dt)>0){turnTo(c,v,dt);continue;}
      if(c.stage==='come'){
        const back=beside(v,v.length/2+.7+(i%3)*.55,v.width/2+.2-(i%2)*.7);
        if(!standing){c.moves={name:'look',t:now.age,len:3};continue;}
        if(step(knocks,c,back,dt,1.9)){c.stage='toss';c.t=0;if(rand()<.35)cast.tell(c,pick(CALLS));}
      }else if(c.stage==='toss'){c.t+=dt;turnTo(c,beside(v,v.length/2-.4,0),dt);c.moves={name:'hurl',t:c.t,len:1.4};if(c.t>.9)drop(c);if(c.t>1.6){c.stage='home';c.stuck=0;}}
      else if(step(knocks,c,c.door,dt,1.4)||(c.gone=(c.gone??0)+dt)>18){leave(knocks,c);now.folk.splice(i,1);}
    }
  }
  function sing(dt){
    if(!now||distance(now.v,now.player)>90)return;
    if((beat-=dt)>0)return;const [tone,len]=TUNE[note%TUNE.length];note++;beat+=len*BEAT;
    if(tone!==null)events.push({type:'drum',troupe:'garbage',n:tone,x:now.v.x,z:now.v.z});
  }
  function end(){if(!now)return;for(const c of now.folk)leave(knocks,c);for(const [v,call] of [[now.v,now.call],[now.tail,now.tailCall]])if(v&&call&&v.call===call){v.call=null;if(v.halt)Object.assign(v.halt,{stage:'out',t:0,stay:0});}now=null;}
  function run(dt,player){
    const u=now,v=u.v;u.t+=dt;u.age+=dt;u.player=player;
    if(u.age>200||v.call!==u.call||!v.on||distance(v,player)>reach*1.35&&u.age>8)return end();
    sing(dt);neighbours(dt);
    const t=u.tail;if(t&&(t.call!==u.tailCall||!t.on))u.tail=null;
    else if(t&&arrived(t))park(t);
    if(u.stage==='drive'){
      u.slow=v.v<.4&&!v.knock?u.slow+dt:0;
      if(arrived(v)||u.slow>8&&distance(v,player)<70&&!v.link){park(v);u.stage='stand';u.t=0;u.stops++;gather(player);if(!u.tail)follow(player);}
      else if(u.slow>25)end();
    }else if(u.stage==='stand'){
      if(!v.knock&&!v.halt)park(v);
      if(u.t>ROUNDS.stay&&!u.folk.some(c=>c.stage!=='home')||u.t>ROUNDS.stay+14){
        if(u.stops>=ROUNDS.stops)return end();
        // On to the next corner; the one behind moves up.
        const next=onward(v.lane,v.s,ROUNDS.next),call=callTo(next);if(!call)return end();
        v.call=u.call=call;if(!v.link)v.plan=drivers.choose(v.lane,v);if(v.halt)Object.assign(v.halt,{stage:'out',t:0,stay:0});
        if(u.tail){const spot={lane:next.lane,s:Math.max(4,next.s-13)},q=callTo(spot);if(q){u.tail.call=u.tailCall=q;if(!u.tail.link)u.tail.plan=drivers.choose(u.tail.lane,u.tail);if(u.tail.halt)Object.assign(u.tail.halt,{stage:'out',t:0,stay:0});}}
        u.stage='drive';u.t=u.slow=0;
      }
    }
  }
  return {
    get now(){return now;},props:[],start,
    clear(){end();events=[];idle=0;last=null;},
    step(dt,player){
      const go=due(dt);if(now)run(dt,player);else if(go)start(player);
    },
    drain(){const o=events.splice(0);return o;}
  };
}
