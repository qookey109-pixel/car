import assert from 'node:assert/strict';
import {Input} from '../src/core/Input.js';
import {DRIVE_DEFAULTS,driveState,driveStep} from '../src/vehicle/VectorDrive.js';

const reader=(keys=[],touch={})=>Input.prototype.sample.call({keys:new Set(keys),touch,camera:{}});
for(const cmd of [reader(['KeyW','KeyS']),reader(['ArrowUp','ArrowDown']),reader([],{gas:true,brake:true}),reader(['KeyW'],{brake:true})]){
  assert.equal(cmd.throttle,-1);
  assert.equal(cmd.brakeOnly,true);
  for(const initial of [-15,0,15]){
    let s={...driveState(),vz:-initial,turbo:.4,drifting:true,driftCharge:.24};
    for(let i=0;i<90;i++){
      const old=s;
      s=driveStep(s,{...cmd,nitro:true},DRIVE_DEFAULTS);
      assert(Math.abs(s.vz)<=Math.abs(old.vz)+1e-9);
      assert(initial*s.vz<=1e-9,'pedal overlap must not cross into reverse/forward');
      assert.equal(s.turbo,0);
      assert.equal(s.nitro,false);
      assert.equal(s.boost,false);
    }
    assert.equal(Math.abs(s.vz),0);
  }
}
assert.equal(reader(['KeyW']).throttle,1);
const reverse=reader(['KeyS']);
assert.equal(reverse.brakeOnly,false);
assert(driveStep(driveState(),reverse,DRIVE_DEFAULTS).vz>0,'releasing gas restores deliberate reverse');
console.log('Studio pedal overlap PASS: keyboard/touch service brake, no direction crossover, normal reverse retained');
