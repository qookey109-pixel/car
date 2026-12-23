// Deterministic Luzhou layout: market streets with canopies and stalls, wide
// avenues with parked scooters and railings, quiet lanes, the temple compound and
// a school front. Invented scenery on real street centrelines.
import {distance,distanceToSegment} from '../sanchong/courses.js';
import {CURB_DEPTH,footprintClear,overlaps,random,solidFootprint,trimRoads} from '../sanchong/layout.js';

// Asphalt edge to house front, and how much of that strip is taken by stalls,
// parked scooters or a railing. The strip is solid, so the edge stays smooth.
export const STRIP=Object.freeze({market:{gap:2.3,apron:1.95},main:{gap:2.7,apron:2.35},street:{gap:.95,apron:0},lane:{gap:.95,apron:0}});
const WALLS={
  market:[0xd8d2c4,0xc9c3b6,0xe3dccb,0xb9b2a6,0xc98a86,0xd9c7a8,0xbfc7c2,0xa9785f],
  main:[0xe4ddcf,0xcfc8ba,0xd8c3a6,0xb8c4c6,0xc98a86,0xd9d6cc,0xb7a48c,0x9fa8a6],
  street:[0xe5dccb,0xcdd3ca,0xd5bfa2,0xc6cfd6,0xbfae98,0xddd8cc]
};
const SIGNS=32;

// Compound beside the 得勝街 × 成功路 junction, and the school on 忠孝路.
// Position read off a public map; size and look are estimates.
export const LANDMARKS=Object.freeze([
  {kind:'palace',x:-36.6,z:-3.4,yaw:.555,w:33,d:33,sign:32},
  {kind:'school',x:-147.6,z:-103.6,yaw:.394,w:46,d:23}
]);
const SMALL_TEMPLE={near:{x:-46,z:-100},w:8,d:7};

export function buildLuzhouLayout(roads,circuit,{seed=247}={}){
  const trimmed=trimRoads(roads,circuit,Infinity),rand=random(seed);
  // Same streets in the same order for every circuit, so the town never changes.
  const key=r=>[r.way,...[r.a.x+':'+r.a.z,r.b.x+':'+r.b.z].sort()].join('|'),kept=new Set(trimmed.roads.map(key));
  const all=roads.filter(r=>kept.has(key(r)));
  trimmed.roads=all;trimmed.barriers.sort((p,q)=>p.x-q.x||p.z-q.z);
  const pick=list=>list[Math.floor(rand()*list.length)];
  const taken=[...trimmed.barriers],buildings=[],props=[],parked=[],landmarks=[],blocks=[];
  const free=rect=>!taken.some(t=>distance(t,rect)<(t.w+t.d+rect.w+rect.d)/2&&overlaps(t,rect));
  for(const lot of LANDMARKS)if(footprintClear(lot,all,.5)){landmarks.push({...lot});taken.push(lot);}

  // Red brick only comes in brick colours; the rest is small tile or render.
  const facade=look=>rand()<.13?{wall:pick([0x9c5a44,0xa8674e,0x8f5b4a]),surf:3}:{wall:pick(WALLS[look]),surf:rand()<.72?1:6};
  const recent=[];
  const shop=()=>{
    let i=Math.floor(rand()*SIGNS);
    while(recent.includes(i))i=(i+7)%SIGNS;
    recent.push(i);if(recent.length>14)recent.shift();
    return i;
  };
  const lot=(road,side,s,w,depth,gap)=>{
    const len=distance(road.a,road.b),ux=(road.b.x-road.a.x)/len,uz=(road.b.z-road.a.z)/len;
    const ox=-uz*side,oz=ux*side,offset=road.half+gap+depth/2,m=s+w/2;
    return {x:road.a.x+ux*m+ox*offset,z:road.a.z+uz*m+oz*offset,yaw:Math.atan2(-ox,-oz),w,d:depth};
  };
  const fits=rect=>footprintClear(rect,all,.8)&&free(rect)&&(!rect.apron||footprintClear(solidFootprint(rect),all,.12)&&free(solidFootprint(rect)));

  // The small neighbourhood temple takes the free lot nearest its real corner.
  {
    let best=null;
    for(const road of all)for(let s=0;s<distance(road.a,road.b)-SMALL_TEMPLE.w;s+=1.5)for(const side of [1,-1]){
      const rect=lot(road,side,s,SMALL_TEMPLE.w,SMALL_TEMPLE.d,1.2),d=distance(rect,SMALL_TEMPLE.near);
      if((!best||d<best.score)&&fits(rect))best={...rect,kind:'temple',sign:33,score:d};
    }
    if(best){delete best.score;landmarks.push(best);taken.push(best);}
  }

  // Wide roads first, so their fronts are never squeezed by a side street. The
  // town is the same whichever circuit is driven.
  const rank={main:0,market:1,street:2,lane:3};
  const order=[...all].sort((p,q)=>rank[p.look]-rank[q.look]||roads.indexOf(p)-roads.indexOf(q));
  for(const road of order){
    const len=distance(road.a,road.b),{gap,apron}=STRIP[road.look],look=road.look==='lane'?'street':road.look;
    for(const side of [1,-1]){
      let s=-1.5;
      while(s<len-2){
        const wide=look==='main'&&rand()<.3,w=wide?9+rand()*4:look==='market'?4.2+rand()*2.2:4.6+rand()*2.6,depth=look==='street'?6+rand()*2:7+rand()*3;
        const options=[[w,depth],[Math.min(w,4.6),5],[3.6,4]];
        let rect=null;
        for(const [a,b] of options){const r={...lot(road,side,s,a,b,gap),apron};if(fits(r)){rect=r;break;}}
        if(!rect){s+=1.4;continue;}
        const roll=rand(),floors=look==='market'?(roll<.16?1:roll<.5?3:roll<.85?4:6):look==='main'?(rect.w>8?6+Math.floor(rand()*3):4+Math.floor(rand()*2)):4+Math.floor(rand()*2);
        const building={...rect,look,floors,gable:look==='market'&&floors===1,...facade(look),
          sign:rand()<(look==='street'?.45:.95)?shop():-1,blade:rand()<(look==='street'?.3:.85)?shop():-1,blade2:rand()<.35?shop():-1,
          canopy:Math.floor(rand()*7),stall:Math.floor(rand()*5),shutter:rand()<.22,grille:rand()<.75,shed:rand()<.45,tank:rand()<.5,
          strip:pick(road.name==='忠孝路'?['scooters','scooters','scooters','rail']:['scooters','scooters','rail','tree','rail'])};
        buildings.push(building);taken.push(solidFootprint(rect));
        s+=rect.w+(rand()<.07?1.7+rand()*1.2:.04);
      }
    }
  }

  // Close the view at every cut street with a house front beyond the barrier.
  for(const b of trimmed.barriers){
    for(const out of [5.5,7.5,10]){
      const rect={x:b.x+Math.sin(b.yaw)*out,z:b.z+Math.cos(b.yaw)*out,yaw:b.yaw+Math.PI,w:b.w+1,d:6};
      if(!free(rect)||!footprintClear(rect,all,.6))continue;
      buildings.push({...rect,look:'street',floors:5,wall:pick(WALLS.street),surf:1,sign:shop(),blade:-1,blade2:-1,canopy:0,stall:0,shutter:false,grille:true,shed:true,tank:false,strip:'rail'});
      taken.push(rect);break;
    }
  }

  // Taller flats behind the shop rows make the skyline.
  const xs=all.flatMap(r=>[r.a.x,r.b.x]),zs=all.flatMap(r=>[r.a.z,r.b.z]);
  for(let x=Math.min(...xs)-24;x<Math.max(...xs)+24;x+=15)for(let z=Math.min(...zs)-24;z<Math.max(...zs)+24;z+=15){
    const rect={x:x+(rand()-.5)*6,z:z+(rand()-.5)*6,yaw:pick([.5,.42,-1.05,.38]),w:11+rand()*7,d:9+rand()*4},floors=5+Math.floor(rand()*rand()*9);
    if(!all.some(r=>distanceToSegment(rect,r.a,r.b)<48)||!footprintClear(rect,all,9)||!free(rect))continue;
    props.push({...rect,kind:'flats',floors,wall:pick([0xcfc6b8,0xb9bcb8,0xd8cdb9,0xb58f80,0xc4ccd0,0xa9a094])});taken.push(rect);
  }

  const poles=[];
  for(const road of all){
    if(road.look==='lane')continue;
    const len=distance(road.a,road.b),ux=(road.b.x-road.a.x)/len,uz=(road.b.z-road.a.z)/len,off=road.half+(STRIP[road.look].apron?.62:.8);
    for(let s=7;s<len-5;s+=road.look==='main'?26:20){
      const p={x:road.a.x+ux*s-uz*off,z:road.a.z+uz*s+ux*off};
      if(footprintClear({...p,yaw:0,w:.3,d:.3},all,.3)&&!landmarks.some(l=>overlaps(l,{...p,yaw:0,w:.6,d:.6})))poles.push({...p,nx:-uz,nz:ux,span:off*2});
    }
  }
  return {...trimmed,buildings,landmark:null,landmarks,poles,parked,props,blocks,surfaces:strips(all),walkOffset:road=>road.look==='main'?STRIP.main.gap+1.05:-.5};
}

// Pavement beside the wide and market streets, painted under the stalls.
function strips(roads){
  return roads.filter(r=>STRIP[r.look].apron).map(r=>({a:r.a,b:r.b,inner:r.half,outer:r.half+STRIP[r.look].gap,look:r.look}));
}
export {CURB_DEPTH};
