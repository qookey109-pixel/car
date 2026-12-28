// The short routes are driven with the real kart car and the real walls at the fixed
// 60 Hz step: the lap must finish without a reset or a stuck car. The long ones are
// driven in tests/browser-city.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as CANNON from 'cannon-es';
import {heading,makeCar,makeWorld,planarSpeed,step,upY} from './lib/drive-harness.mjs';
import {distance,makeLapTracker} from '../src/sanchong/courses.js';
import {solidFootprint} from '../src/sanchong/layout.js';
import {makeRouter} from '../src/street/nav.js';
import {buildActivities} from '../src/city/activities.js';
import {buildCityLayout} from '../src/city/layout.js';
import {buildNetwork} from '../src/city/network.js';
import {readPlaces} from '../src/city/places.js';
import {makeIndex} from '../src/city/layout.js';
import {makeCollider} from '../src/city/collide.js';
import {makeKnocks} from '../src/street/knock.js';
import {makeTraffic} from '../src/street/traffic.js';
import {buildTown} from '../src/street/town.js';

const real=JSON.parse(fs.readFileSync(new URL('../data/sanlu/real-places.json',import.meta.url)));
const net=buildNetwork(JSON.parse(fs.readFileSync(new URL('../data/sanlu/open-map.json',import.meta.url)))),routes=buildActivities(net,makeRouter(net.roads)).routes.filter(r=>r.circuit.length<1800);
assert.equal(routes.length,5);

for(const {id,circuit} of routes){
  const layout=buildCityLayout(net,{places:readPlaces(real)}),env=makeWorld();for(const p of circuit.path.filter((_,i)=>i%80===0))layout.work(p,120);
  // The harness floor ends 360 m from the centre; the car needs it all the way round.
  env.physics.removeBody(env.ground);env.physics.addBody(new CANNON.Body({mass:0,material:env.ground.material,shape:new CANNON.Box(new CANNON.Vec3(4000,.1,4000)),position:new CANNON.Vec3(0,-.1,0)}));
  const walls=[...layout.buildings.map(solidFootprint).map(b=>[b,6]),...layout.landmarks.map(b=>[b,6]),...layout.props.map(b=>[b,6]),...layout.corners.map(b=>[b,1.2]),...layout.walls.map(b=>[b,5]),...layout.fences.map(b=>[b,b.h]),...layout.barriers.map(b=>[b,2.2]),...layout.freeway.columns.map(b=>[b,8])];
  for(const [w,h] of walls){
    if(!circuit.path.some((p,i)=>i%6===0&&distance(p,w)<24+Math.max(w.w,w.d)/2))continue;
    const body=new CANNON.Body({mass:0,shape:new CANNON.Box(new CANNON.Vec3(w.w/2,h/2,w.d/2)),position:new CANNON.Vec3(w.x,h/2,w.z)});
    body.quaternion.setFromEuler(0,w.yaw,0);env.physics.addBody(body);
  }
  const car=await makeCar(env,{x:circuit.start.x,z:circuit.start.z,yaw:circuit.yaw});
  // Utility poles do not give way.
  const posts=makeIndex(48);for(const p of layout.poles)posts.add(p,p.x,p.z,p.x,p.z);
  const life=buildTown(layout,{traffic:makeTraffic,hits:makeKnocks,vehicles:0,people:0,world:{near:()=>[],poles:(x,z,r)=>posts.near(x,z,r)}}),collider=makeCollider(car,life);let poles=0;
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
    const from={x:p.x,z:p.z};step(env,[car]);poles+=collider.step(from,{half:[.93,.34,1.9],mass:1200},heading(car),1/60).length;
    assert(upY(car)>.6&&p.y>-.5&&p.y<3,`${id}: car left the road surface at ${p.x},${p.z}`);
    worst=Math.max(worst,distance(p,path[index]));
    if(env.physics.contacts.some(c=>{const other=c.bi===car.chassisBody?c.bj:c.bj===car.chassisBody?c.bi:null;return other&&Math.abs(c.ni.y)<.6;}))wallTicks++;
    top=Math.max(top,speed);
    slow=speed<1&&ticks>180?slow+1:0;
    assert(slow<120,`${id}: stuck at ${p.x.toFixed(1)},${p.z.toFixed(1)} gate ${tracker.next}`);
    lapped=tracker.update(p);
  }
  assert(lapped,`${id}: lap not finished, gate ${tracker.next}/${tracker.total}`);
  assert(poles<3,`${id}: ${poles} times into a pole`);
  assert(wallTicks<120,`${id}: ${wallTicks} steps against walls`);
  console.log(`Route lap ${id} PASS · ${(ticks/60).toFixed(1)} s · top ${(top*3.6).toFixed(0)} km/h · ${wallTicks} wall steps · ${poles} poles · ${worst.toFixed(1)} m max off line`);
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
  console.log(`Brake PASS · 60 km/h to stop in ${metres.toFixed(1)} m, ${(ticks/60).toFixed(2)} s, then reverses`);
}
