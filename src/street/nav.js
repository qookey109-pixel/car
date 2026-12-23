// Directions on the street network: shortest routes, the next turn, progress along
// a line. Pure logic.
import {distance,lerp} from '../sanchong/courses.js';

const key=p=>p.x.toFixed(1)+':'+p.z.toFixed(1);
const clampT=(p,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz;return l?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/l)):0;};

export function makeRouter(roads){
  const nodes=new Map();
  const node=p=>{const k=key(p);if(!nodes.has(k))nodes.set(k,{p,edges:[]});return nodes.get(k);};
  for(const r of roads){
    const a=node(r.a),b=node(r.b),d=distance(r.a,r.b);
    a.edges.push({to:b,d,road:r});b.edges.push({to:a,d,road:r});
  }
  const snap=p=>{
    let best=null;
    for(const r of roads){const t=clampT(p,r.a,r.b),at=lerp(r.a,r.b,t),d=distance(p,at);if(!best||d<best.d)best={d,at,road:r,t};}
    return best;
  };
  return {
    snap,
    // Points from start to goal along the streets, both ends snapped to a road.
    route(from,to){
      const s=snap(from),g=snap(to);
      if(s.road===g.road)return [s.at,g.at];
      const cost=new Map(),back=new Map(),open=new Set();
      const seed=(n,d)=>{if(!(cost.get(n)<=d)){cost.set(n,d);open.add(n);}};
      const A=node(s.road.a),B=node(s.road.b),C=node(g.road.a),D=node(g.road.b);
      seed(A,distance(s.at,s.road.a));seed(B,distance(s.at,s.road.b));
      const done=new Set();
      while(open.size){
        let n=null;for(const o of open)if(!n||cost.get(o)<cost.get(n))n=o;
        open.delete(n);done.add(n);
        if(done.has(C)&&done.has(D))break;
        for(const e of n.edges)if(!done.has(e.to)){
          // Prefer the wide roads a little, as a local driver would.
          const c=cost.get(n)+e.d*(e.road.half>5?.9:1);
          if(!(cost.get(e.to)<=c)){cost.set(e.to,c);back.set(e.to,n);open.add(e.to);}
        }
      }
      const end=(cost.get(C)??1e9)+distance(g.at,g.road.a)<(cost.get(D)??1e9)+distance(g.at,g.road.b)?C:D;
      if(!cost.has(end))return [s.at,g.at];
      const points=[g.at];
      for(let n=end;n;n=back.get(n))points.push(n.p);
      points.push(s.at);points.reverse();
      return points.filter((p,i)=>!i||distance(p,points[i-1])>.3);
    }
  };
}

// A line with its corners rounded and sampled about every 1.5 m.
export function smooth(points,radius=6){
  if(points.length<2)return points.slice();
  const out=[{...points[0]}];
  const to=b=>{const a=out.at(-1),n=Math.max(1,Math.ceil(distance(a,b)/1.5));for(let i=1;i<=n;i++)out.push(lerp(a,b,i/n));};
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1],b=points[i],c=points[i+1],r=Math.min(radius,distance(a,b)*.42,distance(b,c)*.42);
    const u=lerp(b,a,r/distance(a,b)),v=lerp(b,c,r/distance(b,c));
    to(u);for(let k=1;k<=6;k++){const t=k/6;out.push(lerp(lerp(u,b,t),lerp(b,v,t),t));}
  }
  to(points.at(-1));
  return out;
}

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// Follows a sampled line: where the car is on it, and what the next turn is.
export function makeGuide(path,{closed=false}={}){
  const n=path.length,at=[0];
  for(let i=1;i<n;i++)at.push(at[i-1]+distance(path[i-1],path[i]));
  const total=at.at(-1),turns=[];
  const heading=i=>{const a=path[Math.max(0,Math.min(n-2,i))],b=path[Math.max(1,Math.min(n-1,i+1))];return Math.atan2(b.x-a.x,b.z-a.z);};
  for(let i=2;i<n-2;i++){
    // Total swing over the next 14 m; keep only where it starts.
    let j=i;while(j<n-2&&at[j]-at[i]<14)j++;
    const swing=wrap(heading(j)-heading(i));
    if(Math.abs(swing)>.75){
      // +angle in x/z here is a left turn on screen (forward is -Z).
      // The corner itself is where half the swing is done.
      let m=i;while(m<j&&Math.abs(wrap(heading(m)-heading(i)))<Math.abs(swing)/2)m++;
      turns.push({s:at[m],side:swing>0?'left':'right',sharp:Math.abs(swing)>1.9});
      while(i<n-2&&at[i]<turns.at(-1).s+7)i++;
    }
  }
  let index=0;
  return {
    path,total,turns,
    get progress(){return at[index];},
    // Unit vector along the line where the car is.
    direction(){const a=path[Math.min(index,n-2)],b=path[Math.min(index,n-2)+1],d=distance(a,b)||1;return {x:(b.x-a.x)/d,z:(b.z-a.z)/d};},
    reset(){index=0;},
    // Returns how far off the line the point is.
    update(p){
      let best=distance(p,path[index]),k=index;
      for(let j=1;j<26;j++){const m=closed?(index+j)%n:Math.min(n-1,index+j),d=distance(p,path[m]);if(d<best){best=d;k=m;}}
      for(let j=1;j<6;j++){const m=closed?(index-j+n)%n:Math.max(0,index-j),d=distance(p,path[m]);if(d<best-.2){best=d;k=m;}}
      if(best>30)for(let m=0;m<n;m+=2){const d=distance(p,path[m]);if(d<best){best=d;k=m;}}
      index=k;return best;
    },
    next(){
      const s=at[index],t=turns.find(t=>t.s>s+2)??(closed?turns[0]:null);
      if(!t)return {side:closed?'straight':'finish',distance:Math.round(total-s)};
      return {side:t.side,sharp:t.sharp,distance:Math.round(t.s>s?t.s-s:total-s+t.s)};
    }
  };
}
