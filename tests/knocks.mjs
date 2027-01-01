// What happens when things run into each other: momentum is kept, big pushes small, people
// fall with the blow and get up again, nothing ends inside a wall or outside the town, and
// the street clears by itself.
import assert from 'node:assert/strict';
import {distance} from '../src/sanchong/courses.js';
import {MASS,knockDown,makeKnocks,reach,strike,touch} from '../src/street/knock.js';
import {makeTraffic} from '../src/street/traffic.js';
import {buildTown} from '../src/street/town.js';
import {routes,town} from './lib/city.mjs';

// 'basic' or one of the drives by number runs only that part, so that parts can run side by side.
const only=process.argv[2],part=n=>only===undefined||only===String(n);

const DT=1/60,box=(o={})=>({x:0,z:0,yaw:0,hw:.9,hl:2,mass:1200,vx:0,vz:0,spin:0,...o});
// Half width, half length and weight of what can be driven, as in rides.js.
const RIDE={car:[.93,1.9,1200],van:[.86,2.1,2400],moto:[.36,1.02,260],scooter:[.36,.92,190],skate:[.36,.62,75]};

if(part('basic')){// Two boxes.
  assert.equal(touch(box(),box({x:1.81})),null);assert(Math.abs(touch(box(),box({x:1.7})).depth-.1)<1e-9);
  const t=touch(box(),box({z:-3.9}));assert(t.nz===-1&&Math.abs(t.nx)<1e-9&&t.z<-1.8);
  const a=box({vz:-14}),b=box({z:-3.9,x:.7,mass:1350});const s=strike(a,b,touch(a,b));
  assert(Math.abs(s-14)<1e-9&&Math.abs(a.vz*1200+b.vz*1350+14*1200)<1e-6,'momentum');assert(b.vz<-6&&Math.abs(b.spin)>.3,'an off-centre hit turns the car');
  assert(!reach(box(),2,0,1)&&reach(box(),1.7,0,1).nx>.99);
}
if(part('basic')){// A lone street: how far each thing is thrown by each ride at 50 km/h.
  const road={a:{x:0,z:400},b:{x:0,z:-400},half:9,look:'main',name:'x'},layout={roads:[road]},out={};
  const crash=(ride,kind,speed)=>{
    const life=buildTown(layout,{traffic:makeTraffic,hits:makeKnocks,vehicles:0,people:0,reach:300}),[hw,hl,mass]=RIDE[ride];life.restart({x:0,z:300,vx:0,vz:0,fx:0,fz:-1});
    const lane=life.graph.lanes.find(l=>l.out.z<0),v={id:0,kind,width:{car:1.74,truck:1.72,bus:2.36,scooter:.75}[kind],length:{car:4.2,truck:4.6,bus:9.8,scooter:1.9}[kind],top:8,accel:2,solid:kind!=='scooter',paint:0,on:true,lane,plan:lane.next[0],s:lane.path.points[0].z-100,v:0,stun:0,dodge:0,shift:0,blocked:0,patience:0,missed:0,hx:0,hz:0,knock:null,x:lane.path.points[0].x,z:100,fx:0,fz:-1};
    life.cars.push(v);const me={x:v.x+.2,z:100+v.length/2+hl+1,yaw:0,vx:0,vz:-speed,spin:0,hw,hl,mass},from={x:v.x,z:v.z};let jolt=0,far=0,done=0;
    for(let i=0;i<60*40;i++){
      me.px=me.x;me.pz=me.z;me.z+=me.vz*DT;me.x+=me.vx*DT;me.spin=0;life.impact(me);jolt=Math.max(jolt,me.jolt);me.vz*=.97;me.vx*=.8;
      life.step(DT,{x:me.x+40,z:me.z+40,vx:0,vz:0,fx:0,fz:-1,yaw:0});far=v.knock&&v.knock.stage!=='back'?Math.max(far,distance(v,from)):far;if(v.knock)done=i;else if(i>200)break;
      assert(Number.isFinite(v.x+v.z+me.x));
    }
    assert(!v.knock,`${ride} into ${kind}: never clears`);return {far,jolt,done:done/60};
  };
  for(const ride of Object.keys(RIDE))for(const kind of ['car','truck','bus','scooter'])out[ride+'>'+kind]=crash(ride,kind,14);
  console.table(Object.fromEntries(Object.entries(out).map(([k,v])=>[k,{移動公尺:+v.far.toFixed(1),自己慢了:+(v.jolt*3.6).toFixed(0)+' km/h',恢復秒:+v.done.toFixed(1)}])));
  assert(out['car>car'].far>2.5&&out['van>car'].far>out['car>car'].far*1.3&&out['moto>car'].far<out['car>car'].far*.35);
  assert(out['car>bus'].far<.5&&out['car>scooter'].far>4&&out['car>truck'].far<out['car>car'].far);
  assert(crash('car','car',2).far<out['car>car'].far*.2);
}
if(part('basic')){// People: a nudge moves them, a light hit sits them down, a hard one throws them.
  const seen={};
  for(const [name,s] of [['light',2.4],['hard',9]]){
    const w={x:0,z:0,yaw:Math.PI/2};knockDown(w,s,1,0,()=>.5);assert.equal(w.fall.thrown,name==='hard');
    seen[name]=w;
  }
  const road={a:{x:0,z:400},b:{x:0,z:-400},half:9,look:'main',name:'x'};
  for(const [speed,kind] of [[1,'step'],[2.2,'sit'],[6,'throw'],[16,'throw']]){
    const life=buildTown({roads:[road]},{traffic:makeTraffic,hits:makeKnocks,vehicles:0,people:1,reach:300});life.restart({x:0,z:300,vx:0,vz:0,fx:0,fz:-1});
    const w=life.walkers[0],from={x:w.x,z:w.z},[hw,hl,mass]=RIDE.car,me={x:w.x+.3,z:w.z+hl+.5,yaw:0,vx:0,vz:-speed,spin:0,hw,hl,mass};let fell=false,thrown=false,high=0,up=0;
    for(let i=0;i<60*20;i++){me.px=me.x;me.pz=me.z;me.z+=me.vz*DT;me.spin=0;life.impact(me);if(fell||i>60)me.vz*=.95;if(w.fall){fell=true;thrown||=w.fall.thrown;high=Math.max(high,w.fall.y);up=i;}life.step(DT,{x:200,z:200,vx:0,vz:0,fx:0,fz:-1});}
    assert.equal(fell,kind!=='step',speed+'');assert.equal(thrown,kind==='throw');assert(!w.fall&&w.mode!=='return','stands and walks on');
    if(fell)console.log(`person hit at ${(speed*3.6).toFixed(0)} km/h: ${thrown?'thrown':'sits down'}, ${high.toFixed(1)} m high, up after ${(up/60).toFixed(1)} s`);
  }
}
{// Rampage: every ride rams its way round real streets for minutes.
  const DRIVES=[['real-south','car',16],['real-temple','van',12],['real-zhongxiao','moto',15],['real-lanes','scooter',11],['real-south','skate',9]];
  for(const [i,[id,ride,top]] of DRIVES.entries()){
    if(!part(i))continue;
    const {circuit}=routes.find(r=>r.id===id),{path}=circuit,{layout,world}=town(path.filter((_,i)=>i%60===0),180),[hw,hl,mass]=RIDE[ride];
    const life=buildTown(layout,{traffic:makeTraffic,hits:makeKnocks,vehicles:44,people:72,buses:4,reach:165,stream:true,world}),me={x:path[0].x,z:path[0].z,yaw:0,vx:0,vz:0,spin:0,hw,hl,mass},p={x:me.x,z:me.z,vx:0,vz:0,fx:0,fz:-1,yaw:0,width:hw*2};life.restart(p,1);
    const count={fall:0,bump:0,pole:0,moved:0},longest=new Map();let index=0,held=0,resets=0,calm=0,worstMs=0,spent=0;const N=60*150;
    for(let i=0;i<N;i++){
      // Aims at whatever is close and ahead, otherwise follows the route; after a reset it drives on a little,
      // or it would chase something behind a planted strip for ever.
      for(let j=index+1;j<index+14;j++)if(distance(me,path[j%path.length])<distance(me,path[index%path.length]))index=j;
      let aim=path[(index+5)%path.length];const prey=[...life.walkers,...life.cars].filter(o=>o.on&&!o.fall&&!o.knock&&distance(o,me)<14&&(o.x-me.x)*p.fx+(o.z-me.z)*p.fz>1&&layout.roadNear(o,1.4)).sort((a,b)=>distance(a,me)-distance(b,me))[0];if(prey&&i%600<430&&i>calm)aim=prey;
      const want=Math.atan2(me.x-aim.x,me.z-aim.z);me.yaw+=Math.max(-.05,Math.min(.05,Math.atan2(Math.sin(want-me.yaw),Math.cos(want-me.yaw))));p.fx=-Math.sin(me.yaw);p.fz=-Math.cos(me.yaw);
      let f=me.vx*p.fx+me.vz*p.fz;f+=Math.max(-20*DT,Math.min(12*DT,top-f));me.vx=p.fx*f;me.vz=p.fz*f;
      me.px=me.x;me.pz=me.z;me.x+=me.vx*DT;me.z+=me.vz*DT;me.spin=0;
      const solid=()=>world.near(me.x,me.z,3).some(w=>touch({x:me.x,z:me.z,yaw:me.yaw,hw:hw*.8,hl:hl*.8},{x:w.x,z:w.z,yaw:w.yaw??0,hw:w.w/2,hl:w.d/2}));
      if(solid()){me.x=me.px;me.z=me.pz;me.vx*=-.3;me.vz*=-.3;}
      const t0=performance.now(),events=life.impact(me);Object.assign(p,{x:me.x,z:me.z,vx:me.vx,vz:me.vz,yaw:me.yaw});events.push(...life.step(DT,p));const ms=performance.now()-t0;spent+=ms;
      for(const e of events)if(e.type in count)count[e.type]++;
      held=distance(me,{x:me.px,z:me.pz})<.01?held+1:0;if(held>90||distance(me,path[index%path.length])>25){const q=path[index%path.length];me.x=me.px=q.x;me.z=me.pz=q.z;me.vx=me.vz=0;held=0;resets++;calm=i+240;}
      assert(Number.isFinite(me.x+me.z+me.vx),'lost the player');
      for(const v of life.cars){
        if(!v.on||!v.knock){longest.delete(v);continue;}count.moved++;
        // Time only runs while the driver leaves it alone; a bus that is rammed again and again stays put.
        longest.set(v,distance(me,v)<v.length/2+hl+1?0:(longest.get(v)??0)+1);assert(longest.get(v)<60*45,`${v.kind} never cleared, ${v.knock.stage}`);
        assert(Number.isFinite(v.x+v.z+v.knock.yaw));assert(world.inside(v),`${v.kind} left the town`);
        if(v.knock.stage==='slide'||v.knock.stage==='wait'){const b={x:v.x,z:v.z,yaw:v.knock.yaw,hw:v.width/2-.1,hl:v.length/2-.1};for(const w of world.near(v.x,v.z,6)){const t=touch(b,{x:w.x,z:w.z,yaw:w.yaw??0,hw:w.w/2,hl:w.d/2});assert(!t||t.depth<.12,`${id}: ${v.kind} is ${t?.depth.toFixed(2)} m inside a wall`);}}
      }
      for(const w of [...life.walkers,...life.riders]){if(!w.on||!w.fall)continue;assert(world.inside(w)&&Number.isFinite(w.x+w.z+w.fall.y));for(const b of world.near(w.x,w.z,1))assert(!reach({x:b.x,z:b.z,yaw:b.yaw??0,hw:b.w/2,hl:b.d/2},w.x,w.z,.02),'someone lies inside a wall');}
    }
    // Then the driver leaves things alone, and the street sorts itself out.
    for(let i=0;i<60*45;i++)life.step(DT,Object.assign(p,{vx:0,vz:0}));
    const left=life.cars.filter(v=>v.on&&v.knock).length+life.walkers.filter(w=>w.on&&w.fall).length+life.riders.length;
    console.log(`${id} with ${ride}: ${count.bump} bumps, ${count.fall} people down, ${count.pole} poles, ${resets} resets, ${(spent/N).toFixed(2)} ms a step, ${left} still down`);
    assert(count.bump>5,'nothing was hit');assert.equal(left,0);const on=life.cars.filter(v=>v.on);assert(on.filter(v=>v.v>1).length>on.length*.25,'traffic stays jammed');
  }
}
console.log('Knocks PASS');
