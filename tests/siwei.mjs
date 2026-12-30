// 四維路 and 永安涵洞: every row of the street stands where it should and off the road; the
// culvert joins the lanes on both sides, no rain blows in and the camera keeps below its slab.
// Driving through it is in tests/culvert.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {distance,distanceToSegment} from '../src/sanchong/courses.js';
import {inside} from '../src/sanchong/layout.js';
import {BANK,CULVERT} from '../src/city/bank.js';
import {buildCityLayout,insideOutline} from '../src/city/layout.js';
import {buildNetwork} from '../src/city/network.js';
import {readPlaces} from '../src/city/places.js';
import {makeCover} from '../src/city/cover.js';
import {WEATHER,gustAt,leanOf} from '../src/city/weather.js';
import {makeRouter} from '../src/street/nav.js';

const read=p=>JSON.parse(fs.readFileSync(new URL('../data/sanlu/'+p,import.meta.url))),net=buildNetwork(read('open-map.json')),layout=buildCityLayout(net,{places:readPlaces(read('real-places.json'))});
const {bank,siwei}=layout,tube=bank.culvert;layout.work(tube,320);layout.work({x:-1290,z:50},480);

// ---- The street.
const rows=new Map();for(const h of siwei.houses)rows.set(h.n>>4,(rows.get(h.n>>4)??0)+1);
assert.equal(rows.size,26,'a row is missing: '+[...rows.keys()].join());assert(siwei.houses.length>85&&siwei.tall.length===2,`${siwei.houses.length} houses`);
assert(siwei.houses.filter(h=>h.round).length>=6);assert(siwei.trees.length>18);
const mine=net.roads.filter(r=>r.name==='四維路');assert(mine.every(r=>r.double)&&!net.roads.some(r=>r.double&&r.name!=='四維路'));
const rim=b=>{const s=Math.sin(b.yaw),c=Math.cos(b.yaw),o=[];for(const u of [-.5,0,.5])for(const v of [-.5,0,.5])o.push({x:b.x+c*u*b.w+s*v*b.d,z:b.z-s*u*b.w+c*v*b.d});return o;};
const built=layout.buildings.filter(b=>b.siwei);assert(built.length>=siwei.houses.length,`${built.length} of ${siwei.houses.length} built`);
for(const b of built)for(const p of rim(b))for(const r of net.roads)assert(distanceToSegment(p,r.a,r.b)>r.half-.01,`a house on ${r.name} at ${p.x},${p.z}`);
for(const b of siwei.solids)if(b.h<9)for(const r of net.roads)assert(distanceToSegment(b,r.a,r.b)>r.half-.01,`something solid on ${r.name} at ${b.x},${b.z}`);
const near=layout.buildings.filter(b=>siwei.near(b));for(const b of built)for(const o of near)if(o!==b)assert(!inside(o,b,-.2),`two houses in one place at ${b.x},${b.z}`);

// ---- The culvert joins the lanes on both sides of the freeway.
const under=net.roads.filter(r=>r.look==='culvert');assert(under.length>=3&&under.every(r=>r.name==='永安涵洞'));assert.equal(CULVERT.high,3);
const way=[under[0].a,...under.map(r=>r.b)];for(let i=1;i<under.length;i++)assert(distance(under[i-1].b,under[i].a)<.2);
for(const e of [way[0],way.at(-1)])assert(net.roads.some(r=>r.look!=='culvert'&&distanceToSegment(e,r.a,r.b)<.5),'an end leads nowhere');
{const go=makeRouter(net.roads),far=(v)=>tube.point(0,v),p=go.route(far(75),far(-75));let l=0;for(let i=1;i<p.length;i++)l+=distance(p[i-1],p[i]);assert(p.length>4&&l<260,`the way round is ${l} m`);}

// The paved ground below the freeway stops at its kerbs, and no ground is lost by the cut.
for(const r of under)for(let k=0;k<=1;k+=.05)for(const e of [-4,0,4]){const l=distance(r.a,r.b),p={x:r.a.x+(r.b.x-r.a.x)*k-(r.b.z-r.a.z)/l*e,z:r.a.z+(r.b.z-r.a.z)*k+(r.b.x-r.a.x)/l*e};if((k||r!==under[0])&&k<.99&&(k>.1&&k<.9||!e))assert(!layout.grounds.some(g=>g.kind==='verge'&&insideOutline(p,g.line)),`paving on the street at ${p.x},${p.z}`);}
for(const e of [-1,1])assert(layout.grounds.some(g=>g.kind==='verge'&&insideOutline(tube.point(e*6,0),g.line)));

// ---- Dry from end to end in any weather, gusts and all, and the camera below the slab.
const cover=makeCover(layout);let dry=0;
for(const [id,w] of Object.entries(WEATHER))if(w.drops[0])for(let t=0;t<300;t+=5)for(let v=-BANK.foot;v<=BANK.foot;v+=1)if(Math.abs(v)<BANK.foot-(id==='颱風'?3.7:.7))for(const a of [-5.4,-3,0,3,5.4]){dry++;const p=tube.point(a,v);assert(cover.over(p.x,p.z,leanOf(w,gustAt(t))),`${id} blows in ${BANK.foot-Math.abs(v)} m from the mouth`);}
for(let v=-BANK.foot;v<=BANK.foot;v+=1){const p=tube.point(0,v);assert(bank.ceiling(p)<CULVERT.high-.3);}assert.equal(bank.ceiling(tube.point(0,80)),Infinity);
console.log(`四維路 and 永安涵洞 PASS · ${siwei.houses.length} houses in ${rows.size} rows, ${dry} dry spots`);
