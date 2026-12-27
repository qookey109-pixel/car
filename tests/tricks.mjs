// The skateboard: tricks, their score, the rails, and a box that never goes anywhere a
// jump could take it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BAIL,HOLD,JUMP,LINK,POINTS,RAIL,boardKeys,makeTricks,timeLeft,worth} from '../src/city/tricks.js';
import {placeRails} from '../src/city/rails.js';
import {buildNetwork} from '../src/city/network.js';
import {buildCityLayout,insideOutline} from '../src/city/layout.js';
import {readPlaces} from '../src/city/places.js';
import {buildGraph} from '../src/street/town.js';
import {distance,distanceToSegment} from '../src/sanchong/courses.js';
import {overlaps,solidFootprint} from '../src/sanchong/layout.js';
import {makeIndex} from '../src/city/layout.js';

const dt=1/60,box=(o={})=>({x:0,z:0,vx:0,vz:-8,...o});
// Runs a board along a straight line; keys(t) says what is pressed at each step.
function ride(keys,{seconds=4,rails=null,b=box(),best=0,free=true}={}){
  const t=makeTricks({rails,best}),log=[],modes=[];let top=0;
  for(let i=0;i<seconds*60;i++){
    for(const e of t.update(dt,b,keys(i,t)))log.push(e);
    const pull=t.steerBox(b);if(pull){b.vx=pull.vx;b.vz=pull.vz;}
    b.x+=b.vx*dt;b.z+=b.vz*dt;top=Math.max(top,t.height);modes.push(t.mode);
  }
  return {t,log,modes,top,names:log.filter(e=>e.type==='trick').map(e=>e.name),bank:log.filter(e=>e.type==='bank'),bails:log.filter(e=>e.type==='bail').length,b};
}
const at=(...list)=>i=>({jump:list.includes(i)}),first=k=>i=>i===5?k:{};
// The one key as a thumb works it: pressed at step `from`, kept down for `n` steps.
const press=(...list)=>i=>({jump:list.some(([from])=>from===i),held:list.some(([from,n=6])=>i>=from&&i<from+n)}),HELD=Math.ceil(HOLD*60)+2;
const AIR=2*JUMP.speed/JUMP.fall;
{
  // A short press jumps at once, always equally high, and comes down by itself.
  const tap=ride(at(5)),longer=ride(press([5,HELD-4]));
  assert.equal(tap.modes[5],'air');assert.deepEqual(tap.names,['跳']);assert.deepEqual(longer.names,['跳']);assert(tap.top>1.3&&tap.top<1.6&&longer.top===tap.top,`${tap.top} ${longer.top}`);
  const air=tap.modes.filter(m=>m==='air').length*dt;assert(Math.abs(air-AIR)<.06,'air '+air);assert.equal(tap.bank[0].points,POINTS.跳);assert(Math.abs(timeLeft(0,JUMP.speed)-AIR)<1e-9);
  // A press just before landing is the next jump, not lost and not a flip.
  const land=5+Math.round(air/dt);assert.deepEqual(ride(at(5,land-8)).names,['跳','跳']);
}
{
  // Twice is a flip, however quick or slow the second press; kept down is a flat spin, once.
  for(const gap of [2,6,12,18,26])assert.deepEqual(ride(press([5,Math.min(6,gap-1)],[5+gap])).names,['翻板'],'second press after '+gap);
  const spin=ride(press([5,HELD]));assert.deepEqual(spin.names,['轉板']);assert(spin.t.pose.spin===null&&spin.t.pose.turn===0);
  const leaning=ride(press([5,400]),{seconds:7});assert.deepEqual(leaning.names,['轉板'],'holding on must not jump again');assert.equal(leaning.log.filter(e=>e.type==='jump').length,1);
  assert.deepEqual(ride(press([5],[14,60])).names,['翻板'],'the second press kept down is still a flip');
  assert.deepEqual(ride(press([5,16],[25])).names.sort(),['翻板','轉板'].sort());
  // Whatever the thumb does, the key alone never makes anyone fall, and all ends flat.
  for(let a=1;a<60;a+=2)for(let b=1;b<60;b+=3)for(const n of [1,20,50]){const r=ride(press([5,a],[5+a+b,n]),{seconds:3});assert.equal(r.bails,0);assert(r.t.pose.flip===null&&r.t.pose.spin===null&&r.t.mode==='roll');}
  for(let i=0;i<40;i++){const r=ride(j=>({jump:(j*7+i)%11===0||(j+i)%17===0,held:(j+i)%23<15}),{seconds:5});assert.equal(r.bails,0);}
  // Only a knock does that, and the rider is up again a second later.
  const t=makeTricks();t.update(dt,box(),{jump:true,held:true});for(let i=0;i<20;i++)t.update(dt,box(),{held:true});assert(t.knock()[0].type==='bail'&&t.pose.spin===null);let down=0;while(t.mode==='bail'){t.update(dt,box());down++;}assert(down<=BAIL*60+1);
}
{
  // The brake key of the other rides is the trick key here; the brake button brakes straight.
  const go={throttle:1,steer:1,handbrake:true,nitro:false,brakeOnly:false};
  assert.deepEqual(boardKeys(go),{...go,handbrake:false});const s=boardKeys({...go,stop:true});assert(!s.handbrake&&s.throttle===-1&&s.brakeOnly&&s.steer===1);assert.equal(boardKeys({...go,throttle:0,stop:true}).brakeOnly,false);
}
{
  // Half turns always finish: whatever moment the player leans, the board ends straight.
  const half=ride(i=>({jump:i===5,steer:i>5&&i<30?1:0}));assert.deepEqual(half.names,['轉身']);assert(Math.abs(half.t.pose.turn-Math.PI)<1e-6);
  const full=ride(i=>({jump:i===5,steer:i>5?-1:0}));assert.deepEqual(full.names,['轉身']);assert(full.bank[0].points===POINTS.轉身*3&&full.bails===0);
  for(let from=5;from<60;from++)for(const n of [3,8,20,60]){const r=ride(i=>({jump:i===5,held:n===20,steer:i>=from&&i<from+n?1:0}),{seconds:2});assert.equal(r.bails,0);const k=r.t.pose.turn/Math.PI;assert(Math.abs(k-Math.round(k))<1e-6,'sideways '+k);}
  // A short touch of the wheel while jumping out of a bend is no trick.
  assert.deepEqual(ride(i=>({jump:i===5,steer:i<9?1:0})).names,['跳']);
}
{
  // Linking: more tricks, more points; the same one again is worth less; waiting ends it.
  const t=(...names)=>names.map(name=>({name,points:POINTS[name]}));
  assert.equal(worth(t('跳')).total,50);assert.equal(worth(t('跳','翻板')).total,500);assert(worth(t('轉身','翻板','滑欄杆')).total>worth(t('翻板','翻板','翻板')).total);
  assert(worth(t(...Array(30).fill('跳'))).total<worth(t('翻板','轉身','滑欄杆','轉板')).total*2,'hopping on the spot must not pay');
  const linked=ride(i=>({jump:i===5||i===90||i===96}),{seconds:6});assert.equal(linked.bank.length,1);assert.equal(linked.bank[0].points,500);assert.equal(linked.bank[0].count,2);
  const apart=ride(at(5,60+Math.ceil(LINK*60)+5),{seconds:6});assert.equal(apart.bank.length,2);assert.equal(apart.t.total,100);
  const seen=ride(at(5),{best:9999});assert.equal(seen.bank[0].fresh,false);assert.equal(seen.t.best,9999);
  // A knock costs the chain, not what is already banked; something daring joins a living chain only.
  const k=makeTricks();k.bonus('驚險閃過');assert.equal(k.chain.length,0);k.update(dt,box(),{jump:true});for(let i=0;i<60;i++)k.update(dt,box());k.bonus('驚險閃過');assert.equal(k.chain.length,2);assert.equal(k.knock()[0].lost,true);assert.equal(k.chain.length,0);assert.equal(k.total,0);assert.equal(k.knock().length,0);
}
const line=(x,z0,z1)=>({a:{x,z:z0},b:{x,z:z1},length:Math.abs(z1-z0)}),one=r=>({near:(x,z,g)=>distanceToSegment({x,z},r.a,r.b)<g?[r]:[]});
{
  // Jumping beside a rail is enough: the board is drawn onto it, slides to the end and hops off.
  for(const [x,flipAt] of [[0,-1],[.7,-1],[-.8,-1],[.5,11]]){
    const r=ride(i=>({jump:i===5||i===flipAt}),{rails:one(line(0,-6,-26)),b:box({x}),seconds:6});
    assert.deepEqual(r.names,flipAt>0?['翻板','滑欄杆']:['滑欄杆']);assert(Math.abs(r.b.x)<.03,'off the rail '+r.b.x);assert.equal(r.bails,0);assert(r.modes.filter(m=>m==='grind').length>70);
    assert(r.bank[0].points>(flipAt>0?600:200)&&r.bank[0].count===(flipAt>0?2:1),JSON.stringify(r.bank));assert(r.log.some(e=>e.type==='hop'));
  }
  // The other way along works as well, crossing it or crawling does not, and one can jump off.
  assert.deepEqual(ride(at(5),{rails:one(line(0,-26,-6)),seconds:6}).names,['滑欄杆']);
  assert.deepEqual(ride(at(5),{rails:one({a:{x:-9,z:-6},b:{x:9,z:-6},length:18}),seconds:6}).names,['跳']);
  assert.deepEqual(ride(at(5),{rails:one(line(0,-1,-20)),b:box({vz:-1}),seconds:4}).names,['跳']);
  assert.deepEqual(ride(press([5,30]),{rails:one(line(0,-6,-26)),seconds:6}).names,['轉板','滑欄杆']);
  const off=ride(i=>({jump:i===5||i===80||i===88}),{rails:one(line(0,-6,-26)),seconds:6});assert.deepEqual(off.names,['滑欄杆','翻板']);assert.equal(off.bank[0].count,2);
  const turned=ride(i=>({jump:i===5,steer:i>5&&i<16?1:0}),{rails:one(line(0,-6,-26)),seconds:6});assert.deepEqual(turned.names,['轉身','滑欄杆']);
  // Blocked on the rail: let go instead of pushing on for ever.
  const t=makeTricks({rails:one(line(0,-6,-26))}),b=box();let n=0;for(let i=0;i<600;i++){t.update(dt,b,{jump:i===5});const p=t.steerBox(b);if(p&&b.z>-14){b.vx=p.vx;b.vz=p.vz;}else if(p){b.vx=b.vz=0;n++;}b.x+=b.vx*dt;b.z+=b.vz*dt;}assert(n>5&&n<30&&t.mode==='roll','stuck '+n);
}
// The rails of the real map.
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url))),net=buildNetwork(read('data/sanlu/open-map.json')),layout=buildCityLayout(net,{places:readPlaces(read('data/sanlu/real-places.json'))}),rails=placeRails(layout);
assert.deepEqual(placeRails(layout).list,rails.list,'same rails every time');layout.all();
assert(rails.list.length>400&&rails.list.length<1200,rails.list.length+' rails');
const solids=makeIndex();for(const b of [...layout.walls,...layout.barriers,...layout.fences,...layout.buildings.map(solidFootprint),...layout.landmarks,...layout.props,...layout.corners,...layout.freeway.columns])solids.addRect(b);
const lanes=makeIndex();for(const l of buildGraph(layout.roads,{quiet:true}).lanes)l.path.points.forEach((q,i)=>{if(i)lanes.addSegment({a:l.path.points[i-1],b:q,half:0},2);});
let close=1e9;
for(const r of rails.list){
  assert(Math.abs(distance(r.a,r.b)-r.length)<1e-6&&r.length>=8);
  const mid={x:(r.a.x+r.b.x)/2,z:(r.a.z+r.b.z)/2,yaw:Math.atan2(r.b.x-r.a.x,r.b.z-r.a.z)},path={...mid,w:.74,d:r.length+3};
  for(const o of solids.near(mid.x,mid.z,r.length))assert(!overlaps(o,path),'a rail runs into something '+JSON.stringify([r,o.look??o.kind??'wall']));
  // Inside the wall: beside a street of the town, never out on the river side.
  assert(layout.roadNear(r.a,.6)&&layout.roadNear(r.b,.6));
  for(const p of [r.a,mid,r.b])for(const l of lanes.near(p.x,p.z,2))close=Math.min(close,distanceToSegment(p,l.a,l.b));
  assert(rails.near(mid.x,mid.z,1).includes(r));
}
assert(close>1.6,'traffic drives over a rail '+close);assert(rails.list.every(r=>insideOutline(r.a,net.outline)||r.wall));
// The box stays the box: on a rail it is only ever pulled along it, at a speed any ride can reach.
{const r=rails.list[0],t=makeTricks({rails}),ux=(r.b.x-r.a.x)/r.length,uz=(r.b.z-r.a.z)/r.length,b=box({x:r.a.x-ux*2,z:r.a.z-uz*2,vx:ux*30,vz:uz*30});let far=0,top=0;for(let i=0;i<200;i++){t.update(dt,b,{jump:i===0});const p=t.steerBox(b);if(!p)b.vx=ux*8,b.vz=uz*8;else{b.vx=p.vx;b.vz=p.vz;top=Math.max(top,Math.hypot(p.vx,p.vz));far=Math.max(far,distanceToSegment(b,r.a,r.b));}b.x+=b.vx*dt;b.z+=b.vz*dt;}assert(top>0&&top<=RAIL.most+3.6&&far<RAIL.reach);}
console.log(`Tricks PASS · ${rails.list.length} rails, ${rails.list.filter(r=>r.wall).length} at the flood wall, ${Math.round(rails.list.reduce((s,r)=>s+r.length,0))} m · nearest lane middle ${close.toFixed(1)} m`);
