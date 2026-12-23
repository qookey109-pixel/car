// Rules of the district page without a browser: directions, laps, charms, deliveries.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {distance,distanceToSegment,loadMap} from '../src/sanchong/courses.js';
import {buildLayout} from '../src/sanchong/layout.js';
import {loadLuzhou} from '../src/luzhou/courses.js';
import {buildLuzhouLayout} from '../src/luzhou/layout.js';
import {makeGuide,makeRouter,smooth} from '../src/street/nav.js';
import {GHOST_KEY,ghostAt,makeRecorder,readGhosts,saveGhost,MODES,PROGRESS_KEY,SHIFT_MS,makeDelivery,makeHunt,makeRace,pickSpots,rankFor,readProgress,saveProgress} from '../src/street/modes.js';

assert.deepEqual(MODES.map(m=>m.id),['race','delivery','free']);
const data=name=>JSON.parse(readFileSync(new URL(`../data/sanlu/${name}.json`,import.meta.url)));
// The same towns the page builds for the open modes.
const towns={
  sanchong(){const m=loadMap('big',{blocks:data('sanchong-blocks-osm'),loop:data('sanchong-loop-osm')});return {...m,layout:buildLayout(m.roads,m.circuit,{reach:Infinity})};},
  luzhou(){const m=loadLuzhou('lz-big',{luzhou:data('luzhou-osm')});return {...m,layout:buildLuzhouLayout(m.roads,m.circuit)};}
};
for(const [id,build] of Object.entries(towns)){
  const {circuit,layout}=build(),router=makeRouter(layout.roads);
  const onRoad=p=>layout.roads.some(r=>distanceToSegment(p,r.a,r.b)<=r.half);
  const charms=pickSpots(layout.roads,12,id==='luzhou'?1872:324,{barriers:layout.barriers}),stops=pickSpots(layout.roads,40,2026,{gap:34,barriers:layout.barriers});
  assert.equal(charms.length,12);assert(stops.length>=20,`${id} stops ${stops.length}`);
  for(const p of [...charms,...stops])assert(onRoad(p),`${id} spot off the road`);
  // Every charm and stop can be reached from the start, staying on the streets.
  let longest=0;
  for(const p of [...charms,...stops]){
    const raw=router.route(circuit.start,p),path=smooth(raw);
    assert(distance(path.at(-1),p)<1,`${id} route stops short`);
    for(const q of path)assert(onRoad(q),`${id} route leaves the road at ${q.x.toFixed()},${q.z.toFixed()}`);
    for(let i=1;i<path.length;i++)assert(distance(path[i-1],path[i])<2.5);
    longest=Math.max(longest,makeGuide(path).total);
  }
  // All streets are open to roam, in both districts.
  const metres=layout.roads.reduce((n,r)=>n+distance(r.a,r.b),0);
  assert(metres>1500,`${id} open streets ${metres}`);

  // A lap over the gates counts once per lap and ends after the chosen number.
  const race=makeRace(circuit,2);race.begin(0);
  let ms=0,laps=0,done=false;
  for(let lap=0;lap<2;lap++)for(const g of [...circuit.gates.slice(lap?0:0)]){ms+=1000;const e=race.update(g,ms);if(e?.type==='lap'){laps++;done=e.done;}}
  for(let i=0;i<2&&!done;i++){ms+=1000;const e=race.update(circuit.gates[i],ms);if(e?.type==='lap'){laps++;done=e.done;}}
  assert.equal(laps,2);assert(done);assert.equal(race.result().total,race.times.reduce((a,b)=>a+b,0));

  // A whole shift: pull up at each stop at a fair pace, get paid, and time runs out.
  const job=makeDelivery(stops,7,(a,b)=>makeGuide(router.route(a,b)).total);
  let at=circuit.start,t=0,guard=0;job.start(at);
  assert.equal(job.update(job.target,0,20),null,'drove through without stopping');
  while(guard++<200){
    t+=1500+makeGuide(router.route(at,job.target)).total/13*1000;at=job.target;
    const e=job.update(at,t,3);if(e?.type==='over')break;assert(['pickup','paid'].includes(e?.type),`${id} ${JSON.stringify(e)}`);
  }
  const r=job.result();
  assert(t>=SHIFT_MS&&r.orders>=4&&r.late===0&&r.money>=400,`${id} ${JSON.stringify(r)}`);
  // Being late loses the streak, not the money already earned.
  const slow=makeDelivery(stops,7,()=>100);slow.start(circuit.start);slow.update(slow.target,1000,0);
  assert.equal(slow.update(circuit.start,60000,0).type,'late');assert.equal(slow.streak,0);
  console.log(`${id} modes PASS: ${metres.toFixed()} m open, ${stops.length} stops, longest route ${longest.toFixed()} m, shift ${r.orders} orders $${r.money}`);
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
const hunt=makeHunt([{x:0,z:0},{x:50,z:0}],[1]);
assert.equal(hunt.count,1);assert.deepEqual(hunt.update({x:1,z:1}),{type:'charm',index:0,done:true});assert.equal(hunt.update({x:1,z:1}),null);
assert.deepEqual([rankFor(2000,95000),rankFor(1500,95000),rankFor(1200,95000),rankFor(900,95000)],['S','A','B','C']);

// Progress has its own key and never touches the lap records; bad data is ignored.
const box=new Map([['sanlu-district-records-v1','{"big":1}']]),storage={getItem:k=>box.get(k)??null,setItem:(k,v)=>box.set(k,v)};
saveProgress(storage,{sanchongDelivery:300});saveProgress(storage,{sanchongCharms:[0,3]});
assert.deepEqual(readProgress(storage),{sanchongDelivery:300,sanchongCharms:[0,3]});
assert.equal(box.get('sanlu-district-records-v1'),'{"big":1}');
box.set(PROGRESS_KEY,'[broken');assert.deepEqual(readProgress(storage),{});
assert.notEqual(PROGRESS_KEY,'sanlu-district-records-v1');
for(const page of ['sanchong','luzhou'])assert(readFileSync(new URL(`../${page}/index.html`,import.meta.url),'utf8').includes('/src/street/main.js'));
console.log('street modes PASS');
