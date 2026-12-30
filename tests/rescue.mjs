// Knocked down hard, somebody stays down until the ambulance has been: it comes from out of
// sight by the streets, its crew roll a stretcher over, lift the person onto it and take them
// away. Several people, a blocked road, a rammed ambulance and a driver who leaves all end well.
import assert from 'node:assert/strict';
import {distance} from '../src/sanchong/courses.js';
import {makeCast} from '../src/street/cast.js';
import {knockDown,makeKnocks} from '../src/street/knock.js';
import {CALL,makeRescue} from '../src/street/rescue.js';
import {makeTraffic} from '../src/street/traffic.js';
import {buildTown} from '../src/street/town.js';
import {random} from '../src/sanchong/layout.js';

const DT=1/60;
// A made-up town: main streets with back lanes between them.
const roads=[];for(let i=-3;i<=3;i++)for(let j=-3;j<3;j++){const main=i%3===0,half=main?8:4,look=main?'main':'street';roads.push({a:{x:i*70,z:j*70},b:{x:i*70,z:(j+1)*70},half,look,name:'南'+i},{a:{x:j*70,z:i*70},b:{x:(j+1)*70,z:i*70},half,look,name:'東'+i});}
function make({vehicles=40,people=60,most=2,reach=165,seed=5}={}){
  const cast=makeCast({chance:random(seed)}),life=buildTown({roads},{seed:80+seed,cast,hits:makeKnocks,traffic:makeTraffic,rescue:o=>makeRescue({...o,most}),vehicles,people,buses:2,reach,stream:true}),player={x:4,z:30,vx:0,vz:0,fx:0,fz:-1,yaw:0,width:1.86};
  life.restart(player,1);for(let i=0;i<240;i++)life.step(DT,player);return {life,player,cast};
}
const near=(life,p,n=1,most=60)=>life.walkers.filter(w=>w.on&&!w.fall&&!w.nimble&&w.mode==='walk'&&distance(w,p)<most).sort((a,b)=>distance(a,p)-distance(b,p)).slice(0,n);
const hit=w=>knockDown(w,7,1,0,()=>.5);
// Runs until everybody asked for is up or away. Watches that nothing jumps about.
function run(life,player,seconds,each=()=>{}){
  const out={stages:new Set(),taken:0,called:0,time:0,near:1e9,crew:0};let old=null;
  for(let i=0;i<seconds*60;i++){
    each(i);for(const e of life.step(DT,player)){if(e.type==='taken')out.taken++;if(e.type==='ambulance'){out.called++;out.near=Math.min(out.near,distance(e,player));}}
    const u=life.help.units;for(const q of u)out.stages.add(q.stage);out.crew=Math.max(out.crew,life.riders.filter(c=>c.crew).length);
    const now=new Map(u.flatMap(q=>q.bed?[q.bed,...q.crew]:[]).map(o=>[o,{x:o.x,z:o.z}]));
    if(old)for(const [o,p] of now){const q=old.get(o);assert(Number.isFinite(p.x+p.z+o.yaw));if(q&&distance(p,q)>.24)throw new Error('jumped '+distance(p,q).toFixed(2)+' m, '+[...out.stages]);}old=now;
    for(const w of life.walkers)if(w.on)assert(Number.isFinite(w.x+w.z+w.yaw));out.time=i/60;if(!life.help.units.length&&i>300&&!life.walkers.some(w=>w.on&&w.fall?.hurt))break;
  }
  return out;
}
const clear=life=>assert(!life.help.units.length&&!life.help.props.length&&!life.riders.some(c=>c.crew)&&!life.cars.some(v=>v.call),'something is left behind');
{// One person, again and again in different towns.
  const times=[];let got=0,n=0;
  for(let seed=1;seed<=14;seed++){
    const {life,player}=make({seed}),[w]=near(life,player,1);if(!w)continue;hit(w);n++;const r=run(life,player,110);
    assert(r.called>=1&&r.near>50,'came out of thin air '+r.near);if(r.taken===1){got++;times.push(r.time);for(const s of ['call','drive','go','treat','lift','home','in'])assert(r.stages.has(s),s);assert.equal(r.crew,2);}
    clear(life);for(let i=0;i<600;i++)life.step(DT,player);assert(!life.walkers.some(o=>o.on&&o.fall?.hurt));
  }
  console.log(`${got} of ${n} people fetched, after ${times.map(t=>Math.round(t)).sort((a,b)=>a-b).join(" ")} s from fall to gone`);assert(got>=n-1&&n>10);
}
{// Someone who only sat down gets up alone; without an ambulance at hand so does everybody.
  const {life,player}=make(),[a]=near(life,player);knockDown(a,2,1,0,()=>.5);const r=run(life,player,8);assert(r.called===0&&!a.fall);
  const e=make({vehicles:0}),[b]=near(e.life,e.player);hit(b);for(let i=0;i<720;i++)e.life.step(DT,e.player);assert(!b.fall,'waits for nobody');
}
{// Five at once: more than one trip or more than one ambulance, and in the end all are away.
  for(const most of [1,2]){const {life,player}=make({most,people:120}),list=near(life,player,5,70);assert.equal(list.length,5);list.forEach(hit);const r=run(life,player,200);for(let i=0;i<600;i++)life.step(DT,player);assert(r.taken+list.filter(w=>!w.fall).length>=5&&r.taken>=most+1,JSON.stringify([most,r.taken]));assert(r.crew<=most*2);clear(life);console.log(`five down, ${most} at a time: ${r.taken} fetched in ${r.time.toFixed(0)} s`);}
}
{// Rammed on the way and at the scene; and the player in the middle of the road.
  const {life,player}=make({seed:3}),[w]=near(life,player);hit(w);let rams=0;
  const r=run(life,player,200,()=>{const u=life.help.units[0];if(!u?.v||u.v.knock||rams>2)return;if(u.stage==='drive'&&rams===0&&u.t>2||u.stage==='go'&&rams===1||u.stage==='home'&&rams===2){rams++;const v=u.v,me={x:v.x-v.fz*2.2,z:v.z+v.fx*2.2,px:v.x-v.fz*2.2,pz:v.z+v.fx*2.2,yaw:Math.atan2(-v.fz,v.fx),vx:v.fz*9,vz:-v.fx*9,spin:0,hw:.93,hl:1.9,mass:1200};life.impact(me);}});
  assert(rams>=1);assert(!w.fall?.hurt,'still waiting');clear(life);console.log(`rammed ${rams} times: ${r.taken?'fetched all the same':'got up alone'} after ${r.time.toFixed(0)} s`);
}
{// The driver leaves: the street behind forgets, and nothing is left over.
  const {life,player}=make({seed:4}),[w]=near(life,player);hit(w);for(let i=0;i<60*8;i++)life.step(DT,player);
  for(let i=0;i<60*40;i++){player.z-=12*DT;player.vz=-12;life.step(DT,player);if(player.z<-190)player.z=200;}player.vz=0;run(life,player,120);clear(life);
  life.restart(player,1);clear(life);
}
{// Nobody gets through: the one who fell does not lie there for ever.
  const {life,player}=make({seed:6}),[w]=near(life,player);hit(w);let max=0;
  for(let i=0;i<60*130;i++){for(const u of life.help.units)if(u.v&&u.stage==='drive')u.v.stun=1;life.step(DT,player);if(w.fall?.hurt)max=i/60;}
  assert(max<=CALL.wait+3,'lay there for '+max);clear(life);
}
if(process.argv[2]!=='quick'){// The real streets, with their walls, posts and signals. 'quick' leaves this part out.
  const {town,net}=await import('./lib/city.mjs'),times=[];let n=0,got=0;
  for(const [i,q] of [[806,356],[640,250],[560,420],[930,300]].entries()){
    const at=net.at(q),{layout,world}=town([at],260),cast=makeCast({landmarks:layout.landmarks,chance:random(i+1)}),life=buildTown(layout,{cast,hits:makeKnocks,traffic:makeTraffic,rescue:o=>makeRescue({...o,most:1}),world,vehicles:28,people:52,buses:2,reach:125,stream:true}),player={...at,vx:0,vz:0,fx:0,fz:-1,yaw:0,width:.72};
    for(let k=0;k<3;k++){
      life.restart(player,1);for(let j=0;j<200+k*160;j++)life.step(DT,player);const [w]=near(life,player,1,60);if(!w)continue;n++;hit(w);let slow=0;const r=run(life,player,140);if(r.taken){got++;times.push(Math.round(r.time));}clear(life);
      const t0=performance.now();for(let j=0;j<120;j++)life.step(DT,player);slow=(performance.now()-t0)/120;assert(slow<12);
    }
  }
  console.log(`real streets, as on a phone: ${got} of ${n} fetched, after ${times.sort((a,b)=>a-b).join(' ')} s`);assert(n>=6&&got>=n*.7,'the ambulance does not get through');
}
console.log('Rescue PASS');
