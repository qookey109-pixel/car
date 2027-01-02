// Gods, lions, the uncles on the yellow line and the half-helmet riders on the real map, without a
// browser: where they go, that traffic waits for them and nobody is driven through, and that
// neither a god nor a lion is ever knocked over.
import assert from 'node:assert/strict';
import {distance} from '../src/sanchong/courses.js';
import {random} from '../src/sanchong/layout.js';
import {makeCast} from '../src/street/cast.js';
import {drawFigure,drawProp} from '../src/street/figures.js';
import {GODS,LIONS} from '../src/street/icons.js';
import {makeKnocks} from '../src/street/knock.js';
import {MODELS} from '../src/street/models.js';
import {ONE,hours,makePlay} from '../src/street/play.js';
import {CLOCK} from '../src/city/clock.js';
import {ACTS} from '../src/street/poses.js';
import {makeTraffic} from '../src/street/traffic.js';
import {buildTown,signalState} from '../src/street/town.js';
import {town} from './lib/city.mjs';

const DT=1/60,part=n=>!process.env.PART||process.env.PART===n,bare=town([],0).layout,temples=[...bare.landmarks.filter(l=>['palace','temple'].includes(l.kind)),...bare.marks.filter(m=>m.kind==='temple').filter((_,i)=>i%3===0)],some=temples.filter((_,i)=>i%3<2).slice(0,26),full=town(some,110),near=o=>some.some(p=>distance(p,o)<(o.fx===undefined?55:100));
function make({small=false,people=0,vehicles=0,most=84}={}){
  const cast=makeCast({landmarks:full.layout.landmarks,chance:random(9),small});
  return {cast,life:buildTown(full.layout,{cast,hits:makeKnocks,traffic:vehicles?makeTraffic:null,world:full.world,vehicles,people,buses:vehicles?2:0,reach:small?120:165,stream:true,play:o=>makePlay({...o,most,small,one:{}})})};
}
// ---- Not everywhere and not at all hours: one of each at a time, processions on days off only.
{const cast=makeCast({landmarks:full.layout.landmarks,chance:random(9)}),life=buildTown(full.layout,{cast,hits:makeKnocks,traffic:null,world:full.world,vehicles:0,people:0,reach:165,stream:true,play:o=>makePlay({...o,most:84})});
  for(const at of temples.slice(0,8)){const p={x:at.x+20,z:at.z,vx:0,vz:0,fx:-1,fz:0,yaw:Math.PI/2,width:1.86};life.restart(p,1);for(let i=0;i<300;i++){life.step(DT,p);const out=[...life.games.live.keys()].map(s=>ONE[s.kind]).filter(Boolean);assert.equal(new Set(out).size,out.length,'two of one sort: '+out);}}
  CLOCK.first=1;CLOCK.minute=900;assert(!hours('march')&&!hours('parade'),'a procession on a Monday');CLOCK.first=6;assert(hours('march'));CLOCK.minute=180;assert(!hours('march')&&!hours('gossip')&&!hours('ball','dance'));CLOCK.minute=null;CLOCK.first=1;}
// ---- Looks: whoever is in a costume fits into the crowd's mesh (crowd.js, ROOM).
{const plain={skin:0xf0c4a4,hair:'crop',hairHex:0x1d1816,top:0xf2c12b,bottom:0xc8322f,shoe:0xffffff,gear:[]};
  for(const look of [...GODS.map(g=>({...plain,form:'god',...g})),...LIONS.flatMap(c=>['lionhead','lionback'].map(form=>({...plain,form,c}))),{...plain,hat:['smile',0xf0b49a],gear:[['fan',1]]},{...plain,gear:[['pennant',1,2],['sticks'],['cymbals']]},{...MODELS.melon.wears}]){
    const f=[0,1,2].map(l=>drawFigure(look,l));assert(f.every(q=>q.position.every(Number.isFinite)));assert(f.reduce((n,q)=>n+q.position.length/3,0)<=4400,look.form??look.hat?.[0]);assert(f[0].index.length/3<2500&&f[2].index.length/3<420,look.form);}
  for(const l of [0,1,2])assert(drawProp({prop:'bigdrum',with:[1]},l).position.every(Number.isFinite));}
// ---- Places.
const {life}=make(),icons=life.games.icons;for(const o of icons.sites)if(near(o.site))while(!o.spots)icons.near(o.site,1,1);
const of=k=>icons.all.filter(s=>s.kind===k),marches=of('march'),talks=of('gossip');
assert(marches.length>=10&&talks.length>=10,`${marches.length} processions, ${talks.length} talks`);assert(new Set(marches.map(m=>m.what)).size===2);
for(const m of marches)for(const p of m.points)assert(full.layout.roadNear(p,0)&&!full.world.near(p.x,p.z,.6).some(b=>{const c=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0),dx=p.x-b.x,dz=p.z-b.z;return Math.abs(dx*c-dz*n)<(b.hw??b.w/2)+.5&&Math.abs(dx*n+dz*c)<(b.hl??b.d/2)+.5;}),'a procession through something');
for(const t of talks)assert(full.layout.roadNear(t,0),'not in the middle of the road');
const apart=(w,v)=>{const dx=w.x-v.x,dz=w.z-v.z;return Math.max(Math.abs(dx*v.fx+dz*v.fz)-v.length/2,Math.abs(dz*v.fx-dx*v.fz)-v.width/2);};
const beside=(p,d=26)=>({x:p.x+d,z:p.z+3,vx:0,vz:0,fx:-1,fz:0,yaw:Math.PI/2,width:1.86});
function watch(o,spot,seconds,each=()=>{}){
  const p=beside(spot);o.life.restart(p,1);o.life.step(DT,p);const s=o.life.games.live.get(spot);if(!s)return null;const old=new Map(),acts=new Set(),drums=[0,0,0];let hit=0;
  for(let i=0;i<seconds*60;i++){for(const e of o.life.step(DT,p))if(e.type==='drum')drums[e.n]++;each(s,i,p);for(const w of s.cast){assert(Number.isFinite(w.x+w.z+w.yaw+w.y));const q=old.get(w);if(q&&w.on)assert(distance(w,q)<.17,`${spot.kind} ${w.moves?.name} jumps ${distance(w,q).toFixed(2)} ${JSON.stringify([i,q,{x:w.x,z:w.z,here:w.here,shy:w.shy},s.march&&{u:s.march.u,L:s.march.length,show:s.march.show}])}`);old.set(w,{x:w.x,z:w.z});if(w.moves){assert(ACTS[w.moves.name],w.moves.name);acts.add(w.moves.name);}for(const v of o.life.cars)if(v.on&&apart(w,v)<-.05)hit++;}}
  return {s,acts,drums,hit};
}
// ---- Processions, with traffic about.
let far=0,shows=0,hits=0,time=0;
if(part('march'))for(const small of [false,true]){const o=make({small,vehicles:small?28:54}),got=new Set();
  for(const q of marches.slice(small?4:0,small?8:6)){const spot0=o.life.games.icons;spot0.near(q,1,99);const spot=spot0.all.find(s=>s.id===q.id);if(!spot)continue;let u=null,gone=0,was=0;
    const r=watch(o,spot,75,s=>{const m=s.march;if(u!==null)gone+=(m.u-u+m.length)%m.length;u=m.u;if(m.show>0&&!was)shows++;was=m.show>0;});if(!r)continue;
    assert.equal(r.s.cast.length,small?(spot.what==='gods'?4:7):spot.what==='gods'?8:9);assert(gone>18,`${spot.name}: only ${gone.toFixed(1)} m`);far=Math.max(far,gone);assert(r.drums.every(n=>n>10),'no drum '+r.drums);for(const a of r.acts)got.add(a);hits+=r.hit;time+=75*60*r.s.cast.length;
    for(const w of r.s.cast)assert(w.nimble);}
  for(const a of ['godwalk','godshow','lionhead','lionrear','lionback','lionlift','pennon','pound'])assert(got.has(a),`${small?'phone':'computer'}: no ${a}`);}
assert(hits<=time*.002,`${hits} of ${time}: cars inside the procession`);
// A car at speed: they get out of its way, nobody falls.
if(part('march')){const o=make();o.life.games.icons.near(marches[0],1,99);const spot=o.life.games.icons.all.find(s=>s.id===marches[0].id),p=beside(spot);o.life.restart(p,1);o.life.step(DT,p);const s=o.life.games.live.get(spot);
  for(const w of s.cast){o.life.impact({x:w.x-1.9,z:w.z,px:w.x-2.4,pz:w.z,yaw:-Math.PI/2,vx:15,vz:0,spin:0,hw:.93,hl:1.9,mass:1200});assert(!w.fall);}
  // Parked in their way: they stop in front of it, and say so.
  let said=0;const way=s.march.list[0].w;for(let i=0;i<5*60;i++)o.life.step(DT,p);const f={x:way.x-Math.sin(way.yaw)*4,z:way.z-Math.cos(way.yaw)*4},car={...p,...f,fx:-Math.sin(way.yaw),fz:-Math.cos(way.yaw),yaw:way.yaw};for(let i=0;i<60*12;i++){o.life.step(DT,car);said+=o.cast.words.some(q=>s.cast.includes(q.w));}assert(s.march.held>4&&said&&s.cast.every(w=>distance(w,car)>1.3),'through the player '+s.march.held);o.life.hoot(car);}
// ---- The uncles: cars get by, a horn takes its time.
let passed=0;
if(part('gossip')){const o=make({vehicles:54});let inside=0,n=0,slow=0;
  for(const q of talks.slice(0,8)){o.life.games.icons.near(q,1,99);const spot=o.life.games.icons.all.find(s=>s.id===q.id);if(!spot)continue;let most=0,first=0;const by=new Map();
    const r=watch(o,spot,60,(s,i,p)=>{if(i===600)o.life.hoot({...p,x:spot.x+6,z:spot.z});const a=Math.abs(s.gossip.aside);if(i<600)first=Math.max(first,a);if(i===690)slow+=a<.3;if(i>600&&i<1100)most=Math.max(most,a);for(const v of o.life.cars)if(v.on){const k=(v.x-spot.x)*Math.sin(spot.yaw)+(v.z-spot.z)*Math.cos(spot.yaw),across=Math.abs((v.x-spot.x)*Math.cos(spot.yaw)-(v.z-spot.z)*Math.sin(spot.yaw));if(across<4&&Math.abs(k)<12){const w=by.get(v);if(w&&Math.sign(w)!==Math.sign(k))passed++;by.set(v,k);}else by.delete(v);}});
    if(!r)continue;n++;inside+=r.hit;assert.equal(r.s.cast.length,3);assert(most>.5,'the horn does nothing');assert(r.acts.has('tell'));}
  assert(n>=5&&inside<30&&passed>8&&slow>=n*.6,JSON.stringify({n,inside,passed,slow}));}
// ---- Half helmets: they slip through on red, but never into anybody.
let jumped=0,waited=0,crashes=0,others=0;
if(part('riders')){const o=make({vehicles:54}),said=new Set();for(const c of some.slice(0,8)){const p=beside(c,0);o.life.restart(p,1);for(let i=0;i<60*100;i++){const was=new Map(o.life.cars.map(v=>[v,v.link]));o.life.step(DT,p);for(const v of o.life.cars)if(v.on&&v.link&&!was.get(v)&&v.link.from.to.signal&&!v.siren){const red=[0,2.5].every(k=>signalState(v.link.from.to,v.link.from.arm.group,o.life.time-k).light==='red');if(v.model==='melon')red?jumped++:waited++;}
    if(i%6===0)for(const v of o.life.cars)if(v.on&&v.kind==='scooter'&&!v.knock&&v.link)for(const q of o.life.cars)if(q!==v&&q.on&&!q.knock&&apart(v,q)<-.1&&apart(q,v)<-.1){if(v.model==='melon')crashes++;else others++;}for(const q of o.cast.words)if(q.w.model)said.add(q.text);}}
  assert(jumped>=2&&said.size>1&&crashes<=others+2,JSON.stringify({jumped,waited,crashes,others,said:[...said]}));}
console.log(`Icons PASS · ${marches.length} processions, ${talks.length} talks; a round of ${far.toFixed(0)} m, ${shows} shows, ${hits} brushes; ${passed} cars past the uncles; ${jumped} reds jumped, ${crashes} close`);
