// The people of the street without a browser: every kind can be drawn, every pose stays in
// one piece, temperaments differ, and each of them answers a horn, a near miss, a fall, the
// rain and each other in their own way, on the real map.
import assert from 'node:assert/strict';
import {makeCast,KINDS,WORDS,kindAt} from '../src/street/cast.js';
import {ROOM} from '../src/street/crowd.js';
import {drawFigure,JOINT} from '../src/street/figures.js';
import {ACTS,CARRY,P,SIZE,idle,place,stand,walk} from '../src/street/poses.js';
import {CREW} from '../src/street/turf.js';
import {TEMPERS,temperOf} from '../src/street/temper.js';
import {buildTown} from '../src/street/town.js';
import {knockDown,makeKnocks} from '../src/street/knock.js';
import {random} from '../src/sanchong/layout.js';
import {town,net} from './lib/city.mjs';

// ---- Temperaments.
{const seen=new Set();for(let i=0;i<300;i++){const t=temperOf(i);seen.add(t.name);for(const k of ['haste','heat','nerve','heed'])assert(t[k]>=0&&t[k]<=1);}assert.equal(seen.size,Object.keys(TEMPERS).length);assert.deepEqual(temperOf(7),temperOf(7));
  for(let i=0;i<200;i++)assert.notEqual(temperOf(i,{hot:0}).name,'hot');}
// ---- Bodies and poses.
const cast=makeCast({chance:random(5)}),people=Array.from({length:100},(_,i)=>({id:i,...cast.make(i)})),kinds=new Set(people.map(w=>w.mind.kind));
assert.equal(kinds.size,Object.keys(KINDS).length,'every kind is about');assert(kinds.size>=60&&!kinds.has('courier'),'many kinds, and nobody delivers on foot');assert(new Set(people.slice(0,52).map(w=>w.mind.kind)).size>=40,'most of them at once, also on a phone');
for(const k of kinds)assert(new Set(Array.from({length:3000},(_,i)=>i).filter(i=>kindAt(i)===k).map(i=>cast.make(i).mind.temper.name)).size>=3,k+' has too few temperaments');
let most=0,far=0,sum=0;const first=new Map();for(const w of people)if(!first.has(w.mind.kind))first.set(w.mind.kind,w);
for(const w of people){
  const f=drawFigure(w.wears,true),g=drawFigure(w.wears,false),n=f.index.length/3;most=Math.max(most,n);sum+=n;far=Math.max(far,g.index.length/3);
  for(const b of [f,g]){assert(b.position.every(Number.isFinite)&&b.normal.every(Number.isFinite));assert(b.index.every(i=>i<b.position.length/3));}
}
// Whoever gets hurt with their hands full still fits in their place in the crowd's mesh.
for(let i=0;i<600;i++){const w=cast.make(i).wears,c=[0,1,2].reduce((s,l)=>s+drawFigure({...w,gear:[...w.gear??[],['lid'],['hurt',3,1],['patch',3]]},l).position.length/3,0);assert(c<=ROOM,`${c} corners, room for ${ROOM}`);}
assert(most<1800&&far<640,`triangles ${most} near, ${far} far`);
const acts=Object.keys(ACTS);
for(const w of first.values()){
  // Only the catcher and the 8+9 crouch (and the ambulance crew kneel). What people push, pull or lead along does not bend with them.
  const f=drawFigure(w.wears,true),corners=[];for(let i=0;i<f.position.length/3;i+=5)corners.push([f.position.slice(i*3,i*3+3),f.normal[i*4+3]]);
  for(const act of ['',...acts])if(!['crouch','tend','squat'].includes(act)||act==='squat'&&CREW.includes(w.mind.kind)||act!=='squat'&&w.mind.kind==='baseball')for(const t of [.1,.9,2.3]){
    const q=new Float32Array(SIZE);q[P.tall]=w.tall;if(t<1)walk(q,t*7,1.4,w.mind.gait);else idle(q,t,w.mind.gait);CARRY[w.mind.carry]?.(q);ACTS[act]?.(q,t,t/3);assert(q.every(Number.isFinite),act);
    for(const [p,joint] of corners){if(joint===JOINT.wet||joint===JOINT.loose||joint===JOINT.rigid)continue;const v=stand(place(p,joint,q),q,0,0,0,0);assert(v.every(Number.isFinite)&&Math.hypot(v[0],v[2])<1.75&&v[1]>-.32&&v[1]<3.1,`${w.mind.kind} ${act} ${v}`);}
  }
}
for(const k of kinds){const {does,idle:i,carry}=KINDS[k];for(const [a] of does)assert(ACTS[a]||CARRY[a],k+' '+a);assert(!i||ACTS[i],k);assert(!carry||CARRY[carry],k);}
for(const what of ['horn','near','fall','see'])for(const t of Object.keys(TEMPERS))assert(WORDS[what][t].length);
// ---- On the real street: a car goes up and down among them, hoots, hits, and it rains for a while.
const at=net.at([806,356]),{layout,world}=town([at],260),stage=makeCast({landmarks:layout.landmarks,chance:random(9)});
const life=buildTown(layout,{cast:stage,hits:makeKnocks,world,vehicles:24,people:100,reach:165,stream:true}),player={x:at.x,z:at.z,vx:0,vz:0,fx:0,fz:-1,yaw:0,width:1.86};
life.restart(player,1);const did={},ways={},says=new Set(),known=new Set();let inside=0,looks=0,close=0,chats=0,longest=0,cost=0;
for(let i=0;i<60*150;i++){
  // Now and then the car charges at somebody and brakes away at the last moment, or does not.
  if(i%600===0){const w=life.walkers.filter(w=>w.on&&!w.fall&&w.mode==='walk')[i/600*3%30|0];if(w){const a=w.yaw+1.2;player.aim=w;player.fx=Math.sin(a);player.fz=Math.cos(a);player.x=w.x-player.fx*16;player.z=w.z-player.fz*16;player.vx=player.fx*9;player.vz=player.fz*9;player.yaw=Math.atan2(-player.fx,-player.fz);}}
  if(i%600===170){player.vx=player.vz=0;}if(i%600===330)life.hoot(player);
  if(i===60*70)stage.rain=true;if(i===60*110)stage.rain=false;
  player.x+=player.vx/60;player.z+=player.vz/60;const t0=performance.now();life.step(1/60,player);cost+=performance.now()-t0;
  if(i%600<170&&player.vx){const me={x:player.x,z:player.z,yaw:player.yaw,vx:player.vx,vz:player.vz,spin:0,hw:.93,hl:1.9,mass:1200,height:0};life.impact(me);}
  for(const w of life.walkers){if(!w.on)continue;assert(Number.isFinite(w.x+w.z+w.yaw+w.mind.phase+w.mind.v),w.mind.kind);const m=w.mind;if(m.act){(did[m.temper.name]??=new Set()).add(m.act);longest=Math.max(longest,m.t);}if(m.chat?.on){assert(m.chat.mind.chat===w,"one-sided talk");if(!known.has(m)&&m.t<.1){known.add(m);chats++;}}if(!w.still&&!m.act&&w.mode==='walk'&&!w.fall&&m.v>.2)(ways[m.temper.name]??=[]).push(m.v);}
  if(i%30===0){const on=life.walkers.filter(w=>w.on&&w.mode==='walk');for(const w of on){looks++;if(world.near(w.x,w.z,.1).some(b=>{const s=Math.sin(b.yaw??0),c=Math.cos(b.yaw??0),dx=w.x-b.x,dz=w.z-b.z;return Math.abs(dx*c-dz*s)<b.w/2&&Math.abs(dx*s+dz*c)<b.d/2;}))inside++;if(on.some(o=>o!==w&&Math.hypot(o.x-w.x,o.z-w.z)<.35))close++;}}
  for(const s of stage.words)says.add(s.text);
}
const mean=l=>l.reduce((a,b)=>a+b,0)/l.length,pace=Object.fromEntries(Object.entries(ways).map(([k,l])=>[k,+mean(l).toFixed(2)]));
assert(inside<looks*.01&&close<looks*.06,`${inside} inside, ${close} close of ${looks}`);
console.log(`People · ${kinds.size} kinds · ${Math.round(sum/people.length)} triangles each, at most ${most}, far ${far} · walking m/s ${JSON.stringify(pace)} · ${chats} chats · ${says.size} different lines · ${(inside/looks*100).toFixed(1)}% in something solid, ${(close/looks*100).toFixed(1)}% in each other · ${(cost/9000).toFixed(2)} ms a step`);
for(const [k,s] of Object.entries(did))console.log(' ',k,[...s].join(' '));
assert(pace.hurried>pace.slow*1.35,'the hurried are no faster');assert.equal(Object.keys(did).length,8);assert(chats>4&&says.size>15&&longest<30);
assert(did.hot.has('fist')&&did.timid.has('cower')&&did.cheerful.has('hello')&&!did.timid.has('fist')&&!did.calm.has('cower'));
// ---- Someone of each temperament falls over and gets up again, each in their own way; the
// others look on.
player.vx=player.vz=0;const after={},onlookers=new Set();
for(const name of Object.keys(TEMPERS)){
  const w=life.walkers.filter(w=>w.on&&!w.fall&&w.mode==='walk'&&w.mind.temper.name===name).sort((a,b)=>Math.hypot(a.x-at.x,a.z-at.z)-Math.hypot(b.x-at.x,b.z-at.z))[0];if(!w)continue;player.x=w.x+9;player.z=w.z;knockDown(w,5,1,0,()=>.3);let up=0;const acts=[];
  for(let i=0;i<60*16;i++){life.step(1/60,player);if(!w.fall){up++;const a=w.mind.act;if(a&&up<240&&!acts.includes(a))acts.push(a);}else for(const o of life.walkers)if(o.on&&o!==w&&o.mind.seen===w.fall&&o.mind.act&&Math.hypot(o.x-w.x,o.z-w.z)<14)onlookers.add(o.mind.temper.name+':'+o.mind.act);if(!w.on)break;}
  assert(up>60&&acts.length&&w.mode!=='return',`${name} did not get going again: ${up} ${acts} ${w.mode}`);after[name]=acts[0];
}
console.log('after a fall',JSON.stringify(after),'· onlookers',[...onlookers].join(' '));
assert(Object.keys(after).length>=6&&new Set(Object.values(after)).size>=5&&onlookers.size>2);
console.log('People PASS');
