// Whoever is sent for sets out from somewhere: the ambulance from the hospital, the police from
// their station. Here are those places, the way there and back by the ordinary lanes, and the few
// things the people who get out of a vehicle share. Plain numbers only, so it runs under node.
import {distance,distanceToSegment} from '../sanchong/courses.js';
import {facing,inSight} from './borrow.js';

// Filled from the map once the town stands (cityLife.js); empty, and vehicles come from out of sight.
export const BASES={hospital:[],police:[]};
export const nearest=(list,p,n=1)=>[...list].sort((a,b)=>distance(a,p)-distance(b,p)).slice(0,n);

const near=(line,p)=>{let d=1e9;for(let i=1;i<line.length;i++)d=Math.min(d,distanceToSegment(p,line[i-1],line[i]));return d;};
// A small heap of [how far, lane], nearest first.
function heap(){
  const a=[];
  return {get size(){return a.length;},
    push(d,v){let i=a.push([d,v])-1;while(i){const j=i-1>>1;if(a[j][0]<=a[i][0])break;[a[i],a[j]]=[a[j],a[i]];i=j;}},
    pop(){const top=a[0],last=a.pop();if(a.length){a[0]=last;for(let i=0;;){const l=i*2+1,r=l+1;let m=i;if(l<a.length&&a[l][0]<a[m][0])m=l;if(r<a.length&&a[r][0]<a[m][0])m=r;if(m===i)break;[a[i],a[m]]=[a[m],a[i]];i=m;}}return top;}
  };
}

export function makeDispatch(lanes,sample){
  let before=null;const p_={};
  const arc=(lane,p)=>{let s=0,best=1e9;for(let u=0;u<=lane.path.length;u+=2){const d=distance(sample(lane.path,u,p_),p);if(d<best){best=d;s=u;}}return s;};
  // Every lane from which p can be driven to, no further than limit: far.get(lane) is the road
  // still to go from its start, way.get(lane) the turn to take at its end. back: stop so far short.
  function ways(p,{limit=1600,back=6,only=null}={}){
    if(!before){before=new Map(lanes.map(l=>[l,[]]));for(const l of lanes)for(const k of l.next)before.get(k.to).push(k);}
    const found=only?[{l:only,d:0}]:lanes.map(l=>({l,d:near(l.path.points,p)})).filter(o=>o.d<45&&o.l.path.length>8).sort((a,b)=>a.d-b.d);
    if(!found.length)return null;
    const goals=new Map(),way=new Map(),far=new Map(),open=heap();
    for(const {l,d} of found){if(goals.size>1||d>found[0].d+7)break;const s=Math.max(Math.min(4,l.path.length*.5),Math.min(l.path.length-2,arc(l,p)-back));goals.set(l,s);far.set(l,s);open.push(s,l);}
    while(open.size){
      const [D,lane]=open.pop();if(D>far.get(lane))continue;if(D>limit)break;
      for(const k of before.get(lane)){if(goals.has(k.from))continue;const e=D+k.path.length+k.from.path.length;if(e<(far.get(k.from)??1e9)){far.set(k.from,e);way.set(k.from,k);open.push(e,k.from);}}
    }
    // Where the way from a lane ends up.
    const goal=lane=>{for(let n=0;n<4000&&lane&&!goals.has(lane);n++)lane=way.get(lane)?.to;return lane&&{lane,s:goals.get(lane)};};
    return {way,far,goals,goal};
  }
  // Where to set out from, coming from base to p: on the base's own street if that is no further
  // than most metres off, else out of sight on the road that leads from it. Furthest first.
  function from(base,p,player,{most=240,reach=140,limit=3600,back=6}={}){
    const R=ways(p,{limit,back});if(!R)return null;
    let start=null;for(const l of lanes){if(!R.far.has(l)||l.path.length<8||near(l.path.points,base)>55)continue;const s=arc(l,base),left=R.far.get(l)-s,off=distance(sample(l.path,s,p_),base);if(left>20&&(!start||left+off*3<start.cost))start={lane:l,s,left,cost:left+off*3};}
    if(!start)return null;
    const out=[];let lane=start.lane;
    for(let n=0;n<4000&&lane;n++){
      const D=R.far.get(lane),first=n===0;if(D-lane.path.length<=most)for(let s=first?Math.min(start.s,lane.path.length-3):3;s<lane.path.length-3;s+=8){
        const left=D-s;if(left>most||left<25)continue;const q=sample(lane.path,s,{});
        if(inSight(q,player,reach)&&!(first&&start.left<=most&&Math.abs(s-start.s)<9))continue;
        out.push({lane,s,left});
      }
      if(R.goals.has(lane))break;lane=R.way.get(lane)?.to;
    }
    if(!out.length)return null;
    out.sort((a,b)=>b.left-a.left);
    return {cands:out.slice(0,12),way:R.way,goal:R.goal(out[0].lane),total:start.left,base};
  }
  return {ways,from};
}

// Send v home along the lanes, from wherever it stands. Returns the call, or null if no way leads there.
export function headFor(dispatch,drivers,v,base){
  const R=dispatch.ways(base,{limit:6000,back:0});if(!R||!R.far.has(v.lane))return null;
  const goal=R.goal(v.lane);if(!goal)return null;
  v.call={way:R.way,lane:goal.lane,s:goal.s,far:true};
  if(!v.link)v.plan=drivers.choose(v.lane,v);
  if(v.halt)Object.assign(v.halt,{stage:'out',t:0,stay:0});
  return v.call;
}
export const arrived=v=>v.call&&!v.link&&v.lane===v.call.lane&&v.v<.4&&Math.abs(v.s-v.call.s)<9;
export const park=v=>{v.halt={stage:'stand',t:0,stay:1e9};};

// ---- People who get out of a vehicle or off the pavement for something. They are drawn with the
// riders, jump clear of cars and are nobody's to knock about.
export function person(knocks,p,wears,more={}){
  const c={rider:true,crew:true,nimble:true,on:true,x:p.x,z:p.z,yaw:0,wears,tint:0xffffff,tall:1,phase:Math.random()*6,pace:1.4,mode:'crew',still:false,fall:null,mind:{},...more};
  knocks.riders.push(c);return c;
}
export function leave(knocks,c){c.on=false;const i=knocks.riders.indexOf(c);if(i>=0)knocks.riders.splice(i,1);}
// A step towards a place, round walls; true once there.
export function step(knocks,c,to,dt,pace=1.4){
  const d=distance(c,to);if(d<.18)return true;const x=c.x,z=c.z;knocks.walk(c,to.x,to.z,dt,pace);const s=Math.hypot(c.x-x,c.z-z);
  // walk() counts steps for a stroll.
  c.phase+=s*3.6-dt*6.4;c.moves=null;if(s<pace*dt*.25&&(c.stuck=(c.stuck??0)+dt)>1){c.x+=(to.x-c.x)/d*pace*dt;c.z+=(to.z-c.z)/d*pace*dt;}return false;
}
export const turnTo=(c,p,dt)=>{const a=facing(p.x-c.x,p.z-c.z);c.yaw+=Math.atan2(Math.sin(a-c.yaw),Math.cos(a-c.yaw))*Math.min(1,dt*8);};
// Beside a vehicle: back metres behind its middle, out metres to its right.
export const beside=(v,back,out)=>({x:v.x-v.fx*back-v.fz*out,z:v.z-v.fz*back+v.fx*out});
