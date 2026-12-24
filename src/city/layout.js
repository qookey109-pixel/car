// Street fronts for the whole city, laid out once as plain numbers. A small grid
// index keeps every check local, so sixty kilometres of street take well under a
// second. Shops, houses and landmark shapes are invented; only the street plan and
// the names follow the real place.
import {distance,distanceToSegment} from '../sanchong/courses.js';
import {corners,overlaps,random,solidFootprint} from '../sanchong/layout.js';
import {STRIP} from '../luzhou/layout.js';

const SIGNS=32,ARCADE_GAP=.9;
const WALLS={
  market:[0xd8d2c4,0xc9c3b6,0xe3dccb,0xb9b2a6,0xc98a86,0xd9c7a8,0xbfc7c2,0xa9785f],
  main:[0xe4ddcf,0xcfc8ba,0xd8c3a6,0xb8c4c6,0xc98a86,0xd9d6cc,0xb7a48c,0x9fa8a6],
  street:[0xe5dccb,0xcdd3ca,0xd5bfa2,0xc6cfd6,0xbfae98,0xddd8cc]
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

export function buildCityLayout(network,{seed=1224}={}){
  const {roads}=network,rand=random(seed),pick=list=>list[Math.floor(rand()*list.length)];
  const streets=makeIndex(),taken=makeIndex(),blocked=[];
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
  const take=rect=>taken.addRect(rect);

  const outline=network.outline,outer=(r,side)=>{
    const len=distance(r.a,r.b)||1,nx=-(r.b.z-r.a.z)/len*side,nz=(r.b.x-r.a.x)/len*side;
    return !insideOutline({x:(r.a.x+r.b.x)/2+nx*(r.half+4),z:(r.a.z+r.b.z)/2+nz*(r.half+4)},outline);
  };
  // The flood wall (堤防) along every street that rims the city.
  const walls=[],rim=new Map();
  for(const r of roads){
    const mid={x:(r.a.x+r.b.x)/2,z:(r.a.z+r.b.z)/2};
    if(!outline.some((p,i)=>distanceToSegment(mid,p,outline[(i+1)%outline.length])<14))continue;
    for(const side of [1,-1])if(outer(r,side))rim.set(r,side);
  }
  const ways=network.bridges.map(b=>{const d=distance(b.at,b.out)||1;return {a:b.at,b:{x:b.at.x+(b.out.x-b.at.x)/d*60,z:b.at.z+(b.out.z-b.at.z)/d*60}};});
  for(const [r,side] of rim){
    const len=distance(r.a,r.b),ux=(r.b.x-r.a.x)/len,uz=(r.b.z-r.a.z)/len,off=side*(r.half+1.7),yaw=Math.atan2(uz*side,-ux*side);
    const at=s=>({x:r.a.x+ux*s-uz*off,z:r.a.z+uz*s+ux*off});
    let from=-1.2;const end=len+1.2,put=to=>{for(let s=from;to-s>.5;s+=30){const e=Math.min(to,s+30),wall={...at((s+e)/2),yaw,w:e-s+.05,d:1.1};walls.push(wall);take({...wall,d:3});}};
    for(let s=-1.2;s<=end;s+=.5)if(roadNear(at(s),.75)||ways.some(w=>distanceToSegment(at(s),w.a,w.b)<7.6)){if(from<s-.6)put(s-.5);from=s+.5;}
    put(end);
  }
  const facing=(a,b,n)=>{const l=distance(a,b)||1,x=-(b.z-a.z)/l,z=(b.x-a.x)/l,k=(n.x-a.x)*x+(n.z-a.z)*z<0?-1:1;return Math.atan2(x*k,z*k);};
  // Where the rim bends outward the two walls leave a wedge open; close it.
  const ends=new Map();
  for(const [r,side] of rim){
    const len=distance(r.a,r.b),off=side*(r.half+1.7),nx=-(r.b.z-r.a.z)/len*off,nz=(r.b.x-r.a.x)/len*off;
    for(const n of [r.a,r.b]){if(!ends.has(n))ends.set(n,[]);ends.get(n).push({x:n.x+nx,z:n.z+nz});}
  }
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
  // Freeway columns stand clear of the streets under the deck.
  const freeway={path:network.freeway,half:13,columns:[]};
  const way=network.freeway;
  const underDeck=p=>way.some((q,i)=>i&&distanceToSegment(p,way[i-1],q)<freeway.half+3.5);
  for(let i=1;i<way.length;i++){
    const a=way[i-1],b=way[i],len=distance(a,b),ux=(b.x-a.x)/len,uz=(b.z-a.z)/len;
    for(let s=14;s<len;s+=30)for(const off of [-7,7]){
      const c={x:a.x+ux*s-uz*off,z:a.z+uz*s+ux*off,yaw:Math.atan2(ux,uz),w:2,d:2.6};
      if(!clear(c,1.6)||!insideOutline(c,outline)&&!insideOutline({x:c.x+30,z:c.z},outline)&&!insideOutline({x:c.x-30,z:c.z},outline))continue;
      freeway.columns.push(c);take(c);
    }
  }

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

  const lot=(road,side,s,w,depth,gap)=>{
    const len=distance(road.a,road.b),ux=(road.b.x-road.a.x)/len,uz=(road.b.z-road.a.z)/len,ox=-uz*side,oz=ux*side,offset=road.half+gap+depth/2,m=s+w/2;
    return {x:road.a.x+ux*m+ox*offset,z:road.a.z+uz*m+oz*offset,yaw:Math.atan2(-ox,-oz),w,d:depth};
  };
  // Landmarks take the free frontage nearest their real corner.
  const landmarks=[],lost=[];
  const order=['palace','school','hospital','park','temple','night','mrt'];
  for(const mark of [...network.marks].sort((p,q)=>order.indexOf(p.kind)-order.indexOf(q.kind))){
    let done=false;
    for(const [w,d] of LOTS[mark.kind]){
      let best=null;
      for(const road of roads){
        const far=distanceToSegment(mark,road.a,road.b);if(far>150)continue;
        const len=distance(road.a,road.b);
        for(let s=1;s<len-w-1;s+=4)for(const side of [1,-1]){
          const rect=lot(road,side,s,w,d,1.6),score=distance(rect,mark);
          if(best&&score>=best.score||score>170||rim.get(road)===side)continue;
          if(!clear(rect,1.2)||!free(rect)||underDeck(rect))continue;
          best={...rect,score,road};
        }
      }
      if(!best)continue;
      const {score,road,...rect}=best,len=distance(road.a,road.b),along=((rect.x-road.a.x)*(road.b.x-road.a.x)+(rect.z-road.a.z)*(road.b.z-road.a.z))/len/len;
      landmarks.push({...rect,kind:mark.kind,name:mark.name,sign:32,stop:{x:road.a.x+(road.b.x-road.a.x)*along,z:road.a.z+(road.b.z-road.a.z)*along}});take(rect);done=true;break;
    }
    if(!done)lost.push(mark.name);
  }

  const facade=look=>rand()<.13?{wall:pick([0x9c5a44,0xa8674e,0x8f5b4a]),surf:3}:{wall:pick(WALLS[look]),surf:rand()<.72?1:6};
  const recent=[];
  const shop=()=>{let i=Math.floor(rand()*SIGNS);while(recent.includes(i))i=(i+7)%SIGNS;recent.push(i);if(recent.length>14)recent.shift();return i;};
  const buildings=[],rank={main:0,market:1,street:2,lane:3};
  for(const road of [...roads].sort((p,q)=>rank[p.look]-rank[q.look]||q.half-p.half)){
    const len=distance(road.a,road.b),west=(road.a.x+road.b.x)/2<-20&&(road.a.z+road.b.z)/2<-160;
    // 三重 back streets are arcaded shop houses; 蘆洲 ones are plain fronts with plants.
    const look=road.look==='street'||road.look==='lane'?(west?'street':'arcade'):road.look,tone=look==='arcade'?'street':look;
    const {gap,apron}=look==='arcade'?{gap:ARCADE_GAP,apron:0}:STRIP[road.look],trees=rand()<.4;
    for(const side of [1,-1]){
      if(rim.get(road)===side)continue;
      let s=-1.5;
      while(s<len-2){
        const wide=look==='main'&&rand()<(road.wide?.55:.3),w=wide?9.5+rand()*5:look==='market'?4.2+rand()*2.2:look==='main'?6+rand()*2.4:5+rand()*2.4,depth=look==='main'?9+rand()*3:look==='arcade'?8+rand()*2:7+rand()*2;
        let rect=null;
        for(const [a,b] of [[w,depth],[Math.min(w,4.8),5.4]]){
          const r={...lot(road,side,s,a,b,gap),apron};
          if(clear(r,.8)&&free(r)&&!underDeck(r)&&(!apron||clear(solidFootprint(r),.12)&&free(solidFootprint(r)))){rect=r;break;}
        }
        if(!rect){s+=2.4;continue;}
        const roll=rand(),floors=look==='market'?(roll<.16?1:roll<.5?3:roll<.85?4:6):look==='main'?(rect.w>8.5?6+Math.floor(rand()*rand()*8):4+Math.floor(rand()*2)):look==='arcade'?3+Math.floor(rand()*3):4+Math.floor(rand()*2);
        buildings.push({...rect,look,floors,gable:look==='market'&&floors===1,...facade(tone),
          sign:rand()<(look==='street'?.45:look==='arcade'?.7:.92)?shop():-1,blade:rand()<(look==='street'?.3:.75)?shop():-1,blade2:rand()<.3?shop():-1,
          canopy:Math.floor(rand()*7),stall:Math.floor(rand()*5),shutter:rand()<.24,grille:rand()<.7,balcony:rand()<.3,shed:rand()<.4,tank:rand()<.5,
          strip:trees&&rand()<.45?'tree':pick(['scooters','scooters','rail','tree','rail'])});
        const last=buildings.at(-1);
        if(look==='arcade'){
          delete last.apron;
          Object.assign(last,{awning:rand()<.5?Math.floor(rand()*4):-1,banner:-1,curb:0,scooters:rand()<.3?1+Math.floor(rand()*3):0});
          const wanted=1+Math.floor(rand()*Math.max(1,Math.floor((rect.w-.4)/1.9)));
          const out=solidFootprint({...last,curb:1});if(rand()<.6&&clear(out,.12)&&free(out))last.curb=wanted;
        }
        take(solidFootprint(last));
        s+=rect.w+(rand()<.07?1.7+rand()*1.2:.04);
      }
    }
  }

  // Flats fill the middle of the blocks; big empty ones become greens with trees.
  const props=[],xs=outline.map(p=>p.x),zs=outline.map(p=>p.z);
  for(let x=Math.min(...xs)+10;x<Math.max(...xs);x+=21)for(let z=Math.min(...zs)+10;z<Math.max(...zs);z+=21){
    const near=streets.near(x,z,56);if(!near.length)continue;
    let best=null;for(const r of near){const d=distanceToSegment({x,z},r.a,r.b);if(!best||d<best.d)best={d,r};}
    const yaw=Math.atan2(best.r.b.x-best.r.a.x,best.r.b.z-best.r.a.z);
    const rect={x:x+(rand()-.5)*6,z:z+(rand()-.5)*6,yaw,w:13+rand()*7,d:11+rand()*5},floors=5+Math.floor(rand()*rand()*13);
    if(best.d>70||!insideOutline(rect,outline)||!clear(rect,9)||!free(rect)||underDeck(rect))continue;
    props.push({...rect,kind:'flats',floors,wall:pick([0xcfc6b8,0xb9bcb8,0xd8cdb9,0xb58f80,0xc4ccd0,0xa9a094])});take(rect);
  }

  // Tight corners get a planted bed instead of bare ground.
  const corners_=[],arms=new Map();
  for(const r of roads)for(const [p,q] of [[r.a,r.b],[r.b,r.a]]){if(!arms.has(p))arms.set(p,[]);arms.get(p).push({turn:Math.atan2(q.x-p.x,q.z-p.z),half:r.half});}
  for(const [p,list] of arms){
    list.sort((a,b)=>a.turn-b.turn);
    list.forEach((a,i)=>{
      const b=list[(i+1)%list.length],open=(b.turn-a.turn+Math.PI*2)%(Math.PI*2)||Math.PI*2;if(open>2.6)return;
      const mid=a.turn+open/2,first=Math.max(a.half,b.half)/Math.sin(open/2);
      for(let s=first+1.5;s<first+34;s+=2.6)for(const size of [4.4,3,1.9]){
        const bed={x:p.x+Math.sin(mid)*s,z:p.z+Math.cos(mid)*s,yaw:mid,w:size,d:size};
        if(!clear(bed,1.5)||!free({...bed,w:size+1.2,d:size+1.2})||underDeck(bed))continue;
        corners_.push(bed);take(bed);break;
      }
    });
  }

  const poles=[],lots=makeIndex();for(const l of [...landmarks,...corners_])lots.addRect(l);
  for(const road of roads){
    if(road.look==='lane')continue;
    const len=distance(road.a,road.b),ux=(road.b.x-road.a.x)/len,uz=(road.b.z-road.a.z)/len,side=rim.get(road)===1?-1:1,off=side*(road.half+(STRIP[road.look].apron?.62:.6));
    for(let s=9;s<len-6;s+=road.look==='main'?28:24){
      const p={x:road.a.x+ux*s-uz*off,z:road.a.z+uz*s+ux*off};
      if(!roadNear(p,.3)&&!lots.near(p.x,p.z,.5).some(l=>overlaps(l,{...p,yaw:0,w:.6,d:.6})))poles.push({...p,nx:-uz*side,nz:ux*side,span:Math.abs(off)*2,road});
    }
  }
  // Bridges, closed at the flood wall.
  const barriers=network.bridges.map(b=>{
    const d=distance(b.at,b.out)||1,ux=(b.out.x-b.at.x)/d,uz=(b.out.z-b.at.z)/d,half=6.4,s=13;
    return {name:b.name,x:b.at.x+ux*s,z:b.at.z+uz*s,yaw:Math.atan2(ux,uz),w:half*2+1,d:.8,half,at:b.at};
  });
  const surfaces=roads.filter(r=>STRIP[r.look].apron).map(r=>({a:r.a,b:r.b,inner:r.half,outer:r.half+STRIP[r.look].gap,look:r.look,skip:rim.get(r)}));
  return {roads,buildings,landmarks,props,corners:corners_,poles,barriers,walls,freeway,rail,surfaces,blocks:blocked,parked:[],landmark:null,outline,lost,streets,roadNear,
    walkOffset:road=>road.look==='main'?STRIP.main.gap+1.05:-.5,rim};
}
