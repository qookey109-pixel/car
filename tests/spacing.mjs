// Nobody goes through anybody: on the busiest corners of the real map people wait side by side,
// walk round one another and round whatever drives, and vehicles stay out of one another.
import assert from 'node:assert/strict';
import {makeCast} from '../src/street/cast.js';
import {makeKnocks,reach,touch} from '../src/street/knock.js';
import {makeTraffic} from '../src/street/traffic.js';
import {buildTown} from '../src/street/town.js';
import {random} from '../src/sanchong/layout.js';
import {town,net} from './lib/city.mjs';

const only=process.env.SPOT?.split(',').map(Number),SECONDS=Number(process.env.SECONDS??70);
const SPOTS=[[931,815],[312,534],[-676,-548],[1893,648]].map(([x,z])=>({x,z}));
const sum={people:0,waiting:0,cars:0,going:0,crowd:0,stacked:0,bump:0,run:0,stuck:0},worst=new Map();
for(const [n,at] of SPOTS.entries()){
  if(only&&!only.includes(n))continue;
  const {layout,world}=town([at],230),cast=makeCast({landmarks:layout.landmarks,chance:random(9)}),life=buildTown(layout,{cast,traffic:makeTraffic,hits:makeKnocks,world,vehicles:54,buses:4,people:110,reach:165,stream:true});
  const me={x:at.x,z:at.z+400,vx:0,vz:0,fx:0,fz:1,yaw:0,width:1.8},eye={...at,vx:0,vz:0,fx:0,fz:-1,yaw:0,width:.01},still=new Map();life.restart(eye,1);void me;
  for(let i=0;i<SECONDS*60;i++){
    life.step(1/60,eye);if(i%30||i<120)continue;
    const cars=life.cars.filter(v=>v.on).map(v=>({v,x:v.x,z:v.z,yaw:v.knock?v.knock.yaw:Math.atan2(-v.fx,-v.fz),hw:v.width/2,hl:v.length/2})),folk=life.walkers.filter(w=>w.on&&!w.fall&&Math.hypot(w.x-at.x,w.z-at.z)<70);
    sum.people+=folk.length;sum.waiting+=folk.filter(w=>w.mode==='wait').length;sum.cars+=cars.length;
    for(const [a,p] of cars.entries()){
      sum.going+=p.v.v>.5;still.set(p.v,p.v.v<.2&&!p.v.halt?(still.get(p.v)??0)+.5:0);if(still.get(p.v)>70)sum.stuck++;
      for(const q of cars.slice(a+1)){const t=touch(p,q);if(t?.depth>.08){sum.bump++;const k=`${n}: ${p.v.model}${p.v.link?' turning':''} and ${q.v.model}${q.v.link?' turning':''}`;worst.set(k,(worst.get(k)??0)+1);}}
      for(const w of folk){const t=reach(p,w.x,w.z,.2);if(t?.depth>.08)sum.run++;}
    }
    for(const [a,w] of folk.entries())for(const o of folk.slice(a+1)){const d=Math.hypot(w.x-o.x,w.z-o.z);if(d<.34)sum.crowd++;if(d<.34&&w.mode==='wait'&&o.mode==='wait')sum.stacked++;}
  }
}
const per=(k,of)=>+(sum[k]/sum[of]*1000).toFixed(1);
console.log(`Spacing · in a thousand looks: ${per('crowd','people')} in somebody, ${per('run','people')} in a vehicle, ${per('bump','cars')} vehicles in one another · ${sum.stacked} waiting in one another of ${sum.waiting} · ${Math.round(sum.going/sum.cars*100)}% of the traffic moving, ${sum.stuck} stuck`);
if(process.env.WORST)console.log([...worst].sort((a,b)=>b[1]-a[1]).slice(0,14).map(q=>q.join(' ')).join('\n'));
if(!process.env.REPORT&&!only){assert(sum.waiting>50);assert(per('crowd','people')<12);assert(per('run','people')<1.5);assert(per('bump','cars')<2.5);assert(sum.stacked<sum.waiting*.01);assert(sum.going/sum.cars>.5&&!sum.stuck);}
console.log('Spacing PASS');
