// What goes on in the parks, without a browser: children swing and slide, people sit, stretch,
// dance and play, and on the ball field a real game is played. On the real map.
import assert from 'node:assert/strict';
import {makeCast,KINDS} from '../src/street/cast.js';
import {makeKnocks} from '../src/street/knock.js';
import {makePlay} from '../src/street/play.js';
import {makeTraffic} from '../src/street/traffic.js';
import {ACTS} from '../src/street/poses.js';
import {buildTown} from '../src/street/town.js';
import {random} from '../src/sanchong/layout.js';
import {town,net} from './lib/city.mjs';

const DT=1/60,at=net.at([806,356]),{layout,world}=town([at],200);
function make({most=84,small=false,people=0,vehicles=0,reach=165}={}){
  const stage=makeCast({landmarks:layout.landmarks,chance:random(9)});
  return {stage,life:buildTown(layout,{cast:stage,hits:makeKnocks,traffic:vehicles?makeTraffic:null,world,vehicles,people,reach,stream:true,play:o=>makePlay({...o,most,small})})};
}
const beside=(p,d=30)=>({x:p.x+d,z:p.z+3,vx:0,vz:0,fx:0,fz:-1,yaw:0,width:1.86});
const sort=s=>s.what?s.kind+':'+s.what:s.kind;

// ---- Every sort of scene: everybody in place, nobody jumps about, every movement is known.
const {stage,life}=make(),of=new Map();for(const s of life.games.spots){const k=sort(s);if(!of.has(k))of.set(k,s);}
for(const k of ['swing','slide','bench','shelter','gym','ring','track','hoops','plaza:dance','ball'])assert(of.has(k),'nowhere for '+k);
let scenes=0;
function watch(k,seconds,each=()=>{}){
  const spot=of.get(k),p=beside(spot);life.restart(p,1);life.step(DT,p);const s=life.games.live.get(spot);assert(s&&s.cast.length,k+' does not start');
  const old=new Map(),acts=new Set();
  for(let i=0;i<seconds*60;i++){
    life.step(DT,p);each(s,i);
    for(const w of s.cast){
      assert(Number.isFinite(w.x+w.z+w.y+w.yaw),k);const o=old.get(w);if(o&&!w.tilt)assert(Math.hypot(w.x-o.x,w.z-o.z)<.3,`${k}: ${w.mind.kind} jumps ${Math.hypot(w.x-o.x,w.z-o.z).toFixed(2)} m`);old.set(w,{x:w.x,z:w.z});
      if(w.moves){assert(ACTS[w.moves.name],k+' '+w.moves.name);acts.add(w.moves.name);}
    }
    for(const o of s.props)assert(Number.isFinite(o.x+o.y+o.z+o.tilt),k);
  }
  assert(s.cast.every(w=>w.here&&w.play===s),k+': somebody has wandered off');scenes++;return {s,acts};
}
for(const k of of.keys())if(k!=='ball')watch(k,20);
{const {s,acts}=watch('swing',12),kid=s.cast.find(w=>KINDS[w.mind.kind].kid);let low=9,high=-9;assert(acts.has('swing')&&kid);const p=beside(s.spot);for(let i=0;i<600;i++){life.step(DT,p);low=Math.min(low,kid.tilt);high=Math.max(high,kid.tilt);}assert(low<-.25&&high>.25,`swings from ${low} to ${high}`);}

// ---- Baseball: pitches, hits, runners and outs, and nine players in the field.
const states=new Set(),says=new Set();let outs=0,runs=0,ran=0,far=0,last=0;
const {s:ball}=watch('ball',150,s=>{const g=s.game;states.add(g.state);if(g.outs>last)outs+=g.outs-last;last=g.outs;runs=Math.max(runs,g.runs);ran=Math.max(ran,g.runners.length);assert(g.outs<=3&&g.strikes<=3&&g.balls<=4&&g.ball.every(Number.isFinite)&&g.ball[2]>-.05,JSON.stringify(g));far=Math.max(far,Math.hypot(g.ball[0],g.ball[1]));for(const w of stage.words)says.add(w.text);});
for(const q of ['windup','pitch','live','after'])assert(states.has(q),'baseball without '+q);
assert(ball.cast.filter(w=>w.mind.kind==='baseball').length>=16&&outs>=3&&ran>=1&&far>20&&far<90,JSON.stringify({outs,runs,ran,far}));

// ---- Rain sends everybody home but those under a roof; the dark, the children.
{const p=beside(of.get('swing'));life.restart(p,1);life.step(DT,p);stage.rain=true;for(let i=0;i<90;i++)life.step(DT,p);assert([...life.games.live.keys()].every(q=>q.kind==='shelter'));stage.rain=false;
  for(let i=0;i<300;i++)life.step(DT,p);assert(life.games.live.has(of.get('swing')));life.games.dark=true;for(let i=0;i<300;i++)life.step(DT,p);for(const [q,s] of life.games.live)if(['swing','slide'].includes(q.kind))assert.equal(s.cast.length,0,'children on the '+q.kind+' at night');life.games.dark=false;}

// ---- A car comes across the park: people get out of its way, and no child is ever knocked down.
{const spot=of.get('swing'),p=beside(spot,22);life.restart(p,1);life.step(DT,p);const s=life.games.live.get(spot);let shy=0;
  for(let round=0;round<4;round++){Object.assign(p,{x:spot.x+22,z:spot.z,vx:-11,fx:-1,fz:0,yaw:Math.PI/2});for(let i=0;i<240;i++){p.x+=p.vx*DT;life.step(DT,p);life.impact({x:p.x,z:p.z,yaw:p.yaw,vx:p.vx,vz:0,spin:0,hw:.93,hl:1.9,mass:1200,height:0});for(const w of s.cast){shy+=w.shy>0;if(KINDS[w.mind.kind].kid)assert(!w.fall,'a child fell');}}}
  assert(shy>30);p.vx=0;p.x=spot.x+30;for(let i=0;i<60*20;i++)life.step(DT,p);assert(s.cast.every(w=>w.here),'they do not come back');}

// ---- On a phone there are fewer at once, but driving about one meets every kind of people.
{const phone=make({most:28,small:true,people:52,reach:120}),p={x:at.x,z:at.z,vx:0,vz:0,fx:0,fz:-1,yaw:0,width:1.86};phone.life.restart(p,1);const seen=new Set();let most=0;
  for(let i=0;i<60*170&&seen.size<Object.keys(KINDS).length;i++){p.x=at.x+Math.sin(i/2600*Math.PI*2)*150;p.z=at.z-Math.cos(i/2600*Math.PI*2)*150;phone.life.step(DT,p);if(i%20===0){let n=0;for(const w of phone.life.walkers)if(w.on){seen.add(w.mind.kind);n+=Boolean(w.play);}most=Math.max(most,n);}}
  const missing=Object.keys(KINDS).filter(k=>!seen.has(k));assert(!missing.length,'never seen: '+missing);assert(most<=34,most+' people in the parks');}
console.log(`Play PASS · ${life.games.spots.length} places, ${scenes} scenes watched · baseball in 150 s: ${outs} outs, up to ${ran} on base, ${says.size} different calls`);
