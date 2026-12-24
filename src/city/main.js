// 三蘆 as one open city: no menu, the page opens with the car on the street. Races,
// deliveries, landmarks and charms are places on the map to drive up to.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import '../street/page.css';
import './city.css';
import MAP from '../../data/sanlu/open-map.json';
import {VehicleController} from '../vehicle/VehicleController.js';
import {Input} from '../core/Input.js';
import {FIXED_DT} from '../vehicle/VectorDrive.js';
import {AudioManager} from '../audio/AudioManager.js';
import {StreetSounds} from '../audio/StreetSounds.js';
import {distance,formatTime,readRecords,saveBest} from '../sanchong/courses.js';
import {addBrakeLights,drawnSize,fitStreetCar} from '../sanchong/streetCar.js';
import {makeBrakeDriftKey} from '../sanchong/controls.js';
import {inside,solidFootprint} from '../sanchong/layout.js';
import {buildTown} from '../street/town.js';
import {buildAgents,placeSignals} from '../street/agents.js';
import {makeGuide,makeRouter,smooth} from '../street/nav.js';
import {makeChaseCamera,makeRouteMarks,makeTraffic} from '../street/parts.js';
import {ghostAt,makeDelivery,makeHunt,makeRace,makeRecorder,readGhosts,readProgress,saveGhost,saveProgress} from '../street/modes.js';
import {buildNetwork} from './network.js';
import {buildCityLayout,insideOutline,makeIndex} from './layout.js';
import {buildCityScene} from './CityScene.js';
import {buildMaps,ICONS} from './map.js';
import {START_AT,TRIP,buildActivities,clockText,makeAreas,makeStamps,partOfDay,weatherAt} from './activities.js';
import {makeCountdowns,makeRain} from './effects.js';
import {buildUI} from './ui.js';

const params=new URLSearchParams(location.search),qa=params.has('qa'),touch=matchMedia('(pointer:coarse)').matches;
const ui=buildUI(document.body),{$,toast}=ui,say=text=>{$('loading').textContent=text;},breathe=()=>new Promise(r=>setTimeout(r,0));

let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(error){say('這個瀏覽器沒有開啟 3D 繪圖，請換一個瀏覽器，或到設定打開硬體加速');throw error;}
renderer.setPixelRatio(Math.min(1.35,devicePixelRatio));renderer.outputColorSpace=THREE.SRGBColorSpace;$('view').append(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(62,1,.35,touch?420:640);
const physics=new CANNON.World({gravity:new CANNON.Vec3(0,-9.82,0)});physics.broadphase=new CANNON.SAPBroadphase(physics);
physics.defaultContactMaterial.friction=.28;physics.defaultContactMaterial.restitution=.015;
const car=new VehicleController(scene,physics),input=new Input(),audio=new AudioManager().attachVehicle(car),street=new StreetSounds(audio);
try{await car.ready;}catch(error){say('車子沒有載入成功，請重新整理頁面');throw error;}
fitStreetCar(car);
const brakeLights=addBrakeLights(car),brakeDrift=makeBrakeDriftKey();

// ---- Settings, shared with the other pages where the meaning is the same.
const SETTINGS='neon-racer-settings',LEVELS={full:1,light:.45,off:0};
const preferences=()=>{try{const v=JSON.parse(localStorage.getItem(SETTINGS)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch{return {};}};
const remember=patch=>{try{localStorage.setItem(SETTINGS,JSON.stringify({...preferences(),...patch}));}catch{}};
const saved=preferences(),pick=(value,list,fallback)=>list.includes(value)?value:fallback;
const choice={time:pick(params.get('time')??saved.cityTime,['morning','evening','night'],''),weather:pick(params.get('weather')??saved.cityWeather,['晴','多雲','雨'],''),traffic:pick(saved.streetTraffic,Object.keys(LEVELS),'full'),
  volume:Number.isFinite(saved.streetVolume)?Math.max(0,Math.min(1,saved.streetVolume)):.6};

// ---- The city.
await breathe();
const network=buildNetwork(MAP),router=makeRouter(network.roads);say('正在鋪三重和蘆洲的街道…');await breathe();
const layout=buildCityLayout(network),range=touch?125:165;say('正在開店、亮燈、放人上街…');await breathe();
const life=buildTown(layout,{vehicles:touch?24:44,people:touch?32:72,buses:touch?2:4,reach:range,stream:true});
const lots=makeIndex();for(const b of [...layout.buildings,...layout.landmarks,...layout.corners])lots.addRect(b);
const signals=placeSignals(life.graph,layout,p=>!layout.roadNear(p,.3)&&!lots.near(p.x,p.z,.3).some(b=>inside(b,p,.2)));
const city=buildCityScene(scene,network,layout,signals,{touch}),agents=buildAgents(scene,{life,signals,buses:true}),counts=makeCountdowns(scene,{life,signals}),rain=makeRain(scene);
street.setPlaces(layout);
const activities=buildActivities(network,router),maps=buildMaps({mini:$('map'),big:$('big'),network,layout});
const {ribbon,drawRibbon,marker,line,drawStartLine,charmMesh,drawCharms,ghostMesh}=makeRouteMarks(scene),chase=makeChaseCamera(camera,car,physics),traffic=makeTraffic(physics);
line.visible=false;

const ground=new CANNON.Body({mass:0,material:new CANNON.Material('asphalt'),shape:new CANNON.Box(new CANNON.Vec3(4000,.1,4000)),position:new CANNON.Vec3(0,-.1,0)});physics.addBody(ground);
// Walls join the physics world only while the car is close to them.
const walls=makeIndex(48),live=new Map();
const wall=(b,h)=>walls.addRect({x:b.x,z:b.z,yaw:b.yaw,w:b.w,d:b.d,h});
layout.buildings.map(solidFootprint).forEach(b=>wall(b,6));for(const b of layout.props)wall(b,6);for(const b of layout.landmarks)wall(b,6);for(const b of layout.corners)wall(b,1.2);
for(const b of layout.walls)wall(b,5);for(const b of layout.barriers)wall(b,2.2);for(const b of layout.freeway.columns)wall(b,8);
function streamWalls(p){
  const want=new Set(walls.near(p.x,p.z,34));
  for(const [w,body] of live)if(!want.has(w)){physics.removeBody(body);live.delete(w);}
  for(const w of want)if(!live.has(w)){
    const body=new CANNON.Body({mass:0,shape:new CANNON.Box(new CANNON.Vec3(w.w/2,w.h/2,w.d/2)),position:new CANNON.Vec3(w.x,w.h/2,w.z)});body.quaternion.setFromEuler(0,w.yaw,0);physics.addBody(body);live.set(w,body);
  }
}

// ---- State. job: null while roaming, otherwise the race or delivery under way.
const progress=readProgress(localStorage),stamps=makeStamps(layout.landmarks,progress.sanluStamps??[]),hunt=makeHunt(activities.charms,progress.sanluCharms??[]),areaAt=makeAreas(network.areas);
const places=[...activities.routes,...activities.shops],recorder=makeRecorder(),stats={miss:0,crash:0,top:0,metres:0};
let view=null,job=null,nav=null,guide=null,offRoute=0,tick=0,startTick=0,countdown=0,flipped=0,manual=false,acc=0,last=performance.now(),bumpAt=-1e9,near=null,waited=0,ghost=null,lapTick=0,delta=null,minute=START_AT[choice.time||'morning'],mode='',sky='',streetName='';
const clock=()=>(tick-startTick)*FIXED_DT*1000,busy=()=>Boolean(job);
const player={x:0,z:0,vx:0,vz:0,fx:0,fz:-1,yaw:0};
function readPlayer(){
  const p=car.position,v=car.velocity,q=car.quaternion;player.x=p.x;player.z=p.z;player.vx=v.x;player.vz=v.z;
  const fx=-2*(q.x*q.z+q.w*q.y),fz=-(1-2*(q.x*q.x+q.y*q.y)),l=Math.hypot(fx,fz)||1;player.fx=fx/l;player.fz=fz/l;player.yaw=Math.atan2(-player.fx,-player.fz);return player;
}
function setSky(force){
  const m=choice.time||partOfDay(minute%1440),w=choice.weather||weatherAt(minute%1440,Math.floor(minute/1440)*2);
  if(!force&&m===mode&&w===sky)return;
  mode=m;sky=w;city.setTimeOfDay(m,w==='雨'?1:w==='多雲'?.45:0);agents.setNight(m==='night'?1:m==='evening'?.6:0);car.headlight.intensity=m==='night'?34:m==='evening'||w==='雨'?16:0;
}
function place(position,yaw){
  car.reset({x:position.x,y:1.2,z:position.z},yaw);streamWalls(position);
  for(let i=0;i<50;i++)physics.step(FIXED_DT);
  car.velocity.setZero();chase.aim(yaw);flipped=0;city.settle(position);
}
function follow(target){guide=makeGuide(smooth(router.route(car.position,target)));drawRibbon(guide.path);offRoute=0;}
function setNav(target){
  nav=target;if(!target){guide=null;drawRibbon([]);return;}
  follow(target);if(guide.total>25)toast(`導航：${target.name}`,1.6);
}
const behind=(_,to)=>{const path=router.route(car.position,to),n=path.find(p=>distance(p,path[0])>2);readPlayer();return Boolean(n)&&(n.x-path[0].x)*player.fx+(n.z-path[0].z)*player.fz<0;};
function recover(){
  if(view)return;input.clear();
  if(job?.kind==='race'){
    const n=job.game.tracker.next,{gates,start,yaw}=job.place.circuit;
    if(!n)return place(start,yaw);
    return place(gates[n-1],Math.atan2(gates[n-1].x-gates[n].x,gates[n-1].z-gates[n].z));
  }
  const s=router.snap(car.position),{a,b}=s.road;readPlayer();
  // Set down in the lane that keeps the way the car was facing.
  const yaw=Math.atan2(a.x-b.x,a.z-b.z),same=-Math.sin(yaw)*player.fx-Math.cos(yaw)*player.fz>=0?yaw:yaw+Math.PI,off=s.road.half*.42;
  place({x:s.at.x+Math.cos(same)*off,z:s.at.z-Math.sin(same)*off},same);
}

// ---- Activities.
function startJob(place_){
  input.clear();for(const k in stats)if(k!=='metres')stats[k]=0;nav=null;delta=null;view=null;ui.show(null);
  if(place_.kind==='race'){
    ghost=readGhosts(localStorage)[place_.id]??null;recorder.restart();lapTick=0;
    job={kind:'race',place:place_,fresh:false,game:makeRace(place_.circuit,1,ghost?.splits)};
    guide=makeGuide(place_.circuit.path,{closed:true});drawRibbon(place_.circuit.path);drawStartLine(place_.circuit);line.visible=true;
    place(place_.circuit.start,place_.circuit.yaw);traffic.clear();countdown=qa&&!params.has('count')?0:Math.round(3/FIXED_DT);startTick=tick;job.game.begin(0);
  }else{
    const spots=activities.stops.filter(s=>distance(s,place_)<620);
    job={kind:'delivery',place:place_,game:makeDelivery(spots,Math.floor(performance.now())%99991+1,(a,b)=>makeGuide(router.route(a,b)).total,behind,{drop:TRIP})};
    startTick=tick;job.game.start(car.position);follow(job.game.target);toast(`${place_.name} 開工，三分鐘`,2.4);audio.beep(720,.12);
  }
}
function endJob(){job=null;line.visible=false;countdown=0;guide=null;drawRibbon([]);$('info').dataset.pace='';}
function finish(){
  input.clear();view='result';const g=job.game,common=[['極速',`${Math.round(stats.top*3.6)} km/h`],['驚險閃過',`${stats.miss} 次`],['碰撞',`${stats.crash} 次`]];
  if(job.kind==='race'){
    const r=g.result();ui.result({title:job.fresh?'新紀錄！':job.place.name,rank:r.rank,main:formatTime(r.total),fresh:job.fresh,rows:[['歷來最佳',formatTime(readRecords(localStorage)[job.place.id])],...common]});audio.finishStinger(r.rank,job.fresh);
  }else{
    const r=g.result(),best=readProgress(localStorage).sanluDelivery??0,fresh=r.money>best;if(fresh)saveProgress(localStorage,{sanluDelivery:r.money});
    ui.result({title:fresh?'新紀錄！':'收工',rank:r.rank,main:`$${r.money}`,fresh,rows:[['送達',`${r.orders} 單`],['逾時',`${r.late} 單`],['最高收入',`$${Math.max(best,r.money)}`],...common]});audio.finishStinger(r.rank,fresh);
  }
}
function advance(p,speed){
  if(job?.kind==='race'){
    const g=job.game,e=g.update(p,clock());recorder.add(p,player.yaw);lapTick++;
    if(e?.type==='gate'){audio.beep(720,.05,.04);delta=e.delta;}
    if(e?.type==='lap'){
      if(saveBest(localStorage,job.place.id,e.time)){job.fresh=true;ghost={ms:Math.round(e.time),splits:e.splits.map(Math.round),path:recorder.data};saveGhost(localStorage,job.place.id,ghost);}
      return finish();
    }
  }else if(job){
    const g=job.game,e=g.update(p,clock(),speed);
    if(e?.type==='over')return finish();
    if(e){
      if(e.type==='pickup'){toast(`拿到${e.dish}，趁熱送到！`,2);audio.checkpoint(1,3);}
      else if(e.type==='paid'){toast(`+$${e.pay}${e.streak>1?`　連送 ${e.streak}`:''}`,2);audio.success();}
      else{toast('太慢了，客人取消',2,'bad');audio.beep(220,.25,.05);}
      follow(g.target);
    }
  }else{
    if(nav&&distance(p,nav)<(nav.reach??11)){const done=nav;setNav(null);if(!done.kind){toast(`到了，${done.name}`,2);audio.checkpoint(1,2);}}
    // Pulling up in a ring for a moment starts what it offers; so does the button.
    near=places.find(q=>distance(q,p)<7)??null;
    waited=near&&speed<1.2&&near!==parked?waited+FIXED_DT:0;if(!near)parked=null;
    if(waited>1.4)startJob(near);
  }
  // Things to find count whatever else is going on.
  const charm=hunt.update(p);
  if(charm){saveProgress(localStorage,{sanluCharms:hunt.found});audio.success();toast(charm.done?'平安符全部找到了！':`平安符 ${hunt.count}/${activities.charms.length}`,2);}
  if(tick%15===0){
    const stamp=stamps.update(p);if(stamp){saveProgress(localStorage,{sanluStamps:stamps.list});audio.checkpoint(1,2);toast(`到訪 ${stamp.name}　${stamps.count}/${stamps.total}`,2.2);}
    const {area,fresh}=areaAt(p);if(fresh&&!busy())ui.arrive(area.name,area.x<-120&&area.z<-360?'蘆洲區':area.x<0&&area.z<-380?'蘆洲區':'三重區');
    streetName=router.snap(p).road.name||'巷弄';
    if(!insideOutline(p,layout.outline)&&router.snap(p).d>24)recover();
  }
  if(guide&&job?.kind!=='race'&&tick%20===0){offRoute=guide.update(p)>16?offRoute+1:0;if(offRoute>2)follow(job?job.game.target:nav);}
}
let parked=null;
function nearMiss(){
  stats.miss++;const d=car.drive;d.gauge=Math.min(1,(d.gauge||0)+.25);if(d.gauge>=1&&d.charges<2){d.charges++;d.gauge=0;}
  if(job?.kind==='delivery')job.game.tip(10);toast('驚險閃過！氮氣 +',1.1);audio.beep(860,.07,.045);
}
// Come back tomorrow and the car is where it was left.
const park=()=>{if(!qa)saveProgress(localStorage,{sanluLast:[Math.round(player.x),Math.round(player.z),Math.round(player.yaw*100)/100]});};
addEventListener('pagehide',park);
function forwardSpeed(){const v=car.velocity;return v.x*player.fx+v.z*player.fz;}
function step(intent){
  tick++;minute+=FIXED_DT;
  if(countdown>0){
    countdown--;startTick=tick;if(countdown%60===59)audio.beep(520,.12);
    if(countdown===0){audio.beep(880,.25);toast('GO！',1);}
    intent={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:false};
  }
  intent=brakeDrift(intent,Math.hypot(car.velocity.x,car.velocity.z)*3.6);
  for(const e of life.step(FIXED_DT,readPlayer())){if(e.type==='miss')nearMiss();else if(e.type==='honk')street.horn();}
  traffic.sync(car.position,life.cars);car.setInput(intent);car.update(FIXED_DT,false);physics.step(FIXED_DT);
  for(const c of physics.contacts){
    const other=c.bi===car.chassisBody?c.bj:c.bj===car.chassisBody?c.bi:null,hit=other&&traffic.slots.find(t=>t.body===other);if(!hit?.vehicle)continue;
    life.hit(hit.vehicle);if(tick-bumpAt>45){stats.crash++;audio.impact(Math.min(1,Math.hypot(car.velocity.x,car.velocity.z)/14));}bumpAt=tick;
  }
  readPlayer();
  const braking=countdown===0&&(intent.throttle<0||intent.brakeOnly)&&forwardSpeed()>.5;if(braking!==brakeLights.visible){brakeLights.visible=braking;$('dash').classList.toggle('braking',braking);}
  const p=car.position,q=car.quaternion,speed=Math.hypot(car.velocity.x,car.velocity.z);stats.top=Math.max(stats.top,speed);stats.metres+=speed*FIXED_DT;
  if(tick%8===0)streamWalls(p);
  flipped=1-2*(q.x*q.x+q.z*q.z)<.25?flipped+1:0;if(flipped>90||p.y<-4){recover();return;}
  if(countdown===0)advance(p,speed);
}

// ---- Screen.
const ARROWS={left:'↰',right:'↱',straight:'⬆',finish:'⚑'},goal=()=>job?.kind==='race'?job.game.target:job?job.game.target:nav;
const icons=all=>{
  const list=places.map(q=>({...q,label:true})),p=car.position;
  for(const l of layout.landmarks)list.push({kind:l.kind,name:l.name,x:l.x,z:l.z,label:true,done:!stamps.has(l.name)&&all});
  // Charms show on the map once found, and on the minimap when close.
  activities.charms.forEach((c,i)=>{const got=hunt.has(i);if(all?got:!got&&distance(c,p)<170)list.push({kind:'charm',name:'平安符',x:c.x,z:c.z,done:got});});
  return list;
};
let signalAhead=null,slow=0;
// The next signal on this street, with the seconds left on it.
function findSignal(){
  signalAhead=null;let best=70;
  for(const s of signals)for(const arm of s.cluster.arms){
    const dx=s.p.x-player.x,dz=s.p.z-player.z,ahead=dx*player.fx+dz*player.fz,side=Math.abs(dx*player.fz-dz*player.fx);if(ahead<4||ahead>best||side>12)continue;
    const ox=arm.q.x-arm.p.x,oz=arm.q.z-arm.p.z,l=Math.hypot(ox,oz)||1;if((ox*player.fx+oz*player.fz)/l>-.8)continue;
    best=ahead;signalAhead={cluster:s.cluster,group:arm.group};
  }
}
function hud(){
  const p=car.position,ms=clock(),now=minute%1440;
  $('speed').textContent=Math.round(Math.hypot(car.velocity.x,car.velocity.z)*3.6);$('nitroBar').style.width=`${Math.round(Math.max(0,Math.min(1,car.nitro))*100)}%`;$('charges').textContent='●'.repeat(car.nitroCharges)+'○'.repeat(Math.max(0,2-car.nitroCharges));
  if(slow++%6===0){
    $('clock').textContent=clockText(now);$('weather').textContent=sky;$('area').textContent=areaAt(p).area?.name??'';$('street').textContent=streetName;
    $('job').hidden=!job;findSignal();
    ui.prompt(!job&&near?near.kind==='race'?`計時賽：${near.name}${readRecords(localStorage)[near.id]?`（最佳 ${formatTime(readRecords(localStorage)[near.id])}）`:''}`:`接外送：${near.name}`:'');
  }
  if(job?.kind==='race'){
    const g=job.game;$('jobName').textContent=`計時賽 · ${job.place.name}`;$('jobMain').textContent=formatTime(g.lapTime(ms));
    $('jobMore').textContent=`檢查點 ${g.tracker.next}/${g.tracker.total}${delta===null?'':`　${delta<0?'快':'慢'} ${(Math.abs(delta)/1000).toFixed(2)} 秒`}`;
  }else if(job){
    const g=job.game,left=g.left(ms);$('jobName').textContent=g.stage==='drop'?`送${g.dish}`:'去接下一單';$('jobMain').textContent=`$${g.money}`;
    $('jobMore').textContent=`剩 ${Math.floor(left/60000)}:${String(Math.floor(left/1000)%60).padStart(2,'0')}${g.stage==='drop'?` · 這單 ${Math.ceil(g.orderLeft(ms)/1000)} 秒`:''}`;$('job').classList.toggle('hurry',g.stage==='drop'&&g.orderLeft(ms)<6000);
  }
  const s=signalAhead&&life.signal(signalAhead.cluster,signalAhead.group);$('signal').hidden=!s;if(s){$('signal').dataset.light=s.light;$('signal').textContent=String(Math.ceil(s.left));}
  const next=guide?.next();$('guide').hidden=!next;
  if(next){const way=guide.direction(),back=way.x*player.fx+way.z*player.fz<-.5;$('arrow').textContent=back?'↩':ARROWS[next.side];$('gateDistance').textContent=back?'回頭':next.side==='straight'?'直行':`${next.distance} m`;$('guideName').textContent=!job&&nav?nav.name:'';}
  if(countdown>0)$('toast').textContent=String(Math.ceil(countdown*FIXED_DT));else ui.fadeToast();
  maps.drawMini({p,yaw:player.yaw,icons:icons(false),path:guide?.path,target:goal(),zoom:touch?.75:.9});
}
const beacons=places.map(()=>new THREE.Mesh(marker.geometry,marker.material));for(const b of beacons)scene.add(b);
function render(dt){
  car._syncVisuals();chase.update(dt,{view});setSky(false);
  city.update(car.position,readPlayer());city.train.update(dt,car.position,touch?270:430);agents.update(camera.position,range*1.1);counts.update(car.position);rain.update(dt,camera.position,sky==='雨');
  if(guide)guide.update(car.position);
  const t=goal();marker.visible=Boolean(t);if(t)marker.position.set(t.x,1.2,t.z);
  places.forEach((q,i)=>{const b=beacons[i];b.visible=!job&&q!==t&&distance(q,car.position)<range;if(b.visible)b.position.set(q.x,1.2,q.z);});
  drawCharms(hunt.left.filter(c=>distance(c,car.position)<range),performance.now()/600);
  const g=job?.kind==='race'&&view!=='result'?ghostAt(ghost?.path,lapTick):null;ghostMesh.visible=Boolean(g)&&countdown===0;
  if(g){ghostMesh.position.set(g.x,0,g.z);ghostMesh.rotation.y=g.yaw;ghostMesh.material.opacity=Math.max(0,Math.min(.36,(distance(g,car.position)-1.5)*.12));}
  ribbon.visible=Boolean(guide);renderer.render(scene,camera);hud();
}
// Slower phones get a slightly coarser picture instead of a stutter; it only steps down.
const pace={sum:0,n:0,ratio:renderer.getPixelRatio()};
function adapt(elapsed){
  if(view!==null||qa||elapsed>.2)return;pace.sum+=elapsed;if(++pace.n<120)return;
  const mean=pace.sum/pace.n;pace.sum=pace.n=0;if(mean>1/42&&pace.ratio>.7){pace.ratio=Math.max(.7,pace.ratio*.85);renderer.setPixelRatio(pace.ratio);}
}
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(view==='map'){maps.open(car.position);maps.draw();}}
addEventListener('resize',resize);resize();

// ---- Full map and panels.
function openMap(){
  if(view==='pause'||view==='result')return;view='map';input.clear();ui.show('map');maps.open(car.position);readPlayer();
  maps.draw({p:{x:player.x,z:player.z},yaw:player.yaw,icons:icons(true),path:guide?.path,target:goal()});
  $('progress').textContent=`到訪 ${stamps.count}/${stamps.total} · 平安符 ${hunt.count}/${activities.charms.length}`;$('clearNav').hidden=!nav||busy();$('mapHint').textContent=busy()?'活動進行中，結束後可以設定導航':'點地圖上任何地方設定導航';
}
const closeMap=()=>{if(view==='map'){view=null;acc=0;last=performance.now();ui.show(null);}};
function aimAt(target){if(busy())return;setNav(target);closeMap();}
maps.onPick=(p,reach)=>{const hit=icons(true).filter(i=>i.kind!=='charm').map(i=>({i,d:distance(i,p)})).sort((a,b)=>a.d-b.d)[0];
  if(hit&&hit.d<reach)return aimAt(targetOf(hit.i));const s=router.snap(p);if(s.d<220)aimAt({x:s.at.x,z:s.at.z,name:s.road.name||'巷弄'});};
const targetOf=i=>{const l=layout.landmarks.find(q=>q.name===i.name&&q.kind===i.kind);return l?{x:l.stop.x,z:l.stop.z,name:l.name}:{x:i.x,z:i.z,name:i.name,kind:i.kind,reach:6};};
for(const [title,kinds] of [['活動',['race','delivery']],['捷運站',['mrt']],['地標',['palace','temple','night','park','school','hospital']]]){
  const box=document.createElement('div'),h=document.createElement('h3');h.textContent=title;box.append(h);
  for(const i of [...places,...layout.landmarks].filter(i=>kinds.includes(i.kind))){const b=document.createElement('button');b.type='button';const dot=document.createElement('i');dot.textContent=ICONS[i.kind].glyph;dot.style.background=ICONS[i.kind].color;b.append(dot,i.name);b.addEventListener('click',()=>aimAt(targetOf(i)));box.append(b);}
  $('places').append(box);
}
const pause=()=>{if(view===null){view='pause';park();input.clear();ui.setChoices({...choice,busy:busy()});ui.show('pause');}},resume=()=>{if(view==='pause'){view=null;acc=0;last=performance.now();ui.show(null);}};
const roam=()=>{parked=job?.place??null;endJob();view=null;acc=0;last=performance.now();ui.show(null);};
ui.on('openMap',()=>view==='map'?closeMap():openMap());ui.on('closeMap',closeMap);ui.on('clearNav',()=>{setNav(null);closeMap();});ui.on('recover',recover);ui.on('pause',pause);ui.on('resume',resume);
ui.on('quit',()=>{view=null;roam();});ui.on('roam',roam);ui.on('again',()=>{const q=job.place;endJob();startJob(q);});ui.on('prompt',()=>{if(near&&!job)startJob(near);});
ui.on('time',v=>{choice.time=v;if(v)minute=START_AT[v];remember({cityTime:v});setSky(true);});ui.on('weather',v=>{choice.weather=v;remember({cityWeather:v});setSky(true);});
ui.on('traffic',v=>{choice.traffic=v;remember({streetTraffic:v});traffic.clear();life.restart(readPlayer(),LEVELS[v]);});ui.on('volume',v=>{choice.volume=v;remember({streetVolume:v});audio.setVolume(v*.7);});
addEventListener('keydown',e=>{
  if(e.repeat)return;
  if(e.code==='KeyR'&&view===null)recover();if(e.code==='KeyM'){if(view==='map')closeMap();else openMap();}
  if(e.code==='KeyH'&&view===null){street.horn();life.hoot(player);}
  if(e.code==='KeyE'&&view===null&&near&&!job)startJob(near);
  if(e.code==='Escape'){if(view===null)pause();else if(view==='pause')resume();else if(view==='map')closeMap();}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(!qa)pause();audio.ctx?.suspend();}else audio.ctx?.resume();});
const wake=()=>audio.init().then(()=>audio.setVolume(choice.volume*.7)).catch(()=>{});addEventListener('keydown',wake,{once:true});addEventListener('pointerdown',wake,{once:true});

function frame(now){
  const elapsed=Math.min(.25,Math.max(0,(now-last)/1000));last=now;
  if(!manual&&view!=='map'){
    if(view===null){
      acc=Math.min(.25,acc+elapsed);const intent=input.sample();while(view===null&&acc+1e-9>=FIXED_DT){step(intent);acc=Math.max(0,acc-FIXED_DT);}
      audio.update(Math.hypot(car.velocity.x,car.velocity.z)*3.6,intent.throttle,car.nitroActive);
    }else{audio.update(0,0,false,0);if(view==='result'){acc=Math.min(.1,acc+elapsed);while(acc>=FIXED_DT){life.step(FIXED_DT,readPlayer());acc-=FIXED_DT;}}}
    street.update(elapsed,readPlayer(),life.cars,mode,view==='pause');street.rain(sky==='雨'&&view!=='pause');adapt(elapsed);render(elapsed);
  }else if(view==='map')audio.update(0,0,false,0);
  requestAnimationFrame(frame);
}
// The first day starts on 忠孝路 in 三重; later ones where the car was left. ?at=x,z
// starts elsewhere.
{
  const left=qa?null:readProgress(localStorage).sanluLast,want=params.get('at')?.split(',').map(Number)??left,s=router.snap(want?.length>=2&&want.every(Number.isFinite)?{x:want[0],z:want[1]}:network.at([806,356])),{a,b}=s.road,base=Math.atan2(a.x-b.x,a.z-b.z),yaw=left&&Math.cos(base-(left[2]??base))<0?base+Math.PI:base,off=s.road.half*.42;
  setSky(true);place({x:s.at.x+Math.cos(yaw)*off,z:s.at.z-Math.sin(yaw)*off},yaw);life.restart(readPlayer(),LEVELS[choice.traffic]);
}
ui.show(null);render(FIXED_DT);$('loading').hidden=true;last=performance.now();
toast(touch?'隨便開，地圖上有活動可以玩':'隨便開，按 M 看地圖',3.4);
// Test-only hook, available with ?qa.
if(qa)window.__CITY__={car,renderer,scene,camera,network,layout,router,life,signals,agents,counts,city,activities,stamps,hunt,places,choice,traffic:traffic.slots,maps,audio,sounds:street,stats,
  step,render,recover,startJob,endJob,setNav,openMap,closeMap,setSky,
  get job(){return job;},get nav(){return nav;},get guide(){return guide;},get view(){return view;},get near(){return near;},get mode(){return mode;},get sky(){return sky;},get minute(){return minute;},set minute(v){minute=v;},
  carSize:()=>drawnSize(car),get braking(){return brakeLights.visible;},freeze(){manual=true;input.clear();},place(p,yaw){place(p,yaw);readPlayer();render(FIXED_DT);},
  get memory(){return {...renderer.info.memory,bodies:physics.bodies.length,...city.stats()};},get state(){return {countdown,liveWalls:live.size};}};
requestAnimationFrame(frame);
