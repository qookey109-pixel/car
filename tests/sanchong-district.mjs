// Sanchong district logic: circuits stay on asphalt, street fronts never cover a
// road, laps need every checkpoint in order, and records use their own key.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {COURSES,RECORD_KEY,clearance,distanceToSegment,formatTime,lerp,loadMap,makeLapTracker,saveBest} from '../src/sanchong/courses.js';
import {makeBrakeDriftKey} from '../src/sanchong/controls.js';
import {bounds,buildLayout,colliders,corners,footprintClear,overlaps} from '../src/sanchong/layout.js';

const read=name=>JSON.parse(fs.readFileSync(new URL('../data/sanlu/'+name,import.meta.url)));
const data={blocks:read('sanchong-blocks-osm.json'),loop:read('sanchong-loop-osm.json')};
const lengths={big:[1000,1300],north:[470,540],south:[510,570],loop324:[315,335]};

for(const {id} of COURSES){
  const {roads,circuit}=loadMap(id,data),layout=buildLayout(roads,circuit);
  const [min,max]=lengths[id];
  assert(circuit.length>min&&circuit.length<max,`${id} length ${circuit.length}`);
  for(const p of circuit.path)assert(clearance(roads,p)>1.2,`${id}: driving line leaves the asphalt at ${p.x},${p.z}`);
  assert(layout.buildings.length>60,`${id}: street fronts missing`);
  assert(layout.landmark,`${id}: temple landmark missing`);
  for(const b of layout.buildings)assert(footprintClear(b,layout.roads,.6),`${id}: building on a road at ${b.x},${b.z}`);
  for(let i=0;i<layout.buildings.length;i++)for(let j=i+1;j<layout.buildings.length;j++)assert(!overlaps(layout.buildings[i],layout.buildings[j]),`${id}: buildings ${i}/${j} overlap`);
  for(const b of layout.barriers)assert(circuit.path.every(p=>Math.hypot(p.x-b.x,p.z-b.z)>2.5),`${id}: barrier across the circuit`);
  // No wall of any kind within a car width of the driving line.
  for(const wall of colliders(layout,bounds(layout)))for(const p of circuit.path){
    const s=Math.sin(wall.yaw),c=Math.cos(wall.yaw),dx=p.x-wall.x,dz=p.z-wall.z,x=dx*c-dz*s,z=dx*s+dz*c;
    assert(Math.hypot(Math.max(0,Math.abs(x)-wall.w/2),Math.max(0,Math.abs(z)-wall.d/2))>1.6,`${id}: wall too close to the line at ${p.x},${p.z}`);
  }
  // Following the line completes exactly one lap; the tracker then starts over.
  const tracker=makeLapTracker(circuit.gates);let laps=0;
  for(let i=1;i<circuit.path.length;i++)for(let k=1;k<=4;k++)if(tracker.update(lerp(circuit.path[i-1],circuit.path[i],k/4)))laps++;
  assert.equal(laps,1,`${id}: ${tracker.next}/${tracker.total}`);
  // Sitting on the finish line without the checkpoints does not count.
  const idle=makeLapTracker(circuit.gates);
  for(let i=0;i<100;i++)assert(!idle.update(circuit.start));
  assert(idle.next<2);
  // The rebuilt layout is identical, so lap times stay comparable.
  assert.deepEqual(buildLayout(roads,circuit).buildings,layout.buildings);
  console.log(`Sanchong ${id} PASS · ${circuit.length.toFixed(0)} m · ${circuit.gates.length} gates · ${layout.buildings.length} buildings`);
}

const store=new Map([['neon-racer-records','{"keep":1}']]);
const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
assert(saveBest(storage,'big',61000));assert(!saveBest(storage,'big',62000));assert(saveBest(storage,'big',60000));
assert.equal(JSON.parse(store.get(RECORD_KEY)).big,60000);
assert.equal(store.get('neon-racer-records'),'{"keep":1}');
assert.equal(formatTime(61234),'1:01.23');assert.equal(formatTime(NaN),'--:--.--');
console.log('Sanchong records PASS');

{
  const key=makeBrakeDriftKey(),space=(steer,throttle=0)=>({steer,throttle,handbrake:true,brakeOnly:false});
  let r=key(space(0),60);assert(!r.handbrake&&r.throttle===-1&&!r.brakeOnly,'straight: brake');
  r=key(space(0,1),60);assert(r.throttle===-1&&r.brakeOnly,'gas and brake: stop without reversing');
  r=key(space(1,1),60);assert(r.handbrake&&r.throttle===1,'turning at speed: drift');
  r=key(space(0,1),50);assert(r.handbrake,'a drift holds while the wheel passes centre');
  r=key({steer:0,throttle:1,handbrake:false},50);assert.equal(r.throttle,1);
  r=key(space(1),10);assert(!r.handbrake&&r.throttle===-1,'slow turn: brake');
  r=key(space(0),50);assert(!r.handbrake,'released drift starts over');
  console.log('Sanchong brake/drift key PASS');
}
