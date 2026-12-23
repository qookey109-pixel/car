// Luzhou district logic: circuits stay on asphalt, nothing solid stands on a road,
// laps need every checkpoint in order, estimated links stay marked.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {clearance,distance,lerp,makeLapTracker} from '../src/sanchong/courses.js';
import {bounds,colliders,footprintClear,overlaps} from '../src/sanchong/layout.js';
import {LUZHOU_COURSES,loadLuzhou,luzhouRoads} from '../src/luzhou/courses.js';
import {buildLuzhouLayout} from '../src/luzhou/layout.js';

const luzhou=JSON.parse(fs.readFileSync(new URL('../data/sanlu/luzhou-osm.json',import.meta.url)));
const lengths={'lz-big':[1150,1240],'lz-temple':[340,370],'lz-south':[515,550],'lz-north':[485,520]};
const roads=luzhouRoads(luzhou);
assert.equal(roads.filter(r=>!r.estimated).length,72);
assert(roads.filter(r=>r.estimated).length<=9);
for(const name of ['得勝街','成功路','中正路','忠孝路','中央路','中山二路'])assert(roads.some(r=>r.name===name),name);

let town=null;
for(const {id} of LUZHOU_COURSES){
  const {roads,circuit}=loadLuzhou(id,{luzhou}),layout=buildLuzhouLayout(roads,circuit),[min,max]=lengths[id];
  assert(circuit.length>min&&circuit.length<max,`${id} length ${circuit.length}`);
  for(const p of circuit.path)assert(clearance(roads,p)>1.2,`${id}: driving line leaves the asphalt at ${p.x},${p.z}`);
  const walls=colliders(layout,bounds(layout));
  for(const b of layout.barriers)assert(circuit.path.every(p=>distance(p,b)>5),`${id}: barrier across the circuit`);
  for(const wall of walls)for(const p of circuit.path){
    const s=Math.sin(wall.yaw),c=Math.cos(wall.yaw),dx=p.x-wall.x,dz=p.z-wall.z,x=dx*c-dz*s,z=dx*s+dz*c;
    assert(Math.hypot(Math.max(0,Math.abs(x)-wall.w/2),Math.max(0,Math.abs(z)-wall.d/2))>1.6,`${id}: wall too close to the line at ${p.x},${p.z}`);
  }
  const tracker=makeLapTracker(circuit.gates);let laps=0;
  for(let i=1;i<circuit.path.length;i++)for(let k=1;k<=4;k++)if(tracker.update(lerp(circuit.path[i-1],circuit.path[i],k/4)))laps++;
  assert.equal(laps,1,`${id}: ${tracker.next}/${tracker.total}`);
  // The town does not change with the circuit, so every route shares one place.
  if(town)assert(JSON.stringify(layout.buildings)===JSON.stringify(town.buildings),`${id}: the town differs`);else town=layout;
  console.log(`Luzhou ${id} PASS · ${circuit.length.toFixed(0)} m · ${circuit.gates.length} gates`);
}
assert(town.buildings.length>450);
assert.deepEqual(town.landmarks.map(l=>l.kind).sort(),['palace','school','temple']);
const solids=[...town.buildings,...town.landmarks,...town.props];
for(const b of solids)assert(footprintClear(b,town.roads,.45),`${b.look??b.kind} on a road at ${b.x},${b.z}`);
for(let i=0;i<solids.length;i++)for(let j=i+1;j<solids.length;j++)assert(!overlaps(solids[i],solids[j]),`solids ${i}/${j} overlap`);
console.log(`Luzhou town PASS · ${town.buildings.length} houses · ${town.props.length} background flats`);
