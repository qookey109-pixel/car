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
import {makeChaseCamera,makeRouteMarks,makeTraffic} from './parts.js';
import {MODES,ghostAt,makeRecorder,readGhosts,saveGhost,makeDelivery,makeHunt,makeRace,pickSpots,readProgress,saveProgress} from './modes.js';

const params=new URLSearchParams(location.search),qa=params.has('qa'),straight=qa&&!params.has('menu'),touch=matchMedia('(pointer:coarse)').matches;
const ui=buildUI(document.body,DISTRICTS),{$,toast}=ui;

let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(error){$('loading').textContent='這個瀏覽器沒有開啟 3D 繪圖，請換一個瀏覽器，或到設定打開硬體加速';throw error;}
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

let stage=null,built='',router=null,game=null,guide=null,view='start',tick=0,startTick=0,countdown=0,flipped=0,manual=false,acc=0,last=performance.now(),bumpAt=-1e9,offRoute=0;
const stats={miss:0,crash:0,top:0,metres:0};
const clock=()=>(tick-startTick)*FIXED_DT*1000;

const {ribbon,drawRibbon,marker,line,drawStartLine,charmMesh,drawCharms,ghostMesh}=makeRouteMarks(scene),chase=makeChaseCamera(camera,car,physics);
const traffic=makeTraffic(physics);
const recorder=makeRecorder();
let ghost=null,lapTick=0,delta=null;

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
    traffic.clear();stage?.dispose();
    stage=buildStage(scene,physics,district(),{courseId:open&&!district().sameTown?courses[0].id:choice.course,open,touch});
    router=makeRouter(stage.layout.roads);built=want;drawMapBase();street.setPlaces(stage.layout);
  }
  lights();
}
function lights(){stage.light(choice.time);car.headlight.intensity=choice.time==='night'?34:choice.time==='evening'?16:0;}
function place(position,yaw){
  car.reset({x:position.x,y:1.2,z:position.z},yaw);
  stage.streamWalls(position);
  for(let i=0;i<50;i++)physics.step(FIXED_DT);
  car.velocity.setZero();chase.aim(yaw);flipped=0;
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
  traffic.clear();stage.life.restart(readPlayer(),LEVELS[choice.traffic]);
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
  traffic.sync(car.position,stage.life.cars);
  car.setInput(intent);car.update(FIXED_DT,false);physics.step(FIXED_DT);
  for(const c of physics.contacts){
    const other=c.bi===car.chassisBody?c.bj:c.bj===car.chassisBody?c.bi:null,hit=other&&traffic.slots.find(t=>t.body===other);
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
  car._syncVisuals();chase.update(dt,{view});stage.street.update(car.position,readPlayer());stage.agents.update(camera.position,stage.viewRange*1.1);
  if(guide)guide.update(car.position);
  const t=target();marker.visible=Boolean(t)&&view!=='start';if(t)marker.position.set(t.x,1.2,t.z);
  if(choice.mode==='free'&&view!=='start'){
    drawCharms(game.left,performance.now()/600);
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
ui.on('time',mode=>{choice.time=mode;lights();remember({timeOfDay:mode});});
ui.on('traffic',id=>{choice.traffic=id;remember({streetTraffic:id});traffic.clear();stage.life.restart(readPlayer(),LEVELS[id]);});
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
if(qa)window.__SANCHONG__={car,renderer,scene,camera,traffic:traffic.slots,choice,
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
