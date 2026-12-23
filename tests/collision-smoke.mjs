// Phase 1 collision checks on the real VehicleController + Cannon setup:
// walls (city boundary 2 m), thin bridge rails (0.28 m), glancing scrapes and
// car-on-car impacts. Guards against tunnelling, deep clipping, launch/bounce and flips.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as CANNON from 'cannon-es';
import {makeWorld,makeCar,settle,step,planarSpeed,heading,upY,penetration,chassisCorners,KMH} from './lib/drive-harness.mjs';

const r2=v=>Math.round(v*100)/100,r1=v=>Math.round(v*10)/10;
const REST_Y=.635; // settled chassis height on flat ground
const results=[];

// Cruise at `kmh` on heading `yaw` toward a wall, then hold full throttle (the worst
// case: the player keeps pushing) for `hold` seconds after the first contact.
async function wallCase(name,{wall,kmh,yaw,start,nitro=false,hold=2}){
  const env=makeWorld({walls:[wall]});const w=env.staticBodies[0],nrm=wall.normal,he=w.shapes[0].halfExtents;
  const car=await makeCar(env,{x:start.x,z:start.z,yaw});settle(env,[car],60);
  const v=kmh/KMH;car.chassisBody.velocity.set(-Math.sin(yaw)*v,0,-Math.cos(yaw)*v);
  let touched=false;car.chassisBody.addEventListener('collide',e=>{if(e.body===w)touched=true;});
  let contact=-1,impact=0,lastSpeed=v,maxPen=0,deepSteps=0,maxY=0,maxVy=0,maxAng=0,minUp=1,rebound=0,poke=0,kept=0,n=0,finite=true,h0=heading(car);
  while(n<60*8){
    if(contact<0)car.setInput({throttle:planarSpeed(car)*KMH<kmh?1:0,nitro});else car.setInput({throttle:1,nitro});
    lastSpeed=planarSpeed(car);step(env,[car]);n++;
    const pen=penetration(car,w);
    if(contact<0&&(touched||pen>0||car._wallHit)){contact=n;impact=lastSpeed*KMH;}
    if(contact>0&&n-contact===15)kept=planarSpeed(car)*KMH/Math.max(1,impact);
    if(contact<0)continue;
    const vN=car.velocity.x*nrm[0]+car.velocity.z*nrm[1];
    maxPen=Math.max(maxPen,pen);if(pen>.1)deepSteps++;maxY=Math.max(maxY,car.position.y-REST_Y);maxVy=Math.max(maxVy,car.velocity.y);
    maxAng=Math.max(maxAng,car.chassisBody.angularVelocity.length());minUp=Math.min(minUp,upY(car));rebound=Math.max(rebound,vN*KMH);
    // Poke-through: a chassis corner beyond the wall's far face, inside its span.
    let crossed=false;for(const c of chassisCorners(car)){const d=(c.x-w.position.x)*nrm[0]+(c.z-w.position.z)*nrm[1],far=-(Math.abs(nrm[0])*he.x+Math.abs(nrm[1])*he.z);
      if(d<far&&Math.abs(c.y-w.position.y)<he.y&&Math.abs((c.x-w.position.x)*nrm[1]-(c.z-w.position.z)*nrm[0])<(Math.abs(nrm[1])*he.x+Math.abs(nrm[0])*he.z))crossed=true;}
    if(crossed)poke++;
    finite&&=[car.position.x,car.position.y,car.position.z,car.velocity.x,car.velocity.y,car.velocity.z].every(Number.isFinite);
    if(n-contact>60*hold)break;
  }
  const c=car.position,sideNow=(c.x-w.position.x)*nrm[0]+(c.z-w.position.z)*nrm[1];
  let dh=heading(car)-h0;dh=Math.atan2(Math.sin(dh),Math.cos(dh));
  const row={name,impactKmh:r1(impact),hit:contact>0,escaped:sideNow<=0,pokeThroughSteps:poke,finalPenetrationM:r2(penetration(car,w)),maxPenetrationM:r2(maxPen),stepsOver10cm:deepSteps,maxRiseM:r2(maxY),maxUpVelMs:r2(maxVy),reboundKmh:r1(rebound),headingChangeDeg:r1(dh*180/Math.PI),speedKeptPct:Math.round(kept*100),endKmh:r1(planarSpeed(car)*KMH),maxSpinRadS:r2(maxAng),minUpright:r2(minUp),finite};
  results.push(row);return row;
}
// `angle` is measured from the wall surface: 90° is head-on, 20° a glancing scrape.
const toYaw=angle=>(90-angle)*Math.PI/180;

// City boundary: 2 m thick, 6 m tall (CityWorld._bounds). Wall face at z=-50, car comes from +z.
const boundary={x:0,y:3,z:-51,sx:430,sy:6,sz:2,normal:[0,1]};
for(const kmh of [50,100,150,200])await wallCase(`boundary head-on ${kmh}`,{wall:boundary,kmh,yaw:0,start:{x:0,z:-40}});
await wallCase('boundary head-on 248 nitro',{wall:boundary,kmh:248,yaw:0,start:{x:0,z:-40},nitro:true});
for(const a of [15,30,45])await wallCase(`boundary scrape ${a}° 150`,{wall:boundary,kmh:150,yaw:toYaw(a),start:{x:0,z:-40}});

// Bridge rail: 0.28 m thick, 1.05 m tall (DrivableBridge, 96 m long; long here so a scrape never runs off its end). Here on the
// ground at the same height above the road so the bumper/side box meets it the same way.
const rail={x:0,y:.2+.525,z:-50,sx:430,sy:1.05,sz:.28,normal:[0,1]};
for(const a of [10,30,60,90])await wallCase(`bridge rail ${a}° 248 nitro`,{wall:rail,kmh:248,yaw:toYaw(a),start:{x:0,z:-40},nitro:true});

// Car on car: a second player-spec chassis as a stand-in for future physical traffic
// (AmbientTraffic currently has 0 physics bodies, so traffic never collides).
async function carCase(name,{kmh,target}){
  const env=makeWorld();const a=await makeCar(env,{x:0,z:0,yaw:0}),b=await makeCar(env,target);settle(env,[a,b],60);
  a.chassisBody.velocity.set(0,0,-kmh/KMH);
  let maxPen=0,maxY=0,maxVy=0,minUp=1,maxAng=0,n=0,finite=true;
  // Penetration: deepest corner of A inside B's oriented box.
  const he=new CANNON.Vec3(.93,.34,1.9);
  const pen=()=>{let worst=0;const inv=b.chassisBody.quaternion.conjugate();
    for(const p of chassisCorners(a)){const l=new CANNON.Vec3();p.vsub(b.chassisBody.position,l);inv.vmult(l,l);l.y-=.12;
      const dx=he.x-Math.abs(l.x),dy=he.y-Math.abs(l.y),dz=he.z-Math.abs(l.z);if(dx>0&&dy>0&&dz>0)worst=Math.max(worst,Math.min(dx,dy,dz));}return worst;};
  let touched=false,impact=0,bMax=0;a.chassisBody.addEventListener('collide',e=>{if(e.body===b.chassisBody&&!touched){touched=true;impact=planarSpeed(a)*KMH;}});
  while(n<60*3){a.setInput(touched?{throttle:1}:{throttle:planarSpeed(a)*KMH<kmh?1:0});b.setInput({});step(env,[a,b]);n++;bMax=Math.max(bMax,planarSpeed(b)*KMH);
    maxPen=Math.max(maxPen,pen());for(const c of[a,b]){maxY=Math.max(maxY,c.position.y-REST_Y);maxVy=Math.max(maxVy,c.velocity.y);minUp=Math.min(minUp,upY(c));maxAng=Math.max(maxAng,c.chassisBody.angularVelocity.length());
      finite&&=[c.position.x,c.position.y,c.position.z].every(Number.isFinite);}}
  const row={name,impactKmh:r1(impact),hit:touched,escaped:false,pokeThroughSteps:0,finalPenetrationM:r2(pen()),maxPenetrationM:r2(maxPen),stepsOver10cm:0,maxRiseM:r2(maxY),maxUpVelMs:r2(maxVy),reboundKmh:r1(bMax),headingChangeDeg:r1(heading(b)*180/Math.PI-target.yaw*180/Math.PI),speedKeptPct:null,endKmh:r1(planarSpeed(a)*KMH),maxSpinRadS:r2(maxAng),minUpright:r2(minUp),finite};
  results.push(row);return row;
}
await carCase('car rear-end 100',{kmh:100,target:{x:0,z:-30,yaw:0}});
await carCase('car T-bone 80',{kmh:80,target:{x:0,z:-30,yaw:Math.PI/2}});
await carCase('car offset head-on 120',{kmh:120,target:{x:.9,z:-30,yaw:Math.PI}});

console.table(results.map(({finite,maxSpinRadS,...r})=>r));

// Hard guarantees (spec 2.2: no tunnelling, no abnormal bounce, no loss of control).
for(const r of results){
  assert.ok(r.hit,`${r.name}: contact registered`);
  assert.ok(r.finite,`${r.name}: state stays finite`);
  assert.equal(r.escaped,false,`${r.name}: car never ends up on the far side of the obstacle`);
  assert.ok(r.finalPenetrationM<.05,`${r.name}: penetration is resolved after the impact (${r.finalPenetrationM} m left)`);
  assert.ok(r.maxRiseM<.15&&r.maxUpVelMs<2,`${r.name}: no launch or bounce (rise ${r.maxRiseM} m, up ${r.maxUpVelMs} m/s)`);
  assert.ok(r.minUpright>.9,`${r.name}: car stays on its wheels (up ${r.minUpright})`);
}
// Kart wall feel (Phase 1 handling round): fast hits arrive at the wall instead of
// sinking in, glancing scrapes keep most of their speed and swing the nose along the
// wall, square hits push the car off the wall.
for(const r of results){
  assert.ok(r.maxPenetrationM<=.1,`${r.name}: chassis sank ${r.maxPenetrationM} m into the obstacle (limit 0.1 m)`);
  assert.equal(r.pokeThroughSteps,0,`${r.name}: chassis corner poked through the obstacle`);
}
for(const r of results.filter(r=>/scrape (15|30)°|rail (10|30)°/.test(r.name))){
  assert.ok(r.speedKeptPct>=75,`${r.name}: glancing hit kept only ${r.speedKeptPct}% speed (want >= 75%)`);
  assert.ok(r.headingChangeDeg>0,`${r.name}: nose should swing along the wall, not into it (${r.headingChangeDeg}°)`);
}
for(const r of results.filter(r=>/head-on (100|150|200|248)/.test(r.name)&&r.name.startsWith('boundary')))
  assert.ok(r.reboundKmh>=5&&r.reboundKmh<=30,`${r.name}: square hit should push off the wall (rebound ${r.reboundKmh} km/h)`);
console.log(`Collision smoke PASS: ${results.length} cases · no tunnelling, launch or flip · glancing hits slide along walls`);
fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/collision.json',JSON.stringify(results,null,2));
