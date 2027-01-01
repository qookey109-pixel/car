// The skateboard over cars, on the real rules for traffic and hits: a jump at the right moment
// takes the board over an ordinary car without touching it, a late one or none is a crash, tall
// vehicles stay in the way, and nobody is ever left standing inside a car.
import assert from 'node:assert/strict';
import {GRAB,makeLeap,profileOf} from '../src/city/leap.js';
import {POINTS,makeTricks,rideTricks} from '../src/city/tricks.js';
import {makeCollider} from '../src/city/collide.js';
import {makeKnocks} from '../src/street/knock.js';
import {KINDS,buildTown} from '../src/street/town.js';

const SKATE={half:[.36,.34,.62],mass:75};    // as in rides.js
const DT=1/60,road={a:{x:0,z:400},b:{x:0,z:-400},half:12,look:'main',name:'x'};
// A side view pulled out to the width of a car, as triangles.
const solid=(line,w)=>{const p=[];for(let i=1;i<line.length;i++){const [a,p0]=line[i-1],[b,q]=line[i];for(const t of [[[-w,p0,a],[w,p0,a],[w,q,b]],[[-w,p0,a],[w,q,b],[-w,q,b]]])p.push(...t.flat());}return p;};
const SEDAN=solid([[-2.25,.6],[-2.1,.72],[-.95,.9],[-.2,1.45],[.95,1.45],[1.72,.95],[2.25,.8]],.88),BUS=solid([[-4.9,3],[4.9,3]],1.18),VAN=solid([[-2.36,.95],[-2,1.2],[-1.3,1.98],[2.3,1.98]],.85);
{const h=profileOf(SEDAN,4.5,1.78);assert.equal(h.length,23);assert(h[0]<.75&&Math.max(...h)===1.45&&h[11]===1.45&&h.at(-1)<.95,h.map(v=>v.toFixed(2)).join());
  const mast=[-.01,1,2,.01,1,2,.01,3,2];assert.equal(Math.max(...profileOf([...SEDAN,...mast],4.5,1.78)),1.45,'an aerial is no roof');}

function ride({kind='car',model='sedan',shape=SEDAN,length=4.5,width=1.78,speed=9,theirs=0,side=0,jump=()=>false,yaw=0,behind=null,seconds=5,knock=false}={}){
  const life=buildTown({roads:[road]},{hits:makeKnocks,vehicles:0,people:0,reach:300}),far={x:0,z:300,vx:0,vz:0,fx:0,fz:-1};life.restart(far);
  const v={id:0,on:true,...KINDS[kind],kind,model,length,width,x:0,z:0,fx:Math.sin(yaw)||0,fz:-Math.cos(yaw),v:theirs,stun:0,knock:null,mass:1350};life.cars.push(v);
  const leap=makeLeap({cars:life.cars,shapes:{[model]:()=>({position:shape})}}),tricks=makeTricks(),q={x:0,y:0,z:0,w:1,set(){},normalize(){},setFromEuler(){}},car={position:{x:side,z:16,y:.4},velocity:{x:0,z:-speed},quaternion:q},hit=makeCollider(car,life),out={bails:0,roofs:0,names:[],jolt:0,top:0,deep:0,low:9};
  for(let i=0;i<seconds*60;i++){
    const gap=car.position.z-v.z,r=rideTricks(tricks,car,{throttle:0,steer:0,jump:Boolean(jump(gap,i))},DT,()=>{},true,leap);
    for(const e of r.events){if(e.type==='bail')out.bails++;if(e.type==='roof')out.roofs++;if(e.type==='trick')out.names.push(e.name);}
    const from={x:car.position.x,z:car.position.z};car.position.x+=car.velocity.x*DT;car.position.z+=car.velocity.z*DT;
    // Something solid close behind the car, as a house behind a parked one.
    if(behind!==null&&car.position.z<behind){car.position.z=behind;car.velocity.z=Math.max(0,car.velocity.z)*.3;}
    v.x+=v.fx*v.v*DT;v.z+=v.fz*v.v*DT;hit.step(from,SKATE,0,DT,tricks.height,leap.pass);out.jolt=Math.max(out.jolt,hit.me.jolt);if(hit.me.jolt>2.2)for(const e of tricks.knock())if(e.type==='bail')out.bails++;
    out.top=Math.max(out.top,tricks.height);const dx=car.position.x-v.x,dz=car.position.z-v.z,inside=Math.abs(dz*v.fx-dx*v.fz)<width/2&&Math.abs(dx*v.fx+dz*v.fz)<length/2;if(inside)out.low=Math.min(out.low,tricks.height);if(tricks.mode==='roll'&&inside)out.deep++;
    if(knock)v.v=0;
  }
  out.z=car.position.z;out.rel=car.position.z-v.z;out.mode=tricks.mode;out.moved=Boolean(v.knock);out.pass=leap.pass.size;return out;
}
const once=d=>{let done=false;return gap=>!done&&gap<d&&(done=true);};
// Straight over a standing car, from the front, the back and the side, at ordinary speeds.
for(const speed of [5,7,9,12,16])for(const yaw of [0,Math.PI/2]){
  const half=yaw?.89:2.25,r=ride({speed,yaw,jump:once(Math.max(half+1.5,speed*.45))});
  assert(r.bails===0&&!r.moved&&r.names.includes('跳車')&&r.z<-3&&r.mode==='roll'&&r.deep===0&&r.pass===0&&r.jolt<.5,`${speed} m/s yaw ${yaw} `+JSON.stringify(r));assert(r.low>.4,'through the bodywork '+r.low);assert(r.top<2.6,'high '+r.top);
}
// How early or late the key may be pressed at 9 m/s.
{let first=null,last=null;for(let d=2.6;d<11;d+=.1){const r=ride({speed:9,jump:once(d)});assert(r.deep===0&&r.mode==='roll',d+JSON.stringify(r));if(r.bails===0&&r.names.includes('跳車')){last??=d;first=d;}}console.log(`jump over a standing saloon at 32 km/h: press between ${first.toFixed(1)} m and ${last.toFixed(1)} m before its middle`);assert(first-last>2.5,'too hard '+[first,last]);}
// Moving ones: oncoming, and overtaken from behind.
{const r=ride({speed:8,theirs:-7,jump:once(2.25+15*.22),seconds:4});assert(r.bails===0&&r.names.includes('跳車')&&r.rel<-3,'oncoming '+JSON.stringify(r));}
{const r=ride({speed:12,theirs:8,jump:once(2.25+4*.3),seconds:8});assert(r.bails===0&&r.names.includes('跳車')&&r.rel<-2&&r.roofs>0,'overtaking '+JSON.stringify(r));}
// Without a jump it is the crash it always was, and so it is with anything tall.
{const r=ride({speed:9});assert(r.bails>0&&!r.names.includes('跳車'));}
for(const o of [{kind:'bus',model:'bus',shape:BUS,length:9.8,width:2.36},{model:'wagon',shape:VAN,length:4.75,width:1.8,yaw:Math.PI/2}])for(let d=1.5;d<8;d+=.25){const r=ride({...o,jump:once((o.yaw?.9:o.length/2)+d)});assert(r.bails>0&&!r.names.includes('跳車')&&r.deep===0,'over a '+o.model+JSON.stringify(r));}
// Something in the way behind the car: back off the way they came, never stuck on the roof.
for(const behind of [-2.4,-1,.3]){const r=ride({speed:8,behind,jump:once(4),seconds:8});assert(r.mode==='roll'&&r.deep===0&&r.pass===0,'stuck on the roof '+JSON.stringify(r));}
// Every way of pressing the key and every speed: never inside a car at the end.
{let over=0,n=0;for(let speed=1;speed<=16;speed+=1.5)for(let at=0;at<150;at+=7)for(const theirs of [-6,0,6]){const r=ride({speed,theirs,side:(at%5-2)*.4,yaw:theirs?0:at*.13,jump:(g,i)=>i===at||i===at+40,seconds:6});n++;if(r.names.includes('跳車'))over++;assert(r.deep<40&&r.mode!=='air',JSON.stringify([speed,at,theirs,r]));}console.log(`${over} of ${n} blind rides got over a car`);}
assert(POINTS.跳車>0&&GRAB<.6);
console.log('Leap PASS');
