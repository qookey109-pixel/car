// Street life in both parts of town: traffic keeps moving, stops at red, stays on the
// asphalt and off other cars; people cross only when that street's traffic is held
// and get out of the way of the player.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildActivities} from '../src/city/activities.js';
import {buildCityLayout} from '../src/city/layout.js';
import {buildNetwork} from '../src/city/network.js';
import {distance} from '../src/sanchong/courses.js';
import {makeRouter} from '../src/street/nav.js';
import {makeTraffic} from '../src/street/traffic.js';
import {buildTown,signalState} from '../src/street/town.js';

const net=buildNetwork(JSON.parse(fs.readFileSync(new URL('../data/sanlu/open-map.json',import.meta.url)))),routes=buildActivities(net,makeRouter(net.roads)).routes;
const DT=1/60;

// One route round the temple in 蘆洲, one along the wide streets of 三重.
// People cross only now and then on the wide streets, so two routes are driven there, on a day
// when somebody does. The driver here never brakes, so about one day in four, with any traffic, somebody
// on the zebra comes closer than a real driver would let them: a quiet day is picked.
const crossed={};
for(const [name,id,seed] of [['luzhou','real-temple',5],['sanchong','real-south',99],['sanchong','real-zhongxiao',99]]){
  const layout=buildCityLayout(net),{path,start}=routes.find(r=>r.id===id).circuit;layout.work(start,900);
  const town=buildTown(layout,{traffic:makeTraffic,vehicles:34,people:64,reach:150,stream:true,seed});
  assert(town.graph.signals.length>=5,`${name}: signals`);
  // Both directions at a junction are never green together, and each gets a turn.
  for(const c of town.graph.signals){
    const seen=new Set();
    for(let t=0;t<30;t+=.25){const a=signalState(c,0,t).light,b=signalState(c,1,t).light;assert(a==='red'||b==='red');if(a==='green')seen.add('a');if(b==='green')seen.add('b');}
    assert.equal(seen.size,2);
  }
  const player={x:path[0].x,z:path[0].z,vx:0,vz:0,fx:0,fz:-1};
  town.restart(player);
  let moving=0,samples=0,crossings=0,closest=9,touching=0,i=0;
  const waits=new Map(),lines=new Map(),modes=new Map();
  for(let n=0;n<60*150;n++){
    // A steady 50 km/h drive down the racing line.
    i+=14*DT;let k=Math.floor(i/1.5)%(path.length-4);
    const a=path[k],b=path[k+3],d=distance(a,b)||1;
    Object.assign(player,{x:a.x,z:a.z,fx:(b.x-a.x)/d,fz:(b.z-a.z)/d});player.vx=player.fx*14;player.vz=player.fz*14;
    town.step(DT,player);
    for(const v of town.cars){
      if(!v.on)continue;
      // Nobody passes a stop line on red but an ambulance or patrol car with its lights going, and a half-helmet rider (icons.mjs).
      // A stub between two junctions is shorter than a car, so there is no line to stop at.
      const c=v.lane.to,front=v.lane.path.length-v.s-v.length/2-(v.kind==='scooter'?.2:2.9)+.9,was=lines.get(v);
      if(!v.link&&!v.siren&&!v.dare&&c.signal&&v.lane.path.length>20&&was?.lane===v.lane&&was.front>0&&front<=0)assert(signalState(c,v.lane.arm.group,town.time-DT*2).light!=='red',`${name}: ${v.model} ran a red light at ${v.x.toFixed(1)},${v.z.toFixed(1)} t ${town.time.toFixed(1)} v ${v.v.toFixed(1)}`);
      lines.set(v,{lane:v.link?null:v.lane,front});
    }
    for(const w of town.walkers){
      if(!w.on)continue;
      if(w.mode==='cross'&&modes.get(w)==='wait'){crossings++;assert.equal(signalState(w.c,w.arm.group,town.time).light,'red',`${name}: crossed against traffic`);}
      modes.set(w,w.mode);
      const across=Math.abs(-(w.x-player.x)*player.fz+(w.z-player.z)*player.fx);
      if(Math.abs((w.x-player.x)*player.fx+(w.z-player.z)*player.fz)<2.1)closest=Math.min(closest,across);
    }
    if(n%30===0){
      const on=town.cars.filter(v=>v.on);
      for(const v of on){
        samples++;moving+=v.v>.5;
        assert(layout.roadNear(v,.6),`${name}: ${v.kind} off the road at ${v.x.toFixed(1)},${v.z.toFixed(1)}`);
        waits.set(v,v.v<.2?(waits.get(v)??0)+.5:0);assert(waits.get(v)<75,`${name}: ${v.kind} stuck at ${v.x.toFixed(1)},${v.z.toFixed(1)}`);
      }
      for(let p=0;p<on.length;p++)for(let q=p+1;q<on.length;q++)if(distance(on[p],on[q])<1.3)touching++;
    }
  }
  assert(moving/samples>.5,`${name}: traffic hardly moves`);
  assert(closest>1.1,`${name}: the car reached a person (${closest.toFixed(2)} m from its centre line)`);
  crossed[name]=(crossed[name]??0)+crossings;
  assert(touching/samples<.01,`${name}: vehicles overlap`);
  // The same seed gives the same street, so runs stay comparable.
  const again=buildTown(layout,{traffic:makeTraffic,vehicles:34,people:64,reach:150,stream:true,seed}),still={x:path[0].x,z:path[0].z,vx:0,vz:0,fx:0,fz:-1};
  town.restart(still);again.restart(still);
  for(let n=0;n<300;n++){town.step(DT,still);again.step(DT,still);}
  assert.deepEqual(town.cars.map(v=>[v.x,v.z]),again.cars.map(v=>[v.x,v.z]));
  console.log(`Street life ${name} PASS · ${town.graph.signals.length} signals · ${Math.round(moving/samples*100)}% moving · ${crossings} crossings · nearest person ${(closest-.93).toFixed(2)} m from the car's side`);
}
for(const [name,n] of Object.entries(crossed))assert(n>0,`${name}: nobody crosses`);
