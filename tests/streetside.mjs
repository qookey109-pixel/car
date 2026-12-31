// What was added after the street photographs: planted strips in the middle of the big streets,
// races and directions that keep to the right of them, side fronts of corner houses, grass banks.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildNetwork} from '../src/city/network.js';
import {buildCityLayout,makeIndex} from '../src/city/layout.js';
import {readPlaces} from '../src/city/places.js';
import {buildActivities} from '../src/city/activities.js';
import {laneLine} from '../src/city/medians.js';
import {makeRouter,smooth} from '../src/street/nav.js';
import {makeTraffic} from '../src/street/traffic.js';
import {makeKnocks} from '../src/street/knock.js';
import {buildTown} from '../src/street/town.js';
import {distance,distanceToSegment} from '../src/sanchong/courses.js';
import {corners,inside,overlaps} from '../src/sanchong/layout.js';
import {Buffer} from '../src/sanchong/meshKit.js';
import * as draw from '../src/city/streetside.js';

const read=f=>JSON.parse(fs.readFileSync(new URL('../data/sanlu/'+f,import.meta.url)));
const net=buildNetwork(read('open-map.json')),layout=buildCityLayout(net,{places:readPlaces(read('real-places.json'))}),strips=layout.medians,index=makeIndex();
for(const m of strips)index.addRect(m);
const metres=strips.reduce((s,m)=>s+m.d,0),named=new Set(strips.map(m=>m.road.name));
assert(metres>8000&&metres<26000,'metres of planted strip '+metres);for(const n of ['三和路','重新路','重陽路','集賢路','中山一路','新北大道'])assert(named.has(n),'no strip on '+n);
assert(!named.has('四維路'),'四維路 has a middle line only');
for(const m of strips){
  assert(m.w<=1.6&&distanceToSegment(m,m.road.a,m.road.b)<.1);
  // Every junction stays open: no strip reaches into another street.
  for(const p of [...corners(m),m])for(const r of layout.streets.near(p.x,p.z,2))if(r!==m.road){const u=Math.abs((r.b.x-r.a.x)*(m.road.b.x-m.road.a.x)+(r.b.z-r.a.z)*(m.road.b.z-m.road.a.z))/distance(r.a,r.b)/distance(m.road.a,m.road.b);assert(u>.9||distanceToSegment(p,r.a,r.b)>r.half,`strip on ${m.road.name} blocks ${r.name} at ${p.x},${p.z}`);}
  for(const c of layout.freeway.columns)assert(distance(c,m)>m.d/2+4||!overlaps(c,m),'strip runs into a column');
}
const hit=(p,room)=>index.near(p.x,p.z,3).some(m=>inside(m,p,room));
// Races and directions pass beside them with room for a car; so does the traffic.
const router=makeRouter(net.roads),{routes}=buildActivities(net,router);
for(const r of routes){for(const p of r.circuit.path)assert(!hit(p,1),`${r.name} drives into a strip at ${p.x},${p.z}`);for(const g of [...r.circuit.gates,r.circuit.start])assert(!hit(g,1),r.name+' has a checkpoint on a strip');}
for(const [a,b] of [[[806,356],[645,265]],[[645,265],[868,352]],[[784,433],[599,202]]]){const way=smooth(laneLine(router.route(net.at(a),net.at(b)),net.roads));for(const p of way.slice(8,-8))assert(!hit(p,.9),`directions lead into a strip at ${p.x},${p.z}`);}
{
  const at=routes.find(r=>r.id==='real-zhongxiao').circuit.start;layout.work(at,420);
  const town=buildTown(layout,{traffic:makeTraffic,hits:makeKnocks,vehicles:40,people:0,buses:3,reach:150,stream:true,world:{near:()=>[],poles:()=>[]}}),me={x:at.x,z:at.z,vx:0,vz:0,fx:0,fz:-1};town.restart(me);let seen=0;
  for(let i=0;i<60*60;i++){town.step(1/60,me);if(i%15===0)for(const v of town.cars)if(v.on&&!v.link){seen++;assert(!hit(v,v.width/2-.1),`${v.model} on a strip at ${v.x.toFixed(1)},${v.z.toFixed(1)}`);}}
  assert(seen>2000);
}
const masts=layout.poles.filter(p=>p.mast);assert(masts.length>5&&masts.every(p=>hit(p,0)&&!p.next),'a mast beside its strip');
const flanked=layout.buildings.filter(b=>b.flank).length;assert(flanked>40,'corner houses '+flanked);
assert(layout.walls.filter(w=>w.turf).length>60&&layout.walls.some(w=>!w.turf));
// Drawing stays cheap.
const count=f=>{const s=new Buffer(),l=new Buffer();f(s,l);return (s.position.length+l.position.length)/9;};
const long=strips.reduce((a,b)=>b.d>a.d?b:a);
assert(count(s=>draw.drawStrip(s,long))<140);assert(count(s=>draw.stripTree(s,(x,y,z)=>[x,y,z],0,1,3,true))<120);assert(count((s,l)=>draw.drawMast(s,l,masts[0]))<90);assert(layout.junction.lattice&&count(s=>draw.drawLattice(s,layout.junction.lattice))<900);
console.log(`Streetside PASS · ${strips.length} pieces, ${Math.round(metres)} m of planted strip on ${named.size} streets · ${flanked} corner houses near the start · ${layout.walls.filter(w=>w.turf).length} pieces of grass bank`);
