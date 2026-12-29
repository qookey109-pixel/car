// Horn and headlight of the player's rides: one each, none alike, nothing missing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {HORNS,hornLength,makeHorn,makeTurns} from '../src/audio/horns.js';
import {LAMPS,beamAt,lampLevel,makeHeadlights} from '../src/city/headlights.js';
import {RIDES} from '../src/city/rides.js';

const ids=Object.keys(RIDES);assert.deepEqual(Object.keys(LAMPS).sort(),[...ids].sort());assert.deepEqual(Object.keys(HORNS).sort(),ids.filter(i=>i!=='skate').sort());
// Horns: at least three semitones between the lowest notes of any two, and none drones on.
const low=Object.values(HORNS).map(h=>Math.min(...h.tones)).sort((a,b)=>a-b);for(let i=1;i<low.length;i++)assert(12*Math.log2(low[i]/low[i-1])>3,'notes too close '+low);
for(const id of Object.keys(HORNS))assert(hornLength(id)>.2&&hornLength(id)<1.1);
// Lamps: colour, reach and width all differ.
for(const k of ['color','reach','wide','power'])assert.equal(new Set(ids.map(i=>LAMPS[i][k])).size,ids.length,k);
for(const [id,s] of Object.entries(LAMPS)){
  let sum=0;for(let i=-20;i<=20;i++)for(let j=-20;j<=20;j++){const v=beamAt(s,i/20,j/20);assert(v>=0&&v<=1);sum+=v;}assert(sum>80,id+' shines '+sum);assert.equal(beamAt(s,1,1),0);
  if(!s.rings)assert(beamAt(s,0,-.7)<beamAt(s,0,.7),id+' dips');
}
assert(beamAt(LAMPS.car,.36,0)>beamAt(LAMPS.car,0,0)+.15&&beamAt(LAMPS.van,.5,0)>beamAt(LAMPS.van,0,0)+.2,'two beams');assert(beamAt(LAMPS.moto,0,0)>beamAt(LAMPS.moto,.5,0));
assert(beamAt(LAMPS.skate,.66,0)>beamAt(LAMPS.skate,.85,0),'ring of the flashlight');
assert.deepEqual([lampLevel('night',0),lampLevel('evening',0),lampLevel('morning',.4),lampLevel('morning',0)],[1,.47,.47,0]);
// Changing rides changes the one light there is and never adds another.
{
  const THREE=await import('three'),root=new THREE.Group(),car={headlight:new THREE.SpotLight(),headlightTarget:new THREE.Object3D(),visualRoot:root};root.add(car.headlight,car.headlightTarget);
  const b=makeHeadlights(car,{loaded:false}),seen=new Set();b.set(1);for(const id of ids){b.use(id);assert(car.headlight.map&&car.headlight.intensity===LAMPS[id].power);seen.add(car.headlight.map);}assert.equal(seen.size,ids.length);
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
