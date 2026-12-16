import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import data from '../../data/sanlu/sanchong-loop-osm.json';
import {buildClosedRoadLoop} from './ClosedRoadLoop.js';
import {createRoadCourse,makeLapTracker} from './RoadCourse.js';
import {addFlatRoadWorld} from './FlatRoadWorld.js';
import {VehicleController} from '../vehicle/VehicleController.js';
import {Input} from '../core/Input.js';
import {FIXED_DT} from '../vehicle/VectorDrive.js';
import {addImportedBuildings} from './ImportedBuildings.js';
import {normalizeTimeOfDay} from '../world/CityDaylight.js';
const captures=import.meta.glob('../../data/sanlu/generated-scene.json',{eager:true,import:'default'});
const imported=Object.values(captures)[0]??null;

const course=createRoadCourse(buildClosedRoadLoop(data));
const scene=new THREE.Scene(),physics=new CANNON.World({gravity:new CANNON.Vec3(0,-9.82,0)});
physics.broadphase=new CANNON.SAPBroadphase(physics);physics.defaultContactMaterial.friction=.28;
const level=addFlatRoadWorld(scene,physics,course);
const visual=imported?addImportedBuildings(scene,imported):{count:0};
if(imported)document.querySelector('#info h1').textContent='三蘆標仔｜三重街景預覽';
const car=new VehicleController(scene,physics),input=new Input();
const timeSelect=document.querySelector('#timeOfDaySelect'),settingsKey='neon-racer-settings';
let timeOfDay='morning';
function readPreferences(){try{const value=JSON.parse(localStorage.getItem(settingsKey)||'{}');return value&&typeof value==='object'&&!Array.isArray(value)?value:{}}catch{return {}}}
function setTimeOfDay(value,save=false){
  timeOfDay=level.setTimeOfDay(normalizeTimeOfDay(value));
  timeSelect.value=timeOfDay;document.documentElement.dataset.timeOfDay=timeOfDay;
  if(save){try{localStorage.setItem(settingsKey,JSON.stringify({...readPreferences(),timeOfDay}))}catch{}}
}
setTimeOfDay(readPreferences().timeOfDay);
timeSelect.addEventListener('change',()=>{input.clear();setTimeOfDay(timeSelect.value,true);timeSelect.blur()});
const camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.08,250);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});
renderer.setPixelRatio(Math.min(1.25,devicePixelRatio));renderer.outputColorSpace=THREE.SRGBColorSpace;
document.querySelector('#view').append(renderer.domElement);
const map=document.querySelector('#map'),ctx=map.getContext('2d'),status=document.querySelector('#status');
let tracker,acc=0,last=performance.now(),manual=false;
const a=course.points[0],b=course.points[1],yaw=Math.atan2(a.x-b.x,a.z-b.z);
function reset(){
  input.clear();car.reset({x:a.x,y:1.2,z:a.z},yaw);
  for(let i=0;i<70;i++)physics.step(FIXED_DT);
  tracker=makeLapTracker(course);acc=0;last=performance.now();render();
}
function step(intent){
  car.setInput(intent);car.update(FIXED_DT,false);physics.step(FIXED_DT);tracker.update(car.position);
}
function render(){
  car._syncVisuals();
  const pos=car.position,q=car.quaternion;
  const dir=new THREE.Vector3(0,0,-1).applyQuaternion(new THREE.Quaternion(q.x,q.y,q.z,q.w));dir.y=0;dir.normalize();
  camera.position.set(pos.x-dir.x*7,pos.y+4,pos.z-dir.z*7);
  camera.lookAt(pos.x+dir.x*8,pos.y+.4,pos.z+dir.z*8);
  renderer.render(scene,camera);
  const r=tracker.result;
  status.textContent=r.complete?'環線完成':r.invalid?'離開估算路面／本圈無效，可重新開始':'檢查點 '+r.passed+' / '+r.total;
  document.querySelector('#speed').textContent=Math.round(Math.hypot(car.velocity.x,car.velocity.z)*3.6)+' km/h · '+course.totalMeters.toFixed(1)+' m';
  const {minX,maxX,minZ,maxZ}=course.bounds,scale=126/Math.max(maxX-minX,maxZ-minZ);
  const project=p=>[73+(p.x-(minX+maxX)/2)*scale,73+(p.z-(minZ+maxZ)/2)*scale];
  ctx.clearRect(0,0,146,146);ctx.strokeStyle='#536c76';ctx.lineJoin='round';ctx.lineWidth=5;ctx.beginPath();
  course.points.forEach((p,i)=>i?ctx.lineTo(...project(p)):ctx.moveTo(...project(p)));ctx.stroke();
  if(!r.finished){ctx.fillStyle='#f09c28';ctx.beginPath();ctx.arc(...project(course.points[r.next]),4,0,2*Math.PI);ctx.fill();}
  ctx.fillStyle='#137ed1';ctx.beginPath();ctx.arc(...project(pos),4,0,2*Math.PI);ctx.fill();
}
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
addEventListener('resize',resize);document.querySelector('#reset').onclick=reset;
addEventListener('keydown',e=>{if(e.code==='KeyR'&&!e.repeat)reset();});
resize();reset();
function frame(now){
  const elapsed=Math.min(.25,Math.max(0,(now-last)/1000));last=now;
  if(!manual){acc=Math.min(.25,acc+elapsed);while(acc+1e-9>=FIXED_DT){step(input.sample());acc=Math.max(0,acc-FIXED_DT);}render();}
  requestAnimationFrame(frame);
}
// Explicit test-only API, never exposed by the normal garage build.
if(new URLSearchParams(location.search).has('qa'))window.__SANLU_LAB__={course,car,level,physics,input,visual,reset,step,render,get result(){return tracker.result;},get timeOfDay(){return timeOfDay},get skyColor(){return scene.background.getHex()},freeze(){manual=true;input.clear();}};
requestAnimationFrame(frame);
