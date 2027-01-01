// The markets, late kitchens and workshops: on their real streets, open by the clock, never in
// the way of a junction or a race, and every stall and table can be drawn.
import assert from 'node:assert/strict';
import {distance,distanceToSegment} from '../src/sanchong/courses.js';
import {HOURS,MARKETS,clockOf,makeMarkets,marketList,openAt} from '../src/city/markets.js';
import {kindOf,supperOf} from '../src/city/shops.js';
import {ACTS} from '../src/street/poses.js';
import {SCENES,stallSpots} from '../src/street/stalls.js';
import {town} from './lib/city.mjs';

assert(openAt('night',1230)&&openAt('night',30)&&!openAt('night',600)&&openAt('morning',550)&&!openAt('morning',1000)&&openAt('supper',100)&&!openAt('supper',700));
for(const [k,[a,b]] of Object.entries(HOURS))assert(b>a&&b-a<700,k);assert(openAt('morning',clockOf('morning',0))&&openAt('night',clockOf('night',0))&&openAt('dusk',clockOf('evening',0)));
const bare=town([],0).layout,probe=makeMarkets({layout:bare,world:{near:()=>[],poles:()=>[]}}),want=['三和夜市','幸福市場','中華街黃昏市場'],pts=probe.stretches.filter(s=>want.includes(s.market.name)).map(s=>({x:s.x,z:s.z}));
for(const m of MARKETS)assert(probe.stretches.some(s=>s.market===m),m.name+' has no street');
assert.equal(new Set(marketList(probe.stretches).map(m=>m.name)).size,marketList(probe.stretches).length);
const {layout,world}=town(pts,200),m=makeMarkets({layout,world});m.addBlock({buildings:layout.buildings,props:layout.props});
const here={x:pts[0].x,z:pts[0].z,fx:0,fz:1};m.step(1,1230,here,9000,true);
const up=m.stretches.filter(s=>s.stalls);assert(up.length>=pts.length*.8);let stalls=0;
for(const s of up){
  assert.equal(s.open,s.market.when.includes('night')?'night':'');
  for(const o of s.stalls){
    stalls++;for(const w of s.market.when)assert(o.sells[w]);
    // The middle of the street stays wide enough for a car.
    const off=Math.abs((o.x-s.road.a.x)*-s.uz+(o.z-s.road.a.z)*s.ux);assert(off-o.d/2>1.45,`${s.road.name}: ${off-o.d/2} m left`);
    for(const r of layout.streets.near(o.x,o.z,4))if(r!==s.road&&![r.a,r.b].some(p=>p===s.road.a||p===s.road.b))assert(distanceToSegment(o,r.a,r.b)>r.half,'a stall on '+r.name);
  }
  for(const a of s.stalls)for(const b of s.stalls)if(a!==b&&a.side===b.side)assert(distance(a,b)>1.8);
}
assert(stalls>400,`${stalls} stalls`);
// Morning, night and noon on the same street; a race keeps its own streets clear.
const both=up.find(s=>s.market.when.length===2);assert(m.at(both.x,both.z)&&m.shut(both));const v=m.version;
m.step(1,780+100,here,9000,true);assert(!both.open&&m.version>v&&!m.at(both.x,both.z));m.step(1,550,here,9000,true);assert.equal(both.open,'morning');
m.keep([both.road.a,both.road.b]);m.step(1,550,here,9000,true);assert(!both.open);m.keep(null);m.step(1,550,here,9000,true);assert(both.open);
// Nothing pops up in front of somebody who is there.
m.step(1,880,here,9000,true);const on={x:both.x,z:both.z,fx:both.ux,fz:both.uz};for(let i=0;i<200;i++)m.step(.5,1230,on,120);assert(!both.open);
m.step(1,1230,here,9000,true);assert(m.suppers.length>30&&m.workshops.length>10,`${m.suppers.length} kitchens, ${m.workshops.length} works`);
for(const o of m.suppers){assert(supperOf(o.house.sign)&&kindOf(o.house.sign)==='hotpot'&&o.tables.length&&!o.house.mark);}
const spots=stallSpots(m),near=spots(both,60);assert(near.some(s=>s.kind==='stall')&&near.every(s=>SCENES[s.kind]));assert.equal(spots(both,60)[0],near[0]);
for(const a of ['eat','toast','cheersit','chop','bagup','hand','weld','hammer','feedin'])for(let t=0;t<6;t+=.37){const q=new Float32Array(64);ACTS[a](q,t);assert(q.every(Number.isFinite),a);}
console.log(`Markets PASS · ${new Set(MARKETS.map(q=>q.name)).size} markets on ${probe.stretches.length} stretches, ${stalls} stalls, ${m.suppers.length} late kitchens, ${m.workshops.length} workshops`);
