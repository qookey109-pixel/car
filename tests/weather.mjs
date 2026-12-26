// The weathers as rules: each one really different, a wet road that stays drivable, wind
// within reason, and lightning that can never flicker.
import assert from 'node:assert/strict';
import {GAP,TURNS,WEATHER,gustAt,makeStorm,weatherAt,weatherOf,wetDrive} from '../src/city/weather.js';
import {DRIVE_DEFAULTS,driveState,driveStep} from '../src/vehicle/VectorDrive.js';

const all=Object.entries(WEATHER),dt=1/60;
assert(all.length>=7);for(const id of ['豪雨','雷雨','颱風','起霧'])assert(WEATHER[id]);
assert.equal(new Set(all.map(([,w])=>w.name)).size,all.length);assert.equal(new Set(all.map(([,w])=>JSON.stringify([w.grey,w.tone,w.drops,w.sight,w.cap,w.wind]))).size,all.length);
for(const [id,w] of all){
  assert(w.icon&&w.note,id);assert(w.drops[1]<=1200&&w.drops[1]<=w.drops[0]&&w.drops[0]<=2400,id+' has too many drops');
  assert(w.cap>=110&&w.sight>=.6,id+' hides the road ahead');for(const k of ['grey','dim','sun','lamps','wet','veil','storm','slick','crowd'])assert(w[k]>=0&&w[k]<=1,id+k);
}
assert.equal(weatherOf('雨'),'雨');assert.equal(weatherOf('constructor'),'');assert.equal(weatherOf(null),'');
// The clock: fair at the start, thunder on the first afternoon, no typhoon by surprise.
assert.equal(weatherAt(550),'晴');assert.equal(weatherAt(13*60),'雷雨');
const seen=new Set();for(let day=0;day<30;day++)for(let m=0;m<1440;m+=180)seen.add(weatherAt(m,day*2));
assert(seen.has('豪雨')&&seen.has('起霧')&&!seen.has('颱風'));for(const id of seen)assert(WEATHER[id].slick<.3&&id!=='起霧'||TURNS[id],id+' comes without a word');

// Stopping from 60 km/h and the slide in a bend, dry to wettest.
const stop=p=>{let s={...driveState(),vz:-60/3.6},d=0;for(let i=0;i<600&&Math.hypot(s.vx,s.vz)>.1;i++){s=driveStep(s,{brakeOnly:true},p,dt);d+=Math.hypot(s.vx,s.vz)*dt;}return d;};
const bend=p=>{let s={...driveState(),vz:-16},top=0;for(let i=0;i<60;i++){s=driveStep(s,{throttle:.4,steer:1},p,dt);top=Math.max(top,s.slip);}return top;};
const dry={...DRIVE_DEFAULTS},on=id=>wetDrive(dry,WEATHER[id]),out=Object.fromEntries(all.map(([id])=>[id,{stop:+stop(on(id)).toFixed(1),slip:+bend(on(id)).toFixed(1)}]));
assert.deepEqual(on('晴'),dry);assert(out.晴.stop<out.雨.stop&&out.雨.stop<out.雷雨.stop&&out.雷雨.stop<out.豪雨.stop&&out.豪雨.stop<out.晴.stop*1.5,JSON.stringify(out));
assert(out.晴.slip<out.雨.slip&&out.雨.slip<out.豪雨.slip&&out.豪雨.slip<out.晴.slip*2.6,JSON.stringify(out));
for(const [id] of all){const p=on(id);assert.equal(p.maxSpeed,dry.maxSpeed);assert(p.lateralFriction<.95&&p.driftFriction<.985,id);}

// Wind stays between calm and full, and never turns suddenly.
for(let t=0,last=gustAt(0);t<900;t+=.1){const g=gustAt(t);assert(g.k>=0&&g.k<=1&&Math.abs(Math.hypot(g.x,g.z)-1)<1e-9);assert(Math.abs(g.k-last.k)<.08&&g.x*last.x+g.z*last.z>.99);last=g;}

// An hour of storm: strokes far apart, each one single swell, thunder after every one.
{
  let n=7;const storm=makeStorm(()=>(n=(n*16807)%2147483647)/2147483647);let strokes=0,rolls=0,rises=0,since=1e9,up=false,was=0,lastRise=-1e9;
  for(let t=0;t<3600;t+=dt){
    const e=storm.update(dt,true);if(e.bolt){strokes++;assert(since>=GAP-.02,'strokes too close');since=0;}else since+=dt;if(e.thunder!==undefined){rolls++;assert(e.thunder>=0&&e.thunder<=1);}
    const g=storm.glow;assert(g>=0&&g<=1);if(g>was+1e-9&&!up){up=true;rises++;assert(t-lastRise>=GAP-.02,'flicker');lastRise=t;}else if(g<was)up=false;was=g;
  }
  assert(strokes>250&&strokes<500&&rises===strokes&&Math.abs(rolls-strokes)<2,JSON.stringify({strokes,rolls,rises}));
  storm.strike();storm.update(dt,false);assert.equal(storm.glow,0);assert.equal(storm.update(9,false).thunder,undefined,'thunder after the storm has gone');
  const calm=makeStorm();for(let i=0;i<6000;i++)assert(!calm.update(dt,false).bolt);
}
console.log('Weather PASS · '+Object.entries(out).map(([id,v])=>`${id} 煞停 ${v.stop} m 側滑 ${v.slip}`).join(' · '));
