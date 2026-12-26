// Rules of driving and racing without a browser: directions, laps, records, the brake key.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RECORD_KEY,buildCircuit,distance,distanceToSegment,formatTime,lerp,makeLapTracker,saveBest} from '../src/sanchong/courses.js';
import {makeBrakeDriftKey} from '../src/sanchong/controls.js';
import {buildActivities} from '../src/city/activities.js';
import {buildNetwork} from '../src/city/network.js';
import {makeGuide,makeRouter,smooth} from '../src/street/nav.js';
import {GHOST_KEY,ghostAt,makeRecorder,readGhosts,saveGhost,PROGRESS_KEY,makeRace,rankFor,readProgress,saveProgress} from '../src/street/modes.js';

const net=buildNetwork(JSON.parse(readFileSync(new URL('../data/sanlu/open-map.json',import.meta.url))));
for(const {name,circuit} of buildActivities(net,makeRouter(net.roads)).routes){
  // Following the line completes exactly one lap; the tracker then starts over.
  const tracker=makeLapTracker(circuit.gates);let laps=0;
  for(let i=1;i<circuit.path.length;i++)for(let k=1;k<=4;k++)if(tracker.update(lerp(circuit.path[i-1],circuit.path[i],k/4)))laps++;
  assert.equal(laps,1,`${name}: ${tracker.next}/${tracker.total}`);
  // Sitting on the finish line without the checkpoints does not count.
  const idle=makeLapTracker(circuit.gates);for(let i=0;i<100;i++)assert(!idle.update(circuit.start));assert(idle.next<2);
  const race=makeRace(circuit,1);race.begin(0);let ms=0,done=null;for(const g of circuit.gates){ms+=1000;const e=race.update(g,ms);if(e?.type==='lap')done=e;}
  assert(done?.done&&race.result().total===done.time,name);
}
{
  // Gates sit inside the street they stand on.
  const roads=[[0,0,0,-60],[0,-60,60,-60],[60,-60,60,0],[60,0,0,0]].map(([x,z,u,v])=>({a:{x,z},b:{x:u,z:v},half:4})),c=buildCircuit(roads,[[0,0],[0,-60],[60,-60],[60,0]]);
  assert(c.gates.every(g=>roads.some(r=>distanceToSegment(g,r.a,r.b)<.1))&&distance(c.gates.at(-1),c.start)<.1);
}

// Turn hints: forward is -Z, so heading north and then toward -X is a left turn.
const north=smooth([{x:0,z:0},{x:0,z:-60},{x:-60,z:-60}]),guide=makeGuide(north);
guide.update({x:0,z:-20});assert.equal(guide.next().side,'left');assert(Math.abs(guide.next().distance-40)<8);
assert(guide.direction().z<-.99);
guide.update({x:-50,z:-60});assert.equal(guide.next().side,'finish');
const other=makeGuide(smooth([{x:0,z:0},{x:0,z:-60},{x:60,z:-60}]));assert.equal(other.next().side,'right');
assert(makeGuide(smooth([{x:0,z:0},{x:3,z:-60},{x:0,z:-120}])).turns.length===0,'a gentle bend is not a turn');

// The best lap comes back as a ghost and as split times.
{
  const rec=makeRecorder();
  for(let i=0;i<=60;i++)rec.add({x:0,z:-i*.5},3.1+i*.002);
  assert.equal(rec.data.length,33);
  const mid=ghostAt(rec.data,33);assert(Math.abs(mid.z+16.5)<.1&&Math.abs(mid.yaw-3.166)<.02,JSON.stringify(mid));
  assert.equal(ghostAt(rec.data,600),null);assert.equal(ghostAt(null,0),null);
  const mem=new Map(),store={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
  assert(saveGhost(store,'big',{path:rec.data}));assert.deepEqual(readGhosts(store).big.path,JSON.parse(JSON.stringify(rec.data)));mem.set(GHOST_KEY,'7');assert.deepEqual(readGhosts(store),{});
  assert.equal(saveGhost({getItem:()=>null,setItem(){throw Error('full');}},'big',{}),false);
}
assert.deepEqual([rankFor(2000,95000),rankFor(1500,95000),rankFor(1200,95000),rankFor(900,95000)],['S','A','B','C']);

// Progress has its own key and never touches the lap records; bad data is ignored.
const box=new Map([['sanlu-district-records-v1','{"big":1}']]),storage={getItem:k=>box.get(k)??null,setItem:(k,v)=>box.set(k,v)};
saveProgress(storage,{sanluStamps:['湧蓮寺']});saveProgress(storage,{sanluLast:[0,3]});
assert.deepEqual(readProgress(storage),{sanluStamps:['湧蓮寺'],sanluLast:[0,3]});
assert.equal(box.get('sanlu-district-records-v1'),'{"big":1}');
box.set(PROGRESS_KEY,'[broken');assert.deepEqual(readProgress(storage),{});
assert.notEqual(PROGRESS_KEY,'sanlu-district-records-v1');
assert(saveBest(storage,'real-south',61000));assert(!saveBest(storage,'real-south',62000));assert(saveBest(storage,'real-south',60000));
assert.deepEqual(JSON.parse(box.get(RECORD_KEY)),{big:1,'real-south':60000},'times of the former districts stay in storage');
assert.equal(formatTime(61234),'1:01.23');assert.equal(formatTime(NaN),'--:--.--');

{
  const key=makeBrakeDriftKey(),space=(steer,throttle=0)=>({steer,throttle,handbrake:true,brakeOnly:false});
  let r=key(space(0),60);assert(!r.handbrake&&r.throttle===-1&&!r.brakeOnly,'straight: brake');
  r=key(space(0,1),60);assert(r.throttle===-1&&r.brakeOnly,'gas and brake: stop without reversing');
  r=key(space(1,1),60);assert(r.handbrake&&r.throttle===1,'turning at speed: drift');
  r=key(space(0,1),50);assert(r.handbrake,'a drift holds while the wheel passes centre');
  r=key({steer:0,throttle:1,handbrake:false},50);assert.equal(r.throttle,1);
  r=key(space(1),10);assert(!r.handbrake&&r.throttle===-1,'slow turn: brake');
  r=key(space(0),50);assert(!r.handbrake,'released drift starts over');
}
console.log('street modes PASS');
