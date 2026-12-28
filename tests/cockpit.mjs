// The seat's own numbers: wipers, how rain gathers on the glass and stops under a bridge,
// the field of view on every screen, and cabins that fit in front of the eye.
import assert from 'node:assert/strict';
import {WEATHER} from '../src/city/weather.js';
import {WIPE,fieldFor,makeWet,wiperAt,wiperPace} from '../src/city/cockpit.js';
import {CABINS,equip,forearm,hand} from '../src/city/cabins.js';
import {RIDES} from '../src/city/rides.js';
import {CAR_FIT} from '../src/sanchong/streetCar.js';

// A stroke starts and ends at rest, reaches the far end once and never jumps.
for(const id of ['雨','豪雨','雷雨','颱風']){
  const p=wiperPace(WEATHER[id]);assert(p.every>=p.stroke,id);assert.equal(wiperAt(0,p.stroke),0);assert(Math.abs(wiperAt(p.stroke/2,p.stroke)-1)<1e-9&&wiperAt(p.stroke,p.stroke)<1e-9&&wiperAt(p.stroke+1,p.stroke)===0);
  let last=0;for(let t=0;t<p.every;t+=1/60){const k=wiperAt(t,p.stroke);assert(Math.abs(k-last)<.08);last=k;}
}
assert(wiperPace(WEATHER.豪雨).every<wiperPace(WEATHER.雷雨).every&&wiperPace(WEATHER.雷雨).every<wiperPace(WEATHER.雨).every,'heavier rain, faster wipers');
const run=(wet,seconds,w,covered=0)=>{const was=wet.strokes;for(let i=0;i<seconds*60;i++)wet.update(1/60,w,covered);return wet.strokes-was;};
{
  const wet=makeWet();assert.equal(run(wet,20,WEATHER.晴),0);assert.equal(wet.wet,0,'dry glass on a fair day');
  assert(run(wet,20,WEATHER.豪雨)>=20&&wet.wet>.99&&wet.dry===0&&wet.open>19);
  // A slow device in the same rain loses no strokes.
  const slow=makeWet();for(let i=0;i<80;i++)slow.update(.25,WEATHER.豪雨);assert(slow.strokes>=23,'strokes at four frames a second '+slow.strokes);
  // Under a bridge: no new rain, one last wipe or two, then the blades rest; out again they go on.
  const under=run(wet,12,WEATHER.豪雨,1);assert(under>=2&&under<=5,'strokes under a bridge '+under);assert(wet.dry>11&&wet.falling<.01&&!wet.running&&wiperAt(wet.clock,wet.pace.stroke)===0);
  assert(run(wet,5,WEATHER.豪雨)>=5&&wet.dry===0&&wet.open<5.1);
  run(wet,30,WEATHER.多雲);assert(wet.wet===0&&!wet.running,'the glass dries after the rain');
}
assert.equal(fieldFor(60,16/9),60);assert(fieldFor(60,390/844)>80&&fieldFor(60,390/844)<=88);assert(WIPE.arc<Math.PI);
// Cabins: painted with a stand-in canvas, everything ahead or beside, nothing in the eye.
const pen=new Proxy({},{get:(_,k)=>k==='canvas'?null:()=>{},set:()=>true});globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>pen})};
equip(CAR_FIT);let most=0;
for(const [id,make] of Object.entries(CABINS)){
  assert(RIDES[id]);const c=make();let n=0;
  for(const kit of [c.body,c.column.kit])for(const g of kit.list){n+=g.attributes.position.count/3;const p=g.attributes.position;for(let i=0;i<p.count;i++){const at=kit===c.column.kit&&c.column.centre?[0,0,-1]:[p.getX(i),p.getY(i),p.getZ(i)];assert(at.every(Number.isFinite)&&Math.hypot(...at)>.13,id+' touches the eye '+at);}}
  n+=2*(hand(1,0).list.reduce((s,g)=>s+g.attributes.position.count/3,0)+forearm().list.reduce((s,g)=>s+g.attributes.position.count/3,0));most=Math.max(most,n);assert(n<14000,id+' '+n);
  assert.equal(c.hands.length,2);assert(c.mirrors.length>=2&&c.mirrors.every(m=>m.view[0]>=0&&m.view[1]<=1&&m.view[0]<m.view[1]));
  // The left mirror shows the left side of the road behind: the right part of a picture taken backwards.
  const [l,r]=c.mirrors.slice(-2);assert(l.at[0]<r.at[0]&&l.view[0]>r.view[0]);assert(c.panel.needles.some(q=>q.read==='kmh'));
  assert(c.eye[1]>1&&c.eye[1]<1.8&&Math.abs(c.eye[0])<RIDES[id].half[0]&&Math.abs(c.eye[2])<RIDES[id].half[2],id+' eye outside its box');if(id==='car'||id==='van')assert(c.eye[0]<0,'the driver sits on the left');
}
console.log(`Cockpit PASS · ${Object.keys(CABINS).length} seats, up to ${Math.round(most)} triangles`);
