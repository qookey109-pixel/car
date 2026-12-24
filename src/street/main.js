// The street district page: choose a place and a way to play, drive, see the
// result, go again. One car, one physics world, stages swapped without a reload.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import './page.css';
import {VehicleController} from '../vehicle/VehicleController.js';
import {Input} from '../core/Input.js';
import {FIXED_DT} from '../vehicle/VectorDrive.js';
import {AudioManager} from '../audio/AudioManager.js';
import {StreetSounds} from '../audio/StreetSounds.js';
import {normalizeTimeOfDay} from '../world/CityDaylight.js';
import {distance,formatTime,readRecords,saveBest} from '../sanchong/courses.js';
import {addBrakeLights,drawnSize,fitStreetCar} from '../sanchong/streetCar.js';
import {makeBrakeDriftKey} from '../sanchong/controls.js';
import {DISTRICTS} from '../districts.js';
import {buildStage} from './stage.js';
import {buildUI} from './ui.js';
import {makeGuide,makeRouter,smooth} from './nav.js';
import {MODES,ghostAt,makeRecorder,readGhosts,saveGhost,makeDelivery,makeHunt,makeRace,pickSpots,readProgress,saveProgress} from './modes.js';

const params=new URLSearchParams(location.search),qa=params.has('qa'),straight=qa&&!params.has('menu'),touch=matchMedia('(pointer:coarse)').matches;
const ui=buildUI(document.body,DISTRICTS),{$,toast}=ui;

const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(1.35,devicePixelRatio));renderer.outputColorSpace=THREE.SRGBColorSpace;
$('view').append(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(62,1,.1,220);
const physics=new CANNON.World({gravity:new CANNON.Vec3(0,-9.82,0)});
physics.broadphase=new CANNON.SAPBroadphase(physics);
physics.defaultContactMaterial.friction=.28;physics.defaultContactMaterial.restitution=.015;
const car=new VehicleController(scene,physics),input=new Input(),audio=new AudioManager().attachVehicle(car),street=new StreetSounds(audio);
try{await car.ready;}catch(error){$('loading').textContent='車子沒有載入成功，請重新整理頁面';throw error;}
fitStreetCar(car);
const brakeLights=addBrakeLights(car),brakeDrift=makeBrakeDriftKey();

// Settings share the main game's key; what is chosen here is remembered beside it.
const SETTINGS='neon-racer-settings',LEVELS={full:1,light:.45,off:0};
const preferences=()=>{try{const v=JSON.parse(localStorage.getItem(SETTINGS)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch{return {};}};
const remember=patch=>{try{localStorage.setItem(SETTINGS,JSON.stringify({...preferences(),...patch}));}catch{}};
const saved=preferences(),asked=params.get('course');
const pick=(value,list,fallback)=>list.includes(value)?value:fallback;
const home=pick(document.body.dataset.district,Object.keys(DISTRICTS),'sanchong');
const choice={
  district:Object.keys(DISTRICTS).find(id=>DISTRICTS[id].courses.some(c=>c.id===asked))??home,
  mode:pick(params.get('mode'),MODES.map(m=>m.id),'race'),course:asked,laps:1,
  time:normalizeTimeOfDay(saved.timeOfDay),traffic:pick(saved.streetTraffic,Object.keys(LEVELS),'full'),
  volume:Number.isFinite(saved.streetVolume)?Math.max(0,Math.min(1,saved.streetVolume)):.6
};

let stage=null,built='',router=null,game=null,guide=null,view='start',tick=0,startTick=0,countdown=0,flipped=0,manual=false,acc=0,last=performance.now(),cameraYaw=0,cameraSnap=true,bumpAt=-1e9,offRoute=0;
const stats={miss:0,crash:0,top:0,metres:0};
const clock=()=>(tick-startTick)*FIXED_DT*1000;

// ---- Things that belong to the current run: route ribbon, target marker, charms.
const ribbonMaterial=new THREE.MeshBasicMaterial({color:0x52f0c8,transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
const ribbon=new THREE.Mesh(new THREE.BufferGeometry(),ribbonMaterial);ribbon.frustumCulled=false;scene.add(ribbon);
function drawRibbon(path){
  const v=[];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],d=distance(a,b)||1,nx=-(b.z-a.z)/d*.22,nz=(b.x-a.x)/d*.22;
    v.push(a.x+nx,.03,a.z+nz,b.x+nx,.03,b.z+nz,b.x-nx,.03,b.z-nz,a.x+nx,.03,a.z+nz,b.x-nx,.03,b.z-nz,a.x-nx,.03,a.z-nz);
  }
  ribbon.geometry.dispose();ribbon.geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  ribbon.visible=v.length>0;
}
const marker=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.2,2.4,28,1,true),new THREE.MeshBasicMaterial({color:0x7dffb0,transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true}));
scene.add(marker);
const line=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));scene.add(line);
function drawStartLine({start,yaw}){
  const right={x:Math.cos(yaw),z:-Math.sin(yaw)},forward={x:-Math.sin(yaw),z:-Math.cos(yaw)},v=[],c=[];
  for(let i=-4;i<4;i++)for(let j=0;j<2;j++){
    const shade=(i+j+8)%2?.01:.9,at=(a,b)=>[start.x+right.x*a+forward.x*b,.035,start.z+right.z*a+forward.z*b],x0=i*.8,x1=x0+.8,z0=(j-1)*.8,z1=z0+.8;
    for(const p of [at(x0,z0),at(x1,z0),at(x1,z1),at(x0,z0),at(x1,z1),at(x0,z1)]){v.push(...p);c.push(shade,shade,shade);}
  }
  line.geometry.dispose();line.geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3)).setAttribute('color',new THREE.Float32BufferAttribute(c,3));
}
// 平安符: a small red pouch with a gold band and cord.
const charmMesh=(()=>{
  const v=[],c=[],quad=(p,rgb)=>{for(const i of [0,1,2,0,2,3]){v.push(...p[i]);c.push(...rgb);}};
  const slab=(w,h,d,y,rgb)=>{const x=w/2,z=d/2;for(const s of [1,-1]){quad([[-x*s,y,z*s],[x*s,y,z*s],[x*s,y+h,z*s],[-x*s,y+h,z*s]],rgb);quad([[x*s,y,z*s],[x*s,y,-z*s],[x*s,y+h,-z*s],[x*s,y+h,z*s]],rgb.map(k=>k*.75));}quad([[-x,y+h,z],[x,y+h,z],[x,y+h,-z],[-x,y+h,-z]],rgb);};
  slab(1,1.25,.28,0,[.72,.03,.03]);slab(1.06,.2,.32,.86,[1,.62,.08]);slab(.42,.62,.31,.16,[1,.72,.16]);slab(.1,.55,.1,1.25,[1,.62,.08]);
  const mesh=new THREE.InstancedMesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3)).setAttribute('color',new THREE.Float32BufferAttribute(c,3)),new THREE.MeshBasicMaterial({vertexColors:true}),12);
  mesh.count=0;mesh.frustumCulled=false;scene.add(mesh);return mesh;
})();
// The best lap drives along as a pale outline.
const ghostMesh=(()=>{
  const v=[],slab=(w0,w1,y0,y1,a0,b0,a1,b1)=>{
    const p=[[-w0,y0,a0],[w0,y0,a0],[w0,y0,b0],[-w0,y0,b0],[-w1,y1,a1],[w1,y1,a1],[w1,y1,b1],[-w1,y1,b1]];
    for(const [a,b,c,d] of [[4,7,6,5],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]])for(const i of [a,b,c,a,c,d])v.push(...p[i]);
  };
  slab(.84,.8,.25,.82,-2,2,-1.95,1.95);slab(.72,.56,.82,1.28,-.75,1.35,-.15,.95);
  const mesh=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3)),new THREE.MeshBasicMaterial({color:0xbfeaff,transparent:true,opacity:.34,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true}));
  mesh.visible=false;mesh.frustumCulled=false;scene.add(mesh);return mesh;
})();
const recorder=makeRecorder();
let ghost=null,lapTick=0,delta=null;
const dummy=new THREE.Object3D();

// ---- Traffic the car can hit. Scooters and people swerve away instead.
const traffic=Array.from({length:8},()=>({body:new CANNON.Body({type:CANNON.Body.KINEMATIC,mass:0,collisionFilterGroup:2,shape:new CANNON.Box(new CANNON.Vec3(.87,.7,2.1))}),vehicle:null}));
const clearTraffic=()=>{for(const t of traffic)if(t.vehicle){physics.removeBody(t.body);t.vehicle=null;}};
function syncTraffic(p){
  const near=v=>v.on&&v.solid&&Math.abs(v.x-p.x)<26&&Math.abs(v.z-p.z)<26;
  for(const t of traffic)if(t.vehicle&&!near(t.vehicle)){physics.removeBody(t.body);t.vehicle=null;}
  for(const v of stage.life.cars){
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

// ---- Stage and mode set-up.
const district=()=>DISTRICTS[choice.district];
function prepare(){
  const courses=district().courses;
  if(!courses.some(c=>c.id===choice.course))choice.course=courses[0].id;
  // Laps use the route's own streets; the open modes unlock every street.
  const open=choice.mode!=='race',want=[choice.district,open&&!district().sameTown?'open':choice.course,open].join();
  if(want!==built){
    clearTraffic();stage?.dispose();
    stage=buildStage(scene,physics,district(),{courseId:open&&!district().sameTown?courses[0].id:choice.course,open,touch});
    router=makeRouter(stage.layout.roads);built=want;drawMapBase();street.setPlaces(stage.layout);
  }
  stage.light(choice.time);
}
function place(position,yaw){
  car.reset({x:position.x,y:1.2,z:position.z},yaw);
  stage.streamWalls(position);
  for(let i=0;i<50;i++)physics.step(FIXED_DT);
  car.velocity.setZero();cameraYaw=yaw;cameraSnap=true;flipped=0;
}
function follow(target){
  guide=makeGuide(smooth(router.route(car.position,target)));drawRibbon(guide.path);offRoute=0;
}
// Does the way to this place start behind the car?
const behind=(_,to)=>{const path=router.route(car.position,to),n=path.find(p=>distance(p,path[0])>2);readPlayer();return Boolean(n)&&(n.x-path[0].x)*player.fx+(n.z-path[0].z)*player.fz<0;};
function newGame(){
  const {circuit,layout}=stage;
  for(const k in stats)stats[k]=0;
  bestShown.at=-1;
  line.visible=choice.mode==='race';charmMesh.count=0;$('info').dataset.pace='';
  if(choice.mode==='race'){
    ghost=readGhosts(localStorage)[choice.course]??null;delta=null;lapTick=0;recorder.restart();
    game=makeRace(circuit,choice.laps,ghost?.splits);guide=makeGuide(circuit.path,{closed:true});drawRibbon(circuit.path);drawStartLine(circuit);
  }else if(choice.mode==='free'){
    const spots=pickSpots(layout.roads,12,choice.district==='luzhou'?1872:324,{barriers:layout.barriers});
    game=makeHunt(spots,readProgress(localStorage)[choice.district+'Charms']??[]);
    if(!game.left.length)game=makeHunt(spots,[]);
  }else{
    const spots=pickSpots(layout.roads,40,2026,{gap:34,barriers:layout.barriers,prefer:r=>r.look==='market'?1:.55});
    game=makeDelivery(spots,Math.floor(performance.now())%99991+1,(a,b)=>makeGuide(router.route(a,b)).total,behind);
  }
}
function restart(){
  prepare();refreshChoices();input.clear();newGame();
  place(stage.circuit.start,stage.circuit.yaw);
  if(choice.mode==='free'){
    // Set off facing the first charm.
    follow(game.nearest(car.position));const way=guide.direction();
    place(stage.circuit.start,Math.atan2(-way.x,-way.z));
  }
  if(choice.mode==='delivery'){game.start(car.position);follow(game.target);}
  clearTraffic();stage.life.restart(readPlayer(),LEVELS[choice.traffic]);
  countdown=straight||choice.mode==='free'?0:Math.round(3/FIXED_DT);
  startTick=tick;acc=0;last=performance.now();
  if(choice.mode==='race')game.begin(0);
  view=null;ui.show(null);
  if(choice.mode==='free')toast('找找看，平安符藏在街上',2.6);
}
function menu(){
  view='start';input.clear();prepare();
  if(!game){newGame();place(stage.circuit.start,stage.circuit.yaw);stage.life.restart(readPlayer(),LEVELS[choice.traffic]);}
  toast('',0);refreshChoices();ui.show('start');
}
function recordText(){
  if(choice.mode==='race'){const best=readRecords(localStorage)[choice.course];return best?`最佳單圈 ${formatTime(best)}`:'還沒有單圈紀錄';}
  const p=readProgress(localStorage);
  if(choice.mode==='delivery'){const best=p[choice.district+'Delivery'];return best?`最高收入 $${best}`:'還沒有外送紀錄';}
  return `平安符 ${(p[choice.district+'Charms']??[]).length}/12`;
}
const refreshChoices=()=>ui.setChoices({...choice,courses:district().courses,record:recordText()});

function recover(){
  if(!stage||view)return;
  input.clear();
  if(choice.mode==='race'){
    const n=game.tracker.next,gates=stage.circuit.gates;
    if(!n)return place(stage.circuit.start,stage.circuit.yaw);
    return place(gates[n-1],Math.atan2(gates[n-1].x-gates[n].x,gates[n-1].z-gates[n].z));
  }
  const s=router.snap(car.position),a=s.road.a,b=s.road.b;
  place(s.at,Math.atan2(a.x-b.x,a.z-b.z));
}

// ---- One 60 Hz step.
function nearMiss(){
  stats.miss++;
  const d=car.drive;d.gauge=Math.min(1,(d.gauge||0)+.25);
  if(d.gauge>=1&&d.charges<2){d.charges++;d.gauge=0;}
  if(choice.mode==='delivery')game.tip(10);
  toast('驚險閃過！氮氣 +',1.1);audio.beep(860,.07,.045);
}
function finish(){
  input.clear();view='result';
  const common=[['極速',`${Math.round(stats.top*3.6)} km/h`],['驚險閃過',`${stats.miss} 次`],['碰撞',`${stats.crash} 次`]];
  if(choice.mode==='race'){
    const r=game.result();
    ui.result({title:game.fresh?'新紀錄！':'完賽',rank:r.rank,main:formatTime(r.total),fresh:game.fresh,rows:[['最佳單圈',formatTime(r.best)],['歷來最佳',formatTime(readRecords(localStorage)[choice.course])],...common]});
    audio.finishStinger(r.rank,game.fresh);
  }else{
    const r=game.result(),key=choice.district+'Delivery',best=readProgress(localStorage)[key]??0,fresh=r.money>best;
    if(fresh)saveProgress(localStorage,{[key]:r.money});
    ui.result({title:fresh?'新紀錄！':'收工',rank:r.rank,main:`$${r.money}`,fresh,rows:[['送達',`${r.orders} 單`],['逾時',`${r.late} 單`],['最高收入',`$${Math.max(best,r.money)}`],...common]});
    audio.finishStinger(r.rank,fresh);
  }
}
function advance(p,speed){
  if(choice.mode==='race'){
    const e=game.update(p,clock());
    recorder.add(p,Math.atan2(-player.fx,-player.fz));lapTick++;
    if(e?.type==='gate'){audio.beep(720,.05,.04);delta=e.delta;}
    if(e?.type==='lap'){
      if(saveBest(localStorage,choice.course,e.time)){game.fresh=true;ghost={ms:Math.round(e.time),splits:e.splits.map(Math.round),path:recorder.data};saveGhost(localStorage,choice.course,ghost);}
      recorder.restart();lapTick=0;delta=null;
      audio.beep(990,.3);
      if(e.done)return finish();
      toast(`第 ${game.times.length} 圈 ${formatTime(e.time)}`,2.6);
    }
  }else if(choice.mode==='free'){
    const e=game.update(p);
    if(e){
      saveProgress(localStorage,{[choice.district+'Charms']:game.found});
      audio.success();toast(e.done?'12 個平安符都找到了！':`平安符 ${game.count}/12`,e.done?5:2);
      const t=game.nearest(p);if(t)follow(t);else{guide=null;drawRibbon([]);}
    }
  }else{
    const e=game.update(p,clock(),speed);
    if(e?.type==='over')return finish();
    if(e){
      if(e.type==='pickup'){toast(`拿到${e.dish}，趁熱送到！`,2);audio.checkpoint(1,3);}
      else if(e.type==='paid'){toast(`+$${e.pay}${e.streak>1?`　連送 ${e.streak}`:''}`,2);audio.success();}
      else{toast('太慢了，客人取消',2,'bad');audio.beep(220,.25,.05);}
      follow(game.target);
    }
  }
  // Re-plan when the player takes another street.
  if(choice.mode!=='race'&&guide&&tick%20===0){offRoute=guide.update(p)>16?offRoute+1:0;if(offRoute>2)follow(choice.mode==='free'?game.nearest(p):game.target);}
}
function step(intent){
  tick++;
  if(countdown>0){
    countdown--;startTick=tick;
    if(countdown%60===59)audio.beep(520,.12);
    if(countdown===0){audio.beep(880,.25);toast('GO！',1);}
    intent={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:false};
  }
  intent=brakeDrift(intent,Math.hypot(car.velocity.x,car.velocity.z)*3.6);
  for(const e of stage.life.step(FIXED_DT,readPlayer())){
    if(e.type==='miss')nearMiss();else if(e.type==='honk')street.horn();
  }
  syncTraffic(car.position);
  car.setInput(intent);car.update(FIXED_DT,false);physics.step(FIXED_DT);
  for(const c of physics.contacts){
    const other=c.bi===car.chassisBody?c.bj:c.bj===car.chassisBody?c.bi:null,hit=other&&traffic.find(t=>t.body===other);
    if(!hit?.vehicle)continue;
    stage.life.hit(hit.vehicle);
    if(tick-bumpAt>45){stats.crash++;audio.impact(Math.min(1,Math.hypot(car.velocity.x,car.velocity.z)/14));}
    bumpAt=tick;
  }
  const braking=countdown===0&&(intent.throttle<0||intent.brakeOnly)&&forwardSpeed()>.5;
  if(braking!==brakeLights.visible){brakeLights.visible=braking;$('dash').classList.toggle('braking',braking);}
  const p=car.position,q=car.quaternion,speed=Math.hypot(car.velocity.x,car.velocity.z);
  stats.top=Math.max(stats.top,speed);stats.metres+=speed*FIXED_DT;
  if(tick%8===0)stage.streamWalls(p);
  flipped=1-2*(q.x*q.x+q.z*q.z)<.25?flipped+1:0;
  if(flipped>90||p.y<-4){recover();return;}
  if(countdown===0)advance(p,speed);
}
function forwardSpeed(){
  const v=car.velocity,q=car.quaternion;
  // Forward of the car is local -Z.
  return -(v.x*2*(q.x*q.z+q.w*q.y)+v.z*(1-2*(q.x*q.x+q.y*q.y)));
}

// ---- Camera.
const forwardVector=new THREE.Vector3(),ray=new CANNON.RaycastResult(),from=new CANNON.Vec3(),to=new CANNON.Vec3();
let orbit=0;const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
function updateCamera(dt){
  const p=car.position,v=car.velocity,speed=Math.hypot(v.x,v.z);
  forwardVector.set(0,0,-1).applyQuaternion(car.visualRoot.quaternion);
  let yaw=Math.atan2(-forwardVector.x,-forwardVector.z);
  if(view==='start'){
    // Behind the menu the camera drifts slowly to and fro beside the car.
    if(!still)orbit+=dt*.16;const a=yaw+Math.PI+.62+Math.sin(orbit)*.3,r=5.6;
    camera.position.set(p.x-Math.sin(a)*r,p.y+1.7,p.z-Math.cos(a)*r);camera.lookAt(p.x,p.y+.9,p.z);
    camera.fov=54;
    // Keep the car clear of the panel, which sits on the left of a wide screen.
    if(innerWidth>640)camera.setViewOffset(innerWidth,innerHeight,-innerWidth*.24,0,innerWidth,innerHeight);else camera.setViewOffset(innerWidth,innerHeight,0,innerHeight*.3,innerWidth,innerHeight);
    return;
  }
  if(camera.view?.enabled)camera.clearViewOffset();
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

// ---- Minimap: streets once per stage, then the live markers on top.
const map=$('map'),ctx=map.getContext('2d'),base=document.createElement('canvas');
base.width=map.width;base.height=map.height;
let mapScale=1,project=()=>[0,0];
function drawMapBase(){
  const {area,layout,circuit}=stage;
  mapScale=(map.width-14)/Math.max(area.maxX-area.minX,area.maxZ-area.minZ);
  project=p=>[map.width/2+(p.x-(area.minX+area.maxX)/2)*mapScale,map.height/2+(p.z-(area.minZ+area.maxZ)/2)*mapScale];
  const g=base.getContext('2d');g.clearRect(0,0,base.width,base.height);g.lineCap='round';g.strokeStyle='#8b979d';
  for(const r of layout.roads){g.lineWidth=Math.max(2,r.half*2*mapScale);g.beginPath();g.moveTo(...project(r.a));g.lineTo(...project(r.b));g.stroke();}
  stage.trace=circuit.path;
}
const dot=(p,r,fill)=>{ctx.fillStyle=fill;ctx.beginPath();ctx.arc(...project(p),r,0,Math.PI*2);ctx.fill();};
const target=()=>choice.mode==='free'?game.nearest(car.position):game?.target;
const ARROWS={left:'↰',right:'↱',straight:'⬆',finish:'⚑'};
function hud(){
  readPlayer();
  const p=car.position,ms=clock();
  $('speed').textContent=Math.round(Math.hypot(car.velocity.x,car.velocity.z)*3.6);
  $('nitroBar').style.width=`${Math.round(Math.max(0,Math.min(1,car.nitro))*100)}%`;
  $('charges').textContent='●'.repeat(car.nitroCharges)+'○'.repeat(Math.max(0,2-car.nitroCharges));
  if(choice.mode==='race'){
    $('courseName').textContent=`${stage.course.name} · ${Math.round(stage.circuit.length)} m`;
    $('lapTime').textContent=formatTime(game.lapTime(ms));
    $('gates').textContent=`第 ${game.lap}/${game.laps} 圈 · 檢查點 ${game.tracker.next}/${game.tracker.total}`;
    $('more').textContent=`最佳 ${formatTime(readBest())}${delta===null?'':`　${delta<0?'快':'慢'} ${(Math.abs(delta)/1000).toFixed(2)} 秒`}`;
    $('info').dataset.pace=delta===null?'':delta<0?'ahead':'behind';
  }else if(choice.mode==='free'){
    $('courseName').textContent=`${district().name} · 自由探索`;$('lapTime').textContent=`平安符 ${game.count}/12`;
    $('gates').textContent=`已開 ${(stats.metres/1000).toFixed(1)} km`;$('more').textContent='';
  }else{
    const left=game.left(ms),order=game.orderLeft(ms);
    $('courseName').textContent=game.stage==='drop'?`送${game.dish}`:'去接下一單';$('lapTime').textContent=`$${game.money}`;
    $('gates').textContent=`剩 ${Math.floor(left/60000)}:${String(Math.floor(left/1000)%60).padStart(2,'0')} · 連送 ${game.streak}`;
    $('more').textContent=game.stage==='drop'?`這單還有 ${Math.ceil(order/1000)} 秒`:'';
    $('info').classList.toggle('hurry',game.stage==='drop'&&order<6000);
  }
  const next=guide?.next(),t=target();
  $('guide').hidden=!next;
  if(next){
    const way=guide.direction(),back=way.x*player.fx+way.z*player.fz<-.5;
    $('arrow').textContent=back?'↩':ARROWS[next.side];
    $('gateDistance').textContent=back?'回頭':next.side==='straight'?'直行':`${next.distance} m`;
  }
  if(countdown>0)$('toast').textContent=String(Math.ceil(countdown*FIXED_DT));else ui.fadeToast();
  ctx.clearRect(0,0,map.width,map.height);ctx.drawImage(base,0,0);
  if(guide){ctx.strokeStyle='#52f0c8';ctx.lineWidth=1.8;ctx.beginPath();guide.path.forEach((q,i)=>i%3?0:i?ctx.lineTo(...project(q)):ctx.moveTo(...project(q)));ctx.stroke();}
  if(choice.mode==='free')for(const c of game.left)dot(c,2.6,'#ff6a4d');
  if(t)dot(t,4,'#ffd34d');
  dot(p,3.6,'#ff4d5a');
}
let bestShown={id:'',ms:NaN,at:-1};
function readBest(){if(bestShown.id!==choice.course||bestShown.at!==game.times.length)bestShown={id:choice.course,ms:readRecords(localStorage)[choice.course],at:game.times.length};return bestShown.ms;}

function render(dt){
  car._syncVisuals();updateCamera(dt);stage.street.update(car.position,readPlayer());stage.agents.update(camera.position,stage.viewRange*1.1);
  if(guide)guide.update(car.position);
  const t=target();marker.visible=Boolean(t)&&view!=='start';if(t)marker.position.set(t.x,1.2,t.z);
  if(choice.mode==='free'&&view!=='start'){
    const spin=performance.now()/600;let n=0;
    for(const c of game.left){dummy.position.set(c.x,1.05+Math.sin(spin*1.6+n)*.12,c.z);dummy.rotation.set(0,spin+n,0);dummy.updateMatrix();charmMesh.setMatrixAt(n++,dummy.matrix);}
    charmMesh.count=n;charmMesh.instanceMatrix.needsUpdate=true;
  }else charmMesh.count=0;
  const g=choice.mode==='race'&&view!=='start'&&view!=='result'?ghostAt(ghost?.path,lapTick):null;
  // Fades from the path of a car that is right on top of it.
  ghostMesh.visible=Boolean(g)&&countdown===0;
  if(g){ghostMesh.position.set(g.x,0,g.z);ghostMesh.rotation.y=g.yaw;ghostMesh.material.opacity=Math.max(0,Math.min(.36,(distance(g,car.position)-1.5)*.12));}
  ribbon.visible=view!=='start'&&Boolean(guide);
  renderer.render(scene,camera);if(view!=='start')hud();
}
// Slower phones get a slightly coarser picture instead of a stutter; the choice
// only ever steps down, so it cannot flicker between two sizes.
const pace={sum:0,n:0,ratio:renderer.getPixelRatio()};
function adapt(elapsed){
  if(view!==null||qa||elapsed>.2)return;
  pace.sum+=elapsed;
  if(++pace.n<120)return;
  const mean=pace.sum/pace.n;pace.sum=pace.n=0;
  if(mean>1/42&&pace.ratio>.7){pace.ratio=Math.max(.7,pace.ratio*.85);renderer.setPixelRatio(pace.ratio);}
}
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();

// ---- Buttons and keys.
const pause=()=>{if(view===null){view='pause';input.clear();ui.show('pause');}};
const resume=()=>{if(view==='pause'){view=null;acc=0;last=performance.now();ui.show(null);}};
const change=patch=>{Object.assign(choice,patch);game=null;menu();};
ui.on('start',restart);ui.on('restart',restart);ui.on('menu',()=>{game=null;menu();});ui.on('pause',pause);ui.on('resume',resume);
ui.on('recover',recover);
ui.on('district',id=>change({district:id,course:null}));ui.on('mode',id=>change({mode:id}));ui.on('course',id=>change({course:id}));
ui.on('laps',n=>{choice.laps=Number(n);});
ui.on('time',mode=>{choice.time=mode;stage.light(mode);remember({timeOfDay:mode});});
ui.on('traffic',id=>{choice.traffic=id;remember({streetTraffic:id});clearTraffic();stage.life.restart(readPlayer(),LEVELS[id]);});
ui.on('volume',v=>{choice.volume=v;remember({streetVolume:v});audio.setVolume(v*.7);});
addEventListener('keydown',e=>{
  if(e.repeat)return;
  if(e.code==='KeyR'&&view===null)recover();
  if(e.code==='Escape'){if(view===null)pause();else if(view==='pause')resume();}
});
// Another tab in front: pause, and stop the sound, since no frame will run to fade it.
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(!straight)pause();audio.ctx?.suspend();}else audio.ctx?.resume();
});
for(const b of document.querySelectorAll('#board button'))b.addEventListener('click',()=>audio.beep(540,.035,.03));
const wake=()=>audio.init().then(()=>audio.setVolume(choice.volume*.7)).catch(()=>{});
addEventListener('keydown',wake,{once:true});addEventListener('pointerdown',wake,{once:true});

const IDLE={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true};
function frame(now){
  const elapsed=Math.min(.25,Math.max(0,(now-last)/1000));last=now;
  if(!manual){
    if(view===null){
      acc=Math.min(.25,acc+elapsed);
      const intent=input.sample();
      while(view===null&&acc+1e-9>=FIXED_DT){step(intent);acc=Math.max(0,acc-FIXED_DT);}
      audio.update(Math.hypot(car.velocity.x,car.velocity.z)*3.6,intent.throttle,car.nitroActive);
    }else{
      audio.update(0,0,false,0);
      // The street stays alive behind the menu and the results.
      if(view!=='pause'){acc=Math.min(.1,acc+elapsed);while(acc>=FIXED_DT){stage.life.step(FIXED_DT,readPlayer());acc-=FIXED_DT;}}
    }
    street.update(elapsed,readPlayer(),stage.life.cars,choice.time,view==='pause');
    adapt(elapsed);
    render(elapsed);
  }
  requestAnimationFrame(frame);
}
prepare();
if(straight)restart();else menu();
render(FIXED_DT);
$('loading').hidden=true;
// Test-only hook, available with ?qa.
if(qa)window.__SANCHONG__={car,renderer,scene,camera,traffic,choice,
  step,render,restart,recover,follow,
  get course(){return stage.course;},get circuit(){return stage.circuit;},get layout(){return stage.layout;},get street(){return stage.street;},get life(){return stage.life;},get agents(){return stage.agents;},
  sounds:street,audio,
  get game(){return game;},get ghost(){return {saved:Boolean(ghost),visible:ghostMesh.visible};},get guide(){return guide;},get view(){return view;},
  carSize:()=>drawnSize(car),
  get braking(){return brakeLights.visible;},
  freeze(){manual=true;input.clear();},
  place(position,yaw){place(position,yaw);render(FIXED_DT);},
  get memory(){return {...renderer.info.memory,bodies:physics.bodies.length,objects:scene.children.length};},
  get state(){return {countdown,liveWalls:stage.walls.filter(w=>w.live).length};}
};
requestAnimationFrame(frame);
