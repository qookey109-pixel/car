import assert from 'node:assert/strict';
import { driveStep, driveState, DRIVE_DEFAULTS as p, FIXED_DT as dt } from '../src/vehicle/VectorDrive.js';

const reverseLock = (sign, handbrake = false) => {
  let state = { ...driveState(), vz: -30, steer: sign };
  return Array.from({ length: 18 }, () => {
    state = driveStep(state, { steer: -sign, handbrake }, p, dt);
    return state.steer * sign;
  });
};

for (const sign of [-1, 1]) {
  const regular = reverseLock(sign);
  const drifting = reverseLock(sign, true);
  assert.ok(regular[3] > 0 && regular[4] < 0, 'Grip crosses neutral on step 5');
  assert.ok(drifting[7] > 0 && drifting[9] < 0, 'Drift keeps original ramp');
  assert.ok(Math.abs(regular[4] + (5 * dt - p.steerReturn) / p.steerRise) < 1e-9, 'Only time left after centering builds opposite lock');
  assert.equal(regular[13], -1, 'Grip reaches opposite lock on step 14');
  assert.ok(regular.slice(1).every((v, i) => v <= regular[i]), 'Reversal is monotonic');
}
for (const sign of [-1, 1]) {
  const s = { ...driveState(), steer: sign * .05 };
  assert.equal(driveStep(s, { steer: -sign * .02 }, p, dt).steer, -sign * .02, 'Never overshoot a shallow opposite input');
}
console.log('Studio handling PASS: mirrored grip and drift reversal, crossover timing, analog bound');
