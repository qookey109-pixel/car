// At the bus stops people wait, more of them in the rush hours. A bus pulls in, some get off and
// walk away, those waiting get on, and it drives off. Where people wait and no bus is on its way,
// one is sent from out of sight. Plain numbers only.
import {distance} from '../sanchong/courses.js';
import {during} from '../city/clock.js';
import {inSight} from './borrow.js';
import {beside,leave,person,step,turnTo} from './dispatch.js';

// range: m from the player that stops come to life; most: stops at once; every: s between arrivals
// of one more to wait; patience: s somebody waits before a bus is sent.
export const STOPS=Object.freeze({range:85,most:3,every:9,patience:9,door:1.15});
const KINDS=['office','student','ol','granny','uncle','college','shopper','passer','teacher','housewife','elder','tourist','insurer','junior','parent'],POSE=['phone','look','folded','watch','nodding','phone'];
const CALLS=['車來了','零錢零錢…','這班好擠喔','下一站叫我','司機大哥早','嗶卡！'];

export function makeBusStops({cars,walkers,lanes,sample,drivers,knocks,cast,layout,reach,rand,dispatch,small=false}){
  const active=new Map(),found=new Map(),p_={};let scan=0,serial=0,time=0;const pick=l=>l[Math.floor(rand()*l.length)];
  // The lane that passes a stop with it on the right hand, and how far along.
  function laneOf(stop){
    if(found.has(stop))return found.get(stop);let best=null;
    for(const lane of lanes){
      const q=lane.path.points;if(!q.some(p=>Math.abs(p.x-stop.x)<40&&Math.abs(p.z-stop.z)<40))continue;
      for(let s=3;s<lane.path.length-3;s+=1.5){const p=sample(lane.path,s,p_),dx=stop.x-p.x,dz=stop.z-p.z,d=Math.hypot(dx,dz),side=-dx*p.fz+dz*p.fx,along=Math.abs(dx*p.fx+dz*p.fz);if(side>0&&along<1.2&&d<14&&(!best||d<best.d))best={d,lane,s};}
    }
    // Room to pull in before the corner.
    if(best)best={lane:best.lane,s:Math.max(Math.min(8,best.lane.path.length-4),Math.min(best.lane.path.length-16,best.s+2.5))};
    found.set(stop,best);return best;
  }
  function wear(n){const w=cast.make(80000+n,pick(KINDS));return w;}
  // Somebody to wait: they walk up along the pavement, or are there already where nobody looks.
  function arrive(o,standing){
    const i=o.waiting.length,{stop}=o,ux=Math.cos(stop.yaw),uz=-Math.sin(stop.yaw),ox=Math.sin(stop.yaw),oz=Math.cos(stop.yaw),u=(i%2?1:-1)*Math.ceil(i/2)*.7,at={x:stop.x+ux*u+ox*.75,z:stop.z+uz*u+oz*.75};
    const w=wear(serial++),from=standing?at:{x:at.x+ux*(i%2?9:-9),z:at.z+uz*(i%2?9:-9)};
    o.waiting.push(person(knocks,from,w.wears,{clear:true,tall:w.tall,at,look:{x:at.x+ox*4,z:at.z+oz*4},pose:POSE[serial%POSE.length],off:rand()*5}));
  }
  const busy=()=>during(420,540)||during(1020,1170)?small?5:8:small?2:4;
  function open(stop,spot,player){
    const o={stop,...spot,waiting:[],off:[],next:2+rand()*STOPS.every,age:0,bus:null,board:0,sent:0};spot.lane.stop=spot.s;active.set(stop,o);
    if(!inSight(stop,player,reach)){const n=1+Math.floor(rand()*(busy()-1));for(let i=0;i<n;i++)arrive(o,true);}
    return o;
  }
  function close(o){for(const c of [...o.waiting,...o.off])leave(knocks,c);if(o.bus?.halt)o.bus.halt.stay=0;o.lane.stop=undefined;active.delete(o.stop);}
  // The lane that leads on to this one, straight on where there is such a one.
  let before=null;
  const back=lane=>{if(!before){before=new Map();for(const l of lanes)for(const k of l.next){const old=before.get(k.to);if(!old||Math.abs(k.turn)<Math.abs(old.turn))before.set(k.to,k);}}return before.get(lane);};
  // One that is about turns this way.
  function redirect(o){
    const R=dispatch.ways(sample(o.lane.path,o.s,{}),{limit:450,back:0,only:o.lane});if(!R)return false;
    const v=cars.filter(v=>v.on&&v.kind==='bus'&&!v.knock&&!v.call&&!v.halt&&!v.route&&v.lane!==o.lane&&R.far.has(v.lane)).sort((a,b)=>R.far.get(a.lane)-R.far.get(b.lane))[0];
    if(!v)return false;v.route=o.route=R.way;if(!v.link&&R.way.has(v.lane))v.plan=R.way.get(v.lane);return true;
  }
  // A bus from up the road: out of sight where it can be, else far enough not to matter.
  function send(o,player){
    if(redirect(o))return true;
    const spare=cars.filter(v=>v.kind==='bus'&&!v.knock&&!v.call&&!v.halt&&(!v.on||!inSight(v,player,reach))).sort((a,b)=>a.on-b.on||distance(b,o.stop)-distance(a,o.stop))[0];if(!spare)return false;
    const route=new Map(),hidden=[],far=[];let lane=o.lane,to=o.s,gone=0;
    for(let n=0;n<8&&gone<190;n++){
      for(let s=to-14;s>4;s-=10){const d=gone+to-s;if(d<35||d>190)continue;const p=sample(lane.path,s,{});if(!inSight(p,player,reach))hidden.push({lane,s,d});else if(distance(p,player)>95)far.push({lane,s,d});}
      const k=back(lane);if(!k||route.has(k.from))break;route.set(k.from,k);gone+=to+k.path.length;lane=k.from;to=lane.path.length;
    }
    const model=pick(['bus','bus','bus','minibus']);
    for(const t of [...hidden.sort((a,b)=>a.d-b.d),...far.sort((a,b)=>b.d-a.d)])if(drivers.send(spare,model,t.lane,t.s,null)){
      spare.route=o.route=route;if(route.has(t.lane))spare.plan=route.get(t.lane);return true;
    }
    return false;
  }
  const coming=o=>cars.some(v=>v.on&&v.kind==='bus'&&!v.knock&&(v.lane===o.lane&&v.s<o.s+2||v.plan?.to===o.lane||v.link?.to===o.lane||v.route?.has(v.lane)&&v.route===o.route));
  function run(o,dt,player){
    o.age+=dt;const v=cars.find(v=>v.on&&v.kind==='bus'&&v.halt?.stage==='stand'&&v.lane===o.lane&&Math.abs(v.s-o.s)<5);
    if(v&&v!==o.bus){
      o.bus=v;o.board=.9;o.sent=0;const n=Math.floor(rand()*(small?3:4));
      // Down from the back door and away along the pavement.
      for(let i=0;i<n;i++){const w=wear(serial++),from=beside(v,.9,v.width/2+.35),dir=i%2?1:-1,ux=v.fx*dir,uz=v.fz*dir,out=beside(v,.9+(i%3)*.5,v.width/2+1.7);o.off.push(person(knocks,from,w.wears,{clear:true,tall:w.tall,wait:i*.9,via:out,to:{x:out.x+ux*16,z:out.z+uz*16}}));}
    }
    if(o.bus&&(!o.bus.halt||o.bus.lane!==o.lane)){if(o.bus.route===o.route)o.bus.route=null;o.bus=null;}
    const bus=o.bus?.halt?.stage==='stand'?o.bus:null;
    for(const c of o.waiting){
      if(!bus){if(step(knocks,c,c.at,dt,1.25)){turnTo(c,c.look,dt);c.moves={name:c.pose,t:time+c.off,len:4};}continue;}
      const door=beside(bus,-(bus.length/2-STOPS.door),bus.width/2+.3),first=c===o.waiting[0];
      if(step(knocks,c,first?door:beside(bus,-(bus.length/2-STOPS.door)+o.waiting.indexOf(c)*.55,bus.width/2+.75),dt,1.6)){turnTo(c,bus,dt);c.moves=first?{name:'pay',t:.9-o.board,len:1.3}:null;}
    }
    if(bus){
      const first=o.waiting[0];
      if(first){o.board-=dt;if(o.board<0&&distance(first,beside(bus,-(bus.length/2-STOPS.door),bus.width/2+.3))<.9||o.board<-5){o.waiting.shift();leave(knocks,first);o.board=.9;if(rand()<.3)cast.shout(bus,pick(CALLS));}bus.halt.stay=Math.max(bus.halt.stay,bus.halt.t+1.4);}
      else if(o.off.some(c=>c.wait>0))bus.halt.stay=Math.max(bus.halt.stay,bus.halt.t+1);
    }
    for(let i=o.off.length-1;i>=0;i--){
      const c=o.off[i];if((c.wait-=dt)>0){if(bus)Object.assign(c,beside(bus,.9,bus.width/2+.2));continue;}
      if(c.via){if(step(knocks,c,c.via,dt,1.3))c.via=null;}else if(step(knocks,c,c.to,dt,1.35)||(c.age=(c.age??0)+dt)>16){leave(knocks,c);o.off.splice(i,1);}
    }
    if(!bus){
      if((o.next-=dt)<0){o.next=STOPS.every*(.5+rand())*(busy()>4?.5:1);if(o.waiting.length<busy())arrive(o,false);}
      if(o.waiting.length&&!coming(o)){if((o.sent+=dt)>STOPS.patience){o.sent=send(o,player)?0:STOPS.patience-4;}}else if(o.sent>0)o.sent=Math.max(0,o.sent-dt);
    }
  }
  return {
    active,props:[],laneOf,
    clear(){for(const o of [...active.values()])close(o);scan=0;},
    step(dt,player){
      time+=dt;
      if((scan-=dt)<0){
        scan=1;
        for(const o of [...active.values()])if(distance(o.stop,player)>STOPS.range+30)close(o);
        if(active.size<(small?2:STOPS.most))for(const stop of (layout.stops??[]).filter(s=>!active.has(s)&&distance(s,player)<STOPS.range).sort((a,b)=>distance(a,player)-distance(b,player))){
          const spot=laneOf(stop);if(!spot||spot.lane.stop!==undefined||[...active.values()].some(o=>distance(o.stop,stop)<40))continue;open(stop,spot,player);if(active.size>=(small?2:STOPS.most))break;
        }
      }
      for(const o of active.values())run(o,dt,player);
    },
    drain:()=>[]
  };
}
