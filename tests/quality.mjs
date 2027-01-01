// 低, 中, 高 and 自動: the first guess from what a browser tells, and how the level follows the
// measured smoothness without going back and forth. Then the rounder shapes of 中 and 高.
import assert from 'node:assert/strict';
import {CHOICES,LEVELS,NAMES,guess,makePace,quality,specOf} from '../src/city/quality.js';
import {round} from '../src/city/refine.js';
import {VEHICLES} from '../src/street/vehicles.js';
import {asBody} from '../src/street/agents.js';

assert.deepEqual(CHOICES.map(c=>NAMES[c]),['自動','低','中','高']);
for(const [want,o] of [
  ['low',{gpu:'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)',cores:8,memory:8}],
  ['high',{gpu:'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)',cores:12,memory:8}],
  ['high',{gpu:'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)',cores:8,memory:8}],
  ['mid',{gpu:'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)',cores:8,memory:8}],
  ['mid',{gpu:'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)',cores:8,memory:8}],
  ['low',{gpu:'ANGLE (Intel, Intel(R) HD Graphics 4000 Direct3D11)',cores:4,memory:8}],
  ['low',{gpu:'ANGLE (Intel, Intel(R) HD Graphics Direct3D11)',cores:4,memory:8}],
  ['low',{gpu:'ANGLE (NVIDIA GeForce RTX 3060)',cores:2,memory:8}],
  ['mid',{gpu:'',cores:8}],
  ['mid',{touch:true,gpu:'Apple GPU',cores:6}],['mid',{touch:true,gpu:'',cores:6}],
  ['high',{touch:true,gpu:'Adreno (TM) 740',cores:8,memory:8}],['mid',{touch:true,gpu:'Adreno (TM) 650',cores:8,memory:8}],['low',{touch:true,gpu:'Adreno (TM) 610',cores:8,memory:4}],
  ['high',{touch:true,gpu:'Mali-G715-Immortalis MC11',cores:8,memory:8}],['mid',{touch:true,gpu:'Mali-G77 MC9',cores:8,memory:8}],['low',{touch:true,gpu:'Mali-G52 MC2',cores:8,memory:4}],
  ['low',{touch:true,gpu:'PowerVR Rogue GE8320',cores:8,memory:4}],['low',{touch:true,gpu:'Adreno (TM) 740',cores:8,memory:2}]
])assert.equal(guess(o),want,JSON.stringify(o));
// Each level may draw more than the one below it, and is allowed to on a computer before a phone.
for(const touch of [true,false]){const [a,b,c]=['low','mid','high'].map(l=>specOf(l,touch));assert(a.calls<b.calls&&b.calls<c.calls&&a.triangles<b.triangles&&b.triangles<c.triangles&&a.ratio<=b.ratio&&b.ratio<=c.ratio);}
assert.deepEqual([LEVELS.low[0].calls,LEVELS.low[0].triangles,LEVELS.low[0].ratio,LEVELS.low[0].floor],[95,130000,1.35,.6],'低 on a phone stays what it was');

// seconds of play at a frame time that may depend on what is drawn.
const play=(pace,seconds,cost)=>{const told=[];for(let t=0,i=0;t<seconds;i++){const dt=typeof cost==='function'?cost(pace,i):cost;t+=dt;const e=pace.frame(dt);if(e)told.push({at:Math.round(t),...e});}return told;};
// A machine that crawls gets the coarsest picture within seconds; one stall is no crawl.
{const p=makePace({level:'low'}),told=play(p,8,.2);assert(told.length===1&&told[0].at<=4&&Math.abs(p.scale*specOf('low',false).ratio-specOf('low',false).floor)<1e-9,JSON.stringify(told));
 const o=makePace({level:'low',dots:1});play(o,8,.2);assert(Math.abs(o.scale-.6)<1e-9,'never coarser than the floor on a plain screen');
 const q=makePace({level:'mid'});assert.equal(play(q,5,.2)[0]?.level,'low');const r=makePace({level:'mid'});play(r,12,(_,i)=>i>200&&i<208?.25:1/60);assert(r.level==='mid'&&r.scale>=.85);}
const levels=list=>list.filter(e=>e.level).map(e=>e.level);
// Smooth all along: nothing changes on the road, and a step up is offered for later.
{const p=makePace({level:'mid'});assert.deepEqual(play(p,30,1/60),[]);assert.equal(p.ready,false);play(p,20,1/60);assert(p.ready&&p.next==='high');p.use('high');assert.deepEqual(play(p,60,1/60),[]);assert.equal(p.ready,false);}
// Too heavy: first a coarser picture, then one level down, and there it stays; the heavy level is not offered again.
{
  const cost=(p,i)=>({low:.008,mid:.014,high:.055}[p.level])*(.5+.5*p.scale**2)*(1+.25*Math.sin(i*1.7))+.002,p=makePace({level:'high'}),told=play(p,240,cost);
  assert.deepEqual(levels(told),['mid'],JSON.stringify(told));assert.equal(p.level,'mid');assert.equal(p.scale,1);assert(!p.ready&&p.tooHeavy==='high');assert(told.find(e=>e.level).at<20,'and soon');
  const again=makePace({level:'mid',tooHeavy:'high'});play(again,120,1/60);assert.equal(again.ready,false,'remembered from the last visit');
}
// A very slow machine ends at 低 with a coarse picture, never below the floor.
{const p=makePace({level:'mid',touch:true}),told=play(p,200,(p,i)=>.06*(1+.3*Math.sin(i)));assert.deepEqual(levels(told),['low']);assert(Math.abs(p.scale*1.35-.6)<.01);}
// The player's own choice is kept, however slow it is; only the picture gets coarser.
{const p=makePace({level:'high',auto:false}),told=play(p,200,(p,i)=>.07*(1+.3*Math.sin(i)));assert.deepEqual(levels(told),[]);assert.equal(p.level,'high');assert(p.scale<1);}
// A phone that holds every page at thirty frames: one try, then everything is put back and left alone.
{const p=makePace({level:'mid',touch:true}),told=play(p,300,1/30);assert.deepEqual(levels(told),[]);assert(told.length===2&&p.scale===1&&p.locked,JSON.stringify(told));}
// One long hitch, or streets still being built after a jump, is not a slow machine.
{const p=makePace({level:'high'});assert.deepEqual(play(p,60,(p,i)=>i%200===0?.25:1/60),[]);p.pause(3);assert.deepEqual(play(p,2.5,.1),[]);}
// Whoever draws is told once per change.
{const seen=[],off=quality.on(l=>seen.push(l));quality.set('high');quality.set('high');quality.set('low');off();quality.set('mid');quality.set('low');assert.deepEqual(seen,['high','low']);}

// ---- Rounder shapes: the same thing in the same place, no holes, sharp edges still sharp.
const box=P=>{const b=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(let i=0;i<P.length;i++){const k=i%3;b[k]=Math.min(b[k],P[i]);b[k+3]=Math.max(b[k+3],P[i]);}return b;};
const cube=(()=>{const P=[],q=(a,b,c,d)=>P.push(...a,...b,...c,...a,...c,...d),v=(x,y,z)=>[x,y,z];q(v(0,0,1),v(1,0,1),v(1,1,1),v(0,1,1));q(v(1,0,0),v(0,0,0),v(0,1,0),v(1,1,0));q(v(1,0,1),v(1,0,0),v(1,1,0),v(1,1,1));q(v(0,0,0),v(0,0,1),v(0,1,1),v(0,1,0));q(v(0,1,1),v(1,1,1),v(1,1,0),v(0,1,0));q(v(0,0,0),v(1,0,0),v(1,0,1),v(0,0,1));return P;})();
{const r=round({position:cube},{cut:3});assert.equal(r.position.length,cube.length,'flat faces are left alone');assert.deepEqual(box(r.position),[0,0,0,1,1,1]);}
{
  // A coarse ball becomes a better one.
  const P=[],n=8,at=(i,j)=>{const a=i/n*Math.PI*2,u=(j/4-.5)*Math.PI;return [Math.cos(a)*Math.cos(u),Math.sin(u),-Math.sin(a)*Math.cos(u)];};for(let i=0;i<n;i++)for(let j=0;j<4;j++){if(j)P.push(...at(i,j),...at(i+1,j),...at(i+1,j+1));if(j<3)P.push(...at(i,j),...at(i+1,j+1),...at(i,j+1));}
  const miss=P=>{let worst=0;for(let t=0;t<P.length;t+=9){const m=[0,1,2].map(k=>(P[t+k]+P[t+3+k]+P[t+6+k])/3);worst=Math.max(worst,1-Math.hypot(...m));}return worst;},r=round({position:P},{crease:.3,cut:3});assert(miss(r.position)<miss(P)*.45,miss(P)+' '+miss(r.position));
}
let most=[0,0];
for(const [name,make] of Object.entries(VEHICLES)){
  const b=make(),n=b.normal,normal=new Float32Array(n.length/4*3);for(let i=0;i<n.length/4;i++)for(let k=0;k<3;k++)normal[i*3+k]=n[i*4+k];
  [2,3].forEach((cut,j)=>{const r=round({position:b.position,normal,extra:[{array:b.color,size:4,whole:true}]},{keep:true,cut}),x=box(b.position),y=box(r.position);
    assert(x.every((v,i)=>Math.abs(v-y[i])<.09),name+' keeps its size '+x+' '+y);assert(r.position.every(Number.isFinite));
    const kinds=c=>[...new Set(c.filter((_,i)=>i%4===3))].sort().join();assert.equal(kinds(r.extra[0]),kinds(b.color),name+' keeps its parts');
    const m=new Float32Array(r.normal.length/3*4);for(let i=0;i<r.normal.length/3;i++)for(let k=0;k<3;k++)m[i*4+k]=r.normal[i*3+k]*127;const body=asBody(b,.013,{position:r.position,normal:m,color:r.extra[0]});most[j]=Math.max(most[j],body.position.length/3);assert.deepEqual(body.lists[1].length,asBody(b).lists[1].length,'far ones cost what they did');});
}
assert(most[0]<=3600&&most[1]<=5200,'room in agents.js '+most);
// Finer houses: the same house with more on it, no wider, no higher but for what stands on the roof,
// nothing out over the road, every number sound; taken off again nothing of it is left.
{const {arcadeHouse,laneHouse,useHouse}=await import('../src/city/houses.js'),{fineHouses}=await import('../src/city/fineHouses.js'),{Buffer}=await import('../src/sanchong/meshKit.js');
 const draw=(make,b,i)=>{
  const set=()=>{const m={};for(const k of ['solid','rooms','signs','lit','glow','names']){m[k]=new Buffer(k==='signs'||k==='names');m[k].fine=true;}m.plate=()=>{};return m;},main=set(),detail=set();make(main,detail,b,i);
  const p=[...main.solid.position,...detail.solid.position],n=[...main.solid.normal,...detail.solid.normal];assert(p.every(Number.isFinite)&&n.every(v=>Math.abs(v)<=127.5));
  return {tri:p.length/9,r:[0,1,2].map(k=>{let a=1e9,c=-1e9;for(let j=k;j<p.length;j+=3){a=Math.min(a,p[j]);c=Math.max(c,p[j]);}return [a,c];})};
 };
 let most=[0,0,0];for(let i=0;i<24;i++)for(const make of [arcadeHouse,laneHouse]){
  const b={id:i,x:0,z:0,yaw:0,w:4.6+i%4*1.3,d:11,floors:2+i%5,wall:0xa08070,surf:0,sign:i%3-1,sign2:-1,blade:-1,blade2:-1,up:-1,awning:i%3-1,curb:0,scooters:0,balcony:i%2,grille:i%3===0,shed:i%4===0,tank:i%2===0,flank:i%5===0?1:0,lane:make===laneHouse,look:'arcade'};
  useHouse(null);const plain=draw(make,b,i);
  for(const full of [1,2]){useHouse(fineHouses(full));const f=draw(make,b,i);assert(f.tri>plain.tri);most[full]=Math.max(most[full],f.tri-plain.tri);
   assert(f.r[0][0]>plain.r[0][0]-.35&&f.r[0][1]<plain.r[0][1]+.35&&f.r[2][1]<plain.r[2][1]+.25&&f.r[1][1]<plain.r[1][1]+2.6,JSON.stringify([i,full,plain.r,f.r]));}
  useHouse(null);assert.equal(draw(make,b,i).tri,plain.tri);}
 console.log('finer houses: at most '+most.slice(1).join(' and ')+' triangles more each');assert(most[1]<2400&&most[2]<6500);}
console.log('Quality PASS · levels '+['low','mid','high'].map(l=>LEVELS[l].map(s=>s.calls+'/'+s.triangles/1000+'k').join(' ')).join(' | ')+' · finest vehicles '+most.join(' / ')+' corners');
