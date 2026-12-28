// Running into things with the real driven box: it is slowed as the weights say, stays on
// its wheels, never ends up inside what it hit, and can drive on afterwards.
import assert from 'node:assert/strict';
import {makeCollider} from '../src/city/collide.js';
import {RIDES,SPILL,spillAt} from '../src/city/rides.js';
import {makeKnocks,touch} from '../src/street/knock.js';
import {makeTraffic} from '../src/street/traffic.js';
import {KINDS,buildTown} from '../src/street/town.js';
import {heading,makeCar,makeWorld,planarSpeed,step,upY} from './lib/drive-harness.mjs';

const DT=1/60,road={a:{x:0,z:400},b:{x:0,z:-400},half:12,look:'main',name:'x'};
async function crash(kind,kmh,{offset=0,throttle=0}={}){
  const pole={x:0,z:0},env=makeWorld(),life=buildTown({roads:[road]},{traffic:makeTraffic,hits:makeKnocks,vehicles:0,people:0,reach:300,world:{near:()=>[],poles:()=>kind==='pole'?[pole]:[]}}),far={x:0,z:300,vx:0,vz:0,fx:0,fz:-1};life.restart(far);
  let v=null;
  if(kind!=='pole'){const lane=life.graph.lanes.find(l=>l.out.z<0);v={id:0,kind,...KINDS[kind],top:0,accel:2,paint:0,on:true,lane,plan:lane.next[0],s:lane.path.points[0].z,v:0,stun:99,dodge:0,shift:0,blocked:0,patience:0,missed:0,hx:0,hz:0,knock:null,x:0,z:0,fx:0,fz:-1};life.cars.push(v);}
  const car=await makeCar(env,{x:offset,z:(v?v.length/2:0)+(kmh<20?5:34)}),collider=makeCollider(car,life),out={slowest:99,top:0,before:0,after:null,events:0,moved:0,deep:0};
  for(let i=0;i<60;i++)step(env,[car]);car.velocity.z=-kmh/3.6;
  for(let i=0;i<60*4;i++){
    const speed=planarSpeed(car);car.setInput({throttle:out.after===null?(speed<kmh/3.6?.6:0):throttle});const from={x:car.position.x,z:car.position.z};step(env,[car]);
    const e=collider.step(from,RIDES.car,heading(car),DT);out.events+=e.length;if(e.length&&out.after===null){out.before=speed;out.after=planarSpeed(car);}
    life.step(DT,{x:car.position.x,z:car.position.z,vx:car.velocity.x,vz:car.velocity.z,fx:-Math.sin(heading(car)),fz:-Math.cos(heading(car)),yaw:heading(car)});
    if(out.after!==null)out.slowest=Math.min(out.slowest,planarSpeed(car));out.top=Math.max(out.top,car.position.y);
    const me={x:car.position.x,z:car.position.z,yaw:heading(car),hw:.93,hl:1.9},o=v?{x:v.x,z:v.z,yaw:Math.atan2(-v.fx,-v.fz),hw:v.width/2,hl:v.length/2}:{...pole,yaw:0,hw:.13,hl:.13},t=touch(me,o);if(t)out.deep=Math.max(out.deep,t.depth);
    assert(upY(car)>.8,`${kind}: tipped over`);assert(Number.isFinite(car.position.x+car.position.z));
  }
  if(v)out.moved=Math.hypot(v.x,v.z);out.z=car.position.z;out.end=planarSpeed(car);return out;
}
const runs={car:await crash('car',60),truck:await crash('truck',60),bus:await crash('bus',60),scooter:await crash('scooter',60),pole:await crash('pole',60),corner:await crash('pole',60,{offset:.8}),fast:await crash('pole',160),push:await crash('car',10,{throttle:1})};
for(const [k,r] of Object.entries(runs))console.log(`${k}: ${(r.before*3.6).toFixed(0)} -> ${(r.after*3.6).toFixed(0)} km/h, slowest ${(r.slowest*3.6).toFixed(0)}, other moved ${r.moved.toFixed(1)} m, ${r.deep.toFixed(2)} m deep, height ${r.top.toFixed(2)}`);
for(const r of Object.values(runs)){assert(r.events>0,'nothing hit');assert(r.top<1.5);assert(r.deep<.3,'inside what it hit '+r.deep);}
assert(runs.car.moved>2.5&&runs.truck.moved<runs.car.moved&&runs.bus.moved<.6&&runs.scooter.after>runs.scooter.before*.8);
assert(runs.pole.after<3&&runs.pole.z>1.8&&runs.fast.z>1.8,'the pole does not give way');assert(runs.corner.slowest<14);
assert(runs.push.moved>.6,'a standing car can be shoved on');
assert.equal(spillAt(0),0);assert.equal(spillAt(SPILL),0);assert.equal(spillAt(.6),1);
console.log('Knocks with the real car PASS');
