import {perspective,readMix} from '../audio/mix.js';
// 三蘆 as one open city: no menu, the page opens with the car on the street. Races are
// picked from a list or by driving up to their start; landmarks are places to drive up to.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import '../street/page.css';
import './city.css';
import {readPlaces} from './places.js';
import {together,unpack} from './squeeze.js';
import {VehicleController} from '../vehicle/VehicleController.js';
import {Input} from '../core/Input.js';
import {FIXED_DT} from '../vehicle/VectorDrive.js';
import {AudioManager,ENGINE_LEVEL} from '../audio/AudioManager.js';
import {StreetSounds} from '../audio/StreetSounds.js';
import {distance,formatTime,readRecords,saveBest} from '../sanchong/courses.js';
import {CAR_FIT,addBrakeLights,drawnSize,fitStreetCar} from '../sanchong/streetCar.js';
import {makeBrakeDriftKey} from '../sanchong/controls.js';
import {inside,solidFootprint} from '../sanchong/layout.js';
import {buildTown} from '../street/town.js';
import {buildAgents,placeSignals} from '../street/agents.js';
import {makeGuide,makeRouter,smooth} from '../street/nav.js';
import {makeChaseCamera,makeRouteMarks} from '../street/parts.js';
import {ghostAt,makeRace,makeRecorder,readGhosts,readProgress,saveGhost,saveProgress} from '../street/modes.js';
import {buildNetwork} from './network.js';
import {BLOCK,buildCityLayout,insideOutline,makeIndex} from './layout.js';
import {SOLID} from './parks.js';
import {makeWalls} from './walls.js';
import {laneLine} from './medians.js';
import {CELL,buildCityScene} from './CityScene.js';
import {arcadeDepth} from './cover.js';
import {buildMaps,ICONS} from './map.js';
import {START_AT,buildActivities,clockText,makeAreas,makeStamps,partOfDay} from './activities.js';
import {TURNS,WEATHER,gustAt,leanOf,makeStorm,weatherAt,weatherOf,wetDrive} from './weather.js';
import {makeCountdowns} from './effects.js';
import {buildUI} from './ui.js';
import {CLOCK,flowOf,isHoliday,slotOf,weekdayOf} from './clock.js';
import {RIDES,SPILL,makeRides,recordId,rideOf,spillAt} from './rides.js';
import {gearState,gearStep} from './gears.js';
import {GLIDE,boardKeys,makeTricks,ranInto,rideTricks} from './tricks.js';
import {placeRails} from './rails.js';
import {makeRailScene} from './railScene.js';
import {SkateSounds} from '../audio/SkateSounds.js';
import {makePortraits} from './portraits.js';
import {TOWNS,drawRoute,kilometres,routeNamed} from './races.js';
import {CHOICES,NAMES,guess,makePace,quality,specOf} from './quality.js';


const params=new URLSearchParams(location.search),qa=params.has('qa'),touch=matchMedia('(pointer:coarse)').matches;
const ui=buildUI(document.body),{$,toast}=ui,say=text=>{$('loading').textContent=text;},breathe=()=>new Promise(r=>setTimeout(r,0));

let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(error){say('這個瀏覽器沒有開啟 3D 繪圖，請換一個瀏覽器，或到設定打開硬體加速');throw error;}
renderer.outputColorSpace=THREE.SRGBColorSpace;$('view').append(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(62,1,.35,touch?420:640);
const physics=new CANNON.World({gravity:new CANNON.Vec3(0,-9.82,0)});physics.broadphase=new CANNON.SAPBroadphase(physics);
physics.defaultContactMaterial.friction=.28;physics.defaultContactMaterial.restitution=.015;
const car=new VehicleController(scene,physics),input=new Input(),audio=new AudioManager().attachVehicle(car),street=new StreetSounds(audio),wheels=new SkateSounds(audio);
try{await car.ready;}catch(error){say('車子沒有載入成功，請重新整理頁面');throw error;}
fitStreetCar(car);
let spill=0,spillSide=1;
const brakeLights=addBrakeLights(car),brakeDrift=makeBrakeDriftKey(),rides=makeRides(scene,car);let gears=gearState(),shift=0;

// ---- Settings, shared with the other pages where the meaning is the same.
const SETTINGS='neon-racer-settings',LEVELS={auto:1,full:1,light:.45,off:0};
const preferences=()=>{try{const v=JSON.parse(localStorage.getItem(SETTINGS)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch{return {};}};
const remember=patch=>{try{localStorage.setItem(SETTINGS,JSON.stringify({...preferences(),...patch}));}catch{}};
const saved=preferences(),pick=(value,list,fallback)=>list.includes(value)?value:fallback;
const choice={mix:readMix(saved.cityMix),time:pick(params.get('time'),['morning','evening','night'],''),weather:weatherOf(params.get('weather')??saved.cityWeather),flash:pick(saved.cityFlash,['full','soft','off'],matchMedia('(prefers-reduced-motion:reduce)').matches?'soft':'full'),traffic:pick(saved.streetTraffic,Object.keys(LEVELS),'auto'),
  ride:rideOf(params.get('ride')??saved.cityRide),view:pick(params.get('view')??saved.cityView,['in','out'],'out'),gears:pick(saved.cityGears,['auto','manual'],'auto'),quality:pick(params.get('quality')??saved.cityQuality,CHOICES,'auto'),volume:Number.isFinite(saved.streetVolume)?Math.max(0,Math.min(1,saved.streetVolume)):.6};

// ---- How finely it is drawn (quality.js). On 自動 the game starts from what the browser tells of the
// machine, or from what it learned here last time, and puts that right by how smoothly it runs.
const gpu=(()=>{try{const g=renderer.getContext(),x=g.getExtension('WEBGL_debug_renderer_info');return String(g.getParameter(x?x.UNMASKED_RENDERER_WEBGL:g.RENDERER));}catch{return '';}})();
const learned=saved.cityPace?.gpu===gpu&&Date.now()-saved.cityPace.at<14*864e5?saved.cityPace:null,ranked=CHOICES.slice(1);
const firstLevel=()=>{const known=preferences().cityPace,l=known?.gpu===gpu&&ranked.includes(known.level)?known.level:guess({touch,gpu,cores:navigator.hardwareConcurrency,memory:navigator.deviceMemory});return l;};
if(saved.cityPace&&!learned)remember({cityPace:null});
quality.touch=touch;
const pace=makePace({dots:devicePixelRatio||1,level:choice.quality!=='auto'?choice.quality:qa&&!params.has('quality')?'low':firstLevel(),touch,auto:choice.quality==='auto',tooHeavy:ranked.includes(learned?.tooHeavy)?learned.tooHeavy:null});
const points=()=>renderer.setPixelRatio(Math.min(quality.spec.ratio,devicePixelRatio||1)*pace.scale);
// What 中 and 高 add is a file of its own, fetched when one of them is used.
let finer=null,finishing=null;const loadFinish=()=>finishing??=import('./finish.js').catch(error=>{finishing=null;throw error;});
if(pace.level!=='low')loadFinish().catch(()=>{});

audio.setMix(choice.mix);audio.setVolume(choice.volume*.7);
// ---- The city.
await breathe();
// The real buildings come as a file of their own; without it the town falls back to made-up rows.
// The street map and what a hit does have no stand-in, so they get a second try.
const twice=get=>get().catch(()=>new Promise(r=>setTimeout(r,900)).then(get)),fetched=twice(()=>import('./hits.js')),signature=twice(()=>import('./signature.js')).catch(()=>null);
const [MAP,real,grounds]=await Promise.all([twice(()=>import('../../data/sanlu/open-map.json').then(async m=>unpack(await together(m.default,import.meta.url)))).catch(error=>{say('遊戲沒有載入完整，請重新整理頁面');throw error;}),import('../../data/sanlu/real-places.json').then(async m=>readPlaces(unpack(await together(m.default,import.meta.url)))).catch(()=>null),import('./campus.js').catch(()=>null)]);
const network=buildNetwork(MAP),router=makeRouter(network.roads);say('正在鋪三重和蘆洲的街道…');await breathe();
const layout=buildCityLayout(network,{places:real}),range=touch?125:165;say('正在開店、亮燈、放人上街…');await breathe();
// What is solid: walls join the physics world only while the car is close to them, utility
// poles are left to the street's own collisions (street/knock.js).
const {wall,live,open:openWall,stream:streamWalls,near:wallsNear}=makeWalls(physics),posts=makeIndex(48),tops=makeIndex(48);
let hits;try{hits=await fetched;}catch(error){say('遊戲沒有載入完整，請重新整理頁面');throw error;}
// Markets open and close by the clock; their stalls are solid only while they stand there.
const markets=hits.makeMarkets({layout,world:{near:wallsNear,poles:(x,z,r)=>posts.near(x,z,r)}}),stallWalls=new Map(),hour=()=>hits.clockOf(choice.time,minute);
markets.onTurn(s=>{if(!stallWalls.has(s)){if(!s.open)return;stallWalls.set(s,s.stalls.map(o=>wall(o,o.h)));}for(const w of stallWalls.get(s))w.off=!s.open;});
const around={near:wallsNear,poles:(x,z,r)=>posts.near(x,z,r),inside:p=>insideOutline(p,layout.outline)},cast=hits.makeCast({landmarks:layout.landmarks,small:touch}),life=buildTown(layout,{cast,hits:hits.makeKnocks,traffic:hits.makeTraffic,play:o=>hits.makePlay({...o,most:touch?28:84,small:touch}),rescue:o=>hits.makeRescue({...o,most:touch?1:2}),markets,works:[o=>hits.makeErrands({...o,small:touch,arcade:arcadeDepth}),o=>hits.makeFires({...o,small:touch}),o=>hits.makeCityLife({...o,small:touch,arcade:arcadeDepth})],world:around,vehicles:touch?28:54,people:touch?52:130,buses:touch?2:4,reach:range,stream:true});
const signals=[],city=buildCityScene(scene,network,layout,{touch,grounds,loose:hits.makeLoose(CELL)}),agents=buildAgents(scene,{life,signals,vehicles:hits.VEHICLES,growing:true,touch}),folk=hits.makeCrowd(scene,{walkers:life.walkers,riders:life.riders,cast,touch}),counts=makeCountdowns(scene,{life,signals}),storm=makeStorm();
street.setPlaces(layout);const fair=hits.makeMarketScene(scene,{markets,materials:city.materials,touch});city.light.lend(fair.lamps);markets.onTurn(()=>city.light.refresh());
const blaze=hits.makeFireScene(scene,life.jobs[1],{touch}),extras=()=>{const more=[life.help,...life.jobs].filter(j=>j?.props.length);return more.length?[...life.games?.props??[],...more.flatMap(j=>j.props)]:life.games?.props;};
const activities=buildActivities(network,router),maps=buildMaps({mini:$('map'),big:$('big'),network,layout});
const {ribbon,drawRibbon,marker,line,drawStartLine,ghostMesh}=makeRouteMarks(scene),chase=makeChaseCamera(camera,car,physics,layout.bank?.ceiling),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
line.visible=false;

const ground=new CANNON.Body({mass:0,material:new CANNON.Material('asphalt'),shape:new CANNON.Box(new CANNON.Vec3(4000,.1,4000)),position:new CANNON.Vec3(0,-.1,0)});physics.addBody(ground);
for(const b of layout.landmarks){wall(b,6);if(['school','hospital','palace'].includes(b.kind))tops.add({x:b.x,z:b.z,r:Math.max(b.w,b.d)/2,h:15},b.x-b.w/2,b.z-b.d/2,b.x+b.w/2,b.z+b.d/2);}
for(const s of layout.stations)for(const b of s.walls)wall(b,b.h);for(const s of layout.stops)wall(s,s.h);
for(const m of layout.medians)wall(m,m.h);if(layout.junction.lattice)wall(layout.junction.lattice,7);for(const b of layout.walls)wall(b,5,b.hex!==undefined?1:0);for(const b of layout.fences)wall(b,b.h);for(const g of layout.grounds)for(const t of g.plan?.things??[]){const [w,d]=SOLID[t.thing]??[];if(w)wall({...t,w,d},2);}for(const b of layout.barriers)wall(b,2.2);for(const b of layout.freeway.columns)wall(b,8);for(const b of [...layout.bank?.solids??[],...layout.siwei?.solids??[]])wall(b,b.h);
// Houses, lamps and signals of a block join once the car comes near it.
const signalsIn=new Map();for(const c of life.graph.signals){const k=Math.floor(c.p.x/BLOCK)+':'+Math.floor(c.p.z/BLOCK);if(!signalsIn.has(k))signalsIn.set(k,[]);signalsIn.get(k).push(c);}
layout.onBlock(block=>{
  for(const b of block.buildings){wall(solidFootprint(b),6);if(b.floors>2)tops.add({x:b.x,z:b.z,r:Math.max(b.w,b.d)/2,h:3.6+(b.floors-1)*3},b.x,b.z,b.x,b.z);}for(const b of block.props)wall(b,6);for(const b of block.corners)wall(b,1.2);for(const c of block.cars)wall(c,1.4,c.long?2:1);for(const p of block.poles)posts.add(p,p.x,p.z,p.x,p.z);
  const fresh=placeSignals(life.graph,layout,p=>!layout.roadNear(p,.3)&&!layout.stands(p,.2),signalsIn.get(block.key)??[]);
  signals.push(...fresh);agents.addSignals(fresh);counts.addSignals(fresh);markets.addBlock(block);city.addBlock(block,fresh);street.places.market.push(...block.buildings.filter(b=>b.look==='market'));
});

// ---- State. job: null while roaming, otherwise the race under way.
const progress=readProgress(localStorage),rails=placeRails(layout),railScene=makeRailScene(scene,rails),tricks=makeTricks({rails,best:Math.max(0,Number(progress.skateBest)||0)}),stamps=makeStamps(layout.landmarks,progress.sanluStamps??[]),areaAt=makeAreas(network.areas);
const places=activities.routes,recorder=makeRecorder(),stats={miss:0,crash:0,top:0,metres:0,trick:0};
let view=null,job=null,nav=null,guide=null,offRoute=0,tick=0,startTick=0,countdown=0,flipped=0,manual=false,acc=0,last=performance.now(),bumpAt=-1e9,crashAt=-1e9,lastLoud=0,near=null,waited=0,ghost=null,lapTick=0,delta=null,minute=choice.time?START_AT[choice.time]:saved.cityStart??START_AT.morning,mode='',sky='',streetName='';
CLOCK.first=new Date().getDay();
const clock=()=>(tick-startTick)*FIXED_DT*1000,busy=()=>Boolean(job);
const player={x:0,z:0,vx:0,vz:0,fx:0,fz:-1,yaw:0};
function readPlayer(){
  const p=car.position,v=car.velocity,q=car.quaternion;player.x=p.x;player.z=p.z;player.vx=v.x;player.vz=v.z;
  const fx=-2*(q.x*q.z+q.w*q.y),fz=-(1-2*(q.x*q.x+q.y*q.y)),l=Math.hypot(fx,fz)||1;player.fx=fx/l;player.fz=fz/l;player.yaw=Math.atan2(-player.fx,-player.fz);player.width=rides.spec.half[0]*2;player.length=rides.spec.half[2]*2;return player;
}
// Dogs, cats and the like (street/pets.js) come once the street is on screen; without them it goes on as it was.
let animals=null;
const loadAnimals=()=>import('../street/petScene.js').then(m=>{animals=m.makePetScene(scene,{life,layout,world:around,touch,perches:city.loose.parked});life.knocks.extra?.push(animals.pets.list);animals.pets.weather(WEATHER[sky].drops[0]>0,mode==='night');animals.pets.amount=LEVELS[choice.traffic];animals.setLevel(quality.level);}).catch(()=>{});
// Each ride has its own horn and lamp; without them one lamp and the street's horn serve all.
let beam=null,horn=null,dusk=0;
function setSky(force){
  // The clock never changes the weather in the middle of a race.
  const m=choice.time||partOfDay(minute%1440),w=choice.weather||(job&&sky?sky:weatherAt(minute%1440,Math.floor(minute/1440)*2)),was=sky;
  if(!force&&m===mode&&w===sky)return;
  mode=m;sky=w;const s=WEATHER[w];if(s.drops[0])loadAir();city.setTimeOfDay(m,s);if(life.games)life.games.dark=m==='night';agents.setNight(m==='night'?1:m==='evening'?.6:s.lamps>.4?s.lamps:0);animals?.pets.weather(s.drops[0]>0,m==='night');dusk=m==='night'?1:m==='evening'||s.lamps?.47:0;if(beam)beam.set(dusk);else car.headlight.intensity=34*dusk;
  if(w!==was){grip();const pour=s.drops[0]>0;rides.wear(pour);agents.setRain(pour);folk.setRain(pour);}if(!force&&w!==was&&TURNS[w]&&!choice.weather)toast(TURNS[w],2.4);
}
// The ride's own numbers, less what a wet road takes.
let dryPull=0;
let dry=0,dryGrip=0;
// What falls and how it sounds comes along with the first wet day, not with the page. If it
// cannot be fetched the rest of the weather still works, and the next wet day tries again.
let air=null,skySounds=null,airLoading=null;
const loadAir=()=>airLoading??=Promise.all([import('./storm.js'),import('../audio/WeatherSounds.js')]).then(([s,a])=>{air=s.makeStormScene(scene,{touch,roofs:city.light.uniforms});skySounds=new a.WeatherSounds(audio);}).catch(()=>{airLoading=null;});
// What flies overhead is fetched once the street is there; without it the sky is merely empty.
let aloft=null;const loadAloft=()=>import('./aloftScene.js').then(m=>{aloft=m.makeSkyLife({scene,audio,touch,games:life.games,tops:(x,z,r)=>tops.near(x,z,r),pixel:()=>renderer.domElement.height});}).catch(()=>{});
function grip(){dryGrip=dry;const w=WEATHER[sky],drive=wetDrive(rides.drive(),dry?{slick:w.slick*(1-dry)}:w);dryPull=drive.acceleration;Object.assign(car.driveParams,drive);if(skating()&&tricks.free)Object.assign(car.driveParams,GLIDE);}
const skating=()=>rides.id==='skate';
// Few people are out in a typhoon.
const crowd=()=>LEVELS[choice.traffic]*WEATHER[sky].crowd,flow=()=>choice.traffic==='auto'?flowOf(sky,choice.quality==='auto'&&pace.level==='low'):1,refill=()=>{life.flow=flow();life.restart(readPlayer(),crowd());if(animals){animals.pets.amount=LEVELS[choice.traffic];animals.pets.restart(player);}};
function place(position,yaw){
  // Nobody is set down on the strip in the middle of the street.
  if(wallsNear(position.x,position.z,2).some(w=>w.strip&&inside(w,position,1.3))){const {road:{a,b,half}}=router.snap(position),l=distance(a,b)||1,off=half*.47*((a.x-b.x)*Math.sin(yaw)+(a.z-b.z)*Math.cos(yaw)<0?-1:1)/l;position={x:position.x+(a.z-b.z)*off,z:position.z-(a.x-b.x)*off};}
  layout.work(position,touch?330:460);
  // The market puts itself up first; in one, everybody is set down in the middle of the street.
  markets.step(0,hour(),{...position,fx:-Math.sin(yaw),fz:-Math.cos(yaw)},range,true);
  {const s=markets.at(position.x,position.z);if(s){const off=(position.x-s.road.a.x)*-s.uz+(position.z-s.road.a.z)*s.ux,k=off*-.85;position={x:position.x-s.uz*k,z:position.z+s.ux*k};}}
  car.reset({x:position.x,y:1.2,z:position.z},yaw);streamWalls(position);
  for(let i=0;i<50;i++)physics.step(FIXED_DT);
  car.velocity.setZero();chase.aim(yaw);settle=true;flipped=0;collider.reset();spill=0;dropTricks();city.settle(position);fair.update(0,position,{dark:city.view.dark,now:true,facing:{fx:-Math.sin(yaw),fz:-Math.cos(yaw)}});
}
// ---- Skateboard tricks: tricks.js keeps the rules, this passes them on to the box, the screen
// and the ear.
const dropTricks=()=>{const free=tricks.free;tricks.reset();leap.reset();if(free)grip();};
// Over cars: those in traffic and those parked at the kerb.
const leap=hits.makeLeap({cars:life.cars,shapes:hits.VEHICLES,open:openWall,parked:(x,z,r)=>wallsNear(x,z,r).filter(w=>w.park)});
function told(events){
  for(const e of events){
    if(e.type==='jump')wheels.clack(1300,.14);else if(e.type==='flip'||e.type==='spin')wheels.clack(e.type==='flip'?1900:1500,.05);else if(e.type==='roof'){wheels.clack(420,.2);audio.impact(.18);}else if(e.type==='grind')wheels.clack(3000,.12);else if(e.type==='land')wheels.clack(620,.17);else if(e.type==='trick')audio.beep(560+tricks.chain.length*70,.05,.03);
    else if(e.type==='bail'){audio.impact(.5);toast(e.lost?'摔板了，這串沒算到':'摔板了',1.2,'bad');}
    else if(e.type==='bank'){
      stats.trick+=e.points;ui.score(tricks.total,tricks.best);const d=car.drive;
      // A good chain fills the boost like a drift does.
      d.gauge=(d.gauge||0)+e.points/1500;while(d.gauge>=1&&d.charges<2){d.charges++;d.gauge-=1;}d.gauge=Math.min(1,d.gauge);
      if(e.fresh)saveProgress(localStorage,{skateBest:e.points});if(e.count>1){toast(`${e.fresh?'最佳連招！':`連 ${e.count} 招`}　＋${e.points.toLocaleString('en-US')}`,1.7);audio.checkpoint(1,2);}
    }
  }
}
function skate(intent){const r=rideTricks(tricks,car,intent,FIXED_DT,grip,countdown===0,leap);told(r.events);return r.intent;}
function follow(target){guide=makeGuide(smooth(laneLine(router.route(car.position,target),network.roads)));drawRibbon(guide.path);offRoute=0;}
function setNav(target){
  nav=target;if(!target){guide=null;drawRibbon([]);return;}
  follow(target);if(guide.total>25)toast(`導航：${target.name}`,1.6);
}
function recover(){
  if(view)return;input.clear();
  if(job){
    const n=job.game.tracker.next,{gates,start,yaw}=job.place.circuit;
    if(!n)return place(start,yaw);
    return place(gates[n-1],gates[n-1].yaw);
  }
  const s=router.snap(car.position),{a,b}=s.road;readPlayer();
  // Set down in the lane that keeps the way the car was facing.
  const yaw=Math.atan2(a.x-b.x,a.z-b.z),same=-Math.sin(yaw)*player.fx-Math.cos(yaw)*player.fz>=0?yaw:yaw+Math.PI,off=s.road.half*.42;
  place({x:s.at.x+Math.cos(same)*off,z:s.at.z-Math.sin(same)*off},same);
}

// ---- Activities.
function startJob(place_){
  input.clear();for(const k in stats)if(k!=='metres')stats[k]=0;nav=null;delta=null;view=null;ui.show(null);
  ghost=readGhosts(localStorage)[recordId(place_.id,rides.id)]??null;recorder.restart();lapTick=0;
  markets.keep(place_.circuit.path);job={kind:'race',place:place_,fresh:false,game:makeRace(place_.circuit,1,ghost?.splits)};
  guide=makeGuide(place_.circuit.path,{closed:true});drawRibbon(place_.circuit.path);drawStartLine(place_.circuit);line.visible=true;
  place(place_.circuit.start,place_.circuit.yaw);countdown=qa&&!params.has('count')?0:Math.round(3/FIXED_DT);startTick=tick;job.game.begin(0);
}
function endJob(){job=null;markets.keep(null);line.visible=false;countdown=0;guide=null;drawRibbon([]);$('info').dataset.pace='';}
function finish(){
  input.clear();if(skating())told(tricks.bank());view='result';const r=job.game.result();
  ui.result({title:job.fresh?'新紀錄！':job.place.name,rank:r.rank,main:formatTime(r.total),fresh:job.fresh,rows:[['歷來最佳',formatTime(readRecords(localStorage)[recordId(job.place.id,rides.id)])],['極速',`${Math.round(stats.top*3.6)} km/h`],['驚險閃過',`${stats.miss} 次`],['碰撞',`${stats.crash} 次`],...(skating()?[['特技分數',stats.trick.toLocaleString('en-US')]]:[])]});audio.finishStinger(r.rank,job.fresh);
}
function advance(p,speed){
  if(job){
    const g=job.game,e=g.update(p,clock());recorder.add(p,player.yaw);lapTick++;
    if(e?.type==='gate'){audio.beep(720,.05,.04);delta=e.delta;}
    if(e?.type==='lap'){
      if(saveBest(localStorage,recordId(job.place.id,rides.id),e.time)){job.fresh=true;ghost={ms:Math.round(e.time),splits:e.splits.map(Math.round),path:recorder.data};saveGhost(localStorage,recordId(job.place.id,rides.id),ghost);}
      return finish();
    }
  }else{
    if(nav&&distance(p,nav)<(nav.reach??11)){const done=nav;setNav(null);if(!done.kind){toast(`到了，${done.name}`,2);audio.checkpoint(1,2);}}
    // Pulling up in a ring for a moment starts what it offers; so does the button.
    near=places.find(q=>distance(q,p)<7)??null;
    waited=near&&speed<1.2&&near!==parked?waited+FIXED_DT:0;if(!near)parked=null;
    if(waited>1.4)startJob(near);
  }
  if(tick%15===0){
    const stamp=stamps.update(p);if(stamp){saveProgress(localStorage,{sanluStamps:stamps.list});audio.checkpoint(1,2);toast(`到訪 ${stamp.name}　${stamps.count}/${stamps.total}`,2.2);}
    const {area,fresh}=areaAt(p);if(fresh&&!busy())ui.arrive(area.name,area.town??(inLuzhou(area)?'蘆洲區':'三重區'));
    const on=router.snap(p);streetName=nameOf(on.road);
    if(layout.inPool(p)||!insideOutline(p,layout.outline)&&on.d>24)recover();
  }
  if(guide&&!job&&tick%20===0){offRoute=guide.update(p)>16?offRoute+1:0;if(offRoute>2)follow(nav);}
}
let parked=null,stopping=false,kicking=false;const portraits=makePortraits(renderer,scene,rides,car);
const nameOf=r=>r.name||(r.look==='main'?'無名道路':'巷弄'),[westEnd,southEnd]=[network.at([700,300]),network.at([708,277])],inLuzhou=a=>a.x<westEnd.x&&a.z<westEnd.z||a.x<southEnd.x&&a.z<southEnd.z;
function nearMiss(){
  stats.miss++;const d=car.drive;d.gauge=Math.min(1,(d.gauge||0)+.25);if(d.gauge>=1&&d.charges<2){d.charges++;d.gauge=0;}
  if(skating())tricks.bonus('驚險閃過');toast(skating()?'驚險閃過！衝刺 +':'驚險閃過！氮氣 +',1.1);audio.beep(860,.07,.045);
}
// ---- Running into things. street/knock.js works it out, this hands the result to the box.
// A crash elsewhere on the street is heard by how close it is.
function heard(e){const d=Math.hypot((e.x??e.pole?.x??1e9)-player.x,(e.z??e.pole?.z??1e9)-player.z);if(e.type==='pole')city.loose.bend(e.pole,e.force,e.nx,e.nz);if(e.type!=='fall'&&d<40&&e.force>1.2)audio.impact(Math.min(.7,e.force/16)*(1-d/40),e.type==='whack'?'fist':'street');}
function tumble(nx,nz){
  if(spill>0||rides.id!=='moto'&&rides.id!=='scooter')return;
  // It goes down on the side away from the blow.
  spill=SPILL;spillSide=nx*player.fz-nz*player.fx>0?1:-1;audio.impact(.8);
}
const collider=hits.makeCollider(car,life),{me}=collider;
function collide(from){
  const v=car.velocity;readPlayer();
  let loud=0,crash=false,material='body';
  for(const e of collider.step(from,rides.spec,player.yaw,FIXED_DT,skating()?tricks.height:0,skating()?leap.pass:null)){
    if(e.type==='pole'){city.loose.bend(e.pole,e.force,e.nx,e.nz);if(e.force/12>loud)material='pole';loud=Math.max(loud,e.force/12);crash=true;}
    else if(e.type==='bump'){if(e.force/13>loud)material='body';loud=Math.max(loud,e.force/13);crash||=e.force>1.5;}else if(e.type==='fall')loud=Math.max(loud,.16+Math.min(.2,e.force/50));
  }
  if(me.jolt>5.5||me.hard&&me.jolt>4)tumble(me.vx,me.vz);if(skating()&&me.jolt>2.2)told(tricks.knock());
  // Parked scooters stand in front of the walls, so whatever scrapes along there tips them over.
  if(tick%2===0){let n=me.over>.9?0:city.loose.brush(me,v.x,v.z);for(const o of life.cars)if(o.on&&o.knock?.stage==='slide')n+=city.loose.brush({x:o.x,z:o.z,yaw:o.knock.yaw,hw:o.width/2,hl:o.length/2},o.knock.vx,o.knock.vz);if(n)loud=Math.max(loud,.34);}
  if(loud>.05&&(tick-bumpAt>14||loud>lastLoud+.25)){audio.impact(Math.min(1,loud),material);lastLoud=loud;if(crash&&tick-crashAt>45)stats.crash++;bumpAt=tick;if(crash)crashAt=tick;}
}
// Come back tomorrow and the car is where it was left.
const park=()=>{if(!qa)saveProgress(localStorage,{realLast:[Math.round(player.x),Math.round(player.z),Math.round(player.yaw*100)/100]});};
addEventListener('pagehide',park);
function forwardSpeed(){const v=car.velocity;return v.x*player.fx+v.z*player.fz;}
function step(intent){
  tick++;minute+=FIXED_DT;markets.step(FIXED_DT,hour(),player,range);
  if(countdown>0){
    countdown--;startTick=tick;if(countdown%60===59)audio.beep(520,.12);
    if(countdown===0){audio.beep(880,.25);toast('GO！',1);}
    intent={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:false};
  }
  if(rides.id==='moto'){
    gears=gearStep(gears,{speed:forwardSpeed(),manual:choice.gears==='manual',want:shift},FIXED_DT);shift=0;
    if(gears.changed){audio.beep(150,.035,.03);wheels.clack(1150,.1);}
    car.driveParams.acceleration=dryPull*gears.pull;if(gears.cut&&intent.throttle>0&&!intent.brakeOnly)intent={...intent,throttle:0};
  }
  if(skating())intent=boardKeys(intent);
  intent=brakeDrift(intent,Math.hypot(car.velocity.x,car.velocity.z)*3.6);
  life.flow=flow();
  for(const e of life.step(FIXED_DT,readPlayer())){
    if(e.type==='miss')nearMiss();
    else if(e.type==='ambulance')toast('有人叫了救護車',1.6);
    else if(e.type==='fire')toast('失火了！消防車出動',2.2);
    else if(e.type==='taken')audio.beep(620,.07,.03);
    else if(street.characters&&(e.type==='drum'||e.type==='murmur'||e.type==='whack'))street.characters.play(e,player);
    else if(e.type==='honk')street.horn({...e,d:Math.hypot(e.x-player.x,e.z-player.z)},player);
    else heard(e);
  }
  animals?.pets.step(FIXED_DT,player);
  const windy=WEATHER[sky].wind;
  if(windy&&countdown===0){
    // Gusts lean on a moving ride; the tall van and the two-wheelers feel them most.
    const g=gustAt(tick*FIXED_DT),push=windy*g.k*Math.min(1,Math.hypot(car.velocity.x,car.velocity.z)/9)*(rides.id==='car'?.7:1)*FIXED_DT;car.velocity.x+=g.x*push;car.velocity.z+=g.z*push;
  }
  // Under a bridge the road is dry: the tyres find their grip within a few metres.
  {const w=WEATHER[sky],roof=w.drops[0]&&city.cover.over(car.position.x,car.position.z,leanOf(w,gustAt(tick*FIXED_DT),.5))?1:0;dry+=Math.max(-FIXED_DT*3,Math.min(FIXED_DT*3,roof-dry));if(Math.abs(dry-dryGrip)>.08||dry!==dryGrip&&(dry===0||dry===1))grip();}
  // Lying on its side a bike takes no orders; it slides to a stop.
  if(spill>0){spill-=FIXED_DT;intent={...intent,throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true};}
  if(skating())intent=skate(intent);kicking=intent.throttle>0;
  car.setInput(intent);car.update(FIXED_DT,false);const from={x:car.position.x,z:car.position.z};physics.step(FIXED_DT);
  if(skating()&&ranInto(car))told(tricks.knock());else if(ranInto(car)&&car._wallHit.sp>10)tumble(car._wallHit.nx,car._wallHit.nz);
  collide(from);
  readPlayer();
  const braking=countdown===0&&(intent.throttle<0||intent.brakeOnly)&&forwardSpeed()>.5;if(braking!==stopping){stopping=braking;brakeLights.visible=braking&&rides.id==='car';$('dash').classList.toggle('braking',braking);}
  const p=car.position,q=car.quaternion,speed=Math.hypot(car.velocity.x,car.velocity.z);stats.top=Math.max(stats.top,speed);stats.metres+=speed*FIXED_DT;
  if(tick%8===0)streamWalls(p);
  flipped=1-2*(q.x*q.x+q.z*q.z)<.25?flipped+1:0;if(flipped>90||p.y<-4){recover();return;}
  if(countdown===0)advance(p,speed);
}

// ---- Screen.
const ARROWS={left:'↰',right:'↱',straight:'⬆',finish:'⚑'},goal=()=>job?job.game.target:nav;
const bazaars=hits.marketList(markets.stretches).filter(m=>!layout.landmarks.some(l=>l.kind==='night'&&l.name===m.name));
const icons=all=>{
  const list=places.map(q=>({...q,label:true})),p=car.position;
  for(const l of layout.landmarks)list.push({kind:l.kind,name:l.name,x:(l.at??l).x,z:(l.at??l).z,minor:l.minor,label:true,done:!stamps.has(l.name)&&all});
  for(const m of bazaars)list.push({...m,kind:m.night?'night':'market',label:true,minor:!all});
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
  if(rides.id==='moto')$('gearNow').textContent=String(gears.gear+1);
  if(skating())ui.combo(tricks.chain,tricks.score,tricks.left);
  if(slow++%6===0){
    if(skating())ui.score(tricks.total,tricks.best);
    $('clock').textContent='週'+'日一二三四五六'[weekdayOf(minute)]+' '+clockText(now);$('weather').textContent=WEATHER[sky].name;$('area').textContent=areaAt(p).area?.name??'';$('street').textContent=streetName;
    $('job').hidden=!job;findSignal();
    ui.prompt(!job&&near?`計時賽：${near.name}${readRecords(localStorage)[recordId(near.id,rides.id)]?`（最佳 ${formatTime(readRecords(localStorage)[recordId(near.id,rides.id)])}）`:''}`:'');
  }
  if(job){
    const g=job.game;$('jobName').textContent=`計時賽 · ${job.place.name}`;$('jobMain').textContent=formatTime(g.lapTime(ms));
    $('jobMore').textContent=`檢查點 ${g.tracker.next}/${g.tracker.total}${delta===null?'':`　${delta<0?'快':'慢'} ${(Math.abs(delta)/1000).toFixed(2)} 秒`}`;
  }
  const s=signalAhead&&life.signal(signalAhead.cluster,signalAhead.group);$('signal').hidden=!s;if(s){$('signal').dataset.light=s.light;$('signal').textContent=String(Math.ceil(s.left));}
  const next=guide?.next();$('guide').hidden=!next;
  if(next){const way=guide.direction(),back=way.x*player.fx+way.z*player.fz<-.5;$('arrow').textContent=back?'↩':ARROWS[next.side];$('gateDistance').textContent=back?'回頭':next.side==='straight'?'直行':`${next.distance} m`;$('guideName').textContent=!job&&nav?nav.name:'';}
  if(countdown>0)$('toast').textContent=String(Math.ceil(countdown*FIXED_DT));else ui.fadeToast();
  maps.drawMini({p,yaw:player.yaw,icons:icons(false).filter(i=>!i.minor),path:guide?.path,target:goal(),rails:skating()?rails:null,zoom:touch?.75:.9});
}
const beacons=places.map(()=>new THREE.Mesh(marker.geometry,marker.material));for(const b of beacons)scene.add(b);
// What falls, blows and flashes this frame.
const glare=new THREE.Vector3();let lite=false,airAt=0;
function weather(dt){
  const w=WEATHER[sky],wind=gustAt(airAt+=dt),out=storm.update(dt,w.thunder&&(view===null||view==='result'));
  if(out.bolt)strike(out.bolt);if(out.thunder!==undefined)skySounds?.thunder(out.thunder);
  const glow=choice.flash==='off'?0:storm.glow;city.flash(glow,choice.flash==='full',glare);
  air?.update(dt,camera.position,w,{wind,light:(mode==='night'?.72:mode==='evening'?.88:1)*(quality.level==='high'?.5:1),height:renderer.domElement.height,lite,glow,age:storm.age});
  skySounds?.update(view==='pause'&&!audition?WEATHER.晴.sound:w.sound,wind.k,dry);
}
// Mostly down the street ahead, where it can be seen.
function strike({turn,shape}){const yaw=player.yaw+turn*Math.abs(turn)*.6;glare.set(-Math.sin(yaw),.35,-Math.cos(yaw)).normalize();air?.strike(camera.position,yaw,(touch?270:430)*1.12,shape);}
// ---- From behind or from the seat. The cabins are fetched the first time someone gets in.
let idleFor=0,gaze=0;let cockpit=null,cockpitLoading=null,settle=true;
const loadCockpit=()=>cockpitLoading??=import('./cockpit.js').then(m=>{cockpit=m.makeCockpit({renderer,scene,camera,rides,car,fit:CAR_FIT,touch,calm});}).catch(()=>{cockpitLoading=null;if(choice.view==='in'){setSeat('out');toast('車內沒有載入成功，再按一次試試',2.4);}});
const seated=()=>choice.view==='in'&&cockpit;
function setSeat(v){choice.view=v;remember({cityView:v});ui.seat(v==='in',rides.id);if(v==='in')loadCockpit();else{cockpit?.leave();chase.aim(readPlayer().yaw);}}
function look(dt){
  if(!seated()){
    // Standing still with something worth seeing up there, one looks up; driving off, one doesn't.
    chase.update(dt);const still=Math.hypot(car.velocity.x,car.velocity.z)<.6;idleFor=still&&view===null&&!job&&!calm?idleFor+dt:0;const up=idleFor>1.3&&aloft?.worth?(touch?.14:.18):0;gaze+=(up-gaze)*(1-Math.exp(-dt*(still?1.2:4.5)));if(gaze>.002)camera.rotateX(gaze);return;
  }
  cockpit.aim(dt,readPlayer(),{gear:rides.id==='moto'?gears.gear+1:null,revs:rides.id==='moto'?Math.max(.11,gears.rpm*.86):null,trick:skating()?tricks.pose:null,snap:settle});settle=false;
}
function render(dt){
  car._syncVisuals();rides.sync(view===null||manual?dt:0,{braking:stopping,trick:skating()?tricks.pose:null,push:kicking,spill:spillAt(SPILL-spill)*spillSide});beam?.update(view===null||manual?dt:0,{steer:car.drive.steer??0,spill:spillAt(SPILL-spill)*spillSide,speed:Math.hypot(car.velocity.x,car.velocity.z)});city.loose.update(view==='pause'?0:dt,player);railScene.update(car.position,skating(),touch?95:130);look(dt);setSky(false);const rush=city.ready(car.position)?1:7;layout.work(car.position,city.reach,(touch?2:3)*rush);
  city.update(car.position,readPlayer(),(touch?3:4)*rush);city.train.update(dt,car.position,touch?270:430);agents.update(camera,range*1.1,Boolean(seated()));folk.update(camera,range*.88,seated(),extras());blaze.update(view==='pause'?0:dt,{light:mode==='night'?.25:mode==='evening'?.6:1,wind:WEATHER[sky].wind});animals?.update(camera,Boolean(seated()));counts.update(car.position);weather(dt);fair.update(view==='pause'?0:dt,car.position,{dark:city.view.dark,high:renderer.domElement.height,facing:seated()&&!touch?null:player});city.market=fair.stats.tris;if(aloft)for(const e of aloft.update(view==='pause'?0:dt,camera,player,{minute,mode,weather:WEATHER[sky],quiet:view==='pause'}))if(e.type==='ufo'&&view===null)toast('咦？剛剛那是什麼？',2.2);
  if(guide)guide.update(car.position);
  const t=goal();marker.visible=Boolean(t);if(t)marker.position.set(t.x,1.2,t.z);
  places.forEach((q,i)=>{const b=beacons[i];b.visible=!job&&q!==t&&distance(q,car.position)<range;if(b.visible)b.position.set(q.x,1.2,q.z);});
  const g=job&&view!=='result'?ghostAt(ghost?.path,lapTick):null;ghostMesh.visible=Boolean(g)&&countdown===0;
  if(g){ghostMesh.position.set(g.x,0,g.z);ghostMesh.rotation.y=g.yaw;ghostMesh.material.opacity=Math.max(0,Math.min(.36,(distance(g,car.position)-1.5)*.12));}
  ribbon.visible=Boolean(guide);picture(dt);hud();
}
const picture=dt=>{const draw=()=>seated()?cockpit.draw(dt,player,{sky:WEATHER[sky],dark:city.view.dark,covered:dry,lite,lift:quality.level==='low'?1:1.45+city.view.dark*1.1}):renderer.render(scene,camera);if(finer)finer.draw(draw,dt,{player,sky:WEATHER[sky],mode,dry});else draw();};
// Slower machines get a slightly coarser picture instead of a stutter, then, on 自動, a plainer level.
const keepPace=()=>{if(!qa)remember({cityPace:{gpu,level:pace.level,tooHeavy:pace.tooHeavy,at:Date.now()}});};
function adapt(elapsed){
  if(view!==null||qa)return;const told=pace.frame(elapsed);if(!told)return;
  if(told.ratio){points();lite=pace.scale<1;finer?.resize();}else setLevel(told.level).then(keepPace);
}
// Going up waits for a moment when nobody is driving.
const raise=()=>{if(pace.ready&&!qa){const next=pace.next;setLevel(next).then(()=>{pace.use(next);keepPace();});}};
let levelTurn=0;
async function setLevel(level,first=false){
  const turn=++levelTurn;
  if(level!=='low'&&!finer){
    try{const m=await loadFinish();finer??=m.makeFinish({renderer,scene,camera,city,agents,folk,life,car,rides,touch,models:hits.VEHICLES,marker:marker.material,pets:()=>animals?.pets.list});}
    catch(error){if(qa)console.error(error);if(turn===levelTurn){toast('較好的畫質沒有載入成功，先用低畫質',2.6);pace.use('low');}level='low';}
  }
  if(turn!==levelTurn)return;
  await finer?.ready(level,first);if(turn!==levelTurn)return;
  quality.set(level);finer?.use(level);setSky(true);points();finer?.resize();city.shape(quality.spec.shape,first);animals?.setLevel(level);lite=false;ui.level(choice.quality,NAMES[level]);
}
function resize(){renderer.setSize(innerWidth,innerHeight);finer?.resize();camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(view==='map'){maps.open(car.position);maps.draw();}}
addEventListener('resize',resize);resize();

// ---- Full map and panels.
function openMap(){
  if(view==='pause'||view==='result')return;view='map';input.clear();ui.show('map');maps.open(car.position);readPlayer();
  maps.draw({p:{x:player.x,z:player.z},yaw:player.yaw,icons:icons(true),path:guide?.path,target:goal()});
  $('progress').textContent=`到訪 ${stamps.count}/${stamps.total}`;$('clearNav').hidden=!nav||busy();$('mapHint').textContent=busy()?'計時賽進行中，結束後可以設定導航':'點地圖上任何地方設定導航';
}
const closeMap=()=>{if(view==='map'){view=null;acc=0;last=performance.now();ui.show(null);}};
function aimAt(target){if(busy())return;setNav(target);closeMap();}
maps.onPick=(p,reach)=>{const hit=icons(true).map(i=>({i,d:distance(i,p)})).sort((a,b)=>a.d-b.d)[0];
  if(hit&&hit.d<reach)return aimAt(targetOf(hit.i));const s=router.snap(p);if(s.d<220)aimAt({x:s.at.x,z:s.at.z,name:nameOf(s.road)});};
const targetOf=i=>{const l=layout.landmarks.find(q=>q.name===i.name&&q.kind===i.kind);return l?{x:l.stop.x,z:l.stop.z,name:l.name}:{x:i.x,z:i.z,name:i.name,kind:i.kind,reach:6};};
for(const [title,kinds] of [['捷運站',['mrt']],['地標',['palace','temple','night','hospital']],['學校',['school']],['公園',['park']]]){
  const box=document.createElement('div'),h=document.createElement('h3');h.textContent=title;box.append(h);
  for(const i of layout.landmarks.filter(i=>kinds.includes(i.kind)&&!i.minor)){const b=document.createElement('button');b.type='button';const dot=document.createElement('i');dot.textContent=ICONS[i.kind].glyph;dot.style.background=ICONS[i.kind].color;b.append(dot,i.name);b.addEventListener('click',()=>aimAt(targetOf(i)));box.append(b);}
  $('places').append(box);
}
{const box=document.createElement('div'),h=document.createElement('h3');h.textContent='市場';box.append(h);for(const m of bazaars){const b=document.createElement('button');b.type='button';const dot=document.createElement('i'),i=ICONS[m.night?'night':'market'];dot.textContent=i.glyph;dot.style.background=i.color;b.append(dot,m.name);b.addEventListener('click',()=>aimAt({x:m.x,z:m.z,name:m.name,kind:'market',reach:8}));box.append(b);}$('places').append(box);}
// ---- What to drive. Changed on the spot; a race keeps the ride it started with.
function choose(id){
  horn?.cancel();
  choice.ride=rideOf(id);remember({cityRide:choice.ride});gears=gearState();readPlayer();const v={x:car.velocity.x,z:car.velocity.z},yaw=player.yaw,at={x:player.x,z:player.z};
  rides.use(choice.ride);beam?.use(rides.id);if(skating())horn?.warm();grip();car.reset({x:at.x,y:1.2,z:at.z},yaw);for(let i=0;i<50;i++)physics.step(FIXED_DT);car.velocity.set(v.x*.3,0,v.z*.3);ui.gears(rides.id==='moto',choice.gears);
  document.body.dataset.ride=rides.id;ui.seat(choice.view==='in',rides.id);dropTricks();ui.combo([],null,0);
}
const openRides=()=>{
  if(!rides.loaded){rides.load().then(openRides,()=>toast('車子沒有載入成功，請再按一次',2));return;}
  if(view!==null&&view!=='pause')return;if(busy())return toast('計時賽跑完再換車',1.6);
  view='ride';input.clear();ui.rides(Object.entries(RIDES).map(([id,r])=>({id,...r})),{current:rides.id,gears:choice.gears,picture:portraits.get});ui.show('ride');
},closeRides=()=>{if(view==='ride'){view=null;acc=0;last=performance.now();ui.show(null);}};
ui.on('openRides',openRides);ui.on('closeRides',closeRides);ui.on('ride',id=>{if(id!==rides.id)choose(id);closeRides();if(id==='skate')toast(touch?'「跳」點一下跳，點兩下翻板，按住轉板':'空白鍵按一下跳，按兩下翻板，按住轉板',3.4);else toast(RIDES[id].name,1.4);});
ui.on('seat',()=>{if(view===null)setSeat(choice.view==='in'?'out':'in');});ui.on('gears',v=>{choice.gears=v;remember({cityGears:v});ui.gears(rides.id==='moto',v);});ui.on('shiftUp',()=>shift=1);ui.on('shiftDown',()=>shift=-1);
// ---- Pick a route and race it: the car is set down at the start, wherever it was.
const routePictures=new Map();let finished=false;
function openRaces(){
  if(![null,'pause','result','map'].includes(view))return;finished=view==='result';view='race';input.clear();const best=readRecords(localStorage);
  for(const q of places)if(!routePictures.has(q.id))routePictures.set(q.id,drawRoute(document.createElement('canvas'),network.roads,q.circuit));
  ui.races(TOWNS.map(t=>[t,places.filter(q=>q.town===t).sort((a,b)=>a.circuit.length-b.circuit.length).map(q=>{const ms=best[recordId(q.id,rides.id)];return {id:q.id,name:q.name,length:kilometres(q.circuit.length),best:ms?`最佳 ${formatTime(ms)}`:'還沒跑過',picture:routePictures.get(q.id)};})]),{ride:RIDES[rides.id].name,busy:busy()&&!finished});ui.show('race');
}
const closeRaces=()=>{if(view!=='race')return;if(finished)return roam();view=null;acc=0;last=performance.now();ui.show(null);};
ui.on('openRaces',openRaces);ui.on('closeRaces',closeRaces);
// One turn of the page first, so the tapped card can say what is going on.
ui.on('race',id=>setTimeout(()=>{if(view!=='race')return;if(job)endJob();startJob(places.find(q=>q.id===id));acc=0;last=performance.now();},30));
// ---- What the weather does. '' follows the clock.
function chooseWeather(id){const before=WEATHER[sky].crowd;choice.weather=weatherOf(id);remember({cityWeather:choice.weather});setSky(true);if(WEATHER[sky].crowd!==before)refill();}
const openWeather=()=>{if(view!==null&&view!=='pause')return;view='weather';input.clear();ui.weathers(WEATHER,{current:choice.weather,flash:choice.flash});ui.show('weather');},closeWeather=()=>{if(view==='weather'){view=null;acc=0;last=performance.now();ui.show(null);}};
ui.on('openWeather',openWeather);ui.on('closeWeather',closeWeather);ui.on('weather',id=>{chooseWeather(id);closeWeather();toast(id?WEATHER[id].name:'天氣跟著時鐘走',1.4);});ui.on('flash',v=>{choice.flash=v;remember({cityFlash:v});});
const pause=()=>{if(view===null){view='pause';park();input.clear();raise();ui.setChoices({...choice,slot:slotOf(minute).at,day:+isHoliday(weekdayOf(minute)),busy:busy()});ui.show('pause');}},resume=()=>{if(view==='pause'){view=null;acc=0;last=performance.now();ui.show(null);}};
const roam=()=>{parked=job?.place??null;endJob();view=null;acc=0;last=performance.now();ui.show(null);};
ui.on('openMap',()=>view==='map'?closeMap():openMap());ui.on('closeMap',closeMap);ui.on('clearNav',()=>{setNav(null);closeMap();});ui.on('recover',recover);ui.on('pause',pause);ui.on('resume',resume);
ui.on('quit',()=>{view=null;roam();});ui.on('roam',roam);ui.on('again',()=>{const q=job.place;endJob();startJob(q);});ui.on('prompt',()=>{if(near&&!job)startJob(near);});
// The clock runs on its own, an hour a minute; these set it to another hour or another kind of day.
function jump(to){choice.time='';minute=to;remember({cityStart:to%1440});setSky(true);readPlayer();markets.step(0,hour(),player,range,true);refill();if(markets.at(player.x,player.z))place({x:player.x,z:player.z},player.yaw);}
ui.on('time',v=>jump(minute-minute%1440+Number(v)));
ui.on('day',v=>{let m=minute;while(isHoliday(weekdayOf(m))!==(v==='1'))m+=1440;jump(m);});
ui.on('quality',v=>{choice.quality=v;remember({cityQuality:v});const level=v==='auto'?firstLevel():v;pace.use(level,{by:v==='auto'});setLevel(level);});
ui.on('traffic',v=>{choice.traffic=v;remember({streetTraffic:v});refill();});ui.on('volume',v=>{choice.volume=v;remember({streetVolume:v});audio.setVolume(v*.7);});
// Run before the first H/pointer handler, including when a previous resume failed.
function wake(){
  if(!audio.enabled||audio.ctx?.state==='running')return;
  audio.init().then(()=>{if(skating())horn?.warm();}).catch(()=>{});
}
// Some phones only count a finger as a go-ahead for sound once it lifts.
for(const type of ['keydown','pointerdown','pointerup','touchend'])addEventListener(type,wake,true);
const soundHorn=()=>{
  if(view!==null)return;
  if(horn)horn.press(rides.id);else street.horn();
  life.hoot(player);animals?.pets.hoot(player);
};
ui.on('soundHorn',soundHorn);
ui.on('mix',levels=>{
  choice.mix=readMix(levels);remember({cityMix:choice.mix});audio.setMix(choice.mix);
});
let audition=false,previewEnd=0,pingAt=0;
function stopPreview(){
  if(!audition)return;
  audition=false;ui.previewing(false);audio.setScene(view);
}
ui.on('stopPreview',stopPreview);
ui.on('testMix',()=>{
  if(audition)return stopPreview();
  if(view!=='pause'||!audio.ctx)return;
  audition=true;previewEnd=performance.now()+3000;pingAt=previewEnd-1650;ui.previewing(true);
});
addEventListener('keydown',e=>{
  if(e.repeat)return;
  if(e.code==='KeyR'&&view===null)recover();if(e.code==='KeyM'){if(view==='map')closeMap();else openMap();}
  if(e.code==='KeyV'){if(view==='ride')closeRides();else if(view===null)openRides();}
  if(e.code==='KeyB'){if(view==='race')closeRaces();else openRaces();}
  if(e.code==='KeyT'){if(view==='weather')closeWeather();else if(view===null)openWeather();}
  if(view===null&&rides.id==='moto'&&choice.gears==='manual'){if(e.code==='KeyX')shift=1;if(e.code==='KeyZ')shift=-1;}
  if(e.code==='KeyC'&&view===null)setSeat(choice.view==='in'?'out':'in');
  if(e.code==='KeyH')soundHorn();
  if(e.code==='KeyE'&&view===null&&near&&!job)startJob(near);
  if(e.code==='Escape'){if(view===null)pause();else if(view==='pause')resume();else if(view==='map')closeMap();else if(view==='ride')closeRides();else if(view==='weather')closeWeather();else if(view==='race')closeRaces();}
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    if(!qa)pause();stopPreview();horn?.cancel();audio.setScene('pause');
    audio.ctx?.suspend().catch(()=>{});
  }else audio.ctx?.resume().catch(()=>{});
});

function engineSound(preview=false){
  const id=rides.id,kmh=preview?(skating()?24:60):Math.hypot(car.velocity.x,car.velocity.z)*3.6;
  const input=car.input,braking=!preview&&(stopping||input.brakeOnly||input.throttle*forwardSpeed()<-.5);
  const load=preview?.55:braking?0:input.throttle;
  audio.update(kmh,load,!preview&&car.nitroActive,preview?0:null,ENGINE_LEVEL[id],
    {id,rpm:preview?.69:gears.rpm,braking,wet:WEATHER[sky].wet*(1-dry)});
}
function frame(now){
  const real=Math.max(0,(now-last)/1000),elapsed=Math.min(.25,real);last=now;
  if(audition&&(view!=='pause'||now>=previewEnd||document.hidden))stopPreview();
  const listening=audition||view===null;
  const position=perspective(seated(),rides.id);
  const scene=document.hidden?'pause':audition?null:view;
  if(scene!==null&&audio.view===null)horn?.cancel();
  audio.setScene(scene,position);
  if(!manual&&view!=='map'){
    if(view===null){
      acc=Math.min(.25,acc+elapsed);const intent=input.sample();while(view===null&&acc+1e-9>=FIXED_DT){step(intent);intent.jump=input.taps.jump=false;acc=Math.max(0,acc-FIXED_DT);}
      engineSound();wheels.update(skating(),{speed:Math.hypot(car.velocity.x,car.velocity.z),mode:tricks.mode});
    }else if(audition){
      engineSound(true);wheels.update(skating(),{speed:24/3.6});
      if(now>=pingAt){audio.beep(720,.08,.04);pingAt=Infinity;}
    }else{input.taps.jump=false;audio.update(0,0,false,0,0);wheels.update(false);if(view==='result'){acc=Math.min(.1,acc+elapsed);while(acc>=FIXED_DT){life.step(FIXED_DT,readPlayer());animals?.pets.step(FIXED_DT,player);acc-=FIXED_DT;}}}
    street.update(elapsed,readPlayer(),life.cars,mode,!listening);adapt(Math.min(2,real));render(elapsed);
  }else if(view==='map'){input.taps.jump=false;audio.update(0,0,false,0,0);wheels.update(false);}
  requestAnimationFrame(frame);
}
// The first day starts on 忠孝路 in 三重; later ones where the car was left. ?at=x,z
// starts elsewhere.
{
  const left=qa?null:readProgress(localStorage).realLast,want=params.get('at')?.split(',').map(Number)??left,s=router.snap(want?.length>=2&&want.every(Number.isFinite)?{x:want[0],z:want[1]}:network.at([806,356])),{a,b}=s.road,base=Math.atan2(a.x-b.x,a.z-b.z),yaw=left&&Math.cos(base-(left[2]??base))<0?base+Math.PI:base,off=s.road.half*.42;
  if(qa||choice.ride!=='car')await rides.load().catch(()=>{choice.ride='car';});
  const own=await signature;if(own){beam=own.makeHeadlights(car,rides,city.light.uniforms,{calm});horn=own.horn(audio);street.characters=new own.CharacterSounds(audio,street,()=>({pets:animals?.pets,sky:skySounds}));}
  rides.use(choice.ride);beam?.use(rides.id);document.body.dataset.ride=rides.id;ui.gears(rides.id==='moto',choice.gears);
  setSky(true);place({x:s.at.x+Math.cos(yaw)*off,z:s.at.z-Math.sin(yaw)*off},yaw);life.flow=flow();life.restart(readPlayer(),crowd());
}
ui.seat(choice.view==='in',rides.id);if(choice.view==='in')loadCockpit();ui.show(null);await setLevel(pace.level,true);render(FIXED_DT);$('loading').hidden=true;last=performance.now();
toast(touch?'隨便開，想比賽按「比賽」':'隨便開，按 B 挑路線比賽',3.4);
// ?race opens the picker, ?race=name goes straight to that route's start.
if(params.has('race')){const q=routeNamed(places,params.get('race'));if(q)startJob(q);else openRaces();}
// Test-only hook, available with ?qa.
if(qa)await Promise.all([loadAir(),loadAloft(),loadAnimals()]);else setTimeout(()=>{loadAloft();loadAnimals();},900);
if(qa)window.__CITY__={markets,fair,quality,pace,setLevel:async l=>{pace.use(l,{by:false});await setLevel(l,true);render(FIXED_DT);},get finish(){return finer;},get load(){return finer?.load??renderer.info.render;},car,renderer,scene,camera,network,layout,router,life,get animals(){return animals;},signals,agents,cast,folk,counts,city,activities,stamps,places,choice,maps,me,get spill(){return spill;},audio,sounds:street,stats,
  get dry(){return dry;},weatherNow:()=>WEATHER[sky],storm,get air(){return air;},get aloft(){return aloft;},get skySounds(){return skySounds;},strike:()=>strike(storm.strike()),chooseWeather,openWeather,openRaces,closeRaces,
  step,render,recover,startJob,endJob,setNav,openMap,closeMap,setSky,
  get job(){return job;},get nav(){return nav;},get guide(){return guide;},get view(){return view;},get near(){return near;},get mode(){return mode;},get sky(){return sky;},get minute(){return minute;},set minute(v){minute=v;},
  get cockpit(){return cockpit;},setSeat,loadCockpit,
  carSize:()=>drawnSize(car),rides,choose,leap,get beam(){return beam;},get horn(){return horn;},tricks,rails,railScene,input,get gears(){return gears;},set shift(v){shift=v;},get braking(){return stopping;},freeze(){manual=true;input.clear();},place(p,yaw){place(p,yaw);readPlayer();render(FIXED_DT);},
  get memory(){return {...renderer.info.memory,bodies:physics.bodies.length,...city.stats()};},get state(){return {countdown,liveWalls:live.size};}};
requestAnimationFrame(frame);
// The other rides come along once the street is on screen.
if(!rides.loaded)setTimeout(()=>rides.load().catch(()=>{}),1500);
