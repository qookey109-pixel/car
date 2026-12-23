// Phase 1 driving-feel baseline. Runs the real VehicleController on Cannon at the
// game's fixed 60 Hz step and prints acceleration, braking, steering and drift numbers.
// Assertions only guard invariants (finite, upright, refresh-rate independent); the
// numbers themselves are a baseline for tuning, recorded in docs/DRIVING_FEEL_BASELINE.md.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeWorld,makeCar,settle,step,runFrames,planarSpeed,heading,upY,KMH} from './lib/drive-harness.mjs';
import {FIXED_DT} from '../src/vehicle/VectorDrive.js';

const DT=FIXED_DT,r1=v=>Math.round(v*10)/10,r2=v=>Math.round(v*100)/100;
const fresh=async()=>{const env=makeWorld();const car=await makeCar(env,{x:0,z:320,yaw:0});settle(env,[car]);return {env,car};};
const finite=car=>[car.position.x,car.position.y,car.position.z,car.velocity.x,car.velocity.y,car.velocity.z].every(Number.isFinite);
const report={};

// Bring the car up to a target speed on a straight, return the step count used.
function launch(env,car,kmh){let n=0;car.setInput({throttle:1});while(planarSpeed(car)*KMH<kmh&&n<600){step(env,[car]);n++;}return n;}
// Bang-bang cruise control used while measuring corners and drift.
const cruise=(car,kmh,extra={})=>car.setInput({throttle:planarSpeed(car)*KMH<kmh?1:0,...extra});

// 1. Acceleration
{
  const {env,car}=(await fresh());const marks={50:null,100:null,150:null,200:null};let top=0,t95=null;
  car.setInput({throttle:1});
  for(let i=1;i<=60*6;i++){step(env,[car]);const v=planarSpeed(car)*KMH;top=Math.max(top,v);
    for(const k of Object.keys(marks))if(marks[k]===null&&v>=+k)marks[k]=r2(i*DT);
    if(t95===null&&v>=.95*216)t95=r2(i*DT);}
  assert.ok(finite(car)&&upY(car)>.95,'Full throttle keeps the car upright and finite');
  report.acceleration={zeroTo50s:marks[50],zeroTo100s:marks[100],zeroTo150s:marks[150],zeroTo200s:marks[200],to95pctTopS:t95,topSpeedKmh:r1(top)};
}

// 2. Braking and coasting from 100 km/h
const stopFrom=async(input,stopKmh=1)=>{const {env,car}=(await fresh());launch(env,car,100);const z0=car.position.z,v0=planarSpeed(car)*KMH;car.setInput(input);let i=0;
  while(planarSpeed(car)*KMH>stopKmh&&i<60*20){step(env,[car]);i++;}
  assert.ok(finite(car)&&upY(car)>.95,'Braking keeps the car upright');
  return {fromKmh:r1(v0),seconds:r2(i*DT),metres:r1(Math.abs(car.position.z-z0)),pitchOk:upY(car)>.95};};
report.braking={brakeKey:await stopFrom({throttle:-1}),bothPedals:await stopFrom({throttle:1,brakeOnly:true}),coastTo20:await stopFrom({throttle:0},20)};

// 3. Steering: full lock at constant speed
report.steering=[];
for(const kmh of [40,80,120,180]){
  const {env,car}=(await fresh());launch(env,car,kmh);
  let h0=heading(car),rates=[],t90=null,minUp=1,steady=null;
  const samples=[];
  for(let i=1;i<=60*3;i++){cruise(car,kmh,{steer:1});const prev=heading(car);step(env,[car]);
    let d=heading(car)-prev;d=Math.atan2(Math.sin(d),Math.cos(d));samples.push(d/DT);minUp=Math.min(minUp,upY(car));}
  steady=samples.slice(-60).reduce((a,b)=>a+b,0)/60;
  t90=r2((samples.findIndex(v=>v>=.9*steady)+1)*DT);
  const v=planarSpeed(car);
  assert.ok(finite(car)&&minUp>.8,`Full lock at ${kmh} km/h stays upright (min up ${minUp.toFixed(3)})`);
  report.steering.push({kmh,yawRateDegS:r1(steady*180/Math.PI),radiusM:r1(v/Math.max(1e-6,steady)),lateralG:r2(v*steady/9.82),responseTo90pctS:t90,minUpright:r2(minUp)});
}

// 4. Drift: handbrake + full lock at 100 km/h for 1.2 s, then release and straighten
{
  const {env,car}=(await fresh());launch(env,car,100);const v0=planarSpeed(car)*KMH,h0=heading(car);
  let peakSlip=0,boost=false,minUp=1;
  const slipDeg=()=>{const h=heading(car),f=-car.velocity.x*Math.sin(h)-car.velocity.z*Math.cos(h),r=car.velocity.x*Math.cos(h)-car.velocity.z*Math.sin(h);return Math.abs(Math.atan2(r,Math.max(.1,Math.abs(f))))*180/Math.PI;};
  for(let i=0;i<72;i++){car.setInput({throttle:1,steer:1,handbrake:true});step(env,[car]);peakSlip=Math.max(peakSlip,slipDeg());minUp=Math.min(minUp,upY(car));}
  const vEnd=planarSpeed(car)*KMH;let dh=heading(car)-h0;dh=Math.atan2(Math.sin(dh),Math.cos(dh));
  car.setInput({throttle:1,steer:0});step(env,[car]);boost=car.drive.boost;
  let settleS=null;for(let i=1;i<=60*3;i++){car.setInput({throttle:1,steer:0});step(env,[car]);minUp=Math.min(minUp,upY(car));if(settleS===null&&slipDeg()<2)settleS=r2(i*DT);}
  assert.ok(finite(car)&&minUp>.8,'Drift and release stay upright');
  assert.ok(settleS!==null,'Drift recovers to under 2° slip within 3 s of release');
  report.drift={fromKmh:r1(v0),peakSlipDeg:r1(peakSlip),speedAfter1_2sKmh:r1(vEnd),headingChangeDeg:r1(dh*180/Math.PI),miniTurboOnRelease:boost,recoverUnder2degS:settleS,minUpright:r2(minUp)};
}

// 5. Kart loop: drift fills the gauge into stored nitro charges; nitro and the
// re-press instant boost after a drift release.
{
  const {env,car}=await fresh();launch(env,car,120);let t=0,first=null;
  // Alternate left/right drifts (slalom) so the car stays on the map.
  while(car.nitroCharges<1&&t<8){const side=Math.floor(t/1.2)%2?-1:1;car.setInput({throttle:1,steer:.8*side,handbrake:true});step(env,[car]);t+=DT;}
  first=car.nitroCharges>=1?r2(t):null;
  assert.ok(first!==null&&first<4,'Steady drifting earns a nitro charge within 4 s');
  const n=await fresh();launch(n.env,n.car,200);n.car.drive.charges=1;let peak=0,burn=0;
  n.car.setInput({throttle:1,nitro:true});step(n.env,[n.car]);
  for(let i=0;i<60*4;i++){n.car.setInput({throttle:1,nitro:true});step(n.env,[n.car]);peak=Math.max(peak,planarSpeed(n.car)*KMH);if(n.car.nitroActive)burn+=DT;}
  assert.equal(n.car.nitroCharges,0,'Holding nitro spends exactly one charge');
  // Drift exit: release the drift, lift gas for 3 steps, press again.
  const exit=async(retap)=>{const e=await fresh();launch(e.env,e.car,100);for(let i=0;i<45;i++){e.car.setInput({throttle:1,steer:.7,handbrake:true});step(e.env,[e.car]);}
    const v0=planarSpeed(e.car);let boosts=0;
    for(let i=0;i<30;i++){e.car.setInput({throttle:retap&&i>0&&i<4?0:1});step(e.env,[e.car]);if(e.car.drive.boost)boosts++;}
    return {boosts,gainKmh:r1((planarSpeed(e.car)-v0)*KMH)};};
  const plain=await exit(false),retap=await exit(true);
  assert.ok(retap.boosts===plain.boosts+1,'Re-pressing gas after a drift release adds one instant boost');
  report.kart={firstChargeS:first,nitroPeakKmh:r1(peak),nitroBurnS:r2(burn),driftReleaseBoosts:plain.boosts,retapBoosts:retap.boosts,releaseGainKmh:plain.gainKmh,retapGainKmh:retap.gainKmh};
}

// 6. Fixed 60 Hz across refresh rates. Input is a function of time (like a player
// holding keys); the sim must take the same number of 60 Hz steps and, when input
// edges land on step boundaries, end in the same state.
{
  // Edges sit 4 ms past a step boundary so float time sums can't move them by a step.
  const script=t=>t<1.004?{throttle:1}:t<2.504?{throttle:1,steer:.6}:t<3.504?{throttle:1,steer:1,handbrake:true}:t<5.004?{throttle:1,steer:-.3}:{throttle:-1};
  const run=async(hz,frameDt,byStep=false)=>{const {env,car}=await fresh();const out=runFrames(env,car,{seconds:6,hz,frameDt,...(byStep?{inputAtStep:n=>script(n*DT)}:{inputAt:script})});return {...out,x:car.position.x,z:car.position.z,yaw:heading(car),v:planarSpeed(car)*KMH,ok:finite(car)};};
  const ref=await run(60);const rows=[];
  for(const hz of [30,50,60,75,90,120,144,165,240]){const r=await run(hz);rows.push({hz,steps:r.steps,posErrM:r2(Math.hypot(r.x-ref.x,r.z-ref.z)),yawErrDeg:r2(Math.abs(Math.atan2(Math.sin(r.yaw-ref.yaw),Math.cos(r.yaw-ref.yaw)))*180/Math.PI),speedErrKmh:r2(Math.abs(r.v-ref.v))});
    assert.ok(r.ok,`${hz} Hz stays finite`);assert.ok(Math.abs(r.steps-360)<=1,`${hz} Hz runs 360±1 fixed steps (got ${r.steps})`);}
  // Frame-time jitter (60 Hz ±40 %, deterministic) and a 200 ms hitch.
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const jit=await run(60,()=>1/60*(.6+.8*rnd()));
  const hitch=await run(60,i=>i===120?.2:1/60);
  rows.push({hz:'60 jitter ±40%',steps:jit.steps,posErrM:r2(Math.hypot(jit.x-ref.x,jit.z-ref.z)),yawErrDeg:r2(Math.abs(jit.yaw-ref.yaw)*180/Math.PI),speedErrKmh:r2(Math.abs(jit.v-ref.v))});
  rows.push({hz:'60 + 200 ms hitch',steps:hitch.steps,posErrM:r2(Math.hypot(hitch.x-ref.x,hitch.z-ref.z)),yawErrDeg:r2(Math.abs(hitch.yaw-ref.yaw)*180/Math.PI),speedErrKmh:r2(Math.abs(hitch.v-ref.v))});
  // Same script indexed by physics step: isolates the physics from input sampling.
  const refStep=await run(60,undefined,true);let maxStepErr=0;
  for(const hz of [30,50,75,90,120,144,165,240]){const r=await run(hz,undefined,true);maxStepErr=Math.max(maxStepErr,Math.hypot(r.x-refStep.x,r.z-refStep.z),Math.abs(r.yaw-refStep.yaw));}
  const jitStep=await run(60,()=>1/60*(.6+.8*rnd()),true);maxStepErr=Math.max(maxStepErr,Math.hypot(jitStep.x-refStep.x,jitStep.z-refStep.z));
  assert.equal(maxStepErr,0,'Physics is bit-identical at every refresh rate when input is step-aligned');
  report.refreshRatePhysicsStepAlignedMaxError=maxStepErr;
  console.table(rows);
  // Rates whose frames line up with every 1/60 s step boundary (60, 120, 240) must match exactly.
  for(const row of rows.filter(r=>[60,120,240].includes(r.hz)))assert.ok(row.posErrM<.01&&row.yawErrDeg<.01,`${row.hz} Hz matches 60 Hz exactly`);
  report.refreshRate=rows;
}

fs.mkdirSync('test-results',{recursive:true});
fs.writeFileSync('test-results/driving-feel.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
console.log('Driving feel measurement PASS: acceleration, braking, steering, drift, refresh-rate invariance');
