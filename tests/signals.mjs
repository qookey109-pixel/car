// Signal masts stand beside the road, never on it, all over the town; their lamps hang over a
// road and their arms go through no house.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildCityLayout} from '../src/city/layout.js';
import {buildNetwork} from '../src/city/network.js';
import {readPlaces} from '../src/city/places.js';
import {distanceToSegment} from '../src/sanchong/courses.js';
import {placeSignals} from '../src/street/signals.js';
import {buildTown} from '../src/street/town.js';

const read=f=>JSON.parse(fs.readFileSync(new URL('../data/sanlu/'+f,import.meta.url)));
const layout=buildCityLayout(buildNetwork(read('open-map.json')),{places:readPlaces(read('real-places.json'))});layout.all();
const life=buildTown(layout,{vehicles:1,people:1,buses:0,reach:100,stream:true});
// As main.js asks for them.
const signals=placeSignals(life.graph,layout,p=>!layout.roadNear(p,.3)&&!layout.stands(p,.2));
const onRoad=p=>layout.streets.near(p.x,p.z,1).some(r=>distanceToSegment(p,r.a,r.b)<r.half);
let masts=0,longest=0,moved=0;
for(const s of signals)for(const [i,h] of s.heads.entries()){
  const where=`at ${h.pole.x.toFixed(1)},${h.pole.z.toFixed(1)}`,arm=s.cluster.arms[i];masts++;
  assert(!onRoad(h.pole),'a mast stands on the road '+where);assert(!layout.stands(h.pole,0),'a mast stands in a house '+where);
  longest=Math.max(longest,h.reach);
  if(h.reach>Math.min(3.2,arm.road.half*.7)){moved++;assert(onRoad(h.center),'lamps moved out hang over no road '+where);}
}
assert(masts>800,'masts '+masts);assert(longest<=8,'arm '+longest);
console.log(`signals ok, ${masts} masts beside the road, ${moved} with a longer arm, the longest ${longest.toFixed(1)} m`);
