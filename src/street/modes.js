// The two ways to play a district, as plain rules: 計時賽 (laps) and 自由探索
// (every street open, nothing to do but drive). No rendering.
import {distance,makeLapTracker} from '../sanchong/courses.js';

export const MODES=Object.freeze([
  {id:'race',name:'計時賽',blurb:'跑完圈數，刷新最佳單圈'},
  {id:'free',name:'自由探索',blurb:'全部街道開放，慢慢逛'}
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
