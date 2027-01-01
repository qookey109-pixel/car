// The animals of the street on the real map, without a browser: they are all there, they stay
// out of the walls, and whatever a car does it never touches one.
import assert from 'node:assert/strict';
import {makeCast} from '../src/street/cast.js';
import {makeKnocks} from '../src/street/knock.js';
import {makePlay} from '../src/street/play.js';
import {makeTraffic} from '../src/street/traffic.js';
import {buildTown} from '../src/street/town.js';
import {random} from '../src/sanchong/layout.js';
import {makePets} from '../src/street/pets.js';
import {makePose,posePet,POSES} from '../src/street/petPose.js';
import {BUILDS,COATS,FINE,makeBody} from '../src/street/petShapes.js';
import {town,net} from './lib/city.mjs';

const DT=1/60,at=net.at([806,356]),{layout,world}=town([at],260);

// ---- Shapes: every build at every level is whole, and the far ones are light.
for(const build of [...Object.keys(BUILDS),'sparrows','heron','cage','pram'])for(const [level,list] of Object.entries(FINE))list.forEach((fine,i)=>{
  const b=makeBody({build,coat:'yellow',k:3,collar:1,leash:1,vest:0x335577},fine),n=b.position.length/3;
  assert(b.position.every(Number.isFinite)&&b.normal.every(Number.isFinite)&&b.index.every(v=>v<n),`${build} ${fine}`);assert(n<65536);
  if(level==='low')assert(b.index.length/3<[1250,800,340][i],`${build}: ${b.index.length/3} triangles at level ${i}`);
});
const spot=[.05,.8,-.2,-.1,.02,.4],up=[0,1,0];for(const [name,coat] of Object.entries(COATS))for(const part of ['body','head','muzzle','ear','neck','leg','paw','tail'])for(let k=0;k<4;k++)assert(Number.isInteger(coat(spot,up,part,k)),name+' '+part);

// ---- Feet: planted ones stay where they are, at every gait, and no pose breaks a bone.
for(const [build,speeds] of [['tugou',[.9,2.2,8]],['cat',[.6,1.6,6]],['corgi',[.8,1.8,5]]])for(const v of speeds){
  const o=makePose(build),a={id:1,x:0,y:0,z:0,yaw:.6,v,clock:0};let slid=0,down=0,air=0;
  for(let i=0;i<360;i++){const old=o.feet?.map(f=>({...f}));a.x-=Math.sin(a.yaw)*v*DT;a.z-=Math.cos(a.yaw)*v*DT;a.clock+=DT;posePet(o,a,DT);assert(o.bones.every(Number.isFinite));if(!old||i<60)continue;const held=o.feet.filter((f,k)=>f.t<0&&old[k].t<0).length;down+=held;if(!held)air++;o.feet.forEach((f,k)=>{if(f.t<0&&old[k].t<0)slid=Math.max(slid,Math.hypot(f.x-old[k].x,f.z-old[k].z));});}
  assert(slid<1e-6,`${build} at ${v}: a foot slides ${slid}`);if(v===speeds[0])assert(air===0&&down/300>1.8,`${build}: ${down/300} feet down at a walk`);if(v===speeds[2])assert(air>20,`${build} never leaves the ground at ${v} m/s`);
}
for(const build of Object.keys(BUILDS))for(const pose of Object.keys(POSES)){const o=makePose(build),a={id:1,x:3,y:0,z:-2,yaw:1,v:0,clock:0,pose,poseT:0};for(let i=0;i<150;i++){a.poseT+=DT;a.clock+=DT;posePet(o,a,DT);}assert(o.bones.every(Number.isFinite),build+' '+pose);for(const k of [0,3])assert(Math.abs(o.bones[k*12+3])<12,pose);}

function make({small=false,people=130,vehicles=54}={}){
  const cast=makeCast({landmarks:layout.landmarks,chance:random(9)}),reach=small?125:165,life=buildTown(layout,{cast,hits:makeKnocks,traffic:makeTraffic,world,vehicles,people,reach,stream:true,play:o=>makePlay({...o,most:small?28:84,small})});
  return {life,pets:makePets({life,layout,world,small,perches:()=>[]})};
}
const player=(p=at)=>({x:p.x,z:p.z,vx:0,vz:0,fx:0,fz:-1,yaw:0,width:1.86,length:4.5});
const box=(a,x,z,fx,fz,hw,hl)=>{const dx=a.x-x,dz=a.z-z;return Math.abs(dx*fx+dz*fz)<hl&&Math.abs(-dx*fz+dz*fx)<hw;};
const onGround=a=>['dog','cat','heron'].includes(a.kind)&&!a.high&&a.state!=='jump'&&a.y<.3;

// ---- A street corner and a lane, a minute each: every sort turns up, and nobody jumps about.
const met=new Set(),did=new Set();
{const {life,pets}=make(),p=player();life.restart(p,1);const last=new Map();let worst=0,who='';
  for(let i=0;i<60*100;i++){
    // Half-way on to the nearest corner of a lane where somebody lives.
    if(i===60*50){const h=pets.homes.near(at.x,at.z,190).filter(h=>h.corner).sort((a,b)=>Math.hypot(a.x-at.x,a.z-at.z)-Math.hypot(b.x-at.x,b.z-at.z))[0];p.x=h.x+9;p.z=h.z+9;last.clear();}
    life.step(DT,p);pets.step(DT,p);assert(pets.list.length<=pets.most+12,String(pets.list.length));
    for(const a of pets.list){assert(Number.isFinite(a.x+a.y+a.z+a.yaw+(a.v??0)),a.kind+' '+a.state);met.add(a.kind);met.add(a.state);if(a.pose)did.add((a.cat?'cat ':'dog ')+a.pose);if(a.look.leash)met.add('leash');if(a.home?.high)met.add('eave');if(a.home?.corner)met.add('corner');if(a.home?.shop)met.add('shop');
      const o=last.get(a);if(o&&!['ride','pram','led'].includes(a.state)&&a.kind!=='sparrows'&&a.kind!=='pram'){const d=Math.hypot(a.x-o.x,a.z-o.z);if(d>worst){worst=d;who=a.kind+' '+a.state+' '+(a.owner?'led ':'')+a.v.toFixed(1);}}last.set(a,{x:a.x,z:a.z});}
  }
  assert(worst<.6,`${who} jumps ${worst.toFixed(2)} m`);
  for(const a of pets.list)if(a.state==='roam'||a.state==='led'){const w=world.near(a.x,a.z,.1).some(b=>{const c=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0),dx=a.x-b.x,dz=a.z-b.z;return Math.abs(dx*c-dz*n)<b.w/2-.35&&Math.abs(dx*n+dz*c)<b.d/2-.35;});assert(!w,a.state+' inside a wall');}
  for(const k of ['dog','cat','cage','sparrows','home','roam','led','leash','corner','shop','eave'])assert(met.has(k),'nowhere: '+k+' among '+[...met]);
  assert([...did].filter(k=>k.startsWith('dog')).length>=8&&[...did].filter(k=>k.startsWith('cat')).length>=5,[...did].join());}

// ---- Driving through at every speed, straight at whoever is nearest: no animal is ever touched.
let hits=0,dodged=0,fastest=0,quick='',shoved=0,chased=0;
for(const [speed,width,length] of [[6,1.86,4.5],[14,1.86,4.5],[26,1.86,4.5],[9,.7,1.9],[3,2.1,5]]){
  const {life,pets}=make({people:60,vehicles:20}),p=player();Object.assign(p,{width,length});life.restart(p,1);for(let i=0;i<60;i++){life.step(DT,p);pets.step(DT,p);}
  let goal=null,left=0;const last=new Map();
  for(let i=0;i<60*30;i++){
    if(!goal||left--<0||!pets.list.includes(goal)||goal.high){const all=pets.list.filter(a=>onGround(a)&&Math.hypot(a.x-p.x,a.z-p.z)>6);goal=all.length?all[i*7%all.length]:null;left=60*4;}
    if(goal){const want=Math.atan2(goal.x-p.x,goal.z-p.z),now=Math.atan2(p.fx,p.fz),d=Math.atan2(Math.sin(want-now),Math.cos(want-now)),t=now+Math.max(-1.6*DT,Math.min(1.6*DT,d));p.fx=Math.sin(t);p.fz=Math.cos(t);}
    p.vx=p.fx*speed;p.vz=p.fz*speed;p.x+=p.vx*DT;p.z+=p.vz*DT;if(Math.hypot(p.x-at.x,p.z-at.z)>190){p.x=at.x;p.z=at.z;last.clear();}
    life.step(DT,p);pets.step(DT,p);
    for(const a of pets.list){if(!onGround(a))continue;if(a.dodge)dodged++;if(a.state==='chase')chased++;if(box(a,p.x,p.z,p.fx,p.fz,width/2+.1,length/2+.1))hits++;for(const c of life.cars)if(c.on&&box(a,c.x,c.z,c.fx,c.fz,c.width/2,c.length/2))hits++;const o=last.get(a);if(o){const q=Math.hypot(a.x-o[0],a.z-o[1])/DT;if(q>fastest){fastest=q;quick=a.kind+' '+a.state+' '+a.pose;}};last.set(a,[a.x,a.z]);}
  }
  shoved+=pets.list.reduce((n,a)=>n+(a.shoved??0),0);
}
assert.equal(hits,0,`${hits} times a car overlapped an animal`);assert(dodged>200,'nobody dodges');assert(chased>60,'nobody runs after a scooter');

// ---- Rain sends them under a roof, a horn wakes them, a phone has fewer.
{const {life,pets}=make({small:true,people:52,vehicles:28}),p=player();life.restart(p,1);for(let i=0;i<120;i++){life.step(DT,p);pets.step(DT,p);}assert(pets.list.length>6&&pets.list.length<=pets.most+12,pets.list.length+' on a phone');
  pets.hoot(p);pets.weather(true,false);for(let i=0;i<60*20;i++){life.step(DT,p);pets.step(DT,p);}assert(pets.list.every(a=>a.kind!=='sparrows'||Math.hypot(a.x-p.x,a.z-p.z)<26));pets.weather(false,true);for(let i=0;i<300;i++){life.step(DT,p);pets.step(DT,p);}assert(!pets.list.some(a=>a.kind==='sparrows'));}
// ---- Their people go off without them: prams, leads and riders left behind trip nobody up, on a phone or not.
{const left=new Set();for(const small of [false,true]){const {life,pets}=make({small}),r=random(small?31:32),spots=pets.homes.near(at.x,at.z,200);
  for(let n=0;n<(small?16:28);n++){const s=spots[Math.floor(r()*spots.length)],p=player({x:s.x+6,z:s.z+6});life.restart(p,1);
    for(let i=0;i<150;i++){if(i===40||i===80)for(const a of pets.list){if(a.owner&&r()<.5){left.add(a.kind);if(r()<.5)a.owner.on=false;else a.owner.mind={...a.owner.mind};}if(a.car&&r()<.5){left.add('rider');a.car.on=false;}}if(i===100)pets.hoot(p);life.step(DT,p);pets.step(DT,p);for(const a of pets.list)assert(Number.isFinite(a.x+a.z),a.kind);}}}
  for(const k of ['dog','pram','rider'])assert(left.has(k),'nobody left a '+k+' behind');}

const t0=performance.now();{const {life,pets}=make(),p=player();life.restart(p,1);pets.step(DT,p);const t=performance.now();for(let i=0;i<600;i++)pets.step(DT,p);const ms=(performance.now()-t)/600;assert(ms<1.5,`${ms.toFixed(2)} ms a step`);console.log(`Animals PASS: ${met.size} sorts and states, ${did.size} poses, dodged ${dodged}, chased ${chased}, pushed clear ${shoved}, fastest ${quick} ${fastest.toFixed(1)} m/s, ${ms.toFixed(3)} ms a step`);}
