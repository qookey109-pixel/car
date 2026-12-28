// The small temples and churches on record: most stand on a street near their real spot, once
// each, with nothing in front, and no church wears a temple's front.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildNetwork} from '../src/city/network.js';
import {buildCityLayout} from '../src/city/layout.js';
import {readPlaces} from '../src/city/places.js';
import {arcadeHouse,avenueHouse,laneHouse} from '../src/city/houses.js';
import {Buffer} from '../src/sanchong/meshKit.js';

const read=f=>JSON.parse(fs.readFileSync(new URL('../data/sanlu/'+f,import.meta.url))),places=readPlaces(read('real-places.json')),layout=buildCityLayout(buildNetwork(read('open-map.json')),{places});
const holy=layout.marks.filter(m=>m.kind==='temple'||m.kind==='church');for(const m of holy)layout.work(m,175);
for(const m of holy)if(/天主堂|禮拜堂|教會|教堂/.test(m.name))assert.equal(m.kind,'church',m.name);
const homes=new Map();for(const o of [...layout.buildings,...layout.props])if(o.mark&&holy.includes(o.mark)){if(!homes.has(o.mark))homes.set(o.mark,[]);homes.get(o.mark).push(o);}
assert(homes.size>holy.length*.8,`only ${homes.size} of ${holy.length} stand`);
const make={arcade:arcadeHouse,main:avenueHouse,street:laneHouse},set=()=>({solid:new Buffer(),rooms:new Buffer(),signs:new Buffer(true),lit:new Buffer(),plates:[],plate(at,m){this.plates.push(m.name);}});let drawn=0;
const build=b=>{const main=set(),detail=set();make[b.look](main,detail,b,b.id);for(const s of [main,detail])for(const k of ['solid','lit'])assert(s[k].position.every(Number.isFinite));return main;};
for(const [m,list] of homes){
  assert.equal(list.length,1,m.name+' stands twice');const [h]=list;assert(Math.hypot(h.x-m.x,h.z-m.z)<Math.hypot(h.w,h.d)/2+30,m.name+' is far from its spot');
  if(!make[h.look]||m.kind!=='temple')continue;
  assert(h.sign<0&&h.blade<0&&!['tree','rail'].includes(h.strip),'something in front of '+m.name);drawn++;
  const own=build(h),plain=build({...h,mark:null});assert.deepEqual(own.plates,[m.name]);assert(own.lit.position.length>plain.lit.position.length&&own.solid.position.length>300,'no altar in '+m.name);
}
assert(drawn>120);
// Police stations, fire stations, libraries and activity centres keep their name and lose the shop.
const offices=layout.marks.filter(m=>m.kind==='public');for(const m of offices)layout.work(m,175);
assert(!offices.some(m=>/^(分局|立)/.test(m.name)),'a name cut in half');
const at=offices.map(m=>layout.buildings.find(b=>b.mark===m)).filter(Boolean);assert(at.length>45,`only ${at.length} public offices`);
for(const h of at)if(make[h.look]){assert(h.sign<0&&h.blade<0,h.mark.name+' has a shop below');assert.deepEqual(build(h).plates,[h.mark.name]);}
console.log(`Temples PASS · ${homes.size} of ${holy.length} on the map, ${drawn} on the ground floor of a house · ${at.length} of ${offices.length} public offices`);
