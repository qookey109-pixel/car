import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import {FIXED_DT} from '../vehicle/VectorDrive.js';
import {VehicleController} from '../vehicle/VehicleController.js';
import {CityWorld} from '../world/CityWorld.js';
import {bridgeLapCount} from '../gameplay/BridgeCircuit.js';
import {ChallengeSystem} from '../gameplay/ChallengeSystem.js';
import {AudioManager} from '../audio/AudioManager.js';
import {QualityManager} from '../rendering/QualityManager.js';
import {PerformanceMonitor} from '../rendering/PerformanceMonitor.js';
import {Effects} from '../vfx/Effects.js';
import {Input} from './Input.js';
import {HUD} from '../ui/HUD.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const damp=(a,b,lambda,dt)=>THREE.MathUtils.lerp(a,b,1-Math.exp(-lambda*dt));

export class Game{
  constructor(container,assets=null){
    this.assets=assets;
    this.container=container;this.state='menu';this.startGeneration=0;this.clock=new THREE.Clock();this.accumulator=0;this.fixedDt=FIXED_DT;this.frame=0;this.cameraYaw=0;this.cameraPitch=.13;this.cameraSteer=0;this.cameraRoll=0;this.cameraImpulse=0;this.lastCollisionAt=0;this.flipTimer=0;this.recoveryCooldown=0;
    this.tuningActive=new URLSearchParams(location.search).has('tune');this.records=this._readRecords();
    this._renderer();this._physics();this._world();this._systems();this._events();this._restoreSettings();this.hud.setRecords(this.records,this.challenges.routes);this._resize();
    this.performanceMonitor=new PerformanceMonitor(this);
    this._debug();this._loop=()=>this._tick();requestAnimationFrame(this._loop);
  }

  _renderer(){
    this.scene=new THREE.Scene();
    this.camera=new THREE.PerspectiveCamera(64,innerWidth/innerHeight,.08,900);this.camera.position.set(0,5.5,32);
    this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false});
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.08;
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.setSize(innerWidth,innerHeight);this.container.appendChild(this.renderer.domElement);
    this.bloomPass={enabled:false,strength:.34};
  }

  _physics(){
    this.physics=new CANNON.World({gravity:new CANNON.Vec3(0,-9.82,0)});this.physics.allowSleep=true;this.physics.broadphase=new CANNON.SAPBroadphase(this.physics);
    this.carMaterial=new CANNON.Material('car');this.asphaltMaterial=new CANNON.Material('asphalt');
    this.physics.addContactMaterial(new CANNON.ContactMaterial(this.carMaterial,this.asphaltMaterial,{friction:.34,restitution:.02,contactEquationStiffness:1e7,contactEquationRelaxation:3}));
  }

  _world(){
    this.city=new CityWorld(this.scene,this.physics);
    this.physics.defaultContactMaterial.friction=.28;this.physics.defaultContactMaterial.restitution=.015;
    this.vehicle=new VehicleController(this.scene,this.physics,this.assets);
  }

  _systems(){
    this.hud=new HUD();this.input=new Input();this.audio=new AudioManager();this.effects=new Effects(this.scene);
    this.challenges=new ChallengeSystem(this.scene,{runOffset:this.records.runs,onToast:t=>{this.hud.toast(t);this.audio.success();this.cameraImpulse=Math.min(.42,this.cameraImpulse+.13)},onComplete:s=>this._complete(s)});
    this.quality=new QualityManager(this.renderer,this.city,this.bloomPass,label=>{this.hud.qualityLabel(label);this._resize()});
    this.raycaster=new THREE.Raycaster();
    this.vehicle.chassisBody.addEventListener('collide',e=>this._collision(e));
  }

  _events(){
    this.hud.on('start',()=>this.start(0)).on('startBridge',n=>this.start(n)).on('pause',()=>this.pause()).on('resume',()=>this.resume()).on('restart',()=>this.restart()).on('menu',()=>this.menu()).on('settingsPreview',s=>this.applySettings(s)).on('settings',s=>{this.applySettings(s);localStorage.setItem('neon-racer-settings',JSON.stringify(s))});
    addEventListener('resize',()=>this._resize());
    addEventListener('keydown',e=>{
      if(e.code==='Escape'){e.preventDefault();if(this.state==='loading')this.menu();else if(this.state==='running')this.pause();else if(this.state==='paused')this.resume()}
      if(e.code==='KeyR'&&this.state==='running')this.resetVehicle();
      if(e.code==='F3')this.toggleDebug();
      if(e.code==='KeyT'&&!e.repeat&&this.state==='running'){this.tuningActive=true;import('./DriveTuning.js').then(m=>m.openDriveTuning(this));}
    });
    if(this.tuningActive){const b=document.createElement('button');b.textContent='調參 T';b.style.cssText='position:absolute;right:8px;top:42%;pointer-events:auto';b.onclick=()=>import('./DriveTuning.js').then(m=>m.openDriveTuning(this));document.getElementById('hud').append(b);}
    let dragging=false,lastX=0,lastY=0;
    this.renderer.domElement.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'){dragging=true;lastX=e.clientX;lastY=e.clientY}});
    addEventListener('pointerup',()=>dragging=false);
    addEventListener('pointermove',e=>{if(!dragging||this.state!=='running')return;const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;this.cameraYaw=clamp(this.cameraYaw-dx*.0045,-1.1,1.1);this.cameraPitch=clamp(this.cameraPitch+dy*.003,-.05,.42)});
  }

  _ensureRacePostFX(){
    return this.racePostFX ??= import('../rendering/RacePostFX.js').then(({createRacePostFX})=>{
      const current=this.bloomPass;
      Object.assign(this,createRacePostFX(this.renderer,this.scene,this.camera));
      this.bloomPass.enabled=current.enabled;
      this.bloomPass.strength=current.strength;
      this.quality.bloomPass=this.bloomPass;
      this._resize();
    }).catch(error=>{this.racePostFX=null;console.warn('Optional race bloom unavailable',error)});
  }

  async start(laps=0){
    const generation=++this.startGeneration;
    const selectedLaps=laps?bridgeLapCount(laps):0;
    this.state='loading';
    this.input.clear();
    this.hud.hideGame();
    this.hud.showLoading('點火中…','啟動程序化引擎聲、物理與城市挑戰');
    await Promise.all([
      this.audio.init().catch(e=>console.warn('Audio init unavailable',e)),
      this._ensureRacePostFX()
    ]);
    // Optional audio and bloom are shared; late completion must not start a cancelled run.
    if(generation!==this.startGeneration||this.state!=='loading')return false;
    this.bridgeLaps=selectedLaps;
    this.restart();
    return true;
  }

  restart(){
    this.performanceMonitor?.reset();this.quality.resetWindow();
    this.vehicle.reset({x:0,y:1.2,z:24},0);this._resetCamera();this.challenges.reset(this.bridgeLaps??0);this.city.setBridgeCircuit(this.challenges.isBridgeCircuit);this.cityAtmosphere?.setRouteSignature(this.challenges.routeName);this.state='running';this.clock.getDelta();this.accumulator=0;this.cameraYaw=0;this.cameraPitch=.13;this.cameraSteer=0;this.cameraRoll=0;this.flipTimer=0;this.recoveryCooldown=0;this.ghostReplay?.start(this.challenges.isBridgeCircuit?`${this.challenges.routeName} ${this.challenges.totalLaps}圈`:this.challenges.routeName);this.hud.showGame();this.awardPresentation?.routeIntro({name:this.challenges.routeName,style:this.challenges.routeStyle,focus:this.challenges.routeFocus});this.firstRunDirector?.begin({firstRun:this.records.runs===0});this.audio.routeStart?.(this.challenges.routeIndex);this.hud.toast(`${this.challenges.routeName} · START`);
  }
  pause(){if(this.state!=='running')return;this.challenges.pause();this.input.clear();this.state='paused';this.vehicle.setInput({throttle:0,steer:0,handbrake:true,nitro:false});this.hud.showPause()}
  resume(){if(this.state!=='paused')return;this.challenges.resume();this.state='running';this.clock.getDelta();this.hud.hidePause();this.hud.showGame()}
  menu(){++this.startGeneration;this.state='menu';this.input.clear();this.vehicle.setInput({throttle:0,steer:0,handbrake:true,nitro:false});this.ghostReplay?.hide();this.city.setBridgeCircuit(false);this.awardPresentation?.hide();this.firstRunDirector?.hide();this.hud.hideGame();this.hud.showOnly('boot')}
  _complete(summary){
    this.state='complete';this.vehicle.setInput({throttle:0,steer:0,handbrake:false,nitro:false});
    if(this.tuningActive){
      this.ghostReplay?.finish(summary,false);this.lastRouteResult=null;
      if(this.drivePanel)this.drivePanel.hidden=true;
      summary.records={...this.records};this.hud.showComplete(summary);
      const record=document.getElementById('finalRecord');
      if(record){record.classList.remove('new-best');record.textContent='DRIVE LAB · 測試成績不列入紀錄';}
      this.audio.finishStinger?.(summary.rank,false);return;
    }
    if(summary.laps){
      const key='neon-racer-bridge-laps-v1',mode=String(summary.laps);
      let stored={};
      try{stored=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{}
      const prev=stored[mode]??{},first=!prev.runs;
      const newTime=first||summary.time<prev.bestTime;
      const best={runs:(Number(prev.runs)||0)+1,bestTime:newTime?summary.time:prev.bestTime,
        bestScore:Math.max(Number(prev.bestScore)||0,summary.score),bestCombo:Math.max(Number(prev.bestCombo)||1,summary.bestCombo)};
      try{localStorage.setItem(key,JSON.stringify({...stored,[mode]:best}));}catch{}
      this.ghostReplay?.finish({...summary,routeName:`${summary.routeName} ${summary.laps}圈`},newTime);
      summary.records={...best,first,newTime};
      this.lastRouteResult=null;this.hud.showComplete(summary);this.audio.finishStinger?.(summary.rank,newTime);
      return;
    }
    const prev=this.records,first=prev.runs===0;
    const newScore=first||summary.score>prev.bestScore;const newTime=first||prev.bestTime<=0||summary.time<prev.bestTime;const newCombo=first||summary.bestCombo>prev.bestCombo;
    const routes={...(prev.routes||{})};routes[summary.routeName]=(routes[summary.routeName]||0)+1;
    const routeBests={...(prev.routeBests||{})};
    const oldRoute=routeBests[summary.routeName]&&typeof routeBests[summary.routeName]==='object'?routeBests[summary.routeName]:{clears:0,bestScore:0,bestTime:0,bestCombo:1,sClears:0};
    const routeFirst=Number(oldRoute.clears||0)===0;
    const routeNewScore=routeFirst||summary.score>Number(oldRoute.bestScore||0);
    const routeNewTime=routeFirst||Number(oldRoute.bestTime||0)<=0||summary.time<Number(oldRoute.bestTime||0);
    const routeNewCombo=routeFirst||summary.bestCombo>Number(oldRoute.bestCombo||1);
    this.ghostReplay?.finish(summary,routeNewTime&&!this.tuningActive);
    const routeBest={clears:Number(oldRoute.clears||0)+1,bestScore:routeNewScore?summary.score:Number(oldRoute.bestScore||0),bestTime:routeNewTime?summary.time:Number(oldRoute.bestTime||0),bestCombo:routeNewCombo?summary.bestCombo:Number(oldRoute.bestCombo||1),sClears:Number(oldRoute.sClears||0)+(summary.rank==='S'?1:0)};
    routeBests[summary.routeName]=routeBest;
    this.records={runs:prev.runs+1,bestScore:newScore?summary.score:prev.bestScore,bestTime:newTime?summary.time:prev.bestTime,bestCombo:newCombo?summary.bestCombo:prev.bestCombo,lastRoute:summary.routeName,routes,routeBests};
    this.lastRouteResult={routeName:summary.routeName,first:routeFirst,newScore:routeNewScore,newTime:routeNewTime,newCombo:routeNewCombo,previous:{clears:Number(oldRoute.clears||0),bestScore:Number(oldRoute.bestScore||0),bestTime:Number(oldRoute.bestTime||0),bestCombo:Number(oldRoute.bestCombo||1),sClears:Number(oldRoute.sClears||0)},best:{...routeBest}};
    if(!this.tuningActive){try{localStorage.setItem('neon-racer-records',JSON.stringify(this.records))}catch{}}
    summary.records={...this.records,first,newScore,newTime,newCombo,routeResult:{...this.lastRouteResult,best:{...routeBest}}};this.hud.setRecords(this.records,this.challenges.routes);this.hud.showComplete(summary);this.awardPresentation?.finish(summary,this.lastRouteResult);this.audio.finishStinger?.(summary.rank,Boolean(routeFirst||routeNewScore||routeNewTime||routeNewCombo));
  }
  resetVehicle(){this.vehicle.reset({x:0,y:1.3,z:24},0);this._resetCamera();this.flipTimer=0;this.recoveryCooldown=.8;this.challenges.lastPosition={x:this.vehicle.position.x,z:this.vehicle.position.z};this.hud.toast('車輛已重置')}
  recoverVehicle(){
    const pos=this.vehicle.position;const tq=new THREE.Quaternion(this.vehicle.quaternion.x,this.vehicle.quaternion.y,this.vehicle.quaternion.z,this.vehicle.quaternion.w);const forward=new THREE.Vector3(0,0,-1).applyQuaternion(tq);const yaw=Math.atan2(-forward.x,-forward.z);
    const bridge=this.challenges.isBridgeCircuit;const z=clamp(pos.z,bridge?-344:-210,210);
    const deck=bridge&&Math.abs(pos.x)<9&&z>=-292&&z<=-196;
    this.vehicle.reset({x:clamp(pos.x,-210,210),y:deck?2.185:1.35,z},yaw);this._resetCamera();this.flipTimer=0;this.recoveryCooldown=2.2;this.challenges.lastPosition={x:this.vehicle.position.x,z:this.vehicle.position.z};this.cameraImpulse=Math.min(.3,this.cameraImpulse+.08);this.hud.toast('AUTO RECOVERY · 回正');
  }

  applySettings(s){this.motionEffects=s.motion;this.quality.apply(s);this._resize()}
  _restoreSettings(){let s={quality:'auto',resolution:1,bloom:true,shadows:true,motion:true};try{s={...s,...JSON.parse(localStorage.getItem('neon-racer-settings')||'{}')}}catch{}this.hud.setSettings(s);this.applySettings(s)}
  _readRecords(){let r={runs:0,bestScore:0,bestTime:0,bestCombo:1,routes:{},routeBests:{}};try{const saved=JSON.parse(localStorage.getItem('neon-racer-records')||'{}');r={...r,...saved,routes:saved.routes&&typeof saved.routes==='object'?saved.routes:{},routeBests:saved.routeBests&&typeof saved.routeBests==='object'?saved.routeBests:{}}}catch{}return r}

  _collision(event){
    const obstacle=event?.body;
    if(!obstacle||!this.city.staticBodies.includes(obstacle))return;
    const now=performance.now();if(now-this.lastCollisionAt<220)return;
    const normalImpact=Math.abs(event.contact?.getImpactVelocityAlongNormal?.()||0);
    if(normalImpact<2.4)return;
    this.lastCollisionAt=now;
    const impact=clamp((normalImpact-2.4)/13.6,0,1);
    this.audio.impact(Math.max(.18,impact));this.cameraImpulse=Math.min(.55,this.cameraImpulse+.1+.14*impact);this.challenges.combo=1;
    if(normalImpact>6)this.hud.toast('碰撞 · Combo Reset')
  }

  _tick(){
    requestAnimationFrame(this._loop);
    const elapsed=this.clock.getDelta()||1/60;
    const rawDt=Math.max(0,Math.min(.25,elapsed));const visualDt=Math.min(.05,rawDt);this.frame++;
    if(this.state==='running')this._update(visualDt,rawDt);else this._ambient(visualDt);
    this._camera(visualDt);this.effects.update(visualDt,this.vehicle,this.camera);if(this.state==='running')this.quality.tick(elapsed);this._render();this.performanceMonitor?.tick(elapsed);this._updateDebug(rawDt);
  }

  _update(visualDt,elapsedDt=visualDt){
    const input=this.input.sample();this.vehicle.setInput(input);
    this.accumulator=Math.min(.25,this.accumulator+Math.min(.25,elapsedDt));let steps=0;
    while(this.accumulator+1e-10>=this.fixedDt&&steps<15){this.vehicle.update(this.fixedDt,false);this.physics.step(this.fixedDt);this.accumulator=Math.max(0,this.accumulator-this.fixedDt);steps++}
    if(steps>=15&&this.accumulator>=this.fixedDt)this.accumulator%=this.fixedDt;
    const simDt=Math.max(visualDt,steps*this.fixedDt);
    this.vehicle._syncVisuals();this._recovery(simDt);this.challenges.update(simDt,this.vehicle);this.ghostReplay?.update(simDt);this.ambientTraffic?.update(simDt);this.firstRunDirector?.update(this.vehicle.speedKmh,this.challenges.challengeIndex,this.challenges.sprintIndex);this.audio.update(this.vehicle.speedKmh,input.throttle,this.vehicle.nitroActive);this.hud.update(this.vehicle,this.challenges);
    this.cameraSteer=damp(this.cameraSteer,-this.vehicle._steerState||0,6.5,visualDt);this.cameraYaw=damp(this.cameraYaw,input.cameraX*.8,2.4,visualDt);this.cameraPitch=damp(this.cameraPitch,.13+input.cameraY*.14,2.2,visualDt);
    const {x,y,z}=this.vehicle.position;
    if(y<-4||Math.abs(x)>225||z>225||z<(this.challenges.isBridgeCircuit?-350:-225))this.resetVehicle();
  }

  _recovery(dt){
    this.recoveryCooldown=Math.max(0,this.recoveryCooldown-dt);const q=this.vehicle.quaternion;const upY=1-2*(q.x*q.x+q.z*q.z);const stranded=upY<.35&&this.vehicle.position.y<1.8&&this.vehicle.speedKmh<14;
    if(stranded)this.flipTimer+=dt;else this.flipTimer=Math.max(0,this.flipTimer-dt*2.5);
    if(this.flipTimer>1.45&&this.recoveryCooldown<=0)this.recoverVehicle();
  }

  _ambient(dt){
    if(this.state==='menu'||this.state==='loading'){const t=performance.now()*.00016;this.camera.position.set(Math.sin(t)*45,25,Math.cos(t)*45+10);this.camera.lookAt(0,4,0)}
    this.ambientTraffic?.update(dt*.45);this.audio.update(0,0,false);
  }

  _resetCamera(){this._lastSafeCamera=null;this._lookTarget=null;this._cameraSnap=true;this.cameraImpulse=0;this.cameraRoll=0;}

  _camera(dt){
    if(this.state==='menu'||this.state==='loading')return;
    const carPos=new THREE.Vector3(this.vehicle.position.x,this.vehicle.position.y,this.vehicle.position.z);
    const carQ=new THREE.Quaternion(this.vehicle.quaternion.x,this.vehicle.quaternion.y,this.vehicle.quaternion.z,this.vehicle.quaternion.w);
    const forward=new THREE.Vector3(0,0,-1).applyQuaternion(carQ).normalize();const right=new THREE.Vector3(1,0,0).applyQuaternion(carQ).normalize();
    const speed=this.vehicle.speedKmh;const speedBlend=clamp((speed-70)/110,0,1);const zoom=7.2+clamp(speed/55,0,3.1)+(this.vehicle.nitroActive?1.1:0);
    const yawOffset=right.clone().multiplyScalar(Math.sin(this.cameraYaw)*zoom*.72);const behind=forward.clone().multiplyScalar(-Math.cos(this.cameraYaw)*zoom);
    const desired=carPos.clone().add(behind).add(yawOffset);desired.y+=3.05+speed/145+this.cameraPitch*5;
    if(this.motionEffects!==false&&this.cameraImpulse>.002){desired.x+=(Math.random()-.5)*this.cameraImpulse;desired.y+=(Math.random()-.5)*this.cameraImpulse*.45;this.cameraImpulse*=Math.exp(-9*dt)}
    const safe=this._cameraCollision(carPos,desired);
    if(this._cameraSnap||this._cameraFraction<.999){this.camera.position.copy(safe);this._cameraSnap=false;}else this.camera.position.lerp(safe,1-Math.exp(-7.5*dt));
    const turnLead=(this.motionEffects===false?0:this.cameraSteer)*(.35+speedBlend*1.65);
    const look=carPos.clone().add(forward.clone().multiplyScalar(4.3+speed*.025)).add(right.clone().multiplyScalar(turnLead));look.y+=.7;this._lookTarget=this._lookTarget||look.clone();this._lookTarget.lerp(look,1-Math.exp(-8*dt));this.camera.lookAt(this._lookTarget);
    const targetRoll=this.motionEffects===false?0:-this.cameraSteer*(.006+speedBlend*.018);this.cameraRoll=damp(this.cameraRoll,targetRoll,7,dt);this.camera.rotateZ(this.cameraRoll);
    const targetFov=60+25*clamp(speed/(this.vehicle.driveParams.maxSpeed*3.6),0,1);this.camera.fov=damp(this.camera.fov,targetFov,4,dt);this.camera.updateProjectionMatrix();
    // Keep the car in the usable screen area even when a wall shortens the boom
    // or the damped camera has not caught up. Preserve the normal look-ahead.
    this.camera.updateMatrixWorld();
    const screen=carPos.clone().project(this.camera);
    if(Math.max(Math.abs(screen.x),Math.abs(screen.y))>.68||screen.z>=1||screen.z<=-1){
      const aim=this.camera.quaternion.clone();
      this.camera.lookAt(carPos);this.camera.rotateZ(this.cameraRoll);
      const amount=screen.z>=1||screen.z<=-1?1:clamp(1-.58/Math.max(Math.abs(screen.x),Math.abs(screen.y)),.12,1);
      this.camera.quaternion.slerp(aim,1-amount);this.camera.updateMatrixWorld();
      const check=carPos.clone().project(this.camera);
      if(Math.max(Math.abs(check.x),Math.abs(check.y))>.78){this.camera.lookAt(carPos);this.camera.rotateZ(this.cameraRoll);this.camera.updateMatrixWorld();}
    }
  }

  _cameraCollision(origin,desired){
    const anchor=origin.clone();anchor.y+=.7;
    const dir=desired.clone().sub(anchor),len=dir.length();if(len<.1)return desired;dir.multiplyScalar(1/len);
    // Cache a relative boom fraction, never an absolute world position.
    const refresh=!this._lastSafeCamera||this.frame%3===0||!this._cameraAnchor||
      anchor.distanceToSquared(this._cameraAnchor)>1||dir.dot(this._cameraDir)<.995;
    if(refresh){
      this.raycaster.set(anchor,dir);this.raycaster.far=len;
      const targets=this.city.cameraOccluders?.length?this.city.cameraOccluders:this.city.group.children;
      const hit=this.raycaster.intersectObjects(targets,false).find(h=>h.object.visible&&h.distance>.05);
      this._cameraFraction=hit?clamp((hit.distance-.45)/len,.025,1):1;
      this._cameraAnchor=anchor.clone();this._cameraDir=dir.clone();
    }
    const safe=anchor.addScaledVector(dir,len*this._cameraFraction);
    this._lastSafeCamera=safe.clone();return safe;
  }

  _render(){if(this.composer&&this.bloomPass.enabled)this.composer.render();else this.renderer.render(this.scene,this.camera)}
  _resize(){const w=innerWidth,h=innerHeight;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);this.composer?.setSize(w,h)}

  _debug(){
    this.debugVisible=new URLSearchParams(location.search).has('debug');this.debug=document.createElement('pre');this.debug.style.cssText='position:fixed;z-index:90;left:8px;top:8px;margin:0;padding:8px 10px;border-radius:9px;background:#000a;color:#9ff;font:10px/1.45 ui-monospace,monospace;pointer-events:none;white-space:pre-wrap';document.body.appendChild(this.debug);this.debug.style.display=this.debugVisible?'block':'none';this.fpsAvg=60
  }
  toggleDebug(){this.debugVisible=!this.debugVisible;this.debug.style.display=this.debugVisible?'block':'none'}
  _updateDebug(dt){if(!this.debugVisible)return;this.fpsAvg=damp(this.fpsAvg,1/Math.max(.001,dt),2,Math.min(.05,dt));const info=this.renderer.info.render;this.debug.textContent=`V0.9.2 DEBUG\
FPS ${this.fpsAvg.toFixed(0)} · calls ${info.calls} · tris ${info.triangles}\
speed ${this.vehicle.speedKmh.toFixed(0)} km/h · nitro ${(this.vehicle.nitro*100).toFixed(0)}%\
pos ${this.vehicle.position.x.toFixed(1)}, ${this.vehicle.position.y.toFixed(1)}, ${this.vehicle.position.z.toFixed(1)}\
route ${this.challenges.routeName} · challenge ${this.challenges.challengeIndex+1}/3 · score ${Math.round(this.challenges.score)}\
quality ${this.quality.requested}/${this.quality.effective}\
GPU ${this.quality.rendererName}`}
}
