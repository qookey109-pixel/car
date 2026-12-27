// Where the slide rails stand: along the kerb of the bigger streets, outside the lanes the
// traffic uses, and at the foot of the flood wall. Worked out from the street plan and the
// wall of the day, so they follow the map when it changes.
import {distance,distanceToSegment} from '../sanchong/courses.js';
import {overlaps,random} from '../sanchong/layout.js';
import {makeIndex} from './layout.js';

const EDGE=.55,FOOT=.45;   // metres inside the kerb, and beyond the street edge along the wall
export function placeRails(layout,seed=411){
  const rails=[],index=makeIndex(24),rand=random(seed),solid=makeIndex(24);
  for(const list of [layout.walls,layout.barriers,layout.landmarks,layout.fences,layout.freeway.columns])for(const b of list)solid.addRect(b);
  const add=(road,off,from,length)=>{
    const len=distance(road.a,road.b),ux=(road.b.x-road.a.x)/len,uz=(road.b.z-road.a.z)/len,at=s=>({x:road.a.x+ux*s-uz*off,z:road.a.z+uz*s+ux*off}),a=at(from),b=at(from+length),mid=at(from+length/2);
    // Room for a rider the whole way, and to roll on and off; other streets stay free.
    const room={x:mid.x,z:mid.z,yaw:Math.atan2(ux,uz),w:.74,d:length+7};
    if(solid.near(mid.x,mid.z,length/2+5).some(o=>overlaps(o,room)))return;
    for(let s=from-6;s<=from+length+6;s+=2){const p=at(s);if(layout.streets.near(p.x,p.z,3).some(r=>r!==road&&distanceToSegment(p,r.a,r.b)<r.half+1.5&&!(s<0||s>len)))return;}
    if(rails.some(r=>Math.abs(r.a.x-a.x)<60&&Math.abs(r.a.z-a.z)<60&&Math.min(distanceToSegment(a,r.a,r.b),distanceToSegment(b,r.a,r.b),distanceToSegment(r.a,a,b))<14))return;
    const rail={a,b,length,half:0,wall:off>road.half||off<-road.half};rails.push(rail);index.addSegment(rail,1);
  };
  for(const road of layout.roads){
    const len=distance(road.a,road.b),rim=layout.rim.get(road),roll=rand(),side=rand()<.5?1:-1,size=rand();
    if(rim&&len>44){const l=Math.min(26,len-30);add(road,rim*(road.half+FOOT),(len-l)/2,l);}
    if(road.look==='main'&&len>42&&roll<.62){const l=9+Math.round(Math.min(9,len-36)*size),keep=rim===side?-side:side;add(road,keep*(road.half-EDGE),16+(len-32-l)*rand(),l);}
  }
  return {list:rails,near:(x,z,r)=>index.near(x,z,r)};
}
