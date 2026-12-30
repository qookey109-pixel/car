// 永安涵洞, and the earth bank the freeway stands on between 四維路 and there. Numbers only;
// siweiScene.js draws them. The culvert keeps the size of the engineering section (50 m long,
// 9 m of road, 3 m high, a 1.5 m walk behind a row of posts on either side); where it runs is
// OpenStreetMap's. The shape of the bank and of the portals is estimated from pictures.
import {distance,distanceToSegment} from '../sanchong/courses.js';

export const CULVERT=Object.freeze({half:4.5,post:.3,walk:1.5,wall:.8,high:3,slab:.8,long:50,limit:2.8});
// Half width at the foot and at the top, how far a sloping end reaches, height of a portal wall.
export const BANK=Object.freeze({foot:25,top:17,slope:9,face:5.2,flat:11,wing:22});
const OUT=CULVERT.half+CULVERT.post+CULVERT.walk;

// The freeway's middle line by the metre: a point s along it and o beside it (to the right of travel).
export function follow(path){
  const at=[0];for(let i=1;i<path.length;i++)at.push(at[i-1]+distance(path[i-1],path[i]));
  const piece=s=>{let i=1;while(i<path.length-1&&at[i]<s)i++;const a=path[i-1],b=path[i],l=at[i]-at[i-1];return {a,ux:(b.x-a.x)/l,uz:(b.z-a.z)/l,t:s-at[i-1]};};
  return {
    at,length:at.at(-1),
    point(s,o=0){const {a,ux,uz,t}=piece(s);return {x:a.x+ux*t-uz*o,z:a.z+uz*t+ux*o,ux,uz};},
    // Where a street piece crosses it.
    cross(r){
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i],bx=b.x-a.x,bz=b.z-a.z,rx=r.b.x-r.a.x,rz=r.b.z-r.a.z,d=bx*rz-bz*rx;if(Math.abs(d)<1e-6)continue;
        const t=((r.a.x-a.x)*rz-(r.a.z-a.z)*rx)/d,u=((r.a.x-a.x)*bz-(r.a.z-a.z)*bx)/d;if(t>=0&&t<=1&&u>=0&&u<=1)return at[i-1]+t*distance(a,b);
      }
      return null;
    }
  };
}

// The paved ground a street crosses, as the two pieces on either side of it.
export function splitGround(line,way,half){
  const n=line.length,side=way.slice(1).map((b,i)=>{const a=way[i],l=distance(a,b);return {x:(a.z-b.z)/l,z:(b.x-a.x)/l};});
  const chain=e=>way.map((p,i)=>{const u=side[i-1]??side[i],v=side[i]??u,k=e*half/(1+u.x*v.x+u.z*v.z);return {x:p.x+(u.x+v.x)*k,z:p.z+(u.z+v.z)*k};});
  // Where an open line enters and leaves the ring: r round the ring, s along the line.
  const cuts=c=>{
    const o=[];
    for(let j=1;j<c.length;j++)for(let i=0;i<n;i++){
      const a=line[i],b=line[(i+1)%n],p=c[j-1],q=c[j],bx=b.x-a.x,bz=b.z-a.z,qx=q.x-p.x,qz=q.z-p.z,d=bx*qz-bz*qx;if(Math.abs(d)<1e-9)continue;
      const t=((p.x-a.x)*qz-(p.z-a.z)*qx)/d,u=((p.x-a.x)*bz-(p.z-a.z)*bx)/d;if(t>=0&&t<1&&u>=0&&u<1)o.push({r:i+t,s:j-1+u,x:a.x+bx*t,z:a.z+bz*t});
    }
    return o.length===2?o.sort((p,q)=>p.s-q.s):null;
  };
  const mid=cuts(way),out=[];if(!mid)return [line];
  for(const e of [-1,1]){
    const c=chain(e),k=cuts(c);if(!k)return [line];const [a,b]=k,ring=[{x:a.x,z:a.z},...c.filter((p,j)=>j>a.s&&j<b.s),{x:b.x,z:b.z}];
    // Back to the way in along the ring, whichever way round does not meet the street again.
    const ahead=((a.r-b.r)%n+n)%n,on=((mid[0].r-b.r)%n+n)%n<ahead;
    if(on)for(let i=Math.floor(b.r);i>b.r-(n-ahead);i--)ring.push(line[(i%n+n)%n]);
    else for(let i=Math.floor(b.r)+1;i<b.r+ahead;i++)ring.push(line[i%n]);
    out.push(ring);
  }
  return out;
}
export function planBank(roads,path){
  const tube=roads.find(r=>r.look==='culvert'&&distance(r.a,r.b)>CULVERT.long);if(!tube)return null;
  const line=follow(path),mid=line.cross(tube);if(mid===null)return null;
  // East along the freeway is a, south through the culvert is v; both in metres square to the walls.
  const c=line.point(mid),l=distance(tube.a,tube.b),turn=tube.b.z>tube.a.z?1:-1,A={x:(tube.b.x-tube.a.x)/l*turn,z:(tube.b.z-tube.a.z)/l*turn},F={x:c.ux,z:c.uz},k=F.x*A.z-F.z*A.x,shift=(F.x*A.x+F.z*A.z)*BANK.foot/k;
  const culvert={x:c.x,z:c.z,F,A,k,mid,shift,yaw:Math.atan2(A.x,A.z),point:(a,v)=>({x:c.x+F.x*a/k+A.x*v/k,z:c.z+F.z*a/k+A.z*v/k})};
  // The bank runs from one street below the freeway to the next, leaving each its open bridge.
  const gaps=roads.filter(r=>r!==tube).map(r=>({r,s:line.cross(r)})).filter(g=>g.s!==null&&g.s>mid-1000&&g.s<mid+400).map(({r,s})=>{const p=line.point(s),d=distance(r.a,r.b),q=Math.abs(p.ux*(r.b.z-r.a.z)-p.uz*(r.b.x-r.a.x))/d;return {name:r.name,s,room:(r.half+(r.name==='四維路'?8.5:4))/q+BANK.foot*Math.sqrt(1-q*q)/q};}).sort((p,q)=>p.s-q.s);
  const first=gaps.findIndex(g=>g.name==='四維路'),pieces=[];if(first<0)return null;
  pieces.push([gaps[first].s-gaps[first].room-62,gaps[first].s-gaps[first].room]);
  for(let i=first;i<gaps.length;i++){const from=gaps[i].s+gaps[i].room,to=i+1<gaps.length?gaps[i+1].s-gaps[i+1].room:mid+78;if(to-from>BANK.slope*2+4)pieces.push([from,to]);}
  // What is solid: the walls and post rows of the culvert, and the foot of the bank in short lengths.
  const solids=[],box=(p,yaw,w,d,h)=>solids.push({x:p.x,z:p.z,yaw,w,d,h}),beside=BANK.foot*2;
  for(const e of [-1,1]){
    box(culvert.point(e*(CULVERT.half+CULVERT.post/2),0),culvert.yaw,CULVERT.post,beside/k,CULVERT.high);
    box(culvert.point(e*(OUT+2.2),0),culvert.yaw,4.4,beside,BANK.face);
  }
  const skip=OUT+4+Math.abs(shift);
  for(const [s0,s1] of pieces)for(const [from,to] of s0<mid&&s1>mid?[[s0,mid-skip],[mid+skip,s1]]:[[s0,s1]]){
    const n=Math.max(1,Math.ceil((to-from)/30));
    for(let i=0;i<n;i++){const a=from+(to-from)*i/n,b=from+(to-from)*(i+1)/n,p=line.point((a+b)/2);box(p,Math.atan2(-p.uz,p.ux),b-a+.4,beside-.6,BANK.face);}
  }
  const under=roads.filter(r=>r.look==='culvert'),way=[under[0].a,...under.map(r=>r.b)];
  return {line,culvert,way,pieces,solids,street:gaps[first].s,
    // Inside the bank, give or take: nothing else is built there.
    holds(p,grow=0){let s=0;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];if(distanceToSegment(p,a,b)<BANK.foot+grow){const l=distance(a,b),t=((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/l;if(pieces.some(([u,v])=>s+t>u-grow&&s+t<v+grow))return true;}s+=distance(a,b);}return false;},
    // Where the noise barriers stand on the decks.
    fenced:p=>{const s=line.point(pieces[0][0]).x;return p.x>s-10&&p.x<line.point(pieces.at(-1)[1]).x;},
    // How high the camera may be: below the slab in the culvert, rising again in front of it.
    ceiling(p){
      const dx=p.x-c.x,dz=p.z-c.z,v=Math.abs(-dx*F.z+dz*F.x),a=dx*A.z-dz*A.x;if(Math.abs(a)>9||v>BANK.foot+16)return Infinity;
      return CULVERT.high-.42+Math.max(0,v-BANK.foot-.6)*.32;
    },
    roof:{x:c.x,z:c.z,yaw:culvert.yaw,w:(OUT+CULVERT.wall)*2,d:beside/k,h:CULVERT.high}};
}
