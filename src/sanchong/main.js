// Street district page (三重 or 蘆洲, chosen by the page's data-district): time
// trial and free driving on the shared kart car.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import './district.css';
import {VehicleController} from '../vehicle/VehicleController.js';
import {Input} from '../core/Input.js';
import {FIXED_DT} from '../vehicle/VectorDrive.js';
import {AudioManager} from '../audio/AudioManager.js';
import {normalizeTimeOfDay} from '../world/CityDaylight.js';
import {distance,distanceToSegment,formatTime,makeLapTracker,readRecords,saveBest} from './courses.js';
import {bounds,colliders,inside} from './layout.js';
import {DISTRICTS} from '../districts.js';
import {buildStreetScene} from './StreetScene.js';
import {addBrakeLights,drawnSize,fitStreetCar} from './streetCar.js';
import {makeBrakeDriftKey} from './controls.js';
import {buildTown} from '../street/town.js';
import {buildAgents,placeSignals} from '../street/agents.js';

const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search),qa=params.has('qa');
const district=DISTRICTS[document.body.dataset.district]??DISTRICTS.sanchong,COURSES=district.courses;
const {course,roads,circuit}=district.load(params.get('course'));
const layout=district.layout(roads,circuit),area=bounds(layout);

const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(1.35,devicePixelRatio));renderer.outputColorSpace=THREE.SRGBColorSpace;
$('view').append(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(62,1,.1,220);
// Phones draw the small street clutter only close by.
const touch=matchMedia('(pointer:coarse)').matches;
const viewRange=touch?district.touchRange:150;
// Cars, scooters, people and signal phases; phones get fewer of them.
const life=buildTown(layout,{vehicles:touch?20:34,people:touch?30:64,reach:viewRange});
const signals=placeSignals(life.graph,layout,p=>!layout.roads.some(r=>distanceToSegment(p,r.a,r.b)<r.half+.3)&&![...layout.buildings,...(layout.landmarks??[])].some(b=>inside(b,p,.2)));
const street=buildStreetScene(scene,layout,area,circuit,{detailRange:touch?26:90,viewRange,theme:district.theme,signals});
const agents=buildAgents(scene,{life,signals});

const physics=new CANNON.World({gravity:new CANNON.Vec3(0,-9.82,0)});
physics.broadphase=new CANNON.SAPBroadphase(physics);
physics.defaultContactMaterial.friction=.28;physics.defaultContactMaterial.restitution=.015;
physics.addBody(new CANNON.Body({mass:0,material:new CANNON.Material('asphalt'),shape:new CANNON.Box(new CANNON.Vec3((area.maxX-area.minX)/2+4,.1,(area.maxZ-area.minZ)/2+4)),position:new CANNON.Vec3((area.minX+area.maxX)/2,-.1,(area.minZ+area.maxZ)/2)}));

// Only the walls around the car are in the physics world.
const walls=colliders(layout,area).map(w=>{
  const body=new CANNON.Body({mass:0,shape:new CANNON.Box(new CANNON.Vec3(w.w/2,w.h/2,w.d/2)),position:new CANNON.Vec3(w.x,w.h/2,w.z)});
  body.quaternion.setFromEuler(0,w.yaw,0);
  return {body,x:w.x,z:w.z,reach:Math.hypot(w.w,w.d)/2,live:false};
});
function streamWalls(p){
  for(const w of walls){
    const near=Math.hypot(w.x-p.x,w.z-p.z)<w.reach+34;
    if(near===w.live)continue;
    w.live=near;
    if(near)physics.addBody(w.body);else physics.removeBody(w.body);
  }
}

// The nearest cars and vans are solid; scooters and people swerve away instead.
const traffic=Array.from({length:8},()=>{
  const body=new CANNON.Body({type:CANNON.Body.KINEMATIC,mass:0,collisionFilterGroup:2,shape:new CANNON.Box(new CANNON.Vec3(.87,.7,2.1))});
  return {body,vehicle:null};
});
function syncTraffic(p){
  const near=v=>v.on&&v.solid&&Math.abs(v.x-p.x)<26&&Math.abs(v.z-p.z)<26;
  for(const t of traffic)if(t.vehicle&&!near(t.vehicle)){physics.removeBody(t.body);t.vehicle=null;}
  for(const v of life.cars){
    if(!near(v))continue;
    let slot=traffic.find(t=>t.vehicle===v);
    if(!slot){slot=traffic.find(t=>!t.vehicle);if(!slot)break;slot.vehicle=v;physics.addBody(slot.body);}
    slot.body.position.set(v.x,.72,v.z);slot.body.velocity.set(v.fx*v.v,0,v.fz*v.v);slot.body.quaternion.setFromEuler(0,Math.atan2(-v.fx,-v.fz),0);
  }
}
const player={x:0,z:0,vx:0,vz:0,fx:0,fz:-1};
function readPlayer(){
  const p=car.position,v=car.velocity,q=car.quaternion;
  player.x=p.x;player.z=p.z;player.vx=v.x;player.vz=v.z;
  const fx=-2*(q.x*q.z+q.w*q.y),fz=-(1-2*(q.x*q.x+q.y*q.y)),l=Math.hypot(fx,fz)||1;player.fx=fx/l;player.fz=fz/l;
  return player;
}
const LEVELS={full:1,light:.45,off:0};
let level='full',bumpAt=-1e9;
function repopulate(){for(const t of traffic)if(t.vehicle){physics.removeBody(t.body);t.vehicle=null;}life.restart(readPlayer(),LEVELS[level]);}
// Passing close by at speed charges the nitro gauge.
function nearMiss(){
  const d=car.drive;d.gauge=Math.min(1,(d.gauge||0)+.25);
  if(d.gauge>=1&&d.charges<2){d.charges++;d.gauge=0;}
  toast('驚險閃過！氮氣 +',1.1);audio.beep(860,.07,.045);
}
const brakeDrift=makeBrakeDriftKey();
const car=new VehicleController(scene,physics),input=new Input(),audio=new AudioManager().attachVehicle(car);
await car.ready;
fitStreetCar(car);
const brakeLights=addBrakeLights(car);

// Guide line, start line and the next-gate marker.
function ribbon(path,width,y,material){
  const v=[];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],d=distance(a,b)||1,nx=-(b.z-a.z)/d*width/2,nz=(b.x-a.x)/d*width/2;
    v.push(a.x+nx,y,a.z+nz,b.x+nx,y,b.z+nz,b.x-nx,y,b.z-nz,a.x+nx,y,a.z+nz,b.x-nx,y,b.z-nz,a.x-nx,y,a.z-nz);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  return new THREE.Mesh(g,material);
}
scene.add(ribbon(circuit.path,.45,.03,new THREE.MeshBasicMaterial({color:0x52f0c8,transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true})));
{
  const {start,yaw}=circuit,right={x:Math.cos(yaw),z:-Math.sin(yaw)},forward={x:-Math.sin(yaw),z:-Math.cos(yaw)};
  // One merged mesh for the whole chequered line.
  const v=[],c=[];
  for(let i=-4;i<4;i++)for(let j=0;j<2;j++){
    const shade=(i+j+8)%2?.01:.9,at=(a,b)=>[start.x+right.x*a+forward.x*b,.035,start.z+right.z*a+forward.z*b];
    const x0=i*.8,x1=x0+.8,z0=(j-1)*.8,z1=z0+.8;
    for(const p of [at(x0,z0),at(x1,z0),at(x1,z1),at(x0,z0),at(x1,z1),at(x0,z1)]){v.push(...p);c.push(shade,shade,shade);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  scene.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})));
}
const marker=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.2,2.4,28,1,true),new THREE.MeshBasicMaterial({color:0x7dffb0,transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true}));
scene.add(marker);

const tracker=makeLapTracker(circuit.gates);
let tick=0,lapStart=0,lastLap=NaN,laps=0,countdown=0,flipped=0,manual=false,acc=0,last=performance.now(),toastUntil=0,cameraYaw=circuit.yaw;
let best=readRecords(localStorage)[course.id];

function toast(text,seconds=2.2){$('toast').textContent=text;toastUntil=performance.now()+seconds*1000;}
function place(position,yaw){
  car.reset({x:position.x,y:1.2,z:position.z},yaw);
  streamWalls(position);
  for(let i=0;i<50;i++)physics.step(FIXED_DT);
  car.velocity.setZero();cameraYaw=yaw;cameraSnap=true;flipped=0;
}
// Back to the last gate passed, facing the next one.
function recover(){
  const n=tracker.next;
  if(!n)return place(circuit.start,circuit.yaw);
  const at=circuit.gates[n-1],to=circuit.gates[n];
  place(at,Math.atan2(at.x-to.x,at.z-to.z));
}
function restart(){
  input.clear();tracker.reset();laps=0;lastLap=NaN;
  place(circuit.start,circuit.yaw);
  repopulate();
  countdown=qa?0:Math.round(3/FIXED_DT);
  lapStart=tick;acc=0;last=performance.now();
}
function step(intent){
  tick++;
  if(countdown>0){
    countdown--;lapStart=tick;
    if(countdown%60===59)audio.beep(520,.12);
    if(countdown===0){audio.beep(880,.25);toast('GO！',1);}
    intent={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:false};
  }
  intent=brakeDrift(intent,Math.hypot(car.velocity.x,car.velocity.z)*3.6);
  for(const e of life.step(FIXED_DT,readPlayer())){
    if(e.type==='miss')nearMiss();else if(e.type==='honk'){audio.beep(392,.22,.05);audio.beep(494,.22,.04);}
  }
  syncTraffic(car.position);
  car.setInput(intent);car.update(FIXED_DT,false);physics.step(FIXED_DT);
  for(const c of physics.contacts){
    const other=c.bi===car.chassisBody?c.bj:c.bj===car.chassisBody?c.bi:null,hit=other&&traffic.find(t=>t.body===other);
    if(!hit?.vehicle)continue;
    life.hit(hit.vehicle);
    if(tick-bumpAt>45)audio.impact(Math.min(1,Math.hypot(car.velocity.x,car.velocity.z)/14));
    bumpAt=tick;
  }
  const braking=countdown===0&&(intent.throttle<0||intent.brakeOnly)&&forwardSpeed()>.5;
  if(braking!==brakeLights.visible){brakeLights.visible=braking;$('dash').classList.toggle('braking',braking);}
  const p=car.position,q=car.quaternion;
  if(tick%8===0)streamWalls(p);
  flipped=1-2*(q.x*q.x+q.z*q.z)<.25?flipped+1:0;
  if(flipped>90||p.y<-4){recover();return;}
  const before=tracker.next;
  if(tracker.update(p)){
    lastLap=(tick-lapStart)*FIXED_DT*1000;lapStart=tick;laps++;
    const record=saveBest(localStorage,course.id,lastLap);
    best=readRecords(localStorage)[course.id]??lastLap;
    toast(`本圈 ${formatTime(lastLap)}${record?' · 新紀錄！':''}`,3.5);audio.beep(990,.3);
  }else if(tracker.next!==before)audio.beep(720,.05,.04);
}

function forwardSpeed(){
  const v=car.velocity,q=car.quaternion;
  // Forward of the car is local -Z.
  return -(v.x*2*(q.x*q.z+q.w*q.y)+v.z*(1-2*(q.x*q.x+q.y*q.y)));
}
const forwardVector=new THREE.Vector3(),ray=new CANNON.RaycastResult(),from=new CANNON.Vec3(),to=new CANNON.Vec3();
let cameraSnap=true;
function updateCamera(dt){
  const p=car.position,v=car.velocity,speed=Math.hypot(v.x,v.z);
  forwardVector.set(0,0,-1).applyQuaternion(car.visualRoot.quaternion);
  let yaw=Math.atan2(-forwardVector.x,-forwardVector.z);
  // Lean toward the direction of travel so a drift shows the car's side.
  if(speed>8&&v.x*forwardVector.x+v.z*forwardVector.z>0){
    const travel=Math.atan2(-v.x,-v.z),d=Math.atan2(Math.sin(travel-yaw),Math.cos(travel-yaw));
    yaw+=d*.55;
  }
  const turn=Math.atan2(Math.sin(yaw-cameraYaw),Math.cos(yaw-cameraYaw));
  cameraYaw+=turn*(cameraSnap?1:1-Math.exp(-6*dt));cameraSnap=false;
  const back=8,fx=-Math.sin(cameraYaw),fz=-Math.cos(cameraYaw);
  from.set(p.x,p.y+1.6,p.z);to.set(p.x-fx*back,p.y+4,p.z-fz*back);
  ray.reset();
  let fraction=1;
  if(physics.raycastClosest(from,to,{skipBackfaces:true,collisionFilterMask:1},ray)&&ray.body!==car.chassisBody){
    const full=from.distanceTo(to);fraction=Math.max(.3,(ray.distance-.3)/full);
  }
  camera.position.set(from.x+(to.x-from.x)*fraction,p.y+4+(1-fraction)*2,from.z+(to.z-from.z)*fraction);
  camera.lookAt(p.x+fx*6,p.y+.6,p.z+fz*6);
  const fov=62+10*Math.min(1,speed/60)+(car.nitroActive?7:0);
  camera.fov+=(fov-camera.fov)*(1-Math.exp(-5*dt));camera.updateProjectionMatrix();
}

// Minimap: streets once, then the live markers on top.
const map=$('map'),ctx=map.getContext('2d'),base=document.createElement('canvas');
base.width=map.width;base.height=map.height;
const scale=(map.width-14)/Math.max(area.maxX-area.minX,area.maxZ-area.minZ);
const project=p=>[map.width/2+(p.x-(area.minX+area.maxX)/2)*scale,map.height/2+(p.z-(area.minZ+area.maxZ)/2)*scale];
{
  const g=base.getContext('2d');g.lineCap='round';g.strokeStyle='#8b979d';
  for(const r of layout.roads){g.lineWidth=Math.max(2,r.half*2*scale);g.beginPath();g.moveTo(...project(r.a));g.lineTo(...project(r.b));g.stroke();}
  g.strokeStyle='#52f0c8';g.lineWidth=1.6;g.beginPath();circuit.path.forEach((p,i)=>i?g.lineTo(...project(p)):g.moveTo(...project(p)));g.stroke();
}
function hud(){
  const p=car.position,gate=circuit.gates[tracker.next];
  $('speed').textContent=Math.round(Math.hypot(car.velocity.x,car.velocity.z)*3.6);
  $('lapTime').textContent=formatTime((tick-lapStart)*FIXED_DT*1000);
  $('lastLap').textContent=formatTime(lastLap);$('bestLap').textContent=formatTime(best);
  $('gates').textContent=`第 ${laps+1} 圈 · 檢查點 ${tracker.next}/${tracker.total}`;
  $('nitroBar').style.width=`${Math.round(Math.max(0,Math.min(1,car.nitro))*100)}%`;
  $('charges').textContent='●'.repeat(car.nitroCharges)+'○'.repeat(Math.max(0,2-car.nitroCharges));
  const bearing=Math.atan2(-(gate.x-p.x),-(gate.z-p.z))-cameraYaw;
  $('arrow').style.transform=`rotate(${-bearing}rad)`;
  $('gateDistance').textContent=`${Math.round(distance(p,gate))} m`;
  if(countdown>0)$('toast').textContent=String(Math.ceil(countdown*FIXED_DT));
  else if(performance.now()>toastUntil)$('toast').textContent='';
  ctx.clearRect(0,0,map.width,map.height);ctx.drawImage(base,0,0);
  ctx.fillStyle='#ffd34d';ctx.beginPath();ctx.arc(...project(gate),4,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ff4d5a';ctx.beginPath();ctx.arc(...project(p),3.6,0,Math.PI*2);ctx.fill();
}
function render(dt){
  car._syncVisuals();updateCamera(dt);street.update(car.position);agents.update(camera.position,viewRange*1.1);
  const gate=circuit.gates[tracker.next];marker.position.set(gate.x,1.2,gate.z);
  renderer.render(scene,camera);hud();
}
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();

// Time of day shares the main game's saved setting.
const SETTINGS='neon-racer-settings';
const preferences=()=>{try{const v=JSON.parse(localStorage.getItem(SETTINGS)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch{return {};}};
const timeSelect=$('timeOfDaySelect');
const lightTown=mode=>{street.setTimeOfDay(mode);agents.setNight(mode==='night'?1:mode==='evening'?.6:0);};
timeSelect.value=normalizeTimeOfDay(preferences().timeOfDay);lightTown(timeSelect.value);
timeSelect.addEventListener('change',()=>{
  lightTown(timeSelect.value);
  try{localStorage.setItem(SETTINGS,JSON.stringify({...preferences(),timeOfDay:timeSelect.value}));}catch{}
  timeSelect.blur();
});
const trafficSelect=$('trafficSelect');
level=Object.hasOwn(LEVELS,preferences().streetTraffic)?preferences().streetTraffic:'full';trafficSelect.value=level;
trafficSelect.addEventListener('change',()=>{
  level=trafficSelect.value;repopulate();
  try{localStorage.setItem(SETTINGS,JSON.stringify({...preferences(),streetTraffic:level}));}catch{}
  trafficSelect.blur();
});
const courseSelect=$('courseSelect');
for(const c of COURSES){
  const option=new Option(c.name,c.id,false,c.id===course.id);
  courseSelect.add(option);
}
courseSelect.addEventListener('change',()=>{const next=new URLSearchParams(location.search);next.set('course',courseSelect.value);location.search=next;});
$('courseName').textContent=`${course.name} · ${Math.round(circuit.length)} m`;
$('restart').addEventListener('click',e=>{e.currentTarget.blur();restart();});
$('recover').addEventListener('click',e=>{e.currentTarget.blur();input.clear();recover();});
addEventListener('keydown',e=>{if(e.code==='KeyR'&&!e.repeat){input.clear();recover();}});
const wake=()=>audio.init().catch(()=>{});
addEventListener('keydown',wake,{once:true});addEventListener('pointerdown',wake,{once:true});

function frame(now){
  const elapsed=Math.min(.25,Math.max(0,(now-last)/1000));last=now;
  if(!manual){
    acc=Math.min(.25,acc+elapsed);
    const intent=input.sample();
    while(acc+1e-9>=FIXED_DT){step(intent);acc=Math.max(0,acc-FIXED_DT);}
    audio.update(Math.hypot(car.velocity.x,car.velocity.z)*3.6,intent.throttle,car.nitroActive);
    render(elapsed);
  }
  requestAnimationFrame(frame);
}
restart();render(FIXED_DT);
$('loading').hidden=true;
// Test-only hook, available with ?qa.
if(qa)window.__SANCHONG__={course,circuit,layout,car,street,tracker,renderer,scene,camera,life,agents,traffic,
  step,render,restart,recover,
  carSize:()=>drawnSize(car),
  get braking(){return brakeLights.visible;},
  freeze(){manual=true;input.clear();},
  place(position,yaw){place(position,yaw);render(FIXED_DT);},
  get state(){return {laps,lastLap,best,next:tracker.next,countdown,liveWalls:walls.filter(w=>w.live).length};}
};
requestAnimationFrame(frame);
