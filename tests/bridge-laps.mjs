import assert from 'node:assert/strict';
import * as THREE from 'three';
import {ChallengeSystem} from '../src/gameplay/ChallengeSystem.js';
import {BRIDGE_POINTS,BRIDGE_CIRCUIT_INDEX} from '../src/gameplay/BridgeCircuit.js';
let time=1000,result=null;
const native=globalThis.performance;
globalThis.performance={now:()=>time};
try{
 const c=new ChallengeSystem(new THREE.Scene(),{onComplete:r=>{result=r}});
 function at(p){time+=300;c.update(1/60,{position:{x:p[0],z:p[1]},speedKmh:72,isDrifting:false});}
 c.reset(2);assert.equal(c.routeIndex,BRIDGE_CIRCUIT_INDEX);
 assert.equal(c.navigationTarget.arrivalRadius,5);
 at(BRIDGE_POINTS[6]);assert.equal(c.sprintIndex,0);
 for(let lap=0;lap<2;lap++){
   const first=lap?1:0;
   for(let i=first;i<BRIDGE_POINTS.length;i++){
     assert.equal(c.sprintIndex,i);at(BRIDGE_POINTS[i]);
   }
   assert.equal(c.sprintIndex,0);assert.equal(c.completedLaps,lap);
   at(BRIDGE_POINTS[0]);
 }
 assert.equal(c.completedLaps,2);assert.equal(result.laps,2);assert.equal(result.lapTimes.length,2);
 assert.equal(result.lapTimes.reduce((a,b)=>a+b,0),result.time);
 c.reset();assert.equal(c.routeIndex,0);
 c.reset(1);assert.equal(c.routeIndex,3);
 c.reset();assert.equal(c.routeIndex,1);
 console.log('PASS bridge racing: ordered gates, return-line laps, separate legacy rotation, two splits');
}finally{globalThis.performance=native}
