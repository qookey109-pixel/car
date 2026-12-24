// The three ways to play a district, as plain rules: 計時賽 (laps), 自由探索
// (find the charms) and 外送快跑 (three minutes of deliveries). No rendering.
import {distance,makeLapTracker} from '../sanchong/courses.js';
import {random} from '../sanchong/layout.js';

export const MODES=Object.freeze([
  {id:'race',name:'計時賽',blurb:'跑完圈數，刷新最佳單圈'},
  {id:'delivery',name:'外送快跑',blurb:'三分鐘接單送餐，連送加倍'},
  {id:'free',name:'自由探索',blurb:'慢慢逛，找齊 12 個平安符'}
]);
export const RANKS=[['S',17.5],['A',14.5],['B',11.5],['C',0]];
// Grade by average speed in m/s, so every route is judged alike.
export const rankFor=(metres,ms)=>RANKS.find(([,v])=>metres/(ms/1000)>=v)[0];

// best: gate times of the best lap so far, to show ahead or behind at each gate.
export function makeRace(circuit,laps,best=null){
  const tracker=makeLapTracker(circuit.gates),times=[];
  let splits=[];
  let started=0;
  return {
    tracker,laps,times,
    get target(){return circuit.gates[tracker.next];},
    get lap(){return Math.min(laps,times.length+1);},
    begin(ms){started=ms;},
    // Call each step; ms is time since the start. Returns what just happened.
    update(p,ms){
      const before=tracker.next;
      if(tracker.update(p)){
        const time=ms-started,passed=[...splits,time];started=ms;splits=[];times.push(time);
        return {type:'lap',time,splits:passed,done:times.length>=laps};
      }
      if(tracker.next===before)return null;
      splits.push(ms-started);
      const mark=best?.[splits.length-1];
      return {type:'gate',delta:Number.isFinite(mark)?ms-started-mark:null};
    },
    lapTime:ms=>ms-started,
    result(){
      const total=times.reduce((a,b)=>a+b,0),best=Math.min(...times);
      return {total,best,rank:rankFor(circuit.length*times.length,total)};
    }
  };
}

// Places along the streets, spread out, away from closed ends.
export function pickSpots(roads,count,seed,{gap=60,barriers=[],prefer=()=>1}={}){
  const rand=random(seed),spots=[];
  for(let space=gap;spots.length<count&&space>8;space*=.8)for(let n=0;n<400&&spots.length<count;n++){
    const r=roads[Math.floor(rand()*roads.length)],len=distance(r.a,r.b);
    if(len<6||rand()>prefer(r))continue;
    const t=.2+rand()*.6,p={x:r.a.x+(r.b.x-r.a.x)*t,z:r.a.z+(r.b.z-r.a.z)*t,road:r};
    if(spots.some(s=>distance(s,p)<space)||barriers.some(b=>distance(b,p)<9))continue;
    spots.push(p);
  }
  return spots;
}

export function makeHunt(charms,found){
  const have=new Set(found);
  return {
    charms,
    get left(){return charms.filter((_,i)=>!have.has(i));},
    get count(){return have.size;},
    get found(){return [...have].sort((a,b)=>a-b);},
    has:i=>have.has(i),
    nearest(p){let best=null;for(const c of this.left)if(!best||distance(c,p)<distance(best,p))best=c;return best;},
    update(p){
      for(let i=0;i<charms.length;i++)if(!have.has(i)&&distance(charms[i],p)<4.2){have.add(i);return {type:'charm',index:i,done:have.size===charms.length};}
      return null;
    }
  };
}

export const SHIFT_MS=180000;
const DISHES=['切仔麵','紅糟肉','鹽酥雞','豬血湯','肉圓','青草茶','蚵仔煎','滷肉飯'];
// behind(from,to) tells whether the way there starts with a U-turn; such places are
// picked only when nothing else fits.
export function makeDelivery(spots,seed,routeLength,behind=()=>false,{drop=[110,420]}={}){
  const rand=random(seed);
  let at=null,stage='pickup',target=null,deadline=0,budget=0,dish='',streak=0,money=0,orders=0,late=0,bonus=0;
  const choose=(from,min,max)=>{
    const near=spots.filter(s=>{const d=distance(s,from);return d>min&&d<max;}),far=near.length?near:spots.filter(s=>distance(s,from)>30);
    const ahead=far.filter(s=>!behind(from,s)),ok=ahead.length?ahead:far;
    return ok[Math.floor(rand()*ok.length)];
  };
  const next=(p,ms)=>{stage='pickup';target=choose(p,40,150);dish=DISHES[Math.floor(rand()*DISHES.length)];deadline=0;at=ms;};
  return {
    start(p){next(p,0);},
    get stage(){return stage;},get target(){return target;},get dish(){return dish;},get streak(){return streak;},
    get money(){return money;},get orders(){return orders;},get late(){return late;},
    left:ms=>Math.max(0,SHIFT_MS-ms),
    orderLeft:ms=>stage==='drop'?Math.max(0,deadline-ms):0,
    get budget(){return budget;},
    tip(n){bonus+=n;},
    // slow: the car has to pull up, not just blast through the ring.
    update(p,ms,speed){
      if(ms>=SHIFT_MS)return {type:'over'};
      if(stage==='drop'&&ms>deadline){streak=0;late++;const lost=dish;next(p,ms);return {type:'late',dish:lost};}
      if(distance(p,target)>5.5||speed>9)return null;
      if(stage==='pickup'){
        const from=target;target=choose(from,...drop);stage='drop';bonus=0;
        budget=9000+routeLength(from,target)/11.5*1000;deadline=ms+budget;
        return {type:'pickup',dish};
      }
      streak++;orders++;
      const spare=(deadline-ms)/budget,pay=Math.round((60+spare*60+bonus)*(1+Math.min(4,streak-1)*.25)/5)*5;
      money+=pay;const done=dish;next(p,ms);
      return {type:'paid',pay,dish:done,streak};
    },
    result:()=>({money,orders,late,rank:money>=1200?'S':money>=800?'A':money>=400?'B':'C'})
  };
}

// The best lap as a ghost: position and heading ten times a second, stored as small
// whole numbers.
export const GHOST_STEP=6,GHOST_KEY='sanlu-street-ghosts-v1';
export function makeRecorder(){
  let data=[],n=0;
  return {
    restart(){data=[];n=0;},
    add(p,yaw){if(n++%GHOST_STEP===0&&data.length<6000)data.push(Math.round(p.x*10),Math.round(p.z*10),Math.round(yaw*100));},
    get data(){return data;}
  };
}
// Where the ghost is a number of steps into its lap; null once it has finished.
export function ghostAt(data,steps){
  const f=steps/GHOST_STEP,i=Math.floor(f)*3,t=f-Math.floor(f);
  if(!data||i+5>=data.length)return null;
  const turn=Math.atan2(Math.sin((data[i+5]-data[i+2])/100),Math.cos((data[i+5]-data[i+2])/100));
  return {x:(data[i]+(data[i+3]-data[i])*t)/10,z:(data[i+1]+(data[i+4]-data[i+1])*t)/10,yaw:data[i+2]/100+turn*t};
}
export function readGhosts(storage){
  try{const v=JSON.parse(storage.getItem(GHOST_KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch{return {};}
}
export function saveGhost(storage,id,ghost){try{storage.setItem(GHOST_KEY,JSON.stringify({...readGhosts(storage),[id]:ghost}));return true;}catch{return false;}}

// Everything the player has done in the districts, apart from the lap records.
export const PROGRESS_KEY='sanlu-street-progress-v1';
export function readProgress(storage){
  try{const v=JSON.parse(storage.getItem(PROGRESS_KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch{return {};}
}
export function saveProgress(storage,patch){
  const next={...readProgress(storage),...patch};
  try{storage.setItem(PROGRESS_KEY,JSON.stringify(next));}catch{}
  return next;
}
