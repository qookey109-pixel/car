import assert from 'node:assert/strict';
import {driveStep,driveState,DRIVE_DEFAULTS as p,FIXED_DT as dt} from '../src/vehicle/VectorDrive.js';
const run=(input,n,s=driveState())=>{for(let i=0;i<n;i++)s=driveStep(s,input,p,dt);return s;};
const straight=run({throttle:1},600);assert.ok(Math.abs(Math.hypot(straight.vx,straight.vz)-60)<.2);assert.equal(straight.yaw,0);
assert.ok(Math.abs(run({steer:1},9).steer-1)<1e-9);assert.equal(run({steer:0},5,{...driveState(),steer:1}).steer,0);assert.equal(run({steer:1},60).yaw,0);
const left=run({throttle:1,steer:1},60),right=run({throttle:1,steer:-1},60);assert.ok(left.vx<0&&right.vx>0);assert.ok(Math.abs(left.vx+right.vx)<1e-9);
const seed={...driveState(),vz:-45};const normal=run({throttle:1,steer:1},45,seed),drift=run({throttle:1,steer:1,handbrake:true},45,seed);assert.ok(Math.abs(drift.lateral)>Math.abs(normal.lateral));const release=run({throttle:1},1,drift);assert.equal(release.boost,true);assert.equal(run({throttle:1},1,release).boost,false);
const tap=run({throttle:1,handbrake:true},1,seed);assert.equal(run({throttle:1},1,tap).boost,false);
const straightHold=run({throttle:1,handbrake:true},60,seed);assert.equal(run({throttle:1},1,straightHold).boost,false);
assert.equal(run({throttle:-1},1,drift).boost,false);
assert.equal(run({throttle:-1},1,release).turbo,0);
assert.equal(run({throttle:1},1,{...drift,turbo:.4}).boost,false);
const reverse=run({throttle:-1},600);assert.ok(reverse.vz>11&&reverse.vz<=12.001);const brake=run({throttle:-1},30,straight);assert.ok(brake.forward<straight.forward);
for(const hz of [30,60,90,120,144]){let a=0,s=driveState(),steps=0;for(let frame=0;frame<8*hz;frame++){a+=1/hz;while(a+1e-10>=dt){s=driveStep(s,{throttle:1,steer:steps<240?.4:0,handbrake:steps>=120&&steps<240},p,dt);a=Math.max(0,a-dt);steps++;}}assert.equal(steps,480);const expected=(()=>{let x=driveState();for(let n=0;n<480;n++)x=driveStep(x,{throttle:1,steer:n<240?.4:0,handbrake:n>=120&&n<240},p,dt);return x;})();assert.deepEqual(s,expected);}
console.log('Vector drive PASS: 60 Hz, straight, reverse, brake, steering, drift, turbo and refresh invariance');
