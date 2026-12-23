// Headless driving harness: the real VehicleController + Cannon world, stepped
// exactly like Game._update (fixed 60 Hz accumulator, max 15 substeps).
// Test-only module; nothing under src/ imports it, so it never reaches the bundle.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import {VehicleController} from '../../src/vehicle/VehicleController.js';
import {FIXED_DT} from '../../src/vehicle/VectorDrive.js';

export const KMH=3.6;

export function makeWorld({walls=[]}={}){
  const physics=new CANNON.World({gravity:new CANNON.Vec3(0,-9.82,0)});
  physics.allowSleep=true;physics.broadphase=new CANNON.SAPBroadphase(physics);
  // Same values Game._world sets on the default contact material.
  physics.defaultContactMaterial.friction=.28;physics.defaultContactMaterial.restitution=.015;
  // Same ground collider as CityWorld._ground.
  const ground=new CANNON.Body({mass:0,material:new CANNON.Material('asphalt'),shape:new CANNON.Box(new CANNON.Vec3(360,.1,360)),position:new CANNON.Vec3(0,-.1,0)});
  physics.addBody(ground);
  const staticBodies=[];
  for(const w of walls){
    const body=new CANNON.Body({mass:0,shape:new CANNON.Box(new CANNON.Vec3(w.sx/2,w.sy/2,w.sz/2)),position:new CANNON.Vec3(w.x,w.y,w.z)});
    if(w.yaw)body.quaternion.setFromEuler(0,w.yaw,0);
    physics.addBody(body);staticBodies.push(body);
  }
  const scene=new THREE.Scene();
  return {physics,scene,ground,staticBodies};
}

// Async: the drive model and wall handling are lazy modules (see VehicleController.ready).
export async function makeCar(env,{x=0,z=0,yaw=0}={}){
  const car=new VehicleController(env.scene,env.physics,null);await car.ready;
  car.ensureSkids=()=>null; // skid marks are visual only; skip the lazy import in Node
  // Input.sample() always returns every field; VehicleController.setInput merges, so
  // fill the defaults here or a held handbrake/nitro would latch between test phases.
  const set=car.setInput.bind(car);car.setInput=o=>set({throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:false,...o});
  car.reset({x,y:1.2,z},yaw);
  return car;
}

export const planarSpeed=car=>Math.hypot(car.velocity.x,car.velocity.z);
export const heading=car=>{const q=car.quaternion;return Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z));};
export const upY=car=>{const q=car.quaternion;return 1-2*(q.x*q.x+q.z*q.z);};

// One fixed physics step, identical order to Game._update's inner loop.
export function step(env,cars){for(const c of cars)c.update(FIXED_DT,false);env.physics.step(FIXED_DT);}

// Let the suspension settle before measuring (car spawns 1.2 m up).
export function settle(env,cars,n=90){for(const c of cars)c.setInput({throttle:0,steer:0});for(let i=0;i<n;i++)step(env,cars);}

// Game-loop replica driven by a display refresh rate. `inputAt(t)` is sampled once
// per rendered frame like Input.sample(); `frameDt(i)` lets callers add jitter.
export function runFrames(env,car,{seconds,hz,inputAt,inputAtStep,frameDt=()=>1/hz,onStep}){
  let acc=0,t=0,steps=0,frames=0;
  while(t<seconds-1e-9){
    const raw=Math.max(0,Math.min(.25,frameDt(frames)));t+=raw;frames++;
    if(inputAt)car.setInput(inputAt(t));
    acc=Math.min(.25,acc+Math.min(.25,raw));let n=0;
    while(acc+1e-10>=FIXED_DT&&n<15){if(inputAtStep)car.setInput(inputAtStep(steps));car.update(FIXED_DT,false);env.physics.step(FIXED_DT);acc=Math.max(0,acc-FIXED_DT);n++;steps++;onStep?.(steps);}
    if(n>=15&&acc>=FIXED_DT)acc%=FIXED_DT;
  }
  return {steps,frames};
}

// World-space corners of the chassis collision box (Box(.93,.34,1.9) offset y+.12).
const CORNERS=[];for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1])CORNERS.push(new CANNON.Vec3(.93*sx,.12+.34*sy,1.9*sz));
export function chassisCorners(car){
  const b=car.chassisBody;return CORNERS.map(c=>{const w=new CANNON.Vec3();b.quaternion.vmult(c,w);w.vadd(b.position,w);return w;});
}
// Deepest penetration of the chassis box into an axis-aligned static box (metres).
export function penetration(car,wall){
  const he=wall.shapes[0].halfExtents,p=wall.position;let worst=0;
  for(const c of chassisCorners(car)){
    const dx=he.x-Math.abs(c.x-p.x),dy=he.y-Math.abs(c.y-p.y),dz=he.z-Math.abs(c.z-p.z);
    if(dx>0&&dy>0&&dz>0)worst=Math.max(worst,Math.min(dx,dy,dz));
  }
  return worst;
}
