// Rain stops at the small roofs too: awnings and hoods, stalls, pavilions, bus shelters,
// temple gates and trees. They join the cover of the town only when the weather's file comes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildNetwork} from '../src/city/network.js';
import {buildCityLayout} from '../src/city/layout.js';
import {readPlaces} from '../src/city/places.js';
import {makeCover} from '../src/city/cover.js';
import {WEATHER,gustAt,leanOf} from '../src/city/weather.js';
import {addShelters,stallRoof,speciesAt} from '../src/city/shelters.js';
import {speciesAt as drawn} from '../src/city/trees.js';
import {frame} from '../src/sanchong/meshKit.js';

const read=f=>JSON.parse(fs.readFileSync(new URL('../data/sanlu/'+f,import.meta.url))),net=buildNetwork(read('open-map.json')),layout=buildCityLayout(net,{places:readPlaces(read('real-places.json'))}),cover=makeCover(layout),plain=makeCover(layout);
// Some blocks are filled before the rain comes, the rest after: both kinds get their roofs.
layout.onBlock(b=>{cover.addBlock(b);plain.addBlock(b);});layout.work(net.at([806,356]),400);
const open=(x,z,y)=>!cover.over(x,z,undefined,y);
const local=(o,x,z)=>{const [px,,pz]=frame(o)(x,0,z);return [px,pz];};
// A stretch of market with one stall of each kind.
const sells=[{morning:'veg',night:'tofu'},{morning:'fish',night:'ring'},{morning:'meat',night:'clothes'}];
const stretch={market:{when:['morning','night']},open:'',stalls:sells.map((s,i)=>({x:9000+i*10,z:9000,yaw:i,w:2.2,id:2e6+i,sells:s}))},turns=[];
const markets={stretches:[],onTurn:f=>turns.push(f)};
const shelter=layout.stops.find(s=>s.kind==='shelter'),leaf=layout.trees[0];
const streets=[];for(const r of net.roads){const n=Math.ceil(Math.hypot(r.b.x-r.a.x,r.b.z-r.a.z)/9);for(let i=0;i<=n;i++)streets.push([r.a.x+(r.b.x-r.a.x)*i/n,r.a.z+(r.b.z-r.a.z)*i/n]);}
let redrawn=0;const city={cover,light:{refresh:()=>redrawn++}};addShelters(layout,city,markets);addShelters(layout,city,markets);assert.equal(redrawn,1);
layout.all();
// A crown is the kind it is drawn as.
for(let x=-2000;x<2400;x+=61)for(let z=-1400;z<2400;z+=67)for(const school of [false,true])assert.equal(speciesAt(x,z,school),drawn(x,z,school));
// Bus shelters and park pavilions.
assert(cover.over(...local(shelter,-.5,-.12))>=2.41,'bus shelter');
let pavilions=0;for(const g of layout.grounds)for(const t of g.plan?.things??[])if(t.thing==='shelter'){pavilions++;assert(cover.over(t.x,t.z)>=2.45,'a park pavilion in the rain');assert(open(t.x,t.z,4),'dry above the roof');}
assert(pavilions>0);
// Temple gates.
for(const l of layout.landmarks)if(l.kind==='palace')for(const x of [-7,0,7])assert(cover.over(...local(l,x,l.d/2-2.1))>=5,'under the gate');
// The sheet over the door of a lane house, and the awning of an arcade past its ceiling.
const lanes=layout.buildings.filter(b=>b.look==='street'&&!b.mark&&b.kind!=='school');assert(lanes.length>50,''+lanes.length);
for(const b of lanes)assert(cover.over(...local(b,0,b.d/2+.4))>=2.7,'a hood that leaks');
const awned=layout.buildings.filter(b=>b.look==='arcade'&&b.awning>=0&&b.kind!=='school');assert(awned.length>20,''+awned.length);
for(const b of awned)assert(cover.over(...local(b,0,b.d/2+.5))>=2.7,'an awning that leaks');
// Trees stop the drops in the picture from above, not for the car on the road below.
{const on=cover.near(leaf.x,leaf.z,1).filter(r=>r.leafy&&Math.hypot(r.x-leaf.x,r.z-leaf.z)<.01);assert(on.length===3,'no crown over a tree');}
// Stalls: a roof only while the market is open, none over the hoop game.
const s=stretch,mid=o=>local(o,0,0);assert(s.stalls.every(o=>open(...mid(o))));
markets.stretches.push(s);turns.forEach(f=>f(s));
assert(s.stalls.every(o=>open(...mid(o))),'shut stalls keep nothing off');
s.open='morning';turns.forEach(f=>f(s));assert(s.stalls.every(o=>cover.over(...mid(o))>2),'morning stalls');
s.open='night';assert(cover.over(...mid(s.stalls[0]))>2&&open(...mid(s.stalls[1]))&&cover.over(...mid(s.stalls[2]))>2);
for(const o of s.stalls)for(const w of ['morning','night']){const r=stallRoof(o,w);assert(r===null?o.sells[w]==='ring':r.h>2);}
// The middle of the streets is as wet as it was: almost nothing new reaches out over it.
const newly=streets.filter(p=>!plain.over(...p)&&cover.over(...p)).length;assert(newly<streets.length*.02,newly+' of '+streets.length);
// Wind carries rain in under a small roof.
{const t=layout.grounds.flatMap(g=>g.plan?.things??[]).find(t=>t.thing==='shelter');let wet=0;for(let i=0;i<200;i++)if(!cover.over(...local(t,2.4,0),leanOf(WEATHER.颱風,gustAt(i*3))))wet++;assert(wet>0,'the edge stays dry in a typhoon');assert(cover.over(t.x,t.z,leanOf(WEATHER.雨,gustAt(9))));}
console.log(`Shelters PASS · ${pavilions} pavilions, ${lanes.length} hoods, ${awned.length} awnings, ${newly} of ${streets.length} street spots newly covered`);
