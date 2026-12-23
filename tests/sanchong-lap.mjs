// Every 三重 and 蘆洲 circuit is driven with the real kart car and the real walls at
// the fixed 60 Hz step: the lap must finish without a reset or a stuck car.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as CANNON from 'cannon-es';
import {heading,makeCar,makeWorld,planarSpeed,step,upY} from './lib/drive-harness.mjs';
import {COURSES,distance,loadMap,makeLapTracker} from '../src/sanchong/courses.js';
import {bounds,buildLayout,colliders} from '../src/sanchong/layout.js';
import {LUZHOU_COURSES,loadLuzhou} from '../src/luzhou/courses.js';
import {buildLuzhouLayout} from '../src/luzhou/layout.js';

const read=name=>JSON.parse(fs.readFileSync(new URL('../data/sanlu/'+name,import.meta.url)));
const data={blocks:read('sanchong-blocks-osm.json'),loop:read('sanchong-loop-osm.json'),luzhou:read('luzhou-osm.json')};
const routes=[...COURSES.map(c=>({id:c.id,load:loadMap,build:buildLayout})),...LUZHOU_COURSES.map(c=>({id:c.id,load:loadLuzhou,build:buildLuzhouLayout}))];

for(const {id,load,build} of routes){
  const {roads,circuit}=load(id,data),layout=build(roads,circuit),env=makeWorld();
  for(const w of colliders(layout,bounds(layout))){
    const body=new CANNON.Body({mass:0,shape:new CANNON.Box(new CANNON.Vec3(w.w/2,w.h/2,w.d/2)),position:new CANNON.Vec3(w.x,w.h/2,w.z)});
    body.quaternion.setFromEuler(0,w.yaw,0);env.physics.addBody(body);
  }
  const car=await makeCar(env,{x:circuit.start.x,z:circuit.start.z,yaw:circuit.yaw});
  for(let i=0;i<90;i++)step(env,[car]);
  const tracker=makeLapTracker(circuit.gates),path=circuit.path;
  let index=0,lapped=false,ticks=0,wallTicks=0,worst=0,slow=0,top=0;
  for(;ticks<60*240&&!lapped;ticks++){
    const p=car.position,speed=planarSpeed(car);
    for(let j=index+1;j<Math.min(index+14,path.length);j++)if(distance(p,path[j])<distance(p,path[index]))index=j;
    const aim=path[Math.min(index+5,path.length-1)];
    const want=Math.atan2(p.x-aim.x,p.z-aim.z),error=Math.atan2(Math.sin(want-heading(car)),Math.cos(want-heading(car)));
    // Slow for the sharpest bend within the next 20 m.
    let bend=0;
    for(let j=index;j<Math.min(index+14,path.length-2);j++){
      const a=Math.atan2(path[j+1].x-path[j].x,path[j+1].z-path[j].z),b=Math.atan2(path[index+1]?.x-path[index].x,path[index+1]?.z-path[index].z);
      bend=Math.max(bend,Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b))));
    }
    const target=bend>1.2?7:bend>.5?11:20;
    car.setInput({throttle:speed<target?Math.min(1,(target-speed)*.4):0,steer:Math.max(-1,Math.min(1,error*2.4)),brakeOnly:speed>target+1.5});
    step(env,[car]);
    assert(upY(car)>.6&&p.y>-.5&&p.y<3,`${id}: car left the road surface at ${p.x},${p.z}`);
    worst=Math.max(worst,distance(p,path[index]));
    if(env.physics.contacts.some(c=>{const other=c.bi===car.chassisBody?c.bj:c.bj===car.chassisBody?c.bi:null;return other&&Math.abs(c.ni.y)<.6;}))wallTicks++;
    top=Math.max(top,speed);
    slow=speed<1&&ticks>180?slow+1:0;
    assert(slow<120,`${id}: stuck at ${p.x.toFixed(1)},${p.z.toFixed(1)} gate ${tracker.next}`);
    lapped=tracker.update(p);
  }
  assert(lapped,`${id}: lap not finished, gate ${tracker.next}/${tracker.total}`);
  assert(wallTicks<120,`${id}: ${wallTicks} steps against walls`);
  console.log(`District lap ${id} PASS · ${(ticks/60).toFixed(1)} s · top ${(top*3.6).toFixed(0)} km/h · ${wallTicks} wall steps · ${worst.toFixed(1)} m max off line`);
}

// Braking from speed: what the S key and the on-screen button send.
{
  const env=makeWorld(),car=await makeCar(env,{});
  for(let i=0;i<90;i++)step(env,[car]);
  car.setInput({throttle:1});
  while(planarSpeed(car)<60/3.6)step(env,[car]);
  const from=car.position.clone();
  car.setInput({throttle:-1});
  let ticks=0;
  while(planarSpeed(car)>.5&&ticks<600){step(env,[car]);ticks++;}
  const metres=Math.hypot(car.position.x-from.x,car.position.z-from.z);
  assert(ticks/60<1.5&&metres<14,`braking too weak: ${metres.toFixed(1)} m in ${(ticks/60).toFixed(2)} s`);
  for(let i=0;i<60;i++)step(env,[car]);
  assert(car.velocity.z>2,'holding the brake after stopping should reverse');
  console.log(`Sanchong brake PASS · 60 km/h to stop in ${metres.toFixed(1)} m, ${(ticks/60).toFixed(2)} s, then reverses`);
}
