// The 8+9 on the real map, without a browser: they find places off the road, hang out, carry the
// god's chair and fight; blows draw blood that fades, leave marks that get bandaged, and the
// ambulance fetches one of them. No child is ever part of it or hurt by it.
import assert from 'node:assert/strict';
import {distance} from '../src/sanchong/courses.js';
import {makeCast,KINDS} from '../src/street/cast.js';
import {drawFigure,drawProp} from '../src/street/figures.js';
import {knockDown,makeKnocks} from '../src/street/knock.js';
import {makeGore} from '../src/street/gore.js';
import {makePlay} from '../src/street/play.js';
import {ACTS} from '../src/street/poses.js';
import {makeRescue} from '../src/street/rescue.js';
import {ARMS,CREW} from '../src/street/turf.js';
import {makeTraffic} from '../src/street/traffic.js';
import {buildTown} from '../src/street/town.js';
import {random} from '../src/sanchong/layout.js';
import {town,net} from './lib/city.mjs';

// Part of the map is enough here: every fourth temple, some car parks, 湧蓮寺. PART=name runs one part.
const DT=1/60,bare=town([],0).layout,pick=(l,n)=>l.filter((_,i)=>i%n===0),temples=pick(bare.marks.filter(m=>m.kind==='temple'),4),palace=bare.landmarks.find(l=>l.kind==='palace'),some=[palace,...temples,...pick(bare.grounds.filter(g=>g.kind==='parking'&&g.area>260),4)],full=town(some,70),near=o=>some.some(p=>distance(p,o)<1),part=n=>!process.env.PART||process.env.PART===n;
function make({small=false,people=0,vehicles=0,most=84,rescue=false}={}){
  const cast=makeCast({landmarks:full.layout.landmarks,chance:random(9),small});
  return {cast,life:buildTown(full.layout,{cast,hits:makeKnocks,traffic:vehicles?makeTraffic:null,rescue:rescue?o=>makeRescue({...o,most:1}):null,world:full.world,vehicles,people,reach:small?120:165,stream:true,play:o=>makePlay({...o,most,small,one:{}})})};
}
const beside=(p,d=14)=>({x:p.x+d,z:p.z+2,vx:0,vz:0,fx:-1,fz:0,yaw:Math.PI/2,width:1.86});
// ---- Places.
const {cast,life}=make(),turf=life.games.turf;for(const o of turf.sites)if(near(o.site))while(!o.spots)turf.near(o.site,1);
const of=k=>turf.all.filter(s=>s.kind===k),count=Object.fromEntries(['brawl','hangout','parade'].map(k=>[k,of(k).length]));
assert(count.brawl>=12&&count.hangout>=15&&count.parade>=4,JSON.stringify(count));
for(const s of turf.all){assert(!full.layout.roadNear(s,s.r-.3),'on the road');assert(!full.layout.groundOf(s,['school','park']),'on ground for children');}
for(const s of of('brawl'))assert(!life.games.spots.some(k=>['swing','slide','track'].includes(k.kind)&&distance(k,s)<34),'a fight beside a playground');
for(const a of turf.all)for(const b of turf.all)assert(a===b||distance(a,b)>a.r+b.r,'two on one spot');
// ---- Looks: each of the six, armed, hurt and bandaged.
for(const kind of CREW){assert(KINDS[kind]&&!KINDS[kind].kid);const w=cast.make(5,kind);cast.settle(Object.assign(w,{x:0,z:0,yaw:0}));const plain=drawFigure(w.wears,0).index.length;
  for(const arm of Object.keys(ARMS))for(const harm of [0,1,2,3]){cast.wear(w,{arm,harm,cut:arm==='blade'});for(const l of [0,1,2]){const f=drawFigure(w.wears,l);assert(f.position.every(Number.isFinite));assert(f.index.length/3<(l?760:1950),`${kind} ${arm} ${harm}: ${f.index.length/3}`);}}
  cast.wear(w,{arm:'',patch:true});assert(w.wears.gear.some(([n])=>n==='patch')&&!w.wears.gear.some(([n])=>n==='hurt'||n in ARMS),kind);cast.wear(w,{patch:false});assert.equal(drawFigure(w.wears,0).index.length,plain);
}
for(const look of [{prop:'ride',with:[0xd01f6a,0x39f0ff]},{prop:'chair',with:[0xc8322f]}])for(const l of [0,1,2])assert(drawProp(look,l).position.every(Number.isFinite));
// ---- Hanging out and the chair.
function watch(spot,seconds,each=()=>{},o={life,cast},d=14){
  const p=beside(spot,d);o.life.restart(p,1);o.life.step(DT,p);const s=o.life.games.live.get(spot);assert(s,spot.kind+' does not start');const old=new Map(),acts=new Set();
  for(let i=0;i<seconds*60;i++){for(const e of o.life.step(DT,p))if(e.type==='whack')acts.add('whack');each(s,i,p);for(const w of s.cast){assert(!KINDS[w.mind.kind].kid);assert(Number.isFinite(w.x+w.z+w.yaw));const q=old.get(w);if(q&&w.on&&q.on&&!w.fall)assert(distance(w,q)<.16,`${spot.kind}: jumps ${distance(w,q).toFixed(2)} ${s.brawl?.phase} ${q.was} ${JSON.stringify([i,q,{x:w.x,z:w.z},(({w,foe,...o})=>o)(s.brawl?.all.find(o=>o.w===w)??{})])}`);old.set(w,{x:w.x,z:w.z,on:w.on,was:w.here});if(w.moves){assert(ACTS[w.moves.name],w.moves.name);acts.add(w.moves.name);}}}
  return {s,acts};
}
if(part('scenes'))for(const spot of of('hangout').slice(0,6)){const {acts}=watch(spot,20);assert(acts.has('squat')&&acts.has('tell'));}
if(part('scenes'))for(const spot of of('parade').slice(0,6)){let far=0,from=null;const {s,acts}=watch(spot,40,s=>{const c=s.props[0];from??={x:c.x,z:c.z};far=Math.max(far,distance(c,from));assert(full.world.near(c.x,c.z,.3).every(b=>{const q=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0),dx=c.x-b.x,dz=c.z-b.z;return Math.abs(dx*q-dz*n)>(b.hw??b.w/2)||Math.abs(dx*n+dz*q)>(b.hl??b.d/2);}),'through a wall');});assert(acts.has('shoulder')&&acts.has('beat')&&far>1.5,'the chair stands still '+far);}
// ---- Fights.
let falls=0,bled=0,hurt=0,patched=0,rounds=0;const seen=new Set();
if(part('fights')){for(const small of [false,true]){const o=make({small});
  for(const at of of('brawl').slice(0,6)){let down=new Set(),was='';const p=beside(at);o.life.restart(p,1);o.life.step(DT,p);const spot=[...o.life.games.live.keys()].find(k=>k.kind==='brawl');if(!spot)continue;
    const {s,acts}=watch(spot,75,s=>{const ph=s.brawl.phase;if(ph!==was){if(ph==='fight')rounds++;was=ph;seen.add(ph);}bled=Math.max(bled,o.cast.gore.stains.length);for(const w of s.cast){if(w.fall&&!down.has(w.fall)){down.add(w.fall);falls++;}const g=w.wears.gear.map(([n])=>n);hurt+=g.includes('hurt');patched+=g.includes('patch');assert(distance(w,spot)<spot.r+12);}},o);
    assert(acts.has('whack')&&acts.has('guardup')&&acts.has('reel'),[...acts].join());assert.equal(s.cast.length,small?6:8);
    o.cast.gore.stains.forEach(q=>assert(Number.isFinite(q.x+q.z+q.size)&&q.size<.8));}}
for(const q of ['gather','words','fight','scatter'])assert(seen.has(q),q);assert(rounds>=10&&falls>10&&bled>25&&hurt&&patched,JSON.stringify({rounds,falls,bled,hurt,patched}));}
// Blood fades by itself, faster in the rain, and there is never more than there is room for.
for(const small of [false,true]){const g=makeGore({small});for(let i=0;i<300;i++){g.spill(0,1.4,0,1,0,3);g.step(DT);}g.pool(1,1,.5);assert(g.stains.length<=(small?60:170)&&g.drops.length<=110);for(let i=0;i<60*50;i++)g.step(DT);assert.equal(g.stains.length+g.drops.length,0);g.pool(0,0,.5);for(let i=0;i<60*16;i++)g.step(DT,true);assert.equal(g.stains.length,0);}
// ---- Passers-by keep their distance, children most of all.
if(part('passers')){let close=0,kids=0,n=0,kid=0,kidNear=0;const many=of('brawl').filter(s=>full.layout.roadNear(s,6)),each=process.env.ONE?[+process.env.ONE]:[0,1,2];for(const at of each){const spot=many[at],o=make({people:120}),p=beside(spot,12);o.life.restart(p,1);for(let i=0;i<60*90;i++){o.life.step(DT,p);const s=[...o.life.games.live.values()].find(s=>s.brawl);if(!s?.trouble||i%30)continue;n++;for(const w of o.life.walkers)if(w.on&&!w.play){const d=distance(w,s.spot);if(d<s.spot.r+1){close++;if(process.env.SHOW)console.log(i,w.id,w.mind.kind,w.mode,w.still,w.mind.act,d.toFixed(1),w.dir,w.go);kids+=w.nimble;}if(w.nimble){kid++;if(d<s.spot.r+9)kidNear++;}if(w.nimble)assert(!w.wears.gear.some(([k])=>k==='hurt'||k in ARMS));}}}if(process.env.ONE)console.log('ONE',many.length,n,close,kids,kid,kidNear);assert(n>20*each.length&&close<n*.3&&!kids&&kidNear<=kid*.02,`${close} too close, ${kids} children inside, ${kidNear} near of ${kid}, in ${n}`);}
// ---- Hit by a car: a hard hit bleeds, a push does not, a child never does.
if(part('passers')){const o=make({people:80}),p=beside(temples[3],0);o.life.restart(p,1);o.life.step(DT,p);const kid=o.cast.make(0,'kid'),man=o.cast.make(0,'passer');for(const w of [kid,man])o.cast.settle(Object.assign(w,{x:0,z:0,yaw:0,on:true}));
  o.cast.harm(kid,3);o.cast.spill(kid,1,0,3);assert(!kid.wears.gear.some(([n])=>n==='hurt')&&!o.cast.gore.drops.length);o.cast.harm(man,3);o.cast.spill(man,1,0,3);assert(man.wears.gear.some(([n])=>n==='hurt')&&o.cast.gore.drops.length);
  o.cast.gore.clear();const w=o.life.walkers.find(w=>w.on&&!w.nimble&&!w.play&&w.mode==='walk');const hit=v=>o.life.impact({x:w.x-1.9,z:w.z,px:w.x-2.4,pz:w.z,yaw:-Math.PI/2,vx:v,vz:0,spin:0,hw:.93,hl:1.9,mass:1200});hit(2);assert(!o.cast.gore.drops.length);if(w.fall)w.fall=null;hit(12);assert(w.fall&&o.cast.gore.drops.length&&w.wears.gear.some(([n])=>n==='hurt'));}
// ---- The ambulance takes one away, and they come back bandaged.
if(part('ambulance')){let taken=0,back=0;for(const spot of of('brawl').slice(0,14)){const o=make({vehicles:30,rescue:true}),p=beside(spot,16);o.life.restart(p,1);let gone=null;for(let i=0;i<60*190;i++){for(const e of o.life.step(DT,p))if(e.type==='taken')taken++;const s=[...o.life.games.live.values()].find(s=>s.brawl);gone??=s?.cast.find(w=>!w.on);if(gone?.on){assert(gone.wears.gear.some(([n])=>n==='patch'));back++;break;}}if(back>1)break;}assert(taken&&back,`${taken} taken, ${back} back`);console.log(`${taken} taken by the ambulance, ${back} back with a bandage`);}
console.log(`Turf PASS · ${JSON.stringify(count)} · ${rounds} fights watched, ${falls} falls, up to ${bled} stains`);
