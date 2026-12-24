// Deterministic street-front layout: shop houses with arcades (騎樓), alley gaps,
// poles, road paint and dead-end barriers. Pure data, shared by rendering,
// physics and tests. Everything here is invented scenery, not surveyed facades.
import {distance,distanceToSegment,lerp} from './courses.js';

const BRANCH_REACH=36;   // how far side streets continue off the circuit
export const FRONT_GAP=.9;      // asphalt edge to building front

export function random(seed){
  let a=seed>>>0;
  return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}

const key=p=>Math.round(p.x*2)+':'+Math.round(p.z*2);

// Keep the circuit streets plus a short reach of every side street, and close
// each cut end with a barrier.
export function trimRoads(roads,circuit,limit=BRANCH_REACH){
  const onCircuit=r=>[0,.25,.5,.75,1].every(t=>{const p=lerp(r.a,r.b,t);return circuit.path.some(q=>distance(p,q)<3.2);});
  const course=roads.filter(onCircuit),others=roads.filter(r=>!course.includes(r));
  const reach=new Map();
  for(const r of course)for(const p of [r.a,r.b])reach.set(key(p),0);
  const kept=[],ends=[];
  let changed=true;
  const used=new Set();
  while(changed){
    changed=false;
    for(const r of others){
      if(used.has(r))continue;
      const fromA=reach.has(key(r.a)),fromB=reach.has(key(r.b));
      if(!fromA&&!fromB)continue;
      used.add(r);changed=true;
      const [s,e]=fromA?[r.a,r.b]:[r.b,r.a],done=reach.get(key(s)),len=distance(s,e),left=limit-done;
      if(left<=4){ends.push({at:s,from:e,half:r.half});continue;}
      if(len>left){
        const cut=lerp(s,e,left/len);
        kept.push({...r,a:s,b:cut});ends.push({at:cut,from:s,half:r.half});
      }else{
        kept.push({...r,a:s,b:e});
        if(!reach.has(key(e)))reach.set(key(e),done+len);
      }
    }
  }
  const all=[...course,...kept];
  // Dead ends: a kept street end that meets no other street.
  for(const r of all)for(const [p,q] of [[r.a,r.b],[r.b,r.a]]){
    const joined=all.some(o=>o!==r&&distanceToSegment(p,o.a,o.b)<1);
    if(!joined&&!ends.some(x=>distance(x.at,p)<1))ends.push({at:p,from:q,half:r.half});
  }
  const barriers=ends.filter(e=>!course.some(r=>distanceToSegment(e.at,r.a,r.b)<r.half+1)).map(e=>{
    const d=distance(e.at,e.from)||1,fx=(e.at.x-e.from.x)/d,fz=(e.at.z-e.from.z)/d;
    return {x:e.at.x,z:e.at.z,yaw:Math.atan2(fx,fz),w:e.half*2+1.6,d:.6};
  });
  return {course,roads:all,barriers};
}

// Oriented rectangle: centre, local +z = front normal (toward the road).
export function corners(b,grow=0){
  const s=Math.sin(b.yaw),c=Math.cos(b.yaw),hw=b.w/2+grow,hd=b.d/2+grow;
  return [[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]].map(([x,z])=>({x:b.x+x*c+z*s,z:b.z-x*s+z*c}));
}
// Is a point inside a rectangle grown by a margin?
export function inside(b,p,grow=0){
  const s=Math.sin(b.yaw),c=Math.cos(b.yaw),dx=p.x-b.x,dz=p.z-b.z;
  return Math.abs(dx*c-dz*s)<b.w/2+grow&&Math.abs(dx*s+dz*c)<b.d/2+grow;
}
// Two turned rectangles, each a touch smaller than drawn, on the four axes of their
// sides. Plain numbers only: laying out a city asks this a few hundred thousand times.
export function overlaps(a,b){
  const s=Math.sin(b.yaw-a.yaw),c=Math.cos(b.yaw-a.yaw),S=Math.abs(s),C=Math.abs(c),dx=b.x-a.x,dz=b.z-a.z;
  const aw=a.w/2-.05,ad=a.d/2-.05,bw=b.w/2-.05,bd=b.d/2-.05,ac=Math.cos(a.yaw),as=Math.sin(a.yaw),bc=Math.cos(b.yaw),bs=Math.sin(b.yaw);
  return Math.abs(dx*ac-dz*as)<=aw+bw*C+bd*S&&Math.abs(dx*as+dz*ac)<=ad+bw*S+bd*C&&Math.abs(dx*bc-dz*bs)<=bw+aw*C+ad*S&&Math.abs(dx*bs+dz*bc)<=bd+aw*S+ad*C;
}
// Sample the whole footprint so a narrow lane cannot slip between the corners.
export function footprintClear(rect,roads,margin){
  const s=Math.sin(rect.yaw),c=Math.cos(rect.yaw),nx=Math.ceil(rect.w),nz=Math.ceil(rect.d);
  const reach=Math.hypot(rect.w,rect.d)/2;
  const near=roads.filter(r=>distanceToSegment(rect,r.a,r.b)<reach+r.half+margin);
  if(!near.length)return true;
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const x=rect.w*(i/nx-.5),z=rect.d*(j/nz-.5),p={x:rect.x+x*c+z*s,z:rect.z-x*s+z*c};
    if(near.some(r=>distanceToSegment(p,r.a,r.b)<r.half+margin))return false;
  }
  return true;
}

export const SHOPS=Object.freeze(['阿霞麵店','福氣早餐','大順五金','巷口冰果室','金好呷便當','明亮眼鏡','順風機車行','美美髮廊','來發雜貨','光明電器','春天花坊','老張牛肉麵','阿城米行','四季青草茶','博士文具','和樂洗衣',
  '阿明水電行','永春中藥行','大樹下鹹酥雞','金旺彩色沖印','小林豆花','新益鎖匙刻印','明記燒臘','好厝邊超商','阿珠檳榔攤','進興鋁門窗','寶島鐘錶','佳佳童裝','文昌補習班','正宗魷魚羹','清心茶舖','勝利腳踏車']);
const WALLS=[0xe8dcc4,0xd9c6a5,0xc9d4cc,0xe4c1b0,0xbfcbd8,0xd7d2c8,0xcdb59a,0xa9a49c,0xeae4d8,0xc98f76,0x9ea39f,0xb8a28c];
const SIGNS=32;
const CAR={w:3.9,d:1.8};

// Parked scooters stand between the front and the asphalt; the wall the car
// touches moves out to cover them.
export const CURB_DEPTH=.75;
export function solidFootprint(b){
  const depth=b.apron??(b.curb?CURB_DEPTH:0);
  if(!depth)return b;
  return {...b,x:b.x+Math.sin(b.yaw)*depth/2,z:b.z+Math.cos(b.yaw)*depth/2,d:b.d+depth};
}

export function buildLayout(roads,circuit,{seed=324,reach=BRANCH_REACH}={}){
  const trimmed=trimRoads(roads,circuit,reach),rand=random(seed);
  const pick=list=>list[Math.floor(rand()*list.length)];
  const buildings=[],taken=[...trimmed.barriers];
  let landmark=null;

  const parked=[],recent=[];
  // Neighbouring shops do not repeat a sign.
  const shop=()=>{
    let i=Math.floor(rand()*SIGNS);
    while(recent.includes(i))i=(i+7)%SIGNS;
    recent.push(i);if(recent.length>12)recent.shift();
    return i;
  };
  const lot=(road,side,s,w,depth,setback=0)=>{
    const len=distance(road.a,road.b),ux=(road.b.x-road.a.x)/len,uz=(road.b.z-road.a.z)/len;
    // side +1 / -1 chooses the outward normal; the front faces back to the road.
    const ox=-uz*side,oz=ux*side,offset=road.half+FRONT_GAP+setback+depth/2,m=s+w/2;
    return {x:road.a.x+ux*m+ox*offset,z:road.a.z+uz*m+oz*offset,yaw:Math.atan2(-ox,-oz),w,d:depth};
  };
  const fits=rect=>footprintClear(rect,trimmed.roads,FRONT_GAP-.1)&&!taken.some(t=>distance(t,rect)<(t.w+t.d+rect.w+rect.d)/2&&overlaps(t,rect));

  // One neighbourhood temple near the first sharp corner as a landmark.
  const sharp=[...trimmed.course].sort((p,q)=>distance(p.a,circuit.points[2])-distance(q.a,circuit.points[2]));
  for(const road of sharp){
    for(let s=1;!landmark&&s<distance(road.a,road.b)-8;s+=2)for(const side of [1,-1]){
      const rect=lot(road,side,s,8,7);
      if(fits(rect)){landmark={...rect,kind:'temple'};taken.push(landmark);break;}
    }
    if(landmark)break;
  }

  for(const road of [...trimmed.course,...trimmed.roads.filter(r=>!trimmed.course.includes(r))]){
    const len=distance(road.a,road.b);
    for(const side of [1,-1]){
      let s=-1.5;
      while(s<len-2){
        const w=4.4+rand()*2.8,depth=5.6+rand()*2.4;
        // Some houses stand back and leave room for a parked car.
        let car=null,rect=null;
        if(w>4.6&&rand()<.14){
          const back=lot(road,side,s,w,depth,2),s0=Math.sin(back.yaw),c0=Math.cos(back.yaw),z=back.d/2+1;
          const spot={x:back.x+s0*z,z:back.z+c0*z,yaw:back.yaw,...CAR};
          if(fits(back)&&footprintClear(spot,trimmed.roads,.4)&&!taken.some(t=>distance(t,spot)<(t.w+t.d+spot.w+spot.d)/2&&overlaps(t,spot))){rect=back;car=spot;}
        }
        if(!rect)rect=lot(road,side,s,w,depth);
        if(!fits(rect))rect=lot(road,side,s,4,4);
        if(!fits(rect)){s+=1.6;continue;}
        if(car){parked.push({...car,paint:Math.floor(rand()*6)});taken.push(car);}
        const floors=3+Math.floor(rand()*rand()*4);
        const building={...rect,floors,wall:pick(WALLS),
          sign:rand()<.93?shop():-1,
          blade:rand()<.7?shop():-1,blade2:rand()<.25?shop():-1,
          awning:!car&&rand()<.55?Math.floor(rand()*4):-1,banner:!car&&rand()<.18?shop():-1,
          grille:rand()<.65,balcony:rand()<.3,tank:rand()<.45,shed:rand()<.4,
          scooters:rand()<.3?1+Math.floor(rand()*3):0,shutter:rand()<.2,curb:0};
        if(!car&&building.banner<0&&rand()<.6){
          const wanted=1+Math.floor(rand()*Math.max(1,Math.floor((rect.w-.4)/1.9)));
          if(footprintClear(solidFootprint({...building,curb:1}),trimmed.roads,.12))building.curb=wanted;
        }
        buildings.push(building);
        taken.push(rect);
        s+=rect.w+(rand()<.1?1.6+rand()*1.4:.04);
      }
    }
  }

  const poles=[];
  for(const road of trimmed.course){
    const len=distance(road.a,road.b),ux=(road.b.x-road.a.x)/len,uz=(road.b.z-road.a.z)/len;
    for(let s=6;s<len-4;s+=19){
      const off=road.half+FRONT_GAP-.05,p={x:road.a.x+ux*s-uz*off,z:road.a.z+uz*s+ux*off};
      if(footprintClear({x:p.x,z:p.z,yaw:0,w:.3,d:.3},trimmed.roads,.3))poles.push({...p,nx:-uz,nz:ux,span:off*2});
    }
  }
  return {...trimmed,buildings,landmark,poles,parked,walkOffset:()=>FRONT_GAP+1};
}

export function bounds(layout,pad=14){
  const pts=[...layout.roads.flatMap(r=>[r.a,r.b]),...layout.buildings,...(layout.landmarks??[]).flatMap(l=>corners(l))];
  return {minX:Math.min(...pts.map(p=>p.x))-pad,maxX:Math.max(...pts.map(p=>p.x))+pad,minZ:Math.min(...pts.map(p=>p.z))-pad,maxZ:Math.max(...pts.map(p=>p.z))+pad};
}

// Static boxes the car can touch: {x,z,yaw,w,d,h}.
export function colliders(layout,area){
  const {minX,maxX,minZ,maxZ}=area,mx=(minX+maxX)/2,mz=(minZ+maxZ)/2;
  return [
    ...layout.buildings.map(solidFootprint).map(b=>({x:b.x,z:b.z,yaw:b.yaw,w:b.w,d:b.d,h:6})),
    ...layout.parked.map(c=>({x:c.x,z:c.z,yaw:c.yaw,w:c.w,d:c.d,h:1.4})),
    ...(layout.landmark?[{...layout.landmark,h:6}]:[]),
    ...(layout.landmarks??[]).map(l=>({x:l.x,z:l.z,yaw:l.yaw,w:l.w,d:l.d,h:6})),
    ...(layout.blocks??[]).map(b=>({...b,h:6})),
    ...layout.barriers.map(b=>({...b,h:1.4})),
    {x:mx,z:minZ,yaw:0,w:maxX-minX,d:1,h:3},{x:mx,z:maxZ,yaw:0,w:maxX-minX,d:1,h:3},
    {x:minX,z:mz,yaw:0,w:1,d:maxZ-minZ,h:3},{x:maxX,z:mz,yaw:0,w:1,d:maxZ-minZ,h:3}
  ];
}
