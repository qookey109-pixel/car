// Street fronts for the whole city as plain numbers. Walls, landmarks, the freeway
// and the railway are placed at once; the houses of each 240 m block only when the car
// comes near. A block always turns out the same, whichever way the car arrives.
// The street plan, the outlines of the buildings, the school grounds, the parks and the spots
// of the shops follow the real place; fronts and shop names are invented, heights partly guessed.
import {zhongshan} from './zhongshan.js';
import {planStations,styleOf} from './fuel.js';
import {planStops} from './stops.js';
import {planMedians} from './medians.js';
import {CULVERT,planBank,splitGround} from './bank.js';
import {NAME as SIWEI,likeThePicture,planSiwei} from './siwei.js';
import {distance,distanceToSegment} from '../sanchong/courses.js';
import {corners,inside,overlaps,random,solidFootprint} from '../sanchong/layout.js';
import {STRIP} from '../luzhou/layout.js';
import {signOf} from './shops.js';
import {onPaving,planBall,planPark} from './parks.js';

const ARCADE_GAP=.9,GRID=21;
export const BLOCK=240;
const WALLS={
  market:[0xd8d2c4,0xc9c3b6,0xe3dccb,0xb9b2a6,0xc98a86,0xd9c7a8,0xbfc7c2,0xa9785f],
  main:[0xd9d2c2,0xc4bdae,0xcdb698,0xb3babb,0xb98a7e,0xcfccc1,0xa8957c,0x949b98,0x9c6a55,0xbfae95],
  street:[0xd8cfbd,0xbfc4ba,0xc9b294,0xb9c0c3,0xb2a28c,0xcfcabd,0xa27a64,0xaab3a4]
};
// Lot size for each kind of landmark, largest first; the first that fits is used.
export const LOTS=Object.freeze({
  palace:[[33,33]],school:[[46,23],[34,20]],temple:[[12,10],[8,7]],park:[[54,38],[40,28],[28,20]],mrt:[[9,6],[7,5]],hospital:[[38,24],[28,18]],night:[[24,12],[18,10]]
});

// Buckets things by where they are; near() returns what could touch a circle.
export function makeIndex(size=24){
  const cells=new Map(),key=(i,j)=>i*8192+j;
  return {
    add(item,x0,z0,x1,z1){for(let i=Math.floor(x0/size);i<=Math.floor(x1/size);i++)for(let j=Math.floor(z0/size);j<=Math.floor(z1/size);j++){const k=key(i,j);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(item);}},
    addRect(b){const r=(b.w+b.d)/2;this.add(b,b.x-r,b.z-r,b.x+r,b.z+r);},
    addSegment(r,grow=0){
      const g=r.half+grow,n=Math.max(1,Math.ceil(distance(r.a,r.b)/size)),done=new Set();
      for(let i=0;i<n;i++){
        const x0=r.a.x+(r.b.x-r.a.x)*i/n,x1=r.a.x+(r.b.x-r.a.x)*(i+1)/n,z0=r.a.z+(r.b.z-r.a.z)*i/n,z1=r.a.z+(r.b.z-r.a.z)*(i+1)/n;
        for(let u=Math.floor((Math.min(x0,x1)-g)/size);u<=Math.floor((Math.max(x0,x1)+g)/size);u++)for(let v=Math.floor((Math.min(z0,z1)-g)/size);v<=Math.floor((Math.max(z0,z1)+g)/size);v++){
          const k=key(u,v);if(done.has(k))continue;done.add(k);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(r);
        }
      }
    },
    near(x,z,r=0){
      const i0=Math.floor((x-r)/size),i1=Math.floor((x+r)/size),j0=Math.floor((z-r)/size),j1=Math.floor((z+r)/size);
      if(i0===i1&&j0===j1)return cells.get(key(i0,j0))??[];
      const out=new Set();
      for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++)for(const item of cells.get(key(i,j))??[])out.add(item);
      return [...out];
    }
  };
}
export function insideOutline(p,line){
  let inside=false;
  for(let i=0,j=line.length-1;i<line.length;j=i++){const a=line[i],b=line[j];if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)inside=!inside;}
  return inside;
}

// Triangles filling a simple polygon, by cutting off one ear at a time.
export function fillPolygon(points){
  const turn=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
  let left=points.slice();if(left.reduce((s,p,i)=>{const q=left[(i+1)%left.length];return s+p.x*q.z-q.x*p.z;},0)<0)left.reverse();
  const out=[];
  for(let guard=0;left.length>2&&guard<9999;guard++){
    const i=guard%left.length,a=left[(i+left.length-1)%left.length],b=left[i],c=left[(i+1)%left.length];
    if(left.length>3&&(turn(a,b,c)<=0||left.some(p=>p!==a&&p!==b&&p!==c&&turn(a,b,p)>=0&&turn(b,c,p)>=0&&turn(c,a,p)>=0)))continue;
    out.push([a,b,c]);left=left.filter(p=>p!==b);
  }
  return out;
}

// Straight strips across an outline, a step apart along the given heading.
export function strips(line,yaw,step,use,from=.5){
  const s=Math.sin(yaw),c=Math.cos(yaw),P=line.map(p=>({u:p.x*s+p.z*c,v:p.x*c-p.z*s})),lo=Math.min(...P.map(p=>p.v)),hi=Math.max(...P.map(p=>p.v));
  for(let v=lo+step*from,n=0;v<hi;v+=step,n++){
    const cut=[];P.forEach((p,i)=>{const q=P[(i+1)%P.length];if((p.v>v)!==(q.v>v))cut.push(p.u+(q.u-p.u)*(v-p.v)/(q.v-p.v));});
    cut.sort((a,b)=>a-b);for(let i=0;i+1<cut.length;i+=2)use((u,w=0)=>({x:u*s+(v+w)*c,z:u*c-(v+w)*s}),cut[i],cut[i+1],n);
  }
}
export const longest=line=>{let best=0,yaw=0;line.forEach((p,i)=>{const q=line[(i+1)%line.length],l=distance(p,q);if(l>best){best=l;yaw=Math.atan2(q.x-p.x,q.z-p.z);}});return yaw;};
const PAINT=[0xe9ebea,0xd9dcdd,0xb9bfc3,0x4a4f55,0x23272b,0x7c2f2a,0x2d4a70,0xe9ebea];
// Bays on both sides of every aisle of a car park.
export function baysOf(g){
  g.yaw??=longest(g.line);const out=[];let n=0;
  strips(g.line,g.yaw,16,(at,a,b)=>{for(const side of [-1,1])for(let u=a+3;u<b-2.6;u+=2.5){n++;const p=at(u,side*5.6);if(insideOutline(p,g.line)&&insideOutline(at(u,side*8.1),g.line)&&insideOutline(at(u+1.4,side*8.1),g.line))out.push({...p,yaw:g.yaw+(side>0?1:-1)*Math.PI/2,n});}});
  return out;
}

export function buildCityLayout(network,{seed=1224,places=null}={}){
  const {roads}=network;let rand=random(seed);const pick=list=>list[Math.floor(rand()*list.length)];
  const streets=makeIndex(),taken=makeIndex(),standing=makeIndex();
  const inGreen=p=>network.greens.some(g=>insideOutline(p,g)),inPool=p=>network.pools.some(g=>insideOutline(p,g));
  for(const r of roads)streets.addSegment(r,2);
  const roadNear=(p,grow)=>streets.near(p.x,p.z,grow).some(r=>distanceToSegment(p,r.a,r.b)<r.half+grow);
  // The whole footprint, edge and middle, has to stay off every street.
  const clear=(rect,margin)=>{
    const c=corners(rect),reach=Math.hypot(rect.w,rect.d)/2+margin,list=streets.near(rect.x,rect.z,reach).filter(r=>distanceToSegment(rect,r.a,r.b)<r.half+reach);
    if(!list.length)return true;
    for(let i=0;i<4;i++){
      const a=c[i],b=c[(i+1)%4],n=Math.max(1,Math.ceil(distance(a,b)/2.5));
      for(let k=0;k<n;k++){const p={x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n};for(const r of list)if(distanceToSegment(p,r.a,r.b)<r.half+margin)return false;}
    }
    // A street running right through the middle.
    const s=Math.sin(rect.yaw),k=Math.cos(rect.yaw);
    return !list.some(r=>{
      const ax=r.a.x-rect.x,az=r.a.z-rect.z,bx=r.b.x-rect.x,bz=r.b.z-rect.z;let t0=0,t1=1;
      for(const [p,q,h] of [[ax*k-az*s,bx*k-bz*s,rect.w/2],[ax*s+az*k,bx*s+bz*k,rect.d/2]]){
        const d=q-p;if(Math.abs(d)<1e-9){if(Math.abs(p)>h)return false;continue;}
        const u=(-h-p)/d,v=(h-p)/d;t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v));if(t0>t1)return false;
      }
      return true;
    });
  };
  const free=rect=>!taken.near(rect.x,rect.z,(rect.w+rect.d)/2).some(t=>distance(t,rect)<(Math.hypot(t.w,t.d)+Math.hypot(rect.w,rect.d))/2&&overlaps(t,rect));
  const take=rect=>taken.addRect(rect),dry=rect=>!network.pools.length||![rect,...corners(rect)].some(inPool);

  const stopNear=p=>{let best=null;for(const r of streets.near(p.x,p.z,30)){const d=distanceToSegment(p,r.a,r.b)-r.half;if(!best||d<best.d)best={d,r};}return best?.r;};
  const outline=network.outline,outer=(r,side)=>{
    const len=distance(r.a,r.b)||1,nx=-(r.b.z-r.a.z)/len*side,nz=(r.b.x-r.a.x)/len*side;
    return !insideOutline({x:(r.a.x+r.b.x)/2+nx*(r.half+4),z:(r.a.z+r.b.z)/2+nz*(r.half+4)},outline);
  };
  // The flood wall (堤防) along every street that rims the city.
  const walls=[],rim=new Map();
  for(const r of roads){
    const mid={x:(r.a.x+r.b.x)/2,z:(r.a.z+r.b.z)/2};
    if(!outline.some((p,i)=>distanceToSegment(mid,p,outline[(i+1)%outline.length])<2))continue;
    for(const side of [1,-1])if(outer(r,side))rim.set(r,side);
  }
  const ways=network.bridges.map(b=>{const d=distance(b.at,b.out)||1;return {gate:b.gate,a:b.at,b:{x:b.at.x+(b.out.x-b.at.x)/d*60,z:b.at.z+(b.out.z-b.at.z)/d*60}};});
  for(const [r,side] of rim){
    const len=distance(r.a,r.b),ux=(r.b.x-r.a.x)/len,uz=(r.b.z-r.a.z)/len,off=side*(r.half+1.7),yaw=Math.atan2(uz*side,-ux*side);
    const at=s=>({x:r.a.x+ux*s-uz*off,z:r.a.z+uz*s+ux*off});
    let from=-1.2;const end=len+1.2,put=to=>{for(let s=from;to-s>.5;s+=30){const e=Math.min(to,s+30),wall={...at((s+e)/2),yaw,w:e-s+.05,d:1.1};walls.push(wall);take({...wall,d:3});}};
    for(let s=-1.2;s<=end;s+=.5)if(roadNear(at(s),.75)||ways.some(w=>distanceToSegment(at(s),w.a,w.b)<7.6)){if(from<s-.6)put(s-.5);from=s+.5;}
    put(end);
  }
  // Side walls lead from the flood wall to the closed end of each bridge, which stands
  // clear of the streets at its foot.
  for(const w of ways){
    const len=distance(w.a,w.b),ux=(w.b.x-w.a.x)/len,uz=(w.b.z-w.a.z)/len;
    w.end=13;while(w.end<24&&[-7.4,-4,4,7.4].some(o=>roadNear({x:w.a.x+ux*w.end-uz*o,z:w.a.z+uz*w.end+ux*o},.8)))w.end+=.5;
    take({x:w.a.x+ux*24,z:w.a.z+uz*24,yaw:Math.atan2(ux,uz),w:17,d:36});
    for(const side of [1,-1]){
      const off=side*7.9,at=s=>({x:w.a.x+ux*s-uz*off,z:w.a.z+uz*s+ux*off});let from=null;
      for(let s=w.gate?-3:0;s<=w.end+1;s+=.5){const open=roadNear(at(s),.3);if(!open&&from===null)from=s;if(from!==null&&(open||s===w.end+1)){const wall={...at((from+s)/2),yaw:Math.atan2(uz*side,-ux*side),w:s-from,d:1.1,bank:false};if(wall.w>.5)walls.push(wall);from=null;}}
    }
  }
  const kerbOf=h=>({x:h.x+Math.sin(h.yaw)*(h.d+h.apron)/2,z:h.z+Math.cos(h.yaw)*(h.d+h.apron)/2,yaw:h.yaw,w:h.w,d:h.apron-.08});
  const facing=(a,b,n)=>{const l=distance(a,b)||1,x=-(b.z-a.z)/l,z=(b.x-a.x)/l,k=(n.x-a.x)*x+(n.z-a.z)*z<0?-1:1;return Math.atan2(x*k,z*k);};
  // Where the rim bends outward the two walls leave a wedge open; close it.
  const ends=new Map();
  for(const [r,side] of rim){
    const len=distance(r.a,r.b),off=side*(r.half+1.7),nx=-(r.b.z-r.a.z)/len*off,nz=(r.b.x-r.a.x)/len*off;
    for(const n of [r.a,r.b]){if(!ends.has(n))ends.set(n,[]);ends.get(n).push({x:n.x+nx,z:n.z+nz});}
  }
  // Where the edge of the map leaves the streets the wall runs along the edge itself.
  outline.forEach((a,i)=>{
    const b=outline[(i+1)%outline.length],len=distance(a,b),mid={x:(a.x+b.x)/2,z:(a.z+b.z)/2};if(roadNear(mid,0))return;
    const ux=(b.x-a.x)/len,uz=(b.z-a.z)/len,at=s=>({x:a.x+ux*s,z:a.z+uz*s}),side=insideOutline({x:mid.x-uz,z:mid.z+ux},outline)?1:-1,yaw=Math.atan2(-uz*side,ux*side);
    let from=0;const put=to=>{for(let s=from;to-s>.5;s+=30){const e=Math.min(to,s+30),wall={...at((s+e)/2),yaw,w:e-s+.05,d:1.1};walls.push(wall);take({...wall,d:3});}};
    for(let s=0;s<=len;s+=.5)if(roadNear(at(s),.75)||ways.some(w=>distanceToSegment(at(s),w.a,w.b)<7.6)){put(s-.5);from=s+.5;}
    put(len);
    for(const [p,k] of [[a,1],[b,-1]])for(const [n,list] of ends)if(distance(n,p)<1){const off=distance(n,list[0]);list.push({x:n.x+ux*k*off,z:n.z+uz*k*off});}
  });
  for(const [n,list] of ends){
    if(list.length!==2)continue;const [p,q]=list,d=distance(p,q),mid={x:(p.x+q.x)/2,z:(p.z+q.z)/2};
    if(d<1.6||distance(mid,n)<4)continue;
    // Step round the bend at full distance, so nothing cuts across the street.
    const a0=Math.atan2(p.x-n.x,p.z-n.z),turn=Math.atan2(Math.sin(Math.atan2(q.x-n.x,q.z-n.z)-a0),Math.cos(Math.atan2(q.x-n.x,q.z-n.z)-a0)),dp=distance(p,n),dq=distance(q,n),slim=Math.abs(turn)<.4,steps=Math.max(1,Math.ceil(Math.abs(turn)/.45)),round=i=>{const k=i/steps,a=a0+turn*k,far=slim?Math.max(dp,dq):dp+(dq-dp)*k;return {x:n.x+Math.sin(a)*far,z:n.z+Math.cos(a)*far};};
    for(let i=0;i<steps;i++){
      const a=round(i),b=round(i+1),m={x:(a.x+b.x)/2,z:(a.z+b.z)/2};if(roadNear(m,.6)||ways.some(w=>distanceToSegment(m,w.a,w.b)<7.6))continue;
      const wall={...m,yaw:facing(a,b,n),w:slim?6:distance(a,b)+.7,d:1.1};
      for(let k=0;k<20&&corners(wall).some(p=>roadNear(p,0));k++)if(k%4<3){const d=distance(wall,n)||1;wall.x+=(wall.x-n.x)/d*.3;wall.z+=(wall.z-n.z)/d*.3;}else wall.w-=.3;
      if(corners(wall).some(p=>roadNear(p,0)))continue;
      if(wall.w>.6){walls.push(wall);take({...wall,d:3});}
    }
  }
  // Last look round: any spot on the rim where the wall still lets daylight through
  // gets a short piece of its own.
  {
    const built=makeIndex();for(const w of walls)built.addRect(w);
    const shut=p=>built.near(p.x,p.z,1).some(w=>overlaps(w,{...p,yaw:w.yaw,w:.4,d:.4})),bridged=p=>ways.some(w=>distanceToSegment(p,w.a,w.b)<7.3);
    const plug=(p,n)=>{
      const yaw=Math.atan2(n.x-p.x,n.z-p.z);
      for(const [w,d,out] of [[3.4,1.1,0],[2.2,1.1,0],[1.4,1.1,0],[1.2,1.1,.4],[.9,.6,0],[.9,.6,.3]]){const wall={x:p.x-Math.sin(yaw)*out,z:p.z-Math.cos(yaw)*out,yaw,w,d};if(corners(wall).some(q=>roadNear(q,.05)))continue;walls.push(wall);built.addRect(wall);take({...wall,d:3});return true;}
      return false;
    };
    for(const [r,side] of rim){
      const len=distance(r.a,r.b),ux=(r.b.x-r.a.x)/len,uz=(r.b.z-r.a.z)/len,off=side*(r.half+1.7);
      for(let s=.5;s<len;s+=.5){const m={x:r.a.x+ux*s,z:r.a.z+uz*s},p={x:m.x-uz*off,z:m.z+ux*off};if(!roadNear(p,.75)&&!bridged(p)&&!shut(p))plug(p,m);}
    }
    for(const n of ends.keys()){
      const half=Math.max(...streets.near(n.x,n.z).filter(r=>r.a===n||r.b===n).map(r=>r.half));
      for(let a=0;a<Math.PI*2;a+=.045){
        const at=d=>({x:n.x+Math.sin(a)*d,z:n.z+Math.cos(a)*d});if(insideOutline(at(half+7),outline)||bridged(at(half+3)))continue;
        let open=true;for(let d=0;d<half+7&&open;d+=.4)open=!shut(at(d))&&!(d>half+1&&roadNear(at(d),0));
        if(open)for(let d=half+1.2;d<half+6.5;d+=.5)if(plug(at(d),n))break;
      }
    }
  }
  // Along the flood channel the levee is a broad grass bank, 30 m wide and some 5 m high in the
  // government's terrain model; along the 淡水河 and the 新店溪 it is a wall.
  for(const w of walls)if(w.bank!==false){const r=stopNear(w);w.turf=r?.name==='環堤大道'||r?.name==='水漾路'&&w.x<-900;}
  // A grass bank that would reach across a bridge approach is left out.
  for(const w of walls){
    const s=Math.sin(w.yaw),c=Math.cos(w.yaw);
    for(let u=-w.w/2;u<=w.w/2&&w.bank!==false;u+=1)for(let v=1;v<10;v+=2){const p={x:w.x+u*c-v*s,z:w.z-u*s-v*c};if(ways.some(q=>distanceToSegment(p,q.a,q.b)<7.4)){w.bank=false;break;}}
  }
  // A low parapet follows the banks of the canal; at the bridges the street runs between two ends.
  const fences=[];
  for(const pool of network.pools)pool.forEach((p,i)=>{
    const q=pool[(i+1)%pool.length],l=distance(p,q),n=Math.max(1,Math.round(l/12));if(l<.6)return;
    const ux=(q.x-p.x)/l,uz=(q.z-p.z)/l,k=insideOutline({x:(p.x+q.x)/2-uz*.3,z:(p.z+q.z)/2+ux*.3},pool)?-1:1,yaw=Math.atan2(-uz*k,ux*k);
    for(let j=0;j<n;j++){
      // In a tight bend a piece gives way to its neighbour at the end where they meet.
      const piece=(a,b)=>({x:p.x+ux*(a+b)/2-uz*k*.25,z:p.z+uz*(a+b)/2+ux*k*.25,yaw,w:b-a,d:.36}),from=j/n*l+.01,to=(j+1)/n*l-.01;
      let rect=null;for(let cut=0;cut<1.6&&!rect;cut+=.15)for(const [a,b] of [[cut,0],[0,cut],[cut,cut]]){const r=piece(from+a,to-b);if(r.w>.3&&free(r)&&clear(r,.1)){rect=r;break;}}
      if(!rect)continue;
      take(rect);fences.push({...rect,h:1.05,canal:true});
    }
  });
  // Freeway columns stand clear of the streets under the deck.
  // The real one is a wide main deck with a narrow viaduct, higher up, on either side.
  const real=places?.freeway,freeway={path:real?.main??network.freeway,half:real?16.5:13,columns:[],decks:real?[real.north,real.south].map(path=>({path,half:5.6,y:14.4})):[]};
  const bank=planBank(roads,freeway.path);for(const b of bank?.solids??[])take(b);
  const strips_=[freeway,...freeway.decks].flatMap(({path,half})=>path.slice(1).map((b,i)=>({a:path[i],b,half})));
  const underDeck=p=>strips_.some(q=>distanceToSegment(p,q.a,q.b)<q.half+3.5);
  for(const {path:way,half,y} of [freeway,...freeway.decks]){let carry=14;for(let i=1;i<way.length;i++){
    const a=way[i-1],b=way[i],len=distance(a,b),ux=(b.x-a.x)/len,uz=(b.z-a.z)/len;let s=carry;
    for(;s<len;s+=30)for(const off of y?[0]:half>15?[-10.5,10.5]:[-7,7]){
      let c;const put=t=>c={x:a.x+ux*t-uz*off,z:a.z+uz*t+ux*off,yaw:Math.atan2(ux,uz),w:y?2.3:2,d:y?2.3:2.6,...(y&&{deck:y})};put(s);
      if(!y&&bank?.holds(c,1))continue;
      // Beside the culvert a column of the viaduct steps clear of its mouth.
      if(y&&bank&&distance(c,bank.culvert)<48)for(const e of [3,-3,5,-5,7,-7,9,-9]){if(clear(c,2.2))break;put(s+e);}
      if(!clear(c,1.6)||!dry(c)||!insideOutline(c,outline)&&!insideOutline({x:c.x+30,z:c.z},outline)&&!insideOutline({x:c.x-30,z:c.z},outline))continue;
      freeway.columns.push(c);take(c);
    }
    carry=s-len;
  }}

  // The elevated airport line, all of it on the river side of the wall.
  const rail={path:network.rail,half:4.7,y:13.6,columns:[],stop:0};
  {
    const station=network.marks.find(m=>m.name==='三重站'),line=network.rail;let run=0,best=1e9;
    for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],len=distance(a,b),ux=(b.x-a.x)/len,uz=(b.z-a.z)/len;
      for(let s=0;s<len;s+=2){const p={x:a.x+ux*s,z:a.z+uz*s},d=station?distance(p,station):1e9;if(d<best){best=d;rail.stop=run+s;rail.station={...p,yaw:Math.atan2(ux,uz)};}}
      for(let s=8;s<len;s+=32){const c={x:a.x+ux*s,z:a.z+uz*s,yaw:Math.atan2(ux,uz),w:2.2,d:2.2};if(!ways.some(w=>distanceToSegment(c,w.a,w.b)<10))rail.columns.push(c);}
      run+=len;
    }
  }
  // The junction of 中山二路 has a plan of its own and stays free of planted strips.
  const heart=network.at([615.8,315.8]),medians=planMedians(roads,m=>distance(m,heart)>125&&!taken.near(m.x,m.z,m.d/2+2).some(o=>overlaps(o,{...m,w:m.w+2.4,d:m.d+1}))),medianAt=makeIndex();
  for(const m of medians)medianAt.addRect(m);

  const lot=(road,side,s,w,depth,gap)=>{
    const len=distance(road.a,road.b),ux=(road.b.x-road.a.x)/len,uz=(road.b.z-road.a.z)/len,ox=-uz*side,oz=ux*side,offset=road.half+gap+depth/2,m=s+w/2;
    return {x:road.a.x+ux*m+ox*offset,z:road.a.z+uz*m+oz*offset,yaw:Math.atan2(-ox,-oz),w,d:depth};
  };
  // Real grounds: school yards and parks keep their outline; nothing else is built there.
  const grounds=(places?.grounds??[]).map((g,i)=>({...g,id:i})),groundAt=makeIndex(48),own=['school','park','yard','water','ball','court','parking','farm','works','depot','lot','lawn','verge'];
  // The paved ground below the freeway leaves the culvert's street open.
  for(const g of [...grounds])if(bank&&g.kind==='verge'&&insideOutline(bank.culvert,g.line)){
    const [one,two]=splitGround(g.line,bank.way,CULVERT.half),box=l=>[Math.min(...l.map(p=>p.x)),Math.min(...l.map(p=>p.z)),Math.max(...l.map(p=>p.x)),Math.max(...l.map(p=>p.z))];
    if(two){Object.assign(g,{line:one,box:box(one)});grounds.push({...g,line:two,box:box(two),id:grounds.length});}
  }
  for(const g of grounds)groundAt.add(g,...g.box);
  const groundOf=(p,kinds=own)=>groundAt.near(p.x,p.z).find(g=>kinds.includes(g.kind)&&insideOutline(p,g.line));
  // Where no outline is known: as high as the house numbers around say; a narrow lot carries no tower.
  const storeysAt=(p,roll)=>{const n=places?.storeys?.(p,roll)??null;return n===null?null:p.w<7&&n>7?5+Math.floor(roll*3):n;};
  const boxes=places?.boxes??[],shops=makeIndex(24);for(const q of places?.shops??[])shops.add(q,q.x,q.z,q.x,q.z);
  const landmarks=[],lost=[],marks=(places?.marks??[]).map(m=>({...m}));
  const stopFor=p=>{
    let best=null;for(const r of streets.near(p.x,p.z,60)){const d=distanceToSegment(p,r.a,r.b)-r.half;if(!best||d<best.d)best={d,r};}
    if(!best)return null;const {a,b}=best.r,l=distance(a,b),t=Math.max(0,Math.min(1,((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/l/l));
    return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,d:best.d,road:best.r};
  };
  // Landmarks without an outline of their own take the free frontage nearest their real corner.
  const order=['palace','school','hospital','park','temple','night','mrt'];
  function settleMark(mark){
    for(const [w,d] of LOTS[mark.kind]){
      let best=null;
      for(const road of roads){
        const far=distanceToSegment(mark,road.a,road.b);if(far>150)continue;
        const len=distance(road.a,road.b);
        for(let s=1;s<len-w-1;s+=4)for(const side of [1,-1]){
          const rect=lot(road,side,s,w,d,1.6),score=distance(rect,mark);
          if(best&&score>=best.score||score>170||rim.get(road)===side)continue;
          if(!clear(rect,1.2)||!free(rect)||!dry(rect)||underDeck(rect)||[...corners(rect),rect].some(p=>groundOf(p)))continue;
          best={...rect,score,road};
        }
      }
      if(!best)continue;
      const {score,road,...rect}=best,len=distance(road.a,road.b),along=((rect.x-road.a.x)*(road.b.x-road.a.x)+(rect.z-road.a.z)*(road.b.z-road.a.z))/len/len;
      landmarks.push({...rect,kind:mark.kind,name:mark.name,sign:32,stop:{x:road.a.x+(road.b.x-road.a.x)*along,z:road.a.z+(road.b.z-road.a.z)*along}});take(rect);return;
    }
    lost.push(mark.name);
  }
  const waiting=[...network.marks].filter(m=>!grounds.some(g=>g.kind===m.kind&&(g.name===m.name||distance(g,m)<90))).sort((p,q)=>order.indexOf(p.kind)-order.indexOf(q.kind));
  for(const m of waiting)if(['palace','hospital'].includes(m.kind)||!boxes.length)settleMark(m);
  // The gate of a school, the name stone of a park: the one solid thing at the way in.
  const gated=new Map();
  for(const g of grounds){
    const school=g.kind==='school';if(!school&&!(g.kind==='park'&&g.name&&g.area>1500))continue;
    let at=g.gate;
    if(!at){// Beside the nearest street, on a straight piece of the edge.
      let best=null;g.line.forEach((p,i)=>{const q=g.line[(i+1)%g.line.length],l=distance(p,q);if(l<7)return;for(const t of l>24?[.25,.5,.75]:[.5]){const m={x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t},s=stopFor(m);if(s&&s.d<16&&(!best||s.d-s.road.half*.6<best.k))best={k:s.d-s.road.half*.6,m,p,q};}});
      if(!best)continue;const l=distance(best.p,best.q),nx=-(best.q.z-best.p.z)/l,nz=(best.q.x-best.p.x)/l,k=insideOutline({x:best.m.x+nx,z:best.m.z+nz},g.line)?-1:1;at={...best.m,yaw:Math.atan2(nx*k,nz*k)};
    }
    for(const w of school?[15,12,9,7]:[5.6,4]){
      const d=school?1.2:.7,rect={x:at.x-Math.sin(at.yaw)*(d/2+.1),z:at.z-Math.cos(at.yaw)*(d/2+.1),yaw:at.yaw,w,d},stop=stopFor(at);
      if(!stop||!clear(rect,.1)||!free(rect))continue;
      const l={...rect,kind:g.kind,name:g.name,ground:g,at:{x:g.x,z:g.z},stop:{x:stop.x,z:stop.z},minor:!school&&g.area<9000};landmarks.push(l);take(rect);gated.set(g,l);break;
    }
  }
  const junction=zhongshan(network);
  for(const lot of junction.lots)take(lot);
  // The steel mast on its pillar: from two photographs taken 20 m apart, moved 5 m to free ground.
  const lattice={x:-1152,z:-345,yaw:.8,w:3.6,d:3.6,h:7,lattice:true};if(clear(lattice,.2)&&free(lattice)){take(lattice);junction.lattice=lattice;}
  for(const b of junction.walls)standing.addRect(b);
  // Filling stations at their real spots, so no row of houses can grow there.
  const known=[{...junction,look:styleOf(0)},junction.near];for(const l of junction.near.lots)take(l);
  const stations=[...known,...planStations((places?.fuel??[]).filter(f=>!known.some(s=>s.chain===f.chain&&distance(f,s.station)<45)),{streets,clear,free:r=>free(r),reserve:take,
    open:r=>[r,...corners(r)].every(p=>insideOutline(p,outline)&&!underDeck(p)&&!inPool(p)&&!groundOf(p,['school','water','yard']))})];
  for(const s of stations.slice(1))for(const b of s.walls)standing.addRect(b);
  // 四維路 follows its pictures, house by house, before anything else is built along it.
  const siwei=planSiwei(network,{clear:(r,m)=>clear(r,m)&&dry(r)&&!underDeck(r),free,take,roadNear,bank});
  // Real buildings, each kept if the wall, the freeway and the landmarks leave it room.
  const boxesIn=new Map(),standsReal=makeIndex();
  for(const h of siwei?.houses??[])standsReal.addRect(h);
  for(let b of boxes){
    const mid=i=>Math.floor(i/BLOCK);if(!insideOutline(b,outline)||underDeck(b))continue;if(!free(b)||!clear(b,.3)){b=siwei?.near(b)&&!groundOf(b,['school'])&&siwei.trim(b);if(!b)continue;}
    b.ground=groundOf(b,['school'])??null;if(b.ground)(b.ground.boxes??=[]).push(b);take(b);standsReal.addRect(b);const k=mid(b.x)+':'+mid(b.z);if(!boxesIn.has(k))boxesIn.set(k,[]);boxesIn.get(k).push(b);
  }
  // Ground known to be open stays open.
  for(const ring of junction.open)for(let x=Math.min(...ring.map(q=>q.x))+3;x<Math.max(...ring.map(q=>q.x));x+=6)for(let z=Math.min(...ring.map(q=>q.z))+3;z<Math.max(...ring.map(q=>q.z));z+=6)if(insideOutline({x,z},ring))take({x,z,yaw:0,w:6,d:6});
  if(boxes.length)for(const m of waiting)if(!['palace','hospital'].includes(m.kind))settleMark(m);
  // A stop takes the pavement, not the plot behind it: houses there leave out their kerb things.
  const stopAt=makeIndex(),busy=r=>stopAt.near(r.x,r.z,(r.w+r.d)/2).some(o=>overlaps(o,r));
  const stops=planStops(places??{},{streets,clear,free:r=>free(r)&&!busy(r),take:r=>stopAt.addRect(r),open:r=>[r,...corners(r)].every(p=>insideOutline(p,outline)&&!inPool(p)&&!groundOf(p,['school','water','yard']))});
  // Scooters in front of the houses of 四維路, but for a stop, a tree or a pier.
  for(const h of siwei?.houses??[]){const step=solidFootprint({...h,apron:siwei.apron});h.apron=step.d-h.d;h.plain=busy(step)||!clear(step,.12);if(h.plain)h.apron=0;else take({...kerbOf(h),w:h.w-.1});if(!h.plain&&siwei.trees.some(t=>inside(step,t,.8)))h.bare=true;}
  // Paths, benches and play things of the parks, clear of courts, houses, water and streets.
  for(const g of grounds)if(g.kind==='park')g.plan=planPark(g,{inside:p=>insideOutline(p,g.line),free:(p,room)=>!groundOf(p,['pitch','track','water'])&&!inPool(p)&&!roadNear(p,room)&&!underDeck(p)&&!taken.near(p.x,p.z,room+1).some(o=>inside(o,p,room))});
  for(const g of grounds)if(g.kind==='ball')planBall(g,p=>insideOutline(p,g.line));
  for(const g of grounds)for(const t of g.plan?.things??[])take({x:t.x,z:t.z,yaw:t.yaw,w:t.room*1.4,d:t.room*1.4});
  // Walls round the schools, low hedges round the parks, in short pieces that leave the gate free.
  for(const g of grounds){
    if(g.kind!=='school'&&!(g.kind==='park'&&g.area>400))continue;const school=g.kind==='school',d=school?.34:.6;
    g.line.forEach((p,i)=>{
      const q=g.line[(i+1)%g.line.length],l=distance(p,q),n=Math.max(1,Math.round(l/(school?7:9)));if(l<1.2)return;
      const ux=(q.x-p.x)/l,uz=(q.z-p.z)/l,k=insideOutline({x:(p.x+q.x)/2-uz*.6,z:(p.z+q.z)/2+ux*.6},g.line)?1:-1,yaw=Math.atan2(uz*k,-ux*k);
      for(let j=0;j<n;j++){
        const t=(j+.5)/n*l,rect={x:p.x+ux*t-uz*k*.35,z:p.z+uz*t+ux*k*.35,yaw,w:l/n-(school?.02:1.4),d};
        if(!clear(rect,.1)||!free(rect)||underDeck(rect))continue;take(rect);fences.push({...rect,h:school?1.9:.85,ground:g,low:!school});
      }
    });
  }

  // Open land that is fenced off: hoardings round building sites and empty plots, a wall
  // round the depot, hedges round the car parks. A bigger site has a building going up.
  const FENCED={works:[2.4,.12],lot:[2.4,.12],depot:[2.2,.3],parking:[.85,.6],ball:[2.4,.12]},cutEdge=(p,q)=>[p.x,q.x,p.z,q.z].every((v,i,l)=>i>1||Math.abs(v-l[0])<.06&&Math.abs(v/BLOCK-Math.round(v/BLOCK))<.001)||[p.z,q.z].every(v=>Math.abs(v-p.z)<.06&&Math.abs(v/BLOCK-Math.round(v/BLOCK))<.001);
  for(const g of grounds){
    if(!FENCED[g.kind])continue;const [h,d]=FENCED[g.kind];
    if(g.kind==='works'&&g.area>700)for(const [w,l] of [[26,16],[18,13],[13,10]]){
      const e=g.line.map((p,i)=>[p,g.line[(i+1)%g.line.length]]).sort((s,t)=>distance(...t)-distance(...s))[0],r={x:g.x,z:g.z,yaw:Math.atan2(e[1].x-e[0].x,e[1].z-e[0].z)+Math.PI/2,w,d:l};
      if(![r,...corners(r)].every(p=>insideOutline(p,g.line))||!free(r)||!clear(r,2))continue;g.site={...r,floors:3+g.id%7};take(r);break;
    }
    // Two ways in to the ball field, where the streets come closest.
    const doors=g.kind==='ball'?g.line.flatMap((p,i)=>{const q=g.line[(i+1)%g.line.length],n=Math.max(1,Math.round(distance(p,q)/10));return Array.from({length:n},(_,j)=>({x:p.x+(q.x-p.x)*(j+.5)/n,z:p.z+(q.z-p.z)*(j+.5)/n}));}).map(m=>({...m,d:Math.min(99,...streets.near(m.x,m.z,40).map(r=>distanceToSegment(m,r.a,r.b)-r.half))+(g.field&&distance(m,g.field)<17?50:0)})).sort((a,b)=>a.d-b.d).filter((m,i,l)=>l.findIndex(o=>distance(o,m)<45)===i).slice(0,2):[];
    g.line.forEach((p,i)=>{
      const q=g.line[(i+1)%g.line.length],l=distance(p,q),n=Math.max(1,Math.round(l/10));if(l<1.2||cutEdge(p,q))return;
      const ux=(q.x-p.x)/l,uz=(q.z-p.z)/l,k=insideOutline({x:(p.x+q.x)/2-uz*.6,z:(p.z+q.z)/2+ux*.6},g.line)?1:-1,yaw=Math.atan2(uz*k,-ux*k);
      for(let j=0;j<n;j++){
        const t=(j+.5)/n*l,rect={x:p.x+ux*t-uz*k*.35,z:p.z+uz*t+ux*k*.35,yaw,w:l/n-(g.kind==='parking'?1.2:.02),d};
        if(rect.w<.5||!clear(rect,.1)||!free(rect)||underDeck(rect)||doors.some(m=>distance(m,rect)<4))continue;take(rect);fences.push({...rect,h,ground:g,low:g.kind==='parking',net:g.kind==='ball',plain:!['parking','ball'].includes(g.kind)});
      }
    });
  }

  // ---- Blocks, filled in on demand.
  const buildings=[],props=[],beds=[],poles=[],trees=[],listeners=[];
  const keyOf=(i,j)=>i+':'+j,blockAt=p=>[Math.floor(p.x/BLOCK),Math.floor(p.z/BLOCK)],inBlock=new Map(),nodesIn=new Map(),arms=new Map();
  const into=(map,p,item)=>{const k=keyOf(...blockAt(p));if(!map.has(k))map.set(k,[]);map.get(k).push(item);};
  roads.forEach((r,i)=>{r.id=i;into(inBlock,{x:(r.a.x+r.b.x)/2,z:(r.a.z+r.b.z)/2},r);});
  for(const r of roads)for(const [p,q] of [[r.a,r.b],[r.b,r.a]]){if(!arms.has(p))arms.set(p,[]);arms.get(p).push({turn:Math.atan2(q.x-p.x,q.z-p.z),half:r.half});}
  for(const p of arms.keys())into(nodesIn,p,p);
  const xs=outline.map(p=>p.x),zs=outline.map(p=>p.z),[i0,j0]=blockAt({x:Math.min(...xs)-20,z:Math.min(...zs)-20}),[i1,j1]=blockAt({x:Math.max(...xs)+20,z:Math.max(...zs)+20});
  const onMap=(i,j)=>i>=i0&&i<=i1&&j>=j0&&j<=j1;
  const TOWERS=[0xb08d74,0xc9bda8,0x9c8574,0xd6d0c4,0xa9a9a4,0xbfa58e,0x8d9296,0xe0dbd0];
  const west=network.at([716,313]),rank={main:0,market:1,street:2,lane:3,culvert:4};
  const rows=new Map();for(const h of siwei?.houses??[])into(rows,h,h);
  const facade=look=>rand()<.13?{wall:pick([0x9c5a44,0xa8674e,0x8f5b4a]),surf:3}:{wall:pick(WALLS[look]),surf:[12,12,12,1,14][Math.floor(rand()*5)]};
  // Which shops have their real spot in front of a house, nearest its middle first.
  const shopsAt=(rect,look)=>{
    const s=Math.sin(rect.yaw),c=Math.cos(rect.yaw),fx=rect.x+s*rect.d/2,fz=rect.z+c*rect.d/2,out=[];
    for(const q of shops.near(fx,fz,rect.w/2+13)){const x=q.x-fx,z=q.z-fz,u=x*c-z*s,v=x*s+z*c;if(Math.abs(u)<=rect.w/2&&v>-5&&v<(look==='main'||look==='market'?12:5))out.push({u,trade:q.trade});}
    return out.sort((a,b)=>Math.abs(a.u)-Math.abs(b.u));
  };
  const nameOf=(rect,reach=0)=>{
    const s=Math.sin(rect.yaw),c=Math.cos(rect.yaw);let best=null;
    for(const m of marks){const x=m.x-rect.x,z=m.z-rect.z;if(Math.abs(x)+Math.abs(z)>90)continue;const u=Math.abs(x*c-z*s)-rect.w/2,v=Math.abs(x*s+z*c)-rect.d/2;if(u<reach&&v<reach&&(!best||Math.max(u,v)<best.k))best={k:Math.max(u,v),m};}
    return best?.m??null;
  };
  // The house a temple, church or office on record belongs to: the first one its spot falls on,
  // or stands right in front of or behind.
  const OFFICE=/派出所|分局|分隊|消防隊|圖書館|閱覽室|活動中心|事務所|稽徵處/;
  const moveIn=(h,rect,m=nameOf({...rect,d:rect.d+9},.5))=>{if(m&&!m.used){m.used=true;h.mark=m;if(m.kind==='temple'||m.kind==='public'){h.sign=h.sign2=h.blade=h.blade2=h.up=-1;h.shutter=false;h.curb=0;h.awning=-1;if(h.floors>6)h.floors=6;if(h.strip==='tree'||h.strip==='bare')h.strip='none';}}};
  const EVERYDAY=[1,2,3,3,3,4,6,7,9,12,13,14,15,17,19,21,22,25,30,30,31,34];
  // 巷, 弄 and unnamed lanes; a narrow 街 with a name of its own is a shopping street.
  const alley=road=>road.look==='lane'&&(!road.name||/[巷弄]/.test(road.name));
  const home=(rect,id,look,floors,tone,greenery)=>({...rect,id,look,lane:true,floors,gable:false,...facade(tone),sign2:-1,blade:-1,blade2:-1,up:-1,canopy:Math.floor(rand()*7),stall:Math.floor(rand()*5),
    shutter:rand()<.35,grille:rand()<.8,balcony:rand()<.42,shed:rand()<.5,tank:rand()<.6,strip:greenery&&rand()<.45?'tree':'scooters'});
  // What every house needs besides its place: colours, fittings and the signs it hangs out.
  const dress=(rect,look,tone,floors,greenery,id,lane=false)=>{
    const list=shopsAt(rect,look);
    // No record of a shop here: on busy streets some fronts still get an everyday one.
    // A back lane without a shop is a row of homes.
    if(!list.length&&!lane&&rand()<({main:.42,market:.6,arcade:.14}[look]??.05))list.push({u:0,trade:pick(EVERYDAY),guess:true});
    const hang=i=>list[i]?signOf(list[i].trade,rand()):-1,first=hang(0),second=hang(1),third=hang(2);
    if(lane)return {...home(rect,id,look,floors,tone,greenery),shops:list,sign:first,blade:first>=0&&id%4===0?first:-1};
    return {...rect,id,look,floors,gable:look==='market'&&floors===1,...facade(tone),shops:list,
      sign:first,sign2:rect.w>8.4?second:-1,blade:second>=0&&rect.w<=8.4?second:first>=0&&rand()<(look==='street'?.35:.85)?first:-1,blade2:third,up:list.length>1&&look==='main'&&floors>3?hang(list.length-1):-1,
      canopy:Math.floor(rand()*7),stall:Math.floor(rand()*5),shutter:first<0&&rand()<.6,grille:rand()<.7,balcony:rand()<.3,shed:rand()<.4,tank:rand()<.5,
      strip:greenery&&rand()<.45?'tree':pick(['scooters','scooters','bare','tree','bare'])};
  };
  // The strip of kerb where scooters stand, without the house behind it.
  const kerb=(step,b)=>({x:step.x+Math.sin(b.yaw)*(b.d/2+.05),z:step.z+Math.cos(b.yaw)*(b.d/2+.05),yaw:b.yaw,w:b.w,d:step.d-b.d-.05});
  const arcaded=(b,rect)=>{
    delete b.apron;Object.assign(b,{awning:rand()<.5?Math.floor(rand()*4):-1,banner:-1,curb:0,scooters:rand()<.3?1+Math.floor(rand()*3):0});
    const wanted=1+Math.floor(rand()*Math.max(1,Math.floor((rect.w-.4)/1.9))),step=solidFootprint({...b,curb:1});if(rand()<.6&&clear(step,.12)&&free(kerb(step,b))&&!busy(kerb(step,b)))b.curb=wanted;
    return b.curb?kerb(step,b):null;
  };
  // Sides of a real building that look onto a street, best street first.
  const WORTH={main:7,market:6,street:2.5,lane:0,culvert:-99};
  function sides(b){
    const out=[];
    for(let k=0;k<4;k++){
      const yaw=b.yaw+k*Math.PI/2,s=Math.sin(yaw),c=Math.cos(yaw),w=k%2?b.d:b.w,d=k%2?b.w:b.d;let best=null;
      for(const t of w>14?[-.3,0,.3]:[0]){
        const m={x:b.x+s*d/2+c*w*t,z:b.z+c*d/2-s*w*t};
        for(const r of streets.near(m.x,m.z,20)){
          const l=distance(r.a,r.b),ux=(r.b.x-r.a.x)/l,uz=(r.b.z-r.a.z)/l;if(Math.abs(ux*s+uz*c)>.5)continue;
          const q=Math.max(0,Math.min(1,((m.x-r.a.x)*ux+(m.z-r.a.z)*uz)/l)),dx=r.a.x+(r.b.x-r.a.x)*q-m.x,dz=r.a.z+(r.b.z-r.a.z)*q-m.z,e=Math.hypot(dx,dz)-r.half;
          if(dx*s+dz*c<=0||e>(r.look==='main'?13:6.5)||r===undefined)continue;
          const score=e-WORTH[r.look]-Math.min(6,w*.12);if(!best||score<best.score)best={score,road:r,e};
        }
      }
      if(best){// Nothing may stand between the wall and the street.
        const e=Math.max(.3,best.e-.5),screen={x:b.x+s*(d/2+e/2+.1),z:b.z+c*(d/2+e/2+.1),yaw,w:w*.5,d:e*.8};
        if(!standsReal.near(screen.x,screen.z,(screen.w+screen.d)/2).some(o=>o!==b&&overlaps(o,screen)))out.push({...best,yaw,w,d});
      }
    }
    return out.sort((p,q)=>p.score-q.score);
  }
  // A real outline becomes a row of houses, one tall block or something behind the row.
  function dwell(b,out,back){
    if(b.ground||b.use==='school'){if(b.ground)b.ground.blocks=(b.ground.blocks??0)+1;back.push({...b,kind:'school',wall:0xd9d4c6});return;}
    const mark=b.use==='temple'||b.use==='public'||b.w*b.d>90?nameOf(b,b.use==='temple'?6:1):null,list=sides(b),base=rand(),tone=list[0]?.road.look==='main'?'main':'street';
    if(b.use==='temple'&&mark?.kind!=='church'&&list[0]&&b.w*b.d>28){const f=list[0];if(mark)mark.used=true;back.push({x:b.x,z:b.z,yaw:f.yaw,w:f.w,d:f.d,kind:'shrine',floors:1,wall:0xb0a58f,mark});return;}
    const s0=list[0],big=b.floors>=7&&b.w*b.d>110||mark&&mark.kind!=='temple'||b.w>19&&b.d>19||b.use==='works'&&b.w*b.d>260;
    if(!s0||big){
      const f=s0??{yaw:b.yaw,w:b.w,d:b.d},rect={x:b.x,z:b.z,yaw:f.yaw,w:f.w,d:f.d};
      if(!s0&&!big||!s0){back.push({...rect,kind:'flats',use:b.use,floors:b.floors,wall:b.use==='works'?pick([0xb7bfc4,0xa9b4a8,0xc9c6bd]):pick(b.floors>6?TOWERS:WALLS.street),modern:b.floors>6});return;}
      if(mark)mark.used=true;const list=shopsAt(rect,s0.road.look).sort((p,q)=>p.u-q.u);
      out.push({...rect,id:b.id,real:true,look:'tower',use:b.use,floors:b.floors,wall:b.use==='works'?pick([0xb7bfc4,0xa9b4a8,0xc9c6bd]):pick(TOWERS),surf:0,modern:b.floors>6,mark,road:s0.road.look,side:list,shops:list,sign:list.length?signOf(list[0].trade,base):-1,signs:list.map(q=>signOf(q.trade,rand())),blade:-1,blade2:-1,shutter:!list.length,ends:[...sides(b)].slice(1).map(q=>q.yaw)});return;
    }
    // Two rows back to back where both long sides have a street of their own.
    const twin=list.find(q=>q!==s0&&Math.abs(Math.sin(q.yaw-s0.yaw))<.1),halves=twin&&s0.d>=12.5?[[s0,s0.d/2],[twin,s0.d/2]]:[[s0,s0.d]];
    for(const [f,d] of halves){
      const look0=f.road.look,look=look0==='street'||look0==='lane'?(b.x<west.x&&b.z<west.z?'street':'arcade'):look0,tone=look==='arcade'?'street':look,greenery=rand()<.4;
      const n=Math.max(1,Math.round(f.w/(look==='main'?5.8:4.9))),w=f.w/n,s=Math.sin(f.yaw),c=Math.cos(f.yaw),off=(f.d-d)/2;
      for(let i=0;i<n;i++){
        const u=-f.w/2+w*(i+.5),rect={x:b.x+c*u+s*off,z:b.z-s*u+c*off,yaw:f.yaw,w:w-.02,d:d-.02},floors=b.floors;
        const h=dress(rect,look,tone,floors,greenery,b.id*8+i,alley(f.road));h.real=true;if(!i)h.mark=null;
        let bay=look==='arcade'?arcaded(h,rect):null;
        if(look!=='street'&&look!=='arcade'){// The pavement strip needs its own room before the front.
          const {apron}=STRIP[look0],strip={x:rect.x+s*(rect.d/2+apron/2+.04),z:rect.z+c*(rect.d/2+apron/2+.04),yaw:rect.yaw,w:rect.w-.1,d:apron};
          if(clear(strip,.12)&&free(strip)&&!groundOf(strip)){h.apron=apron;take({...strip,w:rect.w+.1,d:apron+.1});if(busy(strip))h.strip='none';}else{h.strip='none';if(look==='market'){h.look='arcade';bay=arcaded(h,rect);}}
        }
        if(bay)take(bay);
        moveIn(h,rect);
        out.push(h);standing.addRect(h);
      }
    }
  }
  function* front(road,out){
    if(road.look==='culvert'||siwei&&road.name===SIWEI)return;
    rand=random(seed+road.id*7919);
    const len=distance(road.a,road.b),homely=(road.a.x+road.b.x)/2<west.x&&(road.a.z+road.b.z)/2<west.z;
    // 三重 back streets are arcaded shop houses; 蘆洲 ones are plain fronts with plants.
    const look=road.look==='street'||road.look==='lane'?(homely?'street':'arcade'):road.look,tone=look==='arcade'?'street':look;
    const {gap,apron}=look==='arcade'?{gap:ARCADE_GAP,apron:0}:STRIP[road.look],greenery=rand()<.4;
    const add=(rect,s)=>{
      const roll=rand(),on=storeysAt(rect,roll),floors=on??(look==='market'?(roll<.16?1:roll<.5?3:roll<.85?4:6):look==='main'?(rect.w>8.5?6+Math.floor(rand()*rand()*8):4+Math.floor(rand()*2)):look==='arcade'?3+Math.floor(rand()*3):4+Math.floor(rand()*2));
      const b=dress(rect,look,tone,floors,greenery,road.id*64+out.length%64,alley(road));if(look==='arcade')arcaded(b,rect);else if(busy(solidFootprint(b)))b.strip='none';
      moveIn(b,rect);out.push(b);take(solidFootprint(b));standing.addRect(b);
    };
    const fits=r=>![r,...corners(r)].some(p=>groundOf(p))&&!inGreen(r)&&dry(r)&&clear(r,.8)&&free(r)&&!underDeck(r)&&(!apron||clear(solidFootprint(r),.12)&&free(solidFootprint(r)));
    // A dead-end lane (無尾巷) stops at somebody's front door.
    for(const [p,q] of [[road.a,road.b],[road.b,road.a]])if(arms.get(p).length===1){
      const ux=(p.x-q.x)/len,uz=(p.z-q.z)/len;
      for(const [w,d] of [[road.half*2+1.4,8],[road.half*2-.4,6],[4.6,5.4]]){const off=road.half+gap+d/2,r={x:p.x+ux*off,z:p.z+uz*off,yaw:Math.atan2(-ux,-uz),w,d,apron};if(fits(r)&&!busy(r)){add(r);break;}}
    }
    for(const side of [1,-1]){
      if(rim.get(road)===side)continue;
      let s=-1.5;
      while(s<len-2){
        const wide=look==='main'&&rand()<(road.wide?.55:.3),w=wide?9.5+rand()*5:look==='market'?4.2+rand()*2.2:look==='main'?6+rand()*2.4:5+rand()*2.4,depth=look==='main'?9+rand()*3:look==='arcade'?8+rand()*2:7+rand()*2;
        let rect=null;
        // Beside a stop the house steps back to leave it the pavement.
        for(const [a,b,back] of [[w,depth,0],[Math.min(w,4.8),5.4,0],[w,depth-1.2,1.6],[Math.min(w,4.8),5.4,1.6]]){const r={...lot(road,side,s,a,b,gap+back),apron};if(back&&!busy({...lot(road,side,s,a,b,gap),d:b+1}))break;if(fits(r)&&!busy(r)){rect=r;break;}}
        if(!rect){s+=2.4;continue;}
        add(rect);s+=rect.w+(rand()<.07?1.7+rand()*1.2:.04);
      }
      yield;
    }
  }
  const near8=(i,j,use)=>{for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)if((a!==i||b!==j)&&onMap(a,b))use(a,b);};
  // Blocks are dealt four colours like a chessboard; one waits only for neighbours of
  // a lower colour, so the outcome never depends on the order they are asked for.
  const colour=(i,j)=>(i&1)+(j&1)*2,behind=new Map(),fronts=new Map(),filled=new Map();
  function* houses(i,j){
    const k=keyOf(i,j);if(fronts.has(k))return;
    const first=[];near8(i,j,(a,b)=>{if(colour(a,b)<colour(i,j))first.push([a,b]);});
    for(const [a,b] of first)yield* houses(a,b);
    const out=[],back=[];rand=random(seed+(i+512)*8191+j*127);
    let n=0;for(const b of boxesIn.get(k)??[]){dwell(b,out,back);if(++n%12===0)yield;}behind.set(k,back);
    for(const t of siwei?.tall??[])if(keyOf(...blockAt(t))===k)back.push({...t,kind:'flats',use:'house',modern:true});
    for(const h of rows.get(k)??[]){
      const {row,round,side,plain,bare,n:nth,...rect}=h,b=likeThePicture(dress(rect,'main','main',h.floors,false,70000+nth),h);
      if(row.trade!==undefined&&b.sign<0){b.sign=signOf(row.trade,rand());b.shutter=false;}if(!b.sign2)b.sign2=-1;b.strip=plain||bare?'none':'scooters';b.awning??=-1;moveIn(b,rect);out.push(b);standing.addRect(b);
    }
    for(const r of (inBlock.get(k)??[]).slice().sort((p,q)=>rank[p.look]-rank[q.look]||q.half-p.half||p.id-q.id))yield* front(r,out);
    // A temple, church or public office in the middle of the block shows itself at the nearest house on a street,
    // rather one without a shop.
    for(const m of marks)if(!m.used&&(m.kind==='temple'||m.kind==='church'||m.kind==='public'&&OFFICE.test(m.name))&&keyOf(...blockAt(m))===k){
      // Its own big building, here or next door, keeps the name.
      let own=false;const look=(a,c)=>{for(const b of boxesIn.get(keyOf(a,c))??[])if(b.w*b.d>90&&distance(b,m)<60&&nameOf(b,1)===m&&sides(b).length)own=true;};look(i,j);near8(i,j,look);if(own)continue;
      let best=null;for(const h of out){if(h.mark||h.look==='market'||h.look==='tower')continue;const d=distance(h,m)-h.d/2+(h.shops?.length?5:0);if(d<(m.kind==='temple'?40:25)&&(!best||d<best.d))best={d,h};}
      if(best)moveIn(best.h,best.h,m);
    }
    fronts.set(k,out);
  }
  const groundsIn=(i,j)=>grounds.filter(g=>['park','school','lawn','verge'].includes(g.kind)&&g.box[0]<(i+1)*BLOCK&&g.box[2]>i*BLOCK&&g.box[1]<(j+1)*BLOCK&&g.box[3]>j*BLOCK);
  // Behind the street fronts, where no source knows a building: walk-up flats in the grain of
  // the houses around, sheds among the works, and a tree where nothing fits.
  function* behindRows({i,j,props,trees}){
    const STEP=7;let n=0;
    for(let u=Math.ceil(i*BLOCK/STEP);u*STEP<(i+1)*BLOCK;u++)for(let v=Math.ceil(j*BLOCK/STEP);v*STEP<(j+1)*BLOCK;v++){
      if(++n%40===0)yield;
      const p={x:u*STEP,z:v*STEP},roll=rand(),size=rand(),tall=rand(),tone=rand();
      if(!insideOutline(p,outline)||inGreen(p)||inPool(p)||groundOf(p)||underDeck(p)||taken.near(p.x,p.z,1).some(o=>inside(o,p,1.2))||roadNear(p,4))continue;
      let kin=null,big=0,count=0;for(const o of standsReal.near(p.x,p.z,70)){const e=distance(o,p);count++;if(o.w*o.d>420)big++;if(!kin||e<kin.e)kin={e,o};}
      const works=!!groundOf(p,['industry'])||count>2&&big/count>.4;let yaw=kin?.o.yaw;
      if(yaw===undefined){let best=null;for(const r of streets.near(p.x,p.z,90)){const e=distanceToSegment(p,r.a,r.b);if(!best||e<best.e)best={e,r};}yaw=best?Math.atan2(best.r.b.x-best.r.a.x,best.r.b.z-best.r.a.z)+Math.PI/2:0;}
      if(roll<.12){const t={...p,size:.7+size*.5};if(!roadNear(t,3)&&!inPool(t)&&!taken.near(t.x,t.z,3.4).some(o=>inside(o,t,2.2)))trees.push(t);continue;}
      for(const [w,d] of works?[[30+size*14,16+tall*8],[19,13],[11,9]]:[[17+size*9,11+tall*2],[12,10],[7.5,8]]){
        const rect={...p,yaw,w,d};
        if([rect,...corners(rect)].some(q=>groundOf(q)||!insideOutline(q,outline))||inGreen(rect)||!dry(rect)||!clear(rect,1.6)||!free({...rect,w:w+(works?7:2.6),d:d+(works?6:3.4)})||underDeck(rect))continue;
        const floors=works?(tone<.7?2:3):storeysAt(rect,tone)??(tall<.08?9+Math.floor(size*5):w<9?2+Math.floor(tone*3):4+Math.floor(tone*1.7));
        props.push({...rect,kind:'flats',use:works?'works':'house',floors,modern:floors>6,guess:true,wall:works?pick([0xb7bfc4,0xa9b4a8,0xc9c6bd,0x9fb0ba]):pick(floors>6?TOWERS:WALLS.street)});take(rect);break;
      }
    }
  }
  function* fill(i,j){
    const k=keyOf(i,j);if(filled.has(k))return;
    yield* houses(i,j);const all=[];near8(i,j,(a,b)=>all.push([a,b]));for(const [a,b] of all)yield* houses(a,b);
    for(const [a,b] of all)if(colour(a,b)<colour(i,j))yield* fill(a,b);
    const block={key:k,i,j,buildings:fronts.get(k),props:behind.get(k).slice(),corners:[],poles:[],trees:[],cars:[]};
    rand=random(seed+(i+512)*4099+j*31);
    // Flats fill the middle of the blocks; along the flood channel there are only trees.
    for(let u=Math.ceil(i*BLOCK/GRID);u*GRID<(i+1)*BLOCK;u++){
      for(let v=Math.ceil(j*BLOCK/GRID);v*GRID<(j+1)*BLOCK;v++){
        const x=u*GRID,z=v*GRID,jx=(rand()-.5)*6,jz=(rand()-.5)*6,w=13+rand()*7,d=11+rand()*5,floors=5+Math.floor(rand()*rand()*13),wall=pick([0xcfc6b8,0xb9bcb8,0xd8cdb9,0xb58f80,0xc4ccd0,0xa9a094]);
        if(!insideOutline({x,z},outline))continue;
        if(inGreen({x,z})){const t={x:x+jx*1.5,z:z+jz*1.5,size:.8+floors*.03};if(floors%3===0&&!inPool(t)&&!inPool({x:t.x+5,z:t.z})&&!inPool({x:t.x-5,z:t.z})&&!roadNear(t,4)&&!underDeck(t))block.trees.push(t);continue;}
        if(boxes.length)continue;const near=streets.near(x,z,56);if(!near.length)continue;
        let best=null;for(const r of near){const e=distanceToSegment({x,z},r.a,r.b);if(!best||e<best.d)best={d:e,r};}
        const rect={x:x+jx,z:z+jz,yaw:Math.atan2(best.r.b.x-best.r.a.x,best.r.b.z-best.r.a.z),w,d};
        if(best.d>70||!insideOutline(rect,outline)||inGreen(rect)||!dry(rect)||!clear(rect,9)||!free(rect)||underDeck(rect))continue;
        block.props.push({...rect,kind:'flats',floors,wall});take(rect);
      }
      yield;
    }
    if(boxes.length)yield* behindRows(block);
    for(const g of grounds)if(g.kind==='parking'&&Math.floor(g.x/BLOCK)===i&&Math.floor(g.z/BLOCK)===j)for(const p of baysOf(g)){
      const roll=rand(),hue=rand(),turn=rand()<.7?Math.PI:0,c={x:p.x,z:p.z,yaw:p.yaw+turn,w:1.8,d:4.6};if(roll<.34||!free(c))continue;
      block.cars.push({...c,long:roll>.93,hex:PAINT[Math.floor(hue*8)]});
    }
    for(const p of shade.bays)if(Math.floor(p.x/BLOCK)===i&&Math.floor(p.z/BLOCK)===j){
      const roll=rand(),hue=rand(),c={x:p.x,z:p.z,yaw:p.yaw+(rand()<.7?Math.PI:0),w:1.8,d:4.6};if(roll<.4||!free(c))continue;
      block.cars.push({...c,long:roll>.93,hex:PAINT[Math.floor(hue*8)]});
    }
    // Trees of the parks and along the inside of the school walls.
    for(const g of groundsIn(i,j)){
      const [x0,z0,x1,z1]=g.box,step={park:8.5,school:6.5,lawn:11,verge:15}[g.kind],edge=p=>g.line.reduce((m,q,n)=>Math.min(m,distanceToSegment(p,q,g.line[(n+1)%g.line.length])),1e9);
      for(let u=Math.max(Math.ceil(x0/step),Math.ceil(i*BLOCK/step));u*step<Math.min(x1,(i+1)*BLOCK);u++)for(let v=Math.max(Math.ceil(z0/step),Math.ceil(j*BLOCK/step));v*step<Math.min(z1,(j+1)*BLOCK);v++){
        const t={x:u*step+(rand()-.5)*5,z:v*step+(rand()-.5)*5,size:.75+rand()*.55},roll=rand();if(!insideOutline(t,g.line)||inPool(t)||g.kind!=='school'&&roll<(g.kind==='park'?.22:.45)||underDeck(t))continue;
        const e=edge(t);if(e<1.7||g.kind==='school'&&e>7||groundOf(t,['pitch','track'])||roadNear(t,2)||inPool(t)||onPaving(g.plan,t)||taken.near(t.x,t.z,3).some(o=>inside(o,t,1.9)))continue;
        if(g.kind==='school'){t.size*=1.05;t.fir=(g.id*7+u)%3===0||g.name==='五華國小';}block.trees.push(t);
      }
      yield;
    }
    // Tight corners get a planted bed instead of bare ground.
    for(const p of nodesIn.get(k)??[]){
      const list=arms.get(p).slice().sort((a,b)=>a.turn-b.turn);
      list.forEach((a,n)=>{
        const b=list[(n+1)%list.length],open=(b.turn-a.turn+Math.PI*2)%(Math.PI*2)||Math.PI*2;if(open>2.6)return;
        const mid=a.turn+open/2,start=Math.max(a.half,b.half)/Math.sin(open/2);
        for(let s=start+1.5;s<start+34;s+=2.6)for(const size of [4.4,3,1.9]){
          const bed={x:p.x+Math.sin(mid)*s,z:p.z+Math.cos(mid)*s,yaw:mid,w:size,d:size};
          if(!clear(bed,1.5)||!dry(bed)||!free({...bed,w:size+1.2,d:size+1.2})||underDeck(bed)||busy(bed)||groundOf(bed))continue;
          block.corners.push(bed);take(bed);standing.addRect(bed);break;
        }
      });
    }
    yield;
    for(const road of inBlock.get(k)??[]){
      const len=distance(road.a,road.b),ux=(road.b.x-road.a.x)/len,uz=(road.b.z-road.a.z)/len,side=rim.get(road)===1?-1:1,off=side*(road.half+(STRIP[road.look]?.apron?.62:.6)),step=road.look==='main'?28:road.look==='lane'?34:24;
      let last=null,n=road.id;if(road.look==='culvert')continue;const lamp=siwei&&road.name===SIWEI;
      // A divided street is lit from its middle, without wires: one mast with two arms.
      const strip=medianAt.near((road.a.x+road.b.x)/2,(road.a.z+road.b.z)/2,len/2).filter(m=>m.road===road);
      if(strip.length){strip.forEach((m,i)=>{if(i%2===0||m.d>18)block.poles.push({x:m.x,z:m.z,nx:-uz,nz:ux,span:0,road,lamp:true,mast:true,next:null});});continue;}
      for(let s=9;s<len-6;s+=step){
        const p={x:road.a.x+ux*s-uz*off,z:road.a.z+uz*s+ux*off};
        if(roadNear(p,.3)||busy({...p,yaw:0,w:.7,d:.7})||standing.near(p.x,p.z,.5).some(l=>l.look===undefined&&overlaps(l,{...p,yaw:0,w:.6,d:.6})))continue;
        const pole={...p,nx:-uz*side,nz:ux*side,span:Math.abs(off)*2,road,lamp:n++%2===0||!!lamp,next:null};if(lamp){pole.steel=true;if(underDeck(p))continue;}else{if(last)last.next=pole;last=pole;}block.poles.push(pole);
      }
    }
    for(const b of block.buildings)b.flank=flanks(b);
    for(const t of siwei?.trees??[])if(keyOf(...blockAt(t))===k)block.trees.push({x:t.x,z:t.z,size:t.size});
    filled.set(k,block);buildings.push(...block.buildings);props.push(...block.props);beds.push(...block.corners);poles.push(...block.poles);trees.push(...block.trees);
    for(const f of listeners)f(block);
  }
  for(const l of landmarks)standing.addRect(l);
  // Side walls of a house that look onto a street: 1 the right one, 2 the left one, 3 both.
  function flanks(b){
    if(b.look==='tower'||b.look==='market'||b.floors<2)return 0;const s=Math.sin(b.yaw),c=Math.cos(b.yaw);let out=0;
    for(const e of [1,-1]){
      const nx=c*e,nz=-s*e,m={x:b.x+nx*b.w/2,z:b.z+nz*b.w/2};
      const r=streets.near(m.x,m.z,18).find(r=>{const l=distance(r.a,r.b),k=distanceToSegment(m,r.a,r.b)-r.half;return k<(r.look==='main'?8.5:3.8)&&Math.abs((r.b.x-r.a.x)*nx+(r.b.z-r.a.z)*nz)<l*.62&&distanceToSegment({x:m.x+nx*2,z:m.z+nz*2},r.a,r.b)<distanceToSegment(m,r.a,r.b);});
      if(r&&![-.3,0,.3].some(t=>{const p={x:m.x+nx*1.1+s*b.d*t,z:m.z+nz*1.1+c*b.d*t};return standing.near(p.x,p.z,.3).some(o=>o!==b&&(o.look||o.kind)&&inside(o,p));}))out|=e>0?1:2;
    }
    return out;
  }
  let job=null;
  const farOf=(i,j,p)=>Math.hypot((i+.5)*BLOCK-p.x,(j+.5)*BLOCK-p.z);
  // Fill blocks whose middle is within range, nearest first, for at most so many
  // milliseconds. True once there is nothing left to do.
  function work(p,range,budget=Infinity){
    const until=performance.now()+budget,r=Math.ceil(range/BLOCK),[ci,cj]=blockAt(p);
    for(;;){
      if(!job){
        let best=null;for(let i=ci-r;i<=ci+r;i++)for(let j=cj-r;j<=cj+r;j++){if(!onMap(i,j)||filled.has(keyOf(i,j)))continue;const d=farOf(i,j,p);if(d<range&&(!best||d<best.d))best={i,j,d};}
        if(!best)return true;job=fill(best.i,best.j);
      }
      if(job.next().done)job=null;
      if(performance.now()>until)return false;
    }
  }
  const all=()=>{work({x:0,z:0},1e5);};

  // Bridges, and streets that go on beyond the wall, are closed at the flood wall.
  const barriers=network.bridges.map((b,i)=>{
    const d=distance(b.at,b.out)||1,ux=(b.out.x-b.at.x)/d,uz=(b.out.z-b.at.z)/d,half=6.4,s=ways[i].end;
    return {name:b.name,gate:b.gate,x:b.at.x+ux*s,z:b.at.z+uz*s,yaw:Math.atan2(ux,uz),w:half*2+1.9,d:.8,half,at:b.at};
  });
  // Below the freeway nothing grows: it is paved, and much of it a car park (which stretches is
  // a guess). Planted beds run along both sides where the light gets in.
  const shade={beds:[],bays:[]};
  {
    const STEP=6,BEDS=[[-20,4.4],[20,4.4]];let run=0;
    for(let i=1;i<freeway.path.length;i++){
      const a=freeway.path[i-1],b=freeway.path[i],len=distance(a,b),ux=(b.x-a.x)/len,uz=(b.z-a.z)/len,yaw=Math.atan2(ux,uz),at=(s,o)=>({x:a.x+ux*s-uz*o,z:a.z+uz*s+ux*o});
      const verge=(s,o,w,d,room)=>[[-1,-1],[1,-1],[1,1],[-1,1],[0,0]].every(([p,q])=>{const c=at(s+q*d/2,o+p*w/2);return groundOf(c)?.kind==='verge'&&!roadNear(c,room);});
      for(const [o,w] of BEDS){let from=null;for(let s=0;s<=len+STEP;s+=STEP){const ok=s+STEP<=len&&verge(s+STEP/2,o,w,STEP,1)&&free({...at(s+STEP/2,o),yaw,w,d:STEP});if(ok&&from===null)from=s;if(!ok&&from!==null){shade.beds.push({...at((from+s)/2,o),yaw,w,d:s-from-.8});from=null;}}}
      for(let s=2;s<len-2;s+=2.6,run+=2.6){if(Math.floor(run/90)%3===2)continue;for(const side of [-1,1]){const p=at(s,side*5.7);if(!bank?.holds(p,2.6)&&verge(s,side*5.7,4.8,2.6,2.5)&&verge(s,0,5,2.6,1))shade.bays.push({...p,yaw:yaw+side*Math.PI/2,n:shade.bays.length});}}
    }
  }
  const surfaces=roads.filter(r=>STRIP[r.look]?.apron).map(r=>({a:r.a,b:r.b,inner:r.half,outer:r.half+STRIP[r.look].gap,look:r.name===SIWEI?'grey':r.look,skip:rim.get(r)}));
  return {junction,medians,bank,siwei,shade,stations,stops,lights:places?.lights??null,roads,buildings,landmarks,props,corners:beds,poles,trees,barriers,walls,freeway,rail,surfaces,blocks:[],parked:[],landmark:null,outline,greens:network.greens,pools:network.pools,inPool,lost,grounds,tracks:places?.tracks??[],fences,marks,groundOf,streets,roadNear,
    // Blocks: work() fills them near a point, all() everywhere, onBlock() hears of each.
    work,all,onBlock(f){listeners.push(f);},filled:(i,j)=>!onMap(i,j)||filled.has(keyOf(i,j)),
    stands:(p,grow=0)=>standing.near(p.x,p.z,grow+.1).some(b=>inside(b,p,grow)),
    walkOffset:road=>road.look==='main'?STRIP.main.gap+1.05:road.look==='culvert'?1.05:-.5,rim};
}
