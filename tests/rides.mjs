// The rides of the open city as numbers: gears that make sense, a clear order of speed
// and nimbleness, records kept apart, and boxes that fit the back lanes.
import assert from 'node:assert/strict';
import {GEAR_TOPS,gearState,gearStep} from '../src/city/gears.js';
import {RIDES,recordId,rideOf} from '../src/city/rides.js';
import {DRIVE_DEFAULTS,driveState,driveStep} from '../src/vehicle/VectorDrive.js';
import {CLASSES} from '../src/city/network.js';

const params=id=>({...DRIVE_DEFAULTS,cornerKeep:1,...RIDES[id].drive}),gas={throttle:1,steer:0},dt=1/60;
function sprint(id,{seconds=30,gear=null}={}){
  const p=params(id),full=p.acceleration;let s=driveState(),g=gearState(),to20=null,to50=null,to100=null,to120=null,shifts=0;
  for(let i=0;i<seconds*60;i++){
    let throttle=1;
    if(id==='moto'){const want=gear==='late'?0:gear&&s.forward>GEAR_TOPS[g.gear]*gear?1:0;g=gearStep(g,{speed:s.forward??0,manual:gear!==null,want},dt);if(g.changed)shifts++;p.acceleration=full*g.pull;if(g.cut)throttle=0;}
    s=driveStep(s,{...gas,throttle},p,dt);if(to20===null&&s.forward>20/3.6)to20=i*dt;if(to100===null&&s.forward>100/3.6)to100=i*dt;if(to50===null&&s.forward>50/3.6)to50=i*dt;if(to120===null&&s.forward>120/3.6)to120=i*dt;
  }
  return {top:s.forward*3.6,to20,to50,to100,to120,gear:g.gear,shifts};
}
const run=Object.fromEntries(Object.keys(RIDES).map(id=>[id,sprint(id)]));
assert(run.moto.top>150&&run.moto.top<172&&run.scooter.top>85&&run.scooter.top<102&&run.van.top>95&&run.van.top<118&&run.skate.top>22&&run.skate.top<28,JSON.stringify(run));
// Pulling away is like the real thing: a fast car takes about six seconds to 100, a pushed board several to 20.
assert(run.car.to50>2.4&&run.car.to100>5&&run.moto.to50>2.2&&run.moto.to100>5&&run.scooter.to50>4.5&&run.van.to100>13&&run.skate.to20>3.5&&run.skate.to20<5.5&&run.skate.to50===null,'too quick off the line '+JSON.stringify(run));
assert(run.moto.to50<run.car.to50+.2&&run.car.to50<run.scooter.to50&&run.scooter.to50<run.van.to50,'pull away in order '+JSON.stringify(run));
// Automatic goes up through all six and comes back down without hunting.
assert.equal(run.moto.gear,5);assert.equal(run.moto.shifts,5);
{let g=gearState(),n=0;g.gear=5;for(let v=46;v>0;v-=.05){const was=g.gear;g=gearStep(g,{speed:v},dt);assert(g.gear<=was);n+=g.gear!==was;}assert.equal(g.gear,0);assert.equal(n,5);}
{let g=gearState();let last=0,flips=0;for(let i=0;i<2000;i++){g=gearStep(g,{speed:9.3+Math.sin(i/20)*.5},dt);flips+=g.gear!==last;last=g.gear;}assert(flips<=1,'gear hunting '+flips);}
// By hand: good shifting beats automatic, sitting in first is slow, over-revving is refused.
const good=sprint('moto',{gear:.93,seconds:12}),auto=sprint('moto',{seconds:12}),first=sprint('moto',{gear:'late',seconds:12});
assert(good.to120<auto.to120&&first.top<GEAR_TOPS[0]*3.6*1.15,JSON.stringify({good,auto,first}));
{let g={gear:4,wait:0,rpm:.9};g=gearStep(g,{speed:38,manual:true,want:-1},dt);assert.equal(g.gear,4);g=gearStep(g,{speed:28,manual:true,want:-1},dt);assert.equal(g.gear,3);g=gearStep({gear:0,wait:0,rpm:0},{speed:0,manual:true,want:-1},dt);assert.equal(g.gear,0);}
// Turning circle at 25 km/h: scooter tightest, van widest.
const radius=id=>{const p=params(id);let s={...driveState(),vz:-7};for(let i=0;i<90;i++)s=driveStep(s,{throttle:s.forward<7?.5:0,steer:1},p,dt);return Math.hypot(s.vx,s.vz)/Math.abs(s.yawRate);};
const r=Object.fromEntries(Object.keys(RIDES).map(id=>[id,radius(id)]));assert(r.skate<r.moto,'the board turns inside a motorbike '+r.skate);assert(r.scooter<r.moto&&r.moto<r.car&&r.car<r.van,JSON.stringify(r));
// The gas holds the speed round a full-lock bend, as gentle as the pull from rest now is; off the gas it is lost.
const bend=(id,throttle)=>{const p=params(id),v=p.maxSpeed*.6;let s={...driveState(),vz:-v};for(let i=0;i<90;i++)s=driveStep(s,{throttle,steer:1},p,dt);return Math.hypot(s.vx,s.vz)/v;};
for(const id of Object.keys(RIDES))assert(bend(id,1)>.95&&bend(id,0)<.9,`${id} in a bend ${bend(id,1).toFixed(2)} ${bend(id,0).toFixed(2)}`);
// Everything fits a back lane with room to pass oncoming traffic, bikes with far more.
for(const [id,s] of Object.entries(RIDES)){assert(s.half[0]<CLASSES.d.half/2+.05,id+' is too wide for a lane');assert(s.name&&s.note);}
assert(RIDES.moto.half[0]<.4&&RIDES.scooter.half[0]<.4&&RIDES.skate.half[0]===RIDES.scooter.half[0]);
assert.equal(recordId('real-temple','car'),'real-temple');assert.equal(new Set(Object.keys(RIDES).map(i=>recordId('real-temple',i))).size,5);assert.equal(rideOf('tank'),'car');
console.log('Rides PASS · '+Object.entries(run).map(([id,v])=>`${id} ${Math.round(v.top)} km/h, ${v.to50===null?`20 in ${v.to20.toFixed(1)}`:`50 in ${v.to50.toFixed(1)}`} s, circle ${r[id].toFixed(1)} m`).join(' · '));
