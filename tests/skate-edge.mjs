// The skateboard against the real walls with the real physics: jumping and flipping at the
// flood wall and the closed bridges, along every rail at the wall's foot, and at the houses.
// Whatever the map's border is that day, it is read from the map itself.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as CANNON from 'cannon-es';
import {buildNetwork} from '../src/city/network.js';
import {buildCityLayout,insideOutline,makeIndex} from '../src/city/layout.js';
import {readPlaces} from '../src/city/places.js';
import {placeRails} from '../src/city/rails.js';
import {GLIDE,makeTricks,ranInto,rideTricks} from '../src/city/tricks.js';
import {distance,distanceToSegment} from '../src/sanchong/courses.js';
import {inside,random,solidFootprint} from '../src/sanchong/layout.js';
import {FIXED_DT} from '../src/vehicle/VectorDrive.js';
import {makeCar,makeWorld,upY} from './lib/drive-harness.mjs';

const ctx=new Proxy({},{get:()=>()=>{},set:()=>true});globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {makeRides}=await import('../src/city/rides.js');
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url))),net=buildNetwork(read('data/sanlu/open-map.json')),layout=buildCityLayout(net,{places:readPlaces(read('data/sanlu/real-places.json'))});layout.all();
const rails=placeRails(layout),env=makeWorld();env.ground.shapes[0]=new CANNON.Box(new CANNON.Vec3(9000,.1,9000));env.ground.shapes[0].updateBoundingSphereRadius();env.ground.updateBoundingRadius();env.ground.aabbNeedsUpdate=true;
const car=await makeCar(env),rides=makeRides(env.scene,car);rides.use('skate');
const walls=makeIndex(48),live=new Map();
for(const [list,h] of [[layout.landmarks,6],[layout.walls,5],[layout.barriers,2.2],[layout.freeway.columns,8],[layout.buildings.map(solidFootprint),6],[layout.props,6],[layout.corners,1.2]])for(const b of list)walls.addRect({x:b.x,z:b.z,yaw:b.yaw,w:b.w,d:b.d,h});for(const b of layout.fences)walls.addRect({...b});
function stream(p){
  const want=new Set(walls.near(p.x,p.z,34));for(const [w,b] of live)if(!want.has(w)){env.physics.removeBody(b);live.delete(w);}
  for(const w of want)if(!live.has(w)){const b=new CANNON.Body({mass:0,shape:new CANNON.Box(new CANNON.Vec3(w.w/2,w.h/2,w.d/2)),position:new CANNON.Vec3(w.x,w.h/2,w.z)});b.quaternion.setFromEuler(0,w.yaw,0);env.physics.addBody(b);live.set(w,b);}
}
const tricks=makeTricks({rails}),grip=()=>Object.assign(car.driveParams,rides.drive(),tricks.free?GLIDE:{}),go={throttle:1,steer:0,handbrake:false,nitro:false,brakeOnly:false};
const line=net.outline,edges=line.map((a,i)=>[a,line[(i+1)%line.length]]),past=p=>insideOutline(p,line)?0:Math.min(...edges.map(([a,b])=>distanceToSegment(p,a,b)));
const onDeck=p=>layout.barriers.some(b=>{const s=Math.sin(b.yaw),c=Math.cos(b.yaw),dx=p.x-b.at.x,dz=p.z-b.at.z;return Math.abs(dx*c-dz*s)<7.6&&dx*s+dz*c<distance(b,b.at);});
let worst=0,jumps=0,slides=0,knocks=0,runs=0;
// One run from a standing or rolling start; keys(i) adds to full throttle.
function run(p,yaw,speed,seconds,keys,check=()=>{}){
  tricks.reset();grip();car.reset({x:p.x,y:.75,z:p.z},yaw);car.velocity.set(-Math.sin(yaw)*speed,0,-Math.cos(yaw)*speed);stream(p);runs++;let was='';
  for(let i=0;i<seconds*60;i++){
    const {events,intent}=rideTricks(tricks,car,{...go,...keys(i)},FIXED_DT,grip);jumps+=events.filter(e=>e.type==='jump').length;
    car.setInput(intent);car.update(FIXED_DT,false);env.physics.step(FIXED_DT);if(ranInto(car)){knocks+=tricks.knock().length;}
    if(i%8===0)stream(car.position);const q=car.position;
    if(tricks.mode==='grind'&&was!=='grind')slides++;was=tricks.mode;
    assert(q.y<1.1&&upY(car)>.9,`the box left the ground or tipped: ${q.y} at ${q.x},${q.z}`);
    if(!onDeck(q)){const d=past(q);worst=Math.max(worst,d);assert(d<11,`past the flood wall by ${d} at ${q.x},${q.z}`);}
    check(q);
  }
}
const rand=random(12),mash=i=>({jump:i%53===4,flip:i%53===9,held:i%106<30,steer:Math.sin(i/40)*.3});
// Straight and slanting at the wall, all the way round.
const rim=[...layout.rim];for(let i=0;i<rim.length;i+=Math.max(1,Math.floor(rim.length/90))){
  const [r,side]=rim[i],len=distance(r.a,r.b),ux=(r.b.x-r.a.x)/len,uz=(r.b.z-r.a.z)/len,nx=-uz*side,nz=ux*side,s=len*(.3+rand()*.4),t=(rand()-.5)*1.6,dx=nx*Math.cos(t)+ux*Math.sin(t),dz=nz*Math.cos(t)+uz*Math.sin(t);
  run({x:r.a.x+ux*s,z:r.a.z+uz*s},Math.atan2(-dx,-dz),16,3,mash);
}
// Into every closed bridge head and street end, from the street at its foot.
for(const b of layout.barriers)for(const [off,turn] of [[0,0],[4.5,0],[-4.5,0],[0,.35],[0,-.35]]){const s=Math.sin(b.yaw),c=Math.cos(b.yaw);run({x:b.at.x+c*off,z:b.at.z-s*off},b.yaw+Math.PI+turn,16,3,mash);}
// Along each rail beside the wall and a good many others, both ways, to the end and off it.
for(const [i,r] of rails.list.entries())if(r.wall||i%6===0)for(const [a,b] of [[r.a,r.b],[r.b,r.a]]){const ux=(b.x-a.x)/r.length,uz=(b.z-a.z)/r.length,before=slides;run({x:a.x-ux*4.5,z:a.z-uz*4.5},Math.atan2(-ux,-uz),9,5,j=>({jump:j===2,flip:j===150}));if(slides===before&&layout.roadNear({x:a.x-ux*4.5,z:a.z-uz*4.5},.3))assert.fail('this rail cannot be caught '+JSON.stringify(r));}
// At house fronts, hedges and school walls: never through, never inside.
const solids=[...layout.buildings.filter((b,i)=>i%130===0).map(solidFootprint),...layout.fences.filter((b,i)=>i%40===0),...layout.corners.filter((b,i)=>i%60===0)];
for(const b of solids){const s=Math.sin(b.yaw),c=Math.cos(b.yaw),far=b.d/2+4,p={x:b.x+s*far,z:b.z+c*far};if(walls.near(p.x,p.z,1).some(o=>inside(o,p,.9)))continue;run(p,b.yaw,12,2,mash,q=>assert(!inside(b,q,-.05),'inside a building at '+JSON.stringify(b)));}
assert(jumps>500&&slides>300&&knocks>50,`${jumps} jumps ${slides} slides ${knocks} knocks`);
console.log(`Skateboard at the edge PASS · ${runs} runs, ${jumps} jumps, ${slides} rail slides, ${knocks} knocks · furthest past the edge line ${worst.toFixed(1)} m`);
