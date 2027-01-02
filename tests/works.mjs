// What goes on at the kerb, on the real map without a browser: the snack truck sells to a queue,
// the postman walks to a letterbox and back, a fire brings the fire engine, and only a fire does.
// And nobody from a school is ever knocked down.
import assert from 'node:assert/strict';
import {distance} from '../src/sanchong/courses.js';
import {random} from '../src/sanchong/layout.js';
import {inSight} from '../src/street/borrow.js';
import {KINDS,makeCast} from '../src/street/cast.js';
import {drawFigure,drawProp} from '../src/street/figures.js';
import {makeErrands} from '../src/street/errands.js';
import {makeFires} from '../src/street/fire.js';
import {makeKnocks} from '../src/street/knock.js';
import {makeRescue} from '../src/street/rescue.js';
import {makeTraffic} from '../src/street/traffic.js';
import {buildTown} from '../src/street/town.js';
import {net,town} from './lib/city.mjs';

const DT=1/60,part=n=>!process.env.PART||process.env.PART===n,places=[7,661,1315,2010,2600].map(n=>net.nodes[n%net.nodes.length]).map(p=>({x:p.x,z:p.z})),{layout,world}=town(places,230);
function make({seed=1,small=false,vehicles=54,people=130,at=0}={}){
  const reach=small?125:165,cast=makeCast({landmarks:layout.landmarks,chance:random(seed),small}),life=buildTown(layout,{seed:80+seed,cast,hits:makeKnocks,traffic:makeTraffic,rescue:o=>makeRescue({...o,most:1}),works:[o=>makeErrands({...o,small}),o=>makeFires({...o,small})],world,vehicles:small?28:vehicles,people:small?52:people,buses:2,reach,stream:true}),p=places[at%places.length],player={x:p.x,z:p.z,vx:0,vz:0,fx:0,fz:-1,yaw:0,width:1.86};
  life.restart(player,1);return {life,player,cast,reach,errands:life.jobs[0],fires:life.jobs[1]};
}
// ---- The snack truck.
if(part('snack')){let served=0,longest=0,opened=0,stood=0;for(let seed=1;seed<=6;seed++){
  const o=make({seed,small:seed%2===0,at:seed}),{life,player,errands}=o;o.fires.wait=1e9;
  // One of the lorries is a snack truck that wants to stop soon.
  const v=life.cars.find(c=>c.kind==='truck'&&c.on);for(let i=0;i<60*150;i++){
    if(i<60*40&&!errands.shops.size&&i%120===0){const l=life.graph.lanes.filter(l=>l.look==='main'&&l.path.length>70&&distance(l.path.points[0],player)<110)[Math.floor(i/120)%4];if(l&&!v.halt){life.jobs[0].clear();v.model='snack';Object.assign(v,{length:5.2,width:2.1,errand:0,chore:'sell'});}}
    life.step(DT,player);const s=errands.shops.get(v);if(!s)continue;opened=Math.max(opened,seed);served=Math.max(served,s.shown);longest=Math.max(longest,s.line.length);stood++;assert(v.open&&v.v<.3);
    for(const w of s.line){assert(w.play&&w.on&&Number.isFinite(w.x+w.z+w.yaw));if(w.there)assert(distance(w,v)<11);}
  }
  errands.clear();assert(!errands.people.list.length&&!life.walkers.some(w=>w.queue&&w.play)&&!v.open,'somebody is left standing');
 }
 console.log(`snack truck: open ${(stood/60).toFixed(0)} s, up to ${longest} in the queue, ${served} served at one stop`);assert(opened&&longest>=3&&served>=3);}
// ---- The postman.
if(part('post')){let letters=0;for(let seed=1;seed<=4;seed++){const {life,player,errands,fires}=make({seed,at:seed});fires.wait=1e9;for(const v of life.cars.filter(c=>c.kind==='scooter').slice(0,8)){v.model='post';v.errand=seed;v.slim=false;}const gone=new Set();let n=0;
  for(let i=0;i<60*60;i++){life.step(DT,player);for(const r of errands.rounds.values()){assert(r.v.away&&r.w.on&&Number.isFinite(r.w.x+r.w.z));assert(distance(r.w,r.v)<11);if(r.stage==='home'&&!gone.has(r)){gone.add(r);n++;}}}
  errands.clear();assert(!life.cars.some(v=>v.away)&&!life.riders.some(w=>w.crew));letters+=n;}
 console.log(`post: ${letters} letters in four minutes`);assert(letters>=4);}
// ---- A fire.
if(part('fire')){const times=[];let n=0,out=0,alone=0;const kinds=new Set();for(let seed=1;seed<=10;seed++){
  const small=seed%2===0,{life,player,cast,fires,reach}=make({seed,small,at:seed});fires.wait=1e9;for(let i=0;i<300;i++){life.step(DT,player);assert(!life.cars.some(v=>v.on&&v.model==='fire'),'a fire engine without a fire');}
  const f=fires.light(player,{kind:seed%3?'flat':'ride'})??fires.light(player);if(!f)continue;n++;kinds.add(f.kind);
  for(const l of layout.landmarks)assert(distance(l.at??l,f)>45,'burns at '+l.name);for(const m of layout.marks)assert(distance(m,f)>26,'burns at '+m.name);
  const stages=new Set();let came=null,peak=0,watch=0,wet=0,done=0,lit=false,old=new Map();
  for(let i=0;i<60*190&&fires.now;i++){
    for(const e of life.step(DT,player))if(e.type==='fire')came=i/60;stages.add(f.stage);peak=Math.max(peak,f.heat);watch=Math.max(watch,fires.people.list.length);wet+=f.spray>.5?DT:0;
    const v=f.v;if(f.stage==='drive'&&v){if(!lit){lit=true;assert(!inSight(v,player,reach),'the engine came out of thin air');}assert(v.siren);}
    for(const c of f.crew){assert(Number.isFinite(c.x+c.z+c.yaw));const q=old.get(c);if(q)assert(distance(c,q)<.16,'crew jumps '+distance(c,q));old.set(c,{x:c.x,z:c.z});}
    if(f.hose)assert(f.hose.length<=24&&f.hose.every(p=>Number.isFinite(p.x+p.y+p.z)));
    assert(!life.walkers.some(w=>w.on&&w.fall),'somebody is hurt');for(const w of fires.people.list)if(w.there)assert(distance(w,f)>7.5||!w.watch);
    if(f.stage==='spent'&&!done){done=i/60;assert(!f.crew.length&&!life.cars.some(c=>c.model==='fire'&&(c.siren||c.call)),'still at work');if(wet)out++;else alone++;times.push(Math.round(done));}
  }
  assert(peak>.5&&done,'never ends: '+[...stages]);assert(watch>0||small,'nobody looks');
  if(wet)for(const s of ['burn','drive','deploy','spray','mop','pack','spent'])assert(stages.has(s),s);
 }
 console.log(`fires: ${n} (${[...kinds]}), put out ${out}, burnt out ${alone}, over after ${times.join(' ')} s`);assert(n>=8&&out>=n*.7&&kinds.size===2);
 // By themselves, now and then; none in the rain; and the engine rammed on its way does no harm.
 {const {life,player,fires,cast}=make({seed:3});cast.rain=true;fires.wait=0;for(let i=0;i<120;i++)life.step(DT,player);assert(!fires.now);cast.rain=false;for(let i=0;i<60*40&&!fires.now;i++)life.step(DT,player);assert(fires.now,'none by itself');let rams=0;
  for(let i=0;i<60*190&&fires.now;i++){life.step(DT,player);const f=fires.now,v=f?.v;if(v&&!v.knock&&rams<2&&(f.stage==='drive'&&!rams&&i%60===0||f.stage==='spray')){rams++;const a=v.x-v.fz*2.4,b=v.z+v.fx*2.4;life.impact({x:a,z:b,px:a,pz:b,yaw:Math.atan2(-v.fz,v.fx),vx:v.fz*9,vz:-v.fx*9,spin:0,hw:.93,hl:1.9,mass:1500});}}
  life.restart(player,1);assert(!fires.now&&life.riders.every(c=>!c.crew)&&!fires.props.length);}}
// ---- Everybody from a school gets out of the way, however fast one drives.
if(part('young')){const {life,player,cast}=make({seed:2}),young=Object.keys(KINDS).filter(k=>KINDS[k].kid||KINDS[k].minor);for(const k of ['student','junior','pupil','kid','scout'])assert(young.includes(k),k);
 for(const k of young)for(let i=0;i<12;i++){const w=life.walkers.find(w=>w.on&&!w.play);Object.assign(w,cast.make(500+i,k));cast.settle(w);w.mode='walk';assert(w.nimble,k);life.impact({x:w.x-1.9,z:w.z,px:w.x-2.4,pz:w.z,yaw:-Math.PI/2,vx:20,vz:0,spin:0,hw:.93,hl:1.9,mass:1200});assert(!w.fall,k);cast.harm(w,3,true);cast.wear(w,{arm:'bat'});assert(!w.wears.gear.some(([n])=>['hurt','bat'].includes(n)),k);}}
// ---- What they carry fits into the crowd's mesh.
for(const k of ['bobcut','hiphop','insurer','housewife','junior','student','college','postie','teacher','realtor','plumber'])for(let i=0;i<20;i++){const w=makeCast({}).make(i,k),f=[0,1,2].map(l=>drawFigure(w.wears,l));assert(f.every(q=>q.position.every(Number.isFinite))&&f.reduce((n,q)=>n+q.position.length/3,0)<3500,k);}
for(const prop of ['letterbox','wreck'])for(const l of [0,1,2])assert(drawProp({prop},l).position.every(Number.isFinite));
console.log('Works PASS');
