import './styles.css';
import './replay.css';
import './objective-compass.css';
import './district.css';
import './checkpoint-feedback.css';
import './award-presentation.css';
import './award-hud.css';
import './first-run.css';
import './submission-visual.css';
import './home.css';
import {Game} from './core/Game.js';
import {ObjectiveCompass} from './ui/ObjectiveCompass.js';
import {StageTransition} from './ui/StageTransition.js';
import {ReplayMomentum} from './ui/ReplayMomentum.js';
import {GhostReplay} from './gameplay/GhostReplay.js';
import {CityAtmosphere} from './world/CityAtmosphere.js';
import {AmbientTraffic} from './world/AmbientTraffic.js';
import {AwardPresentation} from './ui/AwardPresentation.js';
import {FirstRunDirector} from './ui/FirstRunDirector.js';

const app=document.getElementById('app');
// Keep the default player path procedural. Load GLB tooling only for the explicit asset pilot.
let assets=null;
if(new URLSearchParams(location.search).get('assets')==='glb'){
  try{
    const {AssetManager}=await import('./loaders/AssetManager.js');
    assets=new AssetManager();await assets.prepare();
  }catch(e){console.warn('Optional GLB module unavailable',e);}
}
const game=new Game(app,assets);
if(new URLSearchParams(location.search).get('perf')==='1'){
  const {PerformanceMonitor}=await import('./rendering/PerformanceMonitor.js');
  game.performanceMonitor=new PerformanceMonitor(game);
}
game.audio.attachVehicle(game.vehicle);
const stageTransition=new StageTransition(game.hud);
game.stageTransition=stageTransition;
const replayMomentum=new ReplayMomentum(game);
game.replayMomentum=replayMomentum;
const ghostReplay=new GhostReplay(game);
game.ghostReplay=ghostReplay;
const atmosphere=new CityAtmosphere(game.city);
game.cityAtmosphere=atmosphere;
atmosphere.setTimeOfDay(game.timeOfDay);
const ambientTraffic=new AmbientTraffic(game);
game.ambientTraffic=ambientTraffic;
const awardPresentation=new AwardPresentation(game);
game.awardPresentation=awardPresentation;
const firstRunDirector=new FirstRunDirector(game);
game.firstRunDirector=firstRunDirector;
const compass=new ObjectiveCompass(game);
window.__NEON_RACER__={
  version:'0.9.2',
  game,
  compass,
  snapshot:()=>({
    version:'0.9.2',
    state:game.state,
    speedKmh:game.vehicle.speedKmh,
    position:{x:game.vehicle.position.x,y:game.vehicle.position.y,z:game.vehicle.position.z},
    nitro:game.vehicle.nitro,
    drifting:game.vehicle.isDrifting,
    challengeIndex:game.challenges.challengeIndex,
    challengeId:game.challenges.current?.id||null,
    routeIndex:game.challenges.routeIndex,
    routeName:game.challenges.routeName,
    score:Math.round(game.challenges.score),
    completed:game.challenges.completed,
    records:{...game.records},
    replay:replayMomentum.snapshot(),
    ghost:ghostReplay.snapshot(),
    recovery:{flipTimer:game.flipTimer,cooldown:game.recoveryCooldown},
    navigation:compass.snapshot(),
    stageTransition:stageTransition.snapshot(),
    district:{profile:'district-awareness-v3',current:game.hud.district,target:game.challenges.targetDistrict,objective:{key:game.hud.navigationTargetKey,distance:game.hud.navigationDistance,trend:game.hud.navigationTrend},route:{...game.challenges.routeDistricts,checkpoints:[...game.challenges.routeDistricts.checkpoints]}},
    audio:game.audio.snapshot(),
    quality:game.quality.snapshot(),
    performance:game.performanceMonitor?.snapshot()??{enabled:false},
    city:game.city.stats,
    assets:assets?.snapshot()??{profile:'procedural-default-v1',state:'procedural',appliedParts:0},
    routeSignature:atmosphere.routeSignatureSnapshot(),
    timeOfDay:game.timeOfDay,
    traffic:ambientTraffic.snapshot(),
    awardPresentation:awardPresentation.snapshot(),
    firstRun:firstRunDirector.snapshot(),
    renderer:{calls:game.renderer.info.render.calls,triangles:game.renderer.info.render.triangles}
  })
};
