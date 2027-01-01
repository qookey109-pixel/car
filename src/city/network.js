// One connected street network for the whole of 三重 and 蘆洲, traced from the owner's
// road picture. The file already holds whole streets that meet only at their ends;
// here they become short straight pieces in metres.
import {distance,lerp} from '../sanchong/courses.js';
import {divided,stripOf} from './medians.js';

// Half width in metres and how the street is dressed. d is a back lane; the game says 巷弄 where its name is not known. u is a culvert below the freeway.
export const CLASSES=Object.freeze({a:{half:7.4,look:'main'},b:{half:5.6,look:'main'},m:{half:4.1,look:'market'},c:{half:4.2,look:'street'},d:{half:3.2,look:'lane'},u:{half:4.5,look:'culvert'}});
const LONGEST=110;

export function toWorld(map){const {metresPerPixel:s,origin:[ox,oz]}=map;return ([x,z])=>({x:(x-ox)*s,z:(z-oz)*s});}

export function buildNetwork(map){
  const at=toWorld(map),nodes=new Map(),roads=[];
  const node=(x,z)=>{const k=x*100000+z;let n=nodes.get(k);if(!n){const p=at([x/10,z/10]);n={x:Math.round(p.x*10)/10,z:Math.round(p.z*10)/10};nodes.set(k,n);}return n;};
  const extra=[];
  for(const [street,[cls,name,...p]] of map.roads.entries()){
    const {half,look}=CLASSES[cls];let a=node(p[0],p[1]);const strip=stripOf(half);
    for(let i=2;i<p.length;i+=2){
      const b=node(p[i],p[i+1]),n=Math.ceil(distance(a,b)/LONGEST);if(a===b)continue;let from=a;
      // Long straights are cut so that no piece reaches far beyond its own block.
      for(let k=1;k<=n;k++){
        let to=b;if(k<n){const q=lerp(a,b,k/n);to={x:Math.round(q.x*10)/10,z:Math.round(q.z*10)/10};extra.push(to);}
        roads.push({way:'c'+roads.length,name:map.names[name],cls:look==='main'?'main':'lane',look,half,wide:cls==='a',minor:cls==='d',median:divided(street,i/2-1)?strip:0,double:map.names[name]==='四維路',a:from,b:to});from=to;
      }
      a=b;
    }
  }
  const all=[...nodes.values(),...extra];
  return {roads,nodes:all,at,
    bridges:map.bridges.map(([name,a,b,kind])=>{
      const p=at(a),q=at(b);let near=null;for(const n of all)if(!near||distance(n,p)<distance(near,p))near=n;
      const d=distance(p,q)||1;return {name,gate:kind==='gate',at:near,out:{x:near.x+(q.x-p.x)/d*90,z:near.z+(q.z-p.z)/d*90}};
    }),
    outline:map.outline.map(at),river:map.river.map(at),freeway:map.freeway.map(at),rail:map.rail.map(at),greens:map.greens.map(l=>l.map(at)),pools:map.pools.map(l=>l.map(at)),
    marks:map.marks.map(([kind,name,x,z])=>({kind,name,...at([x,z])})),areas:map.areas.map(([name,x,z,town])=>({name,town,...at([x,z])}))};
}
// Where the name posts of a junction stand: on the corner between two neighbouring arms, just
// off both streets, each post with the names of those two. The corner that names most comes first.
export function namePosts(p,arms){
  const round=[...arms].sort((a,b)=>a.yaw-b.yaw),posts=[];
  round.forEach((a,i)=>{
    const b=round[(i+1)%round.length],gap=(b.yaw-a.yaw+Math.PI*2)%(Math.PI*2);if(gap<.6||gap>2.6)return;
    const ax=Math.cos(a.yaw),az=-Math.sin(a.yaw),bx=-Math.cos(b.yaw),bz=Math.sin(b.yaw),det=ax*bz-az*bx,ha=a.half+.7,hb=b.half+.7;
    const names=[a,b].sort((s,t)=>s.minor-t.minor).filter((s,k,l)=>s.name&&(!k||s.name!==l[0].name));if(!names.length)return;
    posts.push({x:p.x+(ha*bz-hb*az)/det,z:p.z+(hb*ax-ha*bx)/det,yaw:a.yaw,plates:names.map(s=>({name:s.name,yaw:s.yaw}))});
  });
  return posts.sort((s,t)=>t.plates.length-s.plates.length);
}
// How many separate pieces the network has; one means everywhere can be reached.
export function pieces(roads){
  const root=new Map(),find=n=>{while(root.get(n)!==n)n=root.get(n);return n;};
  for(const r of roads)for(const n of [r.a,r.b])if(!root.has(n))root.set(n,n);
  for(const r of roads)root.set(find(r.a),find(r.b));
  return new Set([...root.keys()].map(find)).size;
}
