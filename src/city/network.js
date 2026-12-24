// One connected street network for the whole of 三重 and 蘆洲: hand-drawn streets are
// tied together where they meet or cross, and anything that leads nowhere is cut.
import {distance} from '../sanchong/courses.js';

// Half width in metres and how the street is dressed.
export const CLASSES=Object.freeze({a:{half:7,look:'main'},b:{half:5.2,look:'main'},m:{half:4.1,look:'market'},c:{half:4.2,look:'street'},d:{half:3.6,look:'lane'}});
const RANK={a:0,b:1,m:2,c:3,d:4};
const project=(p,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/l)):0;return {t,x:a.x+dx*t,z:a.z+dz*t};};

export function toWorld(map){const {metresPerPixel:s,origin:[ox,oz]}=map;return ([x,z])=>({x:(x-ox)*s,z:(z-oz)*s});}

export function buildNetwork(map,{tie=16}={}){
  const at=toWorld(map);
  const lines=map.streets.map(s=>({...s,...CLASSES[s.cls],points:s.points.map(at)}));
  // 1. Points within a few metres of each other are one corner; the widest street decides where.
  const corners=[];
  const corner=p=>{let best=null;for(const c of corners){const d=distance(c,p);if(d<tie&&(!best||d<best.d))best={c,d};}if(best)return best.c;const c={x:p.x,z:p.z};corners.push(c);return c;};
  const order=[...lines].sort((p,q)=>RANK[p.cls]-RANK[q.cls]);
  for(const l of order){l.nodes=l.points.map(corner).filter((c,i,a)=>c!==a[i-1]);}
  // 2. A corner lying on another street's segment splits it; so does a crossing.
  let edges=[];
  for(const l of order)for(let i=1;i<l.nodes.length;i++)edges.push({name:l.name,cls:l.cls,half:l.half,look:l.look,a:l.nodes[i-1],b:l.nodes[i]});
  const split=(e,c)=>{const f={...e,a:c};e.b=c;edges.push(f);};
  for(let again=true,n=0;again&&n<12;n++){
    again=false;
    for(let i=0;i<edges.length;i++){
      const e=edges[i];
      for(const c of corners){
        if(c===e.a||c===e.b)continue;
        const q=project(c,e.a,e.b);
        if(q.t<=0||q.t>=1||Math.hypot(q.x-c.x,q.z-c.z)>tie*.6)continue;
        split(e,c);again=true;break;
      }
    }
    outer:for(let i=0;i<edges.length;i++)for(let j=i+1;j<edges.length;j++){
      const e=edges[i],f=edges[j];
      if(e.a===f.a||e.a===f.b||e.b===f.a||e.b===f.b)continue;
      const rx=e.b.x-e.a.x,rz=e.b.z-e.a.z,sx=f.b.x-f.a.x,sz=f.b.z-f.a.z,k=rx*sz-rz*sx;
      if(Math.abs(k)<1e-9)continue;
      const t=((f.a.x-e.a.x)*sz-(f.a.z-e.a.z)*sx)/k,u=((f.a.x-e.a.x)*rz-(f.a.z-e.a.z)*rx)/k;
      if(t<=0||t>=1||u<=0||u>=1)continue;
      const c={x:e.a.x+rx*t,z:e.a.z+rz*t};corners.push(c);split(e,c);split(f,c);again=true;
      if(edges.length>4000)break outer;
    }
  }
  // 3. One edge between two corners, the wider street winning; no loose ends.
  const seen=new Map(),id=new Map(corners.map((c,i)=>[c,i]));
  for(const e of edges){
    if(e.a===e.b)continue;
    const k=[id.get(e.a),id.get(e.b)].sort((p,q)=>p-q).join(':'),o=seen.get(k);
    if(!o||RANK[e.cls]<RANK[o.cls])seen.set(k,e);
  }
  edges=[...seen.values()];
  // Corners a few steps apart become one, the busier corner staying put.
  for(let short;(short=edges.find(e=>distance(e.a,e.b)<9));){
    const busy=c=>edges.reduce((n,e)=>n+(e.a===c||e.b===c?1+e.half:0),0),[keep,gone]=busy(short.a)>=busy(short.b)?[short.a,short.b]:[short.b,short.a],pairs=new Map();
    for(const e of edges){
      if(e.a===gone)e.a=keep;if(e.b===gone)e.b=keep;if(e.a===e.b)continue;
      const k=[id.get(e.a),id.get(e.b)].sort((p,q)=>p-q).join(':'),o=pairs.get(k);if(!o||RANK[e.cls]<RANK[o.cls])pairs.set(k,e);
    }
    edges=[...pairs.values()];
  }
  for(let cut=true;cut;){
    const degree=new Map();for(const e of edges)for(const c of [e.a,e.b])degree.set(c,(degree.get(c)??0)+1);
    const kept=edges.filter(e=>degree.get(e.a)>1&&degree.get(e.b)>1);cut=kept.length<edges.length;edges=kept;
  }
  const round=c=>({x:Math.round(c.x*10)/10,z:Math.round(c.z*10)/10}),nodes=new Map();
  const node=c=>{if(!nodes.has(c))nodes.set(c,round(c));return nodes.get(c);};
  const roads=edges.map((e,i)=>({way:'c'+i,name:e.name,cls:e.look==='main'?'main':'lane',look:e.look,half:e.half,wide:e.cls==='a',a:node(e.a),b:node(e.b)}));
  return {roads,nodes:[...nodes.values()],at,
    bridges:map.bridges.map(([name,a,b])=>{
      const p=at(a),q=at(b);let near=null;for(const n of nodes.values())if(!near||distance(n,p)<distance(near,p))near=n;
      return {name,at:near,out:{x:near.x+q.x-p.x,z:near.z+q.z-p.z}};
    }),
    outline:map.outline.map(at),river:map.river.map(at),freeway:map.freeway.map(at),rail:map.rail.map(at),marks:map.marks.map(([kind,name,x,z])=>({kind,name,...at([x,z])})),areas:map.areas.map(([name,x,z])=>({name,...at([x,z])}))};
}
// How many separate pieces the network has; one means everywhere can be reached.
export function pieces(roads){
  const root=new Map(),find=n=>{while(root.get(n)!==n)n=root.get(n);return n;};
  for(const r of roads)for(const n of [r.a,r.b])if(!root.has(n))root.set(n,n);
  for(const r of roads)root.set(find(r.a),find(r.b));
  return new Set([...root.keys()].map(find)).size;
}
