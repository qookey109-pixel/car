// Bus stops and bicycle stands: most of the real ones have a place, on the pavement near where
// they are, off the road, clear of houses, poles and trees, facing their street.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildNetwork} from '../src/city/network.js';
import {buildCityLayout} from '../src/city/layout.js';
import {readPlaces} from '../src/city/places.js';
import {distanceToSegment} from '../src/sanchong/courses.js';

const read=f=>JSON.parse(fs.readFileSync(new URL('../data/sanlu/'+f,import.meta.url))),net=buildNetwork(read('open-map.json')),places=readPlaces(read('real-places.json')),layout=buildCityLayout(net,{places}),all=layout.stops;
const buses=all.filter(s=>s.kind!=='bikes'),bikes=all.filter(s=>s.kind==='bikes');
assert(buses.length>places.stops.length*.75&&bikes.length>places.bikes.length*.75,JSON.stringify([buses.length,places.stops.length,bikes.length,places.bikes.length]));
const names=new Set(places.stops.map(s=>s.name)),corners=(r,grow=0)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{const a=i*(r.w/2+grow),b=j*(r.d/2+grow),s=Math.sin(r.yaw),c=Math.cos(r.yaw);return {x:r.x+a*c+b*s,z:r.z-a*s+b*c};});
const apart=(p,q)=>{const A=corners(p),B=corners(q);for(const yaw of [p.yaw,p.yaw+Math.PI/2,q.yaw,q.yaw+Math.PI/2]){const u=v=>v.x*Math.sin(yaw)+v.z*Math.cos(yaw),a=A.map(u),b=B.map(u);if(Math.max(...a)<=Math.min(...b)+.02||Math.max(...b)<=Math.min(...a)+.02)return true;}return false;};
for(const s of all){
  if(s.kind!=='bikes')assert(names.has(s.name),'made up: '+s.name);
  const home=(s.kind==='bikes'?places.bikes:places.stops).filter(o=>s.kind==='bikes'||o.name===s.name);assert(Math.min(...home.map(o=>Math.hypot(o.x-s.x,o.z-s.z)))<60,'far from its real spot: '+s.name);
  for(const c of corners(s))for(const r of net.roads)if(Math.abs(r.a.x-c.x)<400&&Math.abs(r.a.z-c.z)<400)assert(distanceToSegment(c,r.a,r.b)>=r.half,`${s.name??'bikes'} stands on ${r.name}`);
  // It looks at its road.
  const f={x:s.x+Math.sin(s.yaw),z:s.z+Math.cos(s.yaw)};assert(distanceToSegment(f,s.road.a,s.road.b)<distanceToSegment(s,s.road.a,s.road.b));
}
for(const [i,s] of all.entries())for(const t of all.slice(i+1))if(Math.hypot(s.x-t.x,s.z-t.z)<9)assert(apart(s,t),'two in one spot');
// Whatever the town puts up afterwards leaves them alone.
const spots=[...all].sort((a,b)=>a.x-b.x).filter((s,i)=>i%45===0);let near=0;
for(const p of spots)layout.work(p,150);
for(const s of all){
  for(const b of layout.buildings)if(Math.hypot(b.x-s.x,b.z-s.z)<30){near++;assert(apart(s,b),`house on ${s.name??'bikes'}`);}
  for(const [what,list,size] of [['pole',layout.poles,.3],['tree',layout.trees,.4]])for(const o of list)if(Math.hypot(o.x-s.x,o.z-s.z)<6)assert(apart(s,{x:o.x,z:o.z,yaw:0,w:size,d:size}),`${what} in ${s.name??'bikes'}`);
}
assert(near>100,'too few houses looked at');
console.log(`Stops PASS · ${buses.length} of ${places.stops.length} bus stops, ${bikes.length} of ${places.bikes.length} bicycle stands · ${near} houses near them`);
