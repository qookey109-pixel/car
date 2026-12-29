// Horn and headlight of the player's rides: one each, none alike, nothing missing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {HORNS,hornLength,makeHorn,makeTurns} from '../src/audio/horns.js';
import {LAMPS,lampLevel,makeHeadlights} from '../src/city/headlights.js';
import {RIDES} from '../src/city/rides.js';

const ids=Object.keys(RIDES);assert.deepEqual(Object.keys(LAMPS).sort(),[...ids].sort());assert.deepEqual(Object.keys(HORNS).sort(),ids.filter(i=>i!=='skate').sort());
// Horns: at least three semitones between the lowest notes of any two, and none drones on.
const low=Object.values(HORNS).map(h=>Math.min(...h.tones)).sort((a,b)=>a-b);for(let i=1;i<low.length;i++)assert(12*Math.log2(low[i]/low[i-1])>3,'notes too close '+low);
for(const id of Object.keys(HORNS))assert(hornLength(id)>.2&&hornLength(id)<1.1);
// Lamps: colour, reach, width and shape all differ.
for(const k of ['tint','reach','width','color','power','wide'])assert.equal(new Set(ids.map(i=>String(LAMPS[i][k]))).size,ids.length,k);
assert.deepEqual(ids.filter(i=>LAMPS[i].lobes[0]>0),['car','van'],'two beams on what has two lamps');assert.deepEqual(ids.filter(i=>LAMPS[i].spot),['skate']);
assert(LAMPS.car.reach>LAMPS.moto.reach&&LAMPS.moto.reach>LAMPS.van.reach&&LAMPS.van.reach>LAMPS.scooter.reach&&LAMPS.scooter.reach>LAMPS.skate.reach);
assert.deepEqual([lampLevel('night',0),lampLevel('evening',0),lampLevel('morning',.4),lampLevel('morning',0)],[1,.47,.47,0]);
// Changing rides changes the one light there is and never adds another.
{
  const THREE=await import('three'),root=new THREE.Group(),car={headlight:new THREE.SpotLight(),headlightTarget:new THREE.Object3D(),visualRoot:root};root.add(car.headlight,car.headlightTarget);
  const u={uTint:{value:new THREE.Color()},uBeam:{value:new THREE.Vector4()},uLobe:{value:new THREE.Vector2()},uSpot:{value:new THREE.Vector4()}},b=makeHeadlights(car,{loaded:false},u);b.set(1);for(const id of ids){b.use(id);assert.equal(car.headlight.intensity,LAMPS[id].power);assert.equal(u.uBeam.value.x,LAMPS[id].reach);assert.equal(u.uSpot.value.z>0,id==='skate');}
  // Bars to the left, light to the left; upright again, straight ahead.
  b.use('moto');b.update(.1,{steer:1});assert(u.uBeam.value.w<0&&car.headlightTarget.position.x<0);b.update(.1);assert.equal(Math.abs(u.uBeam.value.w),0);
  let lights=0;root.traverse(o=>{lights+=Boolean(o.isLight);});assert.equal(lights,1);b.set(0);assert.equal(car.headlight.intensity,0);
}
// Shouts: every clip comes round, none twice running, Taiwanese every other time once there is one.
{
  let n=1;const random=()=>(n=n*16807%2147483647)/2147483647,names=['a','b','c','d'],next=makeTurns(names,random),said=Array.from({length:400},next);
  for(let i=1;i<said.length;i++)assert.notEqual(said[i],said[i-1]);for(const k of names)assert.equal(said.filter(s=>s===k).length,100);
  const both=makeTurns([...names,'taigi-1'],random),mixed=Array.from({length:40},both);mixed.forEach((s,i)=>assert.equal(s.startsWith('taigi'),i%2===0));assert.equal(makeTurns([])(),null);
}
assert.equal(await makeHorn({ctx:null,enabled:true}).press('car'),false,'no sound before the first touch');
const files=fs.readdirSync(new URL('../src/audio/voices/',import.meta.url)).filter(f=>f.endsWith('.mp3'));assert(files.filter(f=>f.startsWith('fuck')).length>=3);
for(const f of files)assert(fs.statSync(new URL('../src/audio/voices/'+f,import.meta.url)).size<40000,f);
console.log('Signature PASS',files.length,'shouts');
