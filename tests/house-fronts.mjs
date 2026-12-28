// Every kind of house of the open city is really built: walls, goods, scooters and signs.
// A part of houses.js that goes missing stops the game from loading, so catch it here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildNetwork} from '../src/city/network.js';
import {buildCityLayout} from '../src/city/layout.js';
import {readPlaces} from '../src/city/places.js';
import {Buffer} from '../src/sanchong/meshKit.js';
import {arcadeHouse,avenueHouse,flats,laneHouse,tower} from '../src/city/houses.js';

const read=f=>JSON.parse(fs.readFileSync(new URL('../data/sanlu/'+f,import.meta.url)));
const network=buildNetwork(read('open-map.json')),layout=buildCityLayout(network,{places:readPlaces(read('real-places.json'))});
for(const p of [[806,356],[600,200]])layout.work(network.at(p),500);
const make={arcade:arcadeHouse,main:avenueHouse,street:laneHouse,tower},set=()=>({solid:new Buffer(),rooms:new Buffer(),signs:new Buffer(true),lit:new Buffer(),plate(){}});
const size=b=>b.position.length/9,built={};
function draw(b,f){
  const main=set(),detail=set();f(main,detail,b,b.id);
  for(const part of [main,detail])for(const k of ['solid','signs','rooms','lit']){assert(part[k].position.every(Number.isFinite),'broken shape in '+b.look);if(k==='signs')for(const v of part.signs.uv??[])assert(v>=0&&v<=1,'sign off its sheet');}
  return {main:size(main.solid),detail:size(detail.solid),signs:size(main.signs)};
}
for(const look in make){
  const some=layout.buildings.filter(b=>b.look===look).slice(0,160);assert(some.length>20,look+' houses '+some.length);
  const all=some.map(b=>({b,...draw(b,make[look])}));built[look]=all;
  for(const x of all)assert(x.main>10&&x.main+x.detail<9000,`${look} house of ${x.main+x.detail} triangles`);
  if(look!=='tower')assert(all.filter(x=>x.b.sign>=0).every(x=>x.signs>0),'a shop without its sign');
}
// What stands in the arcade and on the kerb belongs to the house.
const mean=(list,f)=>list.reduce((s,x)=>s+f(x),0)/list.length,more=(look,has)=>{const a=built[look].filter(x=>has(x.b)),b=built[look].filter(x=>!has(x.b));assert(a.length&&b.length&&mean(a,x=>x.detail)>mean(b,x=>x.detail)+60,look+' lost its scooters');};
more('main',b=>b.strip==='scooters');more('arcade',b=>b.scooters>2);
const lot=layout.props.find(p=>p.kind==='flats');if(lot){const main=set();flats(main,lot);assert(size(main.solid)>20);}
console.log('House fronts PASS · '+Object.entries(built).map(([k,l])=>`${k} ${Math.round(mean(l,x=>x.main+x.detail))}`).join(' · '));
