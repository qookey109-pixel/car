// 永安涵洞 is a street like any other: all rides and the traffic get through it both ways, buses
// stay out, and the earth beside it stops whoever misses it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as CANNON from 'cannon-es';
import {distance,distanceToSegment} from '../src/sanchong/courses.js';
import {solidFootprint} from '../src/sanchong/layout.js';
import {BANK,CULVERT} from '../src/city/bank.js';
import {buildCityLayout} from '../src/city/layout.js';
import {buildNetwork} from '../src/city/network.js';
import {readPlaces} from '../src/city/places.js';
import {makeWalls} from '../src/city/walls.js';
import {FIXED_DT} from '../src/vehicle/VectorDrive.js';
import {makeKnocks} from '../src/street/knock.js';
import {MODELS} from '../src/street/models.js';
import {buildTown} from '../src/street/town.js';
import {makeTraffic} from '../src/street/traffic.js';
import {VEHICLES} from '../src/street/vehicles.js';
import {heading,makeCar,makeWorld,planarSpeed,upY} from './lib/drive-harness.mjs';

const read=p=>JSON.parse(fs.readFileSync(new URL('../data/sanlu/'+p,import.meta.url))),net=buildNetwork(read('open-map.json')),layout=buildCityLayout(net,{places:readPlaces(read('real-places.json'))});
const {bank,siwei}=layout,tube=bank.culvert;layout.work(tube,200);
const under=net.roads.filter(r=>r.look==='culvert'),way=[under[0].a,...under.map(r=>r.b)];
// No pole, tree or bed in the way.
for(const r of under)for(const [name,list] of Object.entries({poles:layout.poles,trees:layout.trees,signals:layout.signals??[],corners:layout.corners,columns:layout.freeway.columns}))for(const p of list)assert(distanceToSegment(p,r.a,r.b)>r.half,`${name} on the street at ${p.x},${p.z}`);

// ---- Every ride, both ways, in the lane, in the middle and on the wrong side.
const ctx=new Proxy({},{get:()=>()=>{},set:()=>true});globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {RIDES,makeRides}=await import('../src/city/rides.js');
const env=makeWorld();env.ground.shapes[0]=new CANNON.Box(new CANNON.Vec3(9000,.1,9000));env.ground.shapes[0].updateBoundingSphereRadius();env.ground.updateBoundingRadius();env.ground.aabbNeedsUpdate=true;
const car=await makeCar(env),rides=makeRides(env.scene,car);await rides.load();
const walls=makeWalls(env.physics);for(const [list,h] of [[layout.landmarks,6],[layout.walls,5],[layout.freeway.columns,8],[layout.buildings.map(solidFootprint),6],[layout.props,6],[layout.corners,1.2]])for(const b of list)walls.wall(b,h);for(const b of [...layout.fences,...bank.solids,...siwei.solids])walls.wall(b,b.h);
let runs=0,slowest=99;
for(const id of Object.keys(RIDES))for(const list of [way,[...way].reverse()])for(const off of [-2.4,0,2.4]){
  rides.use(id);const pts=[];for(let i=1;i<list.length;i++){const a=list[i-1],b=list[i],l=distance(a,b),ux=(b.x-a.x)/l,uz=(b.z-a.z)/l;for(let s=0;s<l;s+=2)pts.push({x:a.x+ux*s-uz*off,z:a.z+uz*s+ux*off});}
  car.driveParams&&Object.assign(car.driveParams,rides.drive?.()??{});car.reset({x:pts[1].x,y:.75,z:pts[1].z},Math.atan2(pts[1].x-pts[4].x,pts[1].z-pts[4].z));walls.stream(pts[1]);
  let k=1,t=0;for(;t<60*40&&k<pts.length-3;t++){
    const p=car.position;while(k<pts.length-1&&distance(p,pts[k])<5)k++;
    const want=Math.atan2(p.x-pts[k].x,p.z-pts[k].z),e=Math.atan2(Math.sin(want-heading(car)),Math.cos(want-heading(car)));
    car.setInput({throttle:planarSpeed(car)<11?1:0,steer:Math.max(-1,Math.min(1,e*2.2))});car.update(FIXED_DT,false);env.physics.step(FIXED_DT);if(t%8===0)walls.stream(p);
    assert(p.y<1.4&&upY(car)>.9,`${id} left the ground at ${p.x},${p.z}`);
  }
  assert(k>=pts.length-3,`${id} got stuck in the culvert, ${off} m beside the middle, at ${car.position.x},${car.position.z}`);runs++;slowest=Math.min(slowest,distance(way[0],way.at(-1))/(t/60));
}
// The walls hold: nobody drives into the earth beside it.
for(const e of [-1,1]){rides.use('car');const p=tube.point(e*9,-BANK.foot-14),q=tube.point(e*9,0);car.reset({x:p.x,y:.75,z:p.z},Math.atan2(p.x-q.x,p.z-q.z));walls.stream(p);for(let t=0;t<180;t++){car.setInput({throttle:1});car.update(FIXED_DT,false);env.physics.step(FIXED_DT);}const d=car.position,v=-(d.x-tube.x)*tube.F.z+(d.z-tube.z)*tube.F.x;assert(Math.abs(v)>BANK.foot-1.5,`into the bank by ${v}`);}

// ---- Traffic goes through by itself; what is too tall never does.
const tall=new Set();for(const [id,m] of Object.entries(MODELS)){const p=VEHICLES[id]().position;let top=0;for(let i=1;i<p.length;i+=3)top=Math.max(top,p[i]);if(top>CULVERT.limit)tall.add(id);if(top>CULVERT.limit)assert(m.kind==='bus'||m.at?.culvert===0,`${id} is ${top.toFixed(2)} m high and may go into the culvert`);}
assert(tall.size>2&&tall.has('camper'));const through={car:0,truck:0,scooter:0},life=buildTown({...layout,roads:net.roads.filter(r=>distance(r.a,tube)<330)},{traffic:makeTraffic,hits:makeKnocks,vehicles:44,people:40,buses:4,reach:170}),still={...tube.point(0,-60),vx:0,vz:0,fx:0,fz:1};
life.restart(still);const met=new Map(),at=c=>{const dx=c.x-tube.x,dz=c.z-tube.z;return {a:dx*tube.A.z-dz*tube.A.x,v:-dx*tube.F.z+dz*tube.F.x};};let walked=0;
for(let t=0;t<60*60*7;t++){
  life.step(1/60,still);if(t%6)continue;
  for(const c of life.cars){const {a,v}=at(c);if(!c.on||Math.abs(a)>12||Math.abs(v)>34){met.delete(c.id);continue;}
    if(Math.abs(v)<BANK.foot){assert(!tall.has(c.model),`${c.model} in the culvert`);assert(Math.abs(a)<CULVERT.half+.3,`${c.model} beside the road by ${a}`);}
    const s=Math.abs(v)>26?Math.sign(v):0,m=met.get(c.id);if(!s)continue;if(m&&m!==s)through[c.kind]++;met.set(c.id,s);}
}
assert(through.car>2&&through.scooter>2&&through.truck>0,'through the culvert: '+JSON.stringify(through));

console.log(`永安涵洞 PASS · ${runs} drives through at ${slowest.toFixed(1)} m/s or more, traffic ${JSON.stringify(through)}`);
