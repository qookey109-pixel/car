// The planted strips down the middle of the big streets (分隔島). Which streets have one follows
// OpenStreetMap (ODbL): stretches it draws as two one-way halves. Hedges, trees, lamps and widths
// follow the look of street photographs, not a survey. No drawing here.
import {distance,distanceToSegment} from '../sanchong/courses.js';

// Street number in open-map.json (each counted from the one before) and its pieces.
const DIVIDED='1:0-1 1:1 2:0-4 3:0-2 2:0-3 1:0-2 1:0-1 1:0-1 1:0-4 1:0-2 1:0-2 1:0-2 2:2 2:0-1 1:0 1:0 1:0-1 1:0-1 1:0 2:0-1 1:0-1 1:0-1 1:0 1:0-3 1:0 1:0-1 1:1-3 1:0 2:0 1:0 1:0-1 2:0-1 1:0-1 3:0-1 1:0-1 2:0 1:0-2 2:0 4:0 1:0-2 1:0 3:0 2:0 1:0-1 4:0-1 2:0-1 3:0-1 1:0-1 1:0 1:0 2:0 1:1-2 1:1 1:0 2:0-1 1:0-1 1:0 1:0-1 1:0 2:0 1:0 1:0 1:0 1:0 1:0 1:0 1:0 2:0 1:0 3:0 1:0-1 1:0-1 2:0 1:0 3:0 1:0 2:0 1:0 1:0-1 1:0 1:0 1:1 1:0 1:0 1:0 2:0-1 4:0 1:0 1:0 2:0-1 1:0 2:0 2:0 2:0 1:0 1:0 1:0 2:0 1:0 1:0 3:0 2:0 2:0 2:0 1:0 1:0 2:0 1:0 2:0 1:0 2:0 1:0 1:0 1:0 1:0 4:0 1:0 1:0 2:0 2:0 1:0 1:0 1:0 1:0 2:0 1:0 2:0 1:0 1:0 1:0 1:0 1:0 1:0 1:0 2:0 1:0 1:0 1:0 1:0 2:0 3:0 2:0-2+5-6+8 2:0-5 1:0-9 1:0+2-5 3:0-3 2:0-3 1:1-4 4:0-3 1:0-2 1:0+3 3:3-5 1:0-3 1:0-1 1:4 3:0-1 1:0-1 6:1 19:0-2 1:0-1 3:0-3 6:0 4:0-2 2:0-2 2:0-1 3:0-2 7:1 10:0-2 9:0 10:0 8:0-1 3:0-1 2:0-1 5:0-1 2:0 1:0-3 1:0-1 7:0-1 3:1-2 6:1 1:0 4:0-1 1:0 1:0 3:1-2 2:0 4:0 5:0 1:1-2 1:0-1 7:0-1 6:0-1 4:0 7:0 3:0-1 2:0 1:0-1 2:0-2 2:0-2 1:0-1 11:0 2:0-1 2:0 1:0 4:0 5:0-1 3:0-1 3:0-1 2:0 1:0 1:0-1 14:0-2 2:0-1 1:0-1 3:0-1 2:0 4:0-1 15:0 1:0 3:0 4:0-1 1:0-1 6:0-1 1:0-1 1:0-1 7:0 9:0-1 7:0-1 11:0-1 5:0-1 3:0 8:0 4:0-1 5:0 3:0 4:0 2:0 6:0 3:0 5:0 15:0 13:0 2:0 13:0 27:0-1 18:0 3:0 10:0 19:0 5:0 4:0';
let table=null;
export function divided(street,piece){
  if(!table){table=new Map();let n=0;for(const e of DIVIDED.split(' ')){const [step,parts]=e.split(':');n+=Number(step);table.set(n,parts.split('+').map(p=>p.split('-').map(Number)));}}
  return Boolean(table.get(street)?.some(([a,b=a])=>piece>=a&&piece<=b));
}
// Half the width of the strip on a street.
export const stripOf=half=>half>7?.8:.5;
const NOSE=3.7,LEAST=7,PIECE=22;

// Pieces of strip, open at every junction so that traffic can cross and turn. A street too short
// or too crossed for one loses its mark, and its neighbours end before it.
export function planMedians(roads,keep){
  for(;;){
    const list=lay(roads,keep),kept=new Set(list.map(m=>m.road)),bare=roads.filter(r=>r.median&&!kept.has(r));
    if(!bare.length)return list;for(const r of bare)r.median=0;
  }
}
function lay(roads,keep=()=>true){
  const arms=new Map(),out=[];
  for(const r of roads)for(const p of [r.a,r.b]){if(!arms.has(p))arms.set(p,[]);arms.get(p).push(r);}
  const way=r=>{const l=distance(r.a,r.b)||1;return {x:(r.b.x-r.a.x)/l,z:(r.b.z-r.a.z)/l};};
  for(const r of roads){
    if(!r.median)continue;const len=distance(r.a,r.b),u=way(r);
    // How far the strip stays back from an end; it runs on through a bend.
    const back=p=>{
      const others=arms.get(p).filter(o=>o!==r),along=o=>{const v=way(o);return Math.abs(u.x*v.x+u.z*v.z);};
      if(others.length===1&&along(others[0])>.95)return others[0].median?0:2.5;
      return Math.max(r.half,...others.map(o=>o.half))+NOSE;
    };
    let s0=back(r.a),s1=len-back(r.b);
    // A street that joins at a slant reaches further along this one; it stays free as well.
    const at=s=>({x:r.a.x+u.x*s,z:r.a.z+u.z*s}),cross=roads.filter(o=>{const v=way(o);return o!==r&&Math.abs(u.x*v.x+u.z*v.z)<.95&&distanceToSegment(at(len/2),o.a,o.b)<len/2+o.half+2;}),shut=s=>{const p=at(s);return cross.some(o=>distanceToSegment(p,o.a,o.b)<o.half+r.median+1.2);};
    while(s0<s1&&shut(s0))s0+=.5;while(s1>s0&&shut(s1))s1-=.5;
    if(s1-s0<LEAST)continue;const mid=(s0+s1)/2;if([.25,.5,.75].some(t=>shut(s0+(s1-s0)*t)))continue;
    const n=Math.max(1,Math.round((s1-s0)/PIECE)),l=(s1-s0)/n;
    for(let i=0;i<n;i++){
      const m=at(s0+l*(i+.5)),rect={x:m.x,z:m.z,yaw:Math.atan2(u.x,u.z),w:r.median*2,d:l+.02,h:.9,road:r,first:i===0&&s0>0,last:i===n-1&&s1<len};
      if(!keep(rect))continue;rect.trees=[];for(let k=0,c=Math.max(1,Math.round(l/11));k<c;k++)rect.trees.push(-l/2+l*(k+.5)/c+(k%2?.7:-.7));out.push(rect);
    }
  }
  return out;
}

// Corners of a way along the streets, moved into the right-hand lanes where the street is
// divided; everywhere else the way keeps to the middle.
export function laneLine(points,roads,{closed=false}={}){
  const split=roads.filter(r=>r.median),n=points.length;if(!split.length||n<2)return points;
  const legs=[];
  for(let i=0;i<(closed?n:n-1);i++){
    const a=points[i],b=points[(i+1)%n],l=distance(a,b)||1,x=(b.x-a.x)/l,z=(b.z-a.z)/l,m={x:(a.x+b.x)/2,z:(a.z+b.z)/2},r=split.find(r=>distanceToSegment(m,r.a,r.b)<1&&Math.abs((r.b.x-r.a.x)*x+(r.b.z-r.a.z)*z)>.95*distance(r.a,r.b));
    legs.push({x,z,l,off:r?r.half*.47:0});
  }
  // side: metres to the right of the leg, on: metres along it.
  const beside=(p,g,on=0)=>({...p,x:p.x-g.z*g.off+g.x*on,z:p.z+g.x*g.off+g.z*on}),out=[];
  points.forEach((p,i)=>{
    const g=legs[i-1]??(closed?legs[n-1]:null),h=legs[i]??null;
    if(!g||!h)return out.push(beside(p,g??h));
    if(!g.off&&!h.off)return out.push(p);
    const turn=g.x*h.z-g.z*h.x;
    if(Math.abs(turn)<.3&&g.x*h.x+g.z*h.z>0){
      if(g.off===h.off)return out.push(beside(p,{x:(g.x+h.x)/2,z:(g.z+h.z)/2,off:g.off}));
      return out.push(beside(p,g,-Math.min(6,g.l*.3)),beside(p,h,Math.min(6,h.l*.3)));
    }
    // A sharp turn to the right has no room between the two strips: it goes round behind them.
    if(turn>0&&g.x*h.x+g.z*h.z<-.5&&g.off&&h.off)return out.push(beside(p,g,-Math.min(14,g.l*.4)),beside(p,{...g,off:-3}),beside(p,{...h,off:-3}),beside(p,h,Math.min(14,h.l*.4)));
    // Where the two lanes cross. Round the outside of a hairpin that is too far away.
    const a=beside(p,g),b=beside(p,h),t=turn?((b.x-a.x)*h.z-(b.z-a.z)*h.x)/turn:0,q={x:a.x+g.x*t,z:a.z+g.z*t},d=distance(q,p),k=Math.min(1,Math.min(g.l,h.l)*.6/(d||1));
    if(turn<0&&d>5)return out.push(a,b);
    out.push({...p,x:p.x+(q.x-p.x)*k,z:p.z+(q.z-p.z)*k});
  });
  return out;
}
