// Dry under a bridge: the roofs match the decks, the edge follows the wind, the road there
// has its grip back, and any deck added later counts by itself.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildNetwork} from '../src/city/network.js';
import {buildCityLayout,insideOutline} from '../src/city/layout.js';
import {readPlaces} from '../src/city/places.js';
import {CEILING,DECK,TALL,THICK,arcadeDepth,deckPieces,makeCover} from '../src/city/cover.js';
import {WEATHER,gustAt,leanOf} from '../src/city/weather.js';

const read=f=>JSON.parse(fs.readFileSync(new URL('../data/sanlu/'+f,import.meta.url))),net=buildNetwork(read('open-map.json')),layout=buildCityLayout(net,{places:readPlaces(read('real-places.json'))}),cover=makeCover(layout);
const low=DECK-THICK,path=layout.freeway.path,half=layout.freeway.half,roofs=[low,layout.bank.roof.h,...layout.freeway.decks.map(d=>d.y-THICK)];
// The narrow viaducts beside it, one storey higher, keep the ground dry as well.
assert.equal(layout.freeway.decks.length,2);for(const d of layout.freeway.decks)for(let i=1;i<d.path.length;i++)for(const k of [.1,.5,.9]){const x=d.path[i-1].x+(d.path[i].x-d.path[i-1].x)*k,z=d.path[i-1].z+(d.path[i].z-d.path[i-1].z)*k;assert(Math.abs(cover.over(x,z)-(d.y-THICK))<.01,'gap under a viaduct');}
// All along the freeway the middle and both lanes below are dry, and past the edge is not.
let checked=0,open=0;
for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],l=Math.hypot(b.x-a.x,b.z-a.z),ux=(b.x-a.x)/l,uz=(b.z-a.z)/l;
  for(let s=0;s<=l;s+=4)for(const off of [0,-half+1,half-1]){checked++;const h=cover.over(a.x+ux*s-uz*off,a.z+uz*s+ux*off);assert(roofs.some(r=>Math.abs(h-r)<.01),'gap under the freeway');}
  if(l>80)for(const off of [-half-3,half+3])if(!cover.over(a.x+ux*l/2-uz*off,a.z+uz*l/2+ux*off))open++;
}
assert(checked>1000&&open>8,JSON.stringify({checked,open}));
// Car park and beds under it: most bays dry, none on a street or against a pier.
{const {beds,bays}=layout.shade;assert(beds.length>15&&bays.length>300,JSON.stringify([beds.length,bays.length]));for(const b of bays)assert(cover.over(b.x,b.z)>0,'a bay in the rain');for(const b of [...beds,...bays]){assert(!layout.roadNear(b,.5),'on a street');assert(!layout.freeway.columns.some(c=>Math.hypot(c.x-b.x,c.z-b.z)<1.6),'on a pier');}}
// The airport line: two kinds of drop, below it dry, above it wet.
{const a=layout.rail.path[2],b=layout.rail.path[3],x=(a.x+b.x)/2,z=(a.z+b.z)/2;assert(Math.abs(cover.over(x,z)-(layout.rail.y-THICK))<.01);assert.equal(cover.over(x,z,undefined,15),0);}
// Streets of the town really pass below, wide ones among them.
const below=new Set();for(const r of net.roads){const n=Math.ceil(Math.hypot(r.b.x-r.a.x,r.b.z-r.a.z)/3);for(let i=0;i<=n;i++){const x=r.a.x+(r.b.x-r.a.x)*i/n,z=r.a.z+(r.b.z-r.a.z)*i/n;if(insideOutline({x,z},layout.outline)&&cover.over(x,z))below.add(r.name);}}
for(const n of ['三和路','自強路','溪尾街'])assert(below.has(n),n+' passes under the freeway');
// Rain on the slant: the windward edge gets wet, farther in the more it blows, never the middle.
{
  const a=path[1],b=path[2],l=Math.hypot(b.x-a.x,b.z-a.z),nx=-(b.z-a.z)/l,nz=(b.x-a.x)/l,m={x:(a.x+b.x)/2,z:(a.z+b.z)/2},wet=lean=>{let n=0;for(let o=-half+.05;o<half;o+=.1)if(!cover.over(m.x+nx*o,m.z+nz*o,lean))n++;return n/10;};
  const along=w=>{const v=leanOf(WEATHER[w],{x:nx,z:nz,k:1});return wet(v);};
  assert(along('雨')<.2&&along('豪雨')<1.3&&along('颱風')>along('豪雨')&&along('颱風')<half,JSON.stringify([along('雨'),along('豪雨'),along('雷雨'),along('颱風')]));
  for(let t=0;t<600;t+=3)for(const [id,w] of Object.entries(WEATHER))if(w.drops[0])assert(cover.over(m.x,m.z,leanOf(w,gustAt(t))),id+' reaches the middle');
}
// Arcades join with their block: dry inside, wet out on the kerb, as deep as they are built.
layout.onBlock(b=>cover.addBlock(b));layout.work(net.at([806,356]),400);
const near=layout.buildings.filter(b=>arcadeDepth(b)&&b.kind!=='school');let dry=0,out=0;assert(near.length>300);
for(const b of near){const p=s=>[b.x+Math.sin(b.yaw)*(b.d/2+s),b.z+Math.cos(b.yaw)*(b.d/2+s)];if(cover.over(...p(-arcadeDepth(b)/2))>=2.7)dry++;if(!cover.over(...p(.6)))out++;}
assert(dry===near.length&&out>near.length*.9,JSON.stringify({near:near.length,dry,out}));
// Something new in the air counts without a word to the rain; ramps down to the ground do not.
{const more=makeCover({...layout,barriers:[],freeway:{path:[{x:9000,z:0},{x:9100,z:0}],half:7,columns:[]}});assert(more.over(9050,5)&&!more.over(9050,9));const ramp=deckPieces(layout).find(d=>d.piece.y0===0).piece;assert.equal(cover.over((ramp.a.x+ramp.b.x)/2,(ramp.a.z+ramp.b.z)/2),0);}
assert(layout.rail.y<TALL&&CEILING<low);
console.log(`Cover PASS · ${checked} spots under the freeway dry, ${near.length} arcades, streets below: ${[...below].filter(Boolean).join('、')}`);
