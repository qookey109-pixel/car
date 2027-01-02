// Draws the street life of town.js: every vehicle in one mesh (pool.js), whatever its model,
// plus one instanced mesh for the signal lamps. People on foot: crowd.js.
import * as THREE from 'three';
import {PART,PEDAL,box,frame} from '../sanchong/meshKit.js';
import {makePool} from './pool.js';

// Part kinds carried in the vertex alpha; the vehicles themselves are in vehicles.js.
const {PAINT,HEAD,TAIL,TAXI,COAT,CAPE,STRIPE,RIDER,JACKET,HELMET,BLINK_L,BLINK_R,LAMP_A,LAMP_B,CRANK,THIGH,SHIN}=PART,COLS=5;
// Raincoats as seen on every rainy street: yellow, navy, pink, green, purple, red, pale blue.
const COATS=[0xf2c12b,0x27478f,0xe77fa6,0x2f8f63,0x7a5aa8,0xcf3b34,0xa9d4e6];
const f=v=>Number(v).toFixed(3),vec=([a,b])=>`vec2(${f(a)},${f(b)})`;

function agentMaterial(uniforms){
  const material=new THREE.MeshLambertMaterial({vertexColors:true});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
uniform sampler2D uCars;attribute vec2 person;varying vec3 vTone;varying float vGlow;uniform float uNight;uniform float uRain;uniform float uClock;uniform vec3 uCoats[${COATS.length}];
vec4 row(int i){return texelFetch(uCars,ivec2(i,int(person.x+.5)),0);}
vec2 spin(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(v.x*c-v.y*s,v.y*c+v.x*s);}
// Knee and foot follow the pedal: v and n are (y, z).
void pedal(inout vec2 v,inout vec2 n,bool shin,float turn){
  vec2 hip=${vec(PEDAL.hip)},foot=${vec(PEDAL.crank)}+spin(vec2(-${f(PEDAL.arm)},0.),turn),d=foot-hip;float l=min(length(d),${f(PEDAL.thigh+PEDAL.shin-.005)}),a=acos(clamp((${f(PEDAL.thigh**2-PEDAL.shin**2)}+l*l)/(${f(2*PEDAL.thigh)}*l),-1.,1.));
  // Straight down is (-1, 0); the knee goes forward, to -z.
  float to=atan(-d.y,-d.x),up=to+a;vec2 knee=hip+spin(vec2(-${f(PEDAL.thigh)},0.),up);
  if(shin){vec2 low=foot-knee;float b=atan(-low.y,-low.x);v=knee+spin(v-hip+vec2(${f(PEDAL.thigh)},0.),b);n=spin(n,b);}else{v=hip+spin(v-hip,up);n=spin(n,up);}
}`)
      .replace('#include <beginnormal_vertex>',`vec3 objectNormal=vec3(normal),bent=vec3(position);
vec4 at=row(0),way=row(1),skin=row(2),cloth=row(3),cap=row(4);int part=int(color.a*255.+.5);
if(part==${CRANK}){bent.yz=${vec(PEDAL.crank)}+spin(bent.yz-${vec(PEDAL.crank)},way.z);objectNormal.yz=spin(objectNormal.yz,way.z);}
if(part==${THIGH}||part==${SHIN}){vec2 v=bent.yz,n=objectNormal.yz;pedal(v,n,part==${SHIN},way.z+(bent.x<0.?PI:0.));bent.yz=v;objectNormal.yz=n;}
bent.xy=spin(bent.xy,way.x);objectNormal.xy=spin(objectNormal.xy,way.x);bent.yz=spin(bent.yz,way.y);objectNormal.yz=spin(objectNormal.yz,way.y);
{float c=cos(at.w),s=sin(at.w);bent.xz=vec2(bent.x*c+bent.z*s,bent.z*c-bent.x*s);objectNormal.xz=vec2(objectNormal.x*c+objectNormal.z*s,objectNormal.z*c-objectNormal.x*s);}bent+=at.xyz;`)
      .replace('#include <begin_vertex>',`vec3 transformed=bent;
// Two wheels lying down have lost their rider, coat and all.
if(way.w>.5&&(part==${RIDER}||part==${JACKET}||part==${HELMET}||part==${THIGH}||part==${SHIN}||way.w<2.5&&(part==${COAT}||part==${CAPE}||part==${STRIPE})))transformed=vec3(0.,-9.,0.);
if(uRain<.5&&(part==${COAT}||part==${CAPE}||part==${STRIPE})||part==${CAPE}&&skin.w<4.)transformed=vec3(0.,-9.,0.);
vTone=pow(color.rgb,vec3(2.2));vGlow=0.;
if(part==${COAT}||part==${CAPE})vTone*=uCoats[int(skin.w+.5)];if(part==${STRIPE})vGlow=.25*uNight;
if(part==${PAINT})vTone*=skin.rgb;if(part==${JACKET})vTone*=cloth.rgb;if(part==${HELMET})vTone*=cap.rgb;
if(part==${HEAD}||part==${TAXI})vGlow=.35+uNight*1.1;
if(part==${TAIL})vGlow=.12+uNight*.5+cloth.w*1.2;
// Turn signals (1 left, 2 right, 3 both) and the lights of ambulances and patrol cars.
if(part==${BLINK_L}||part==${BLINK_R})vGlow=(way.w<.5||way.w>1.5)&&(cap.w>2.5||cap.w>.5&&(cap.w<1.5)==(part==${BLINK_L}))&&fract(uClock*1.4)<.5?1.3:.04;
if(part==${LAMP_A}||part==${LAMP_B})vGlow=skin.w>.5&&(fract(uClock*1.2)<.5)==(part==${LAMP_A})?1.6:.08;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTone;varying float vGlow;')
      .replace('#include <color_fragment>','diffuseColor.rgb*=vTone;')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vTone*vGlow;');
  };
  material.customProgramCacheKey=()=>'street-agents-6';
  return material;
}
// A model as one body of the pool: corners shared where they are the same, and for farther off a
// second list without the triangles nobody can make out there.
// finer: the same model with more triangles, for close by (city/refine.js).
export function asBody(b,small=.013,finer=null){
  const position=[],normal=[],color=[],near=[],far=[],seen=new Map();
  const take=({position:P,normal:N,color:C},close,off)=>{for(let t=0;t<P.length/9;t++){
    const ids=[0,1,2].map(k=>{const i=t*3+k,key=[P[i*3],P[i*3+1],P[i*3+2]].map(v=>Math.round(v*2000)).join()+'|'+[N[i*4],N[i*4+1],N[i*4+2]].map(Math.round).join()+'|'+C.slice(i*4,i*4+4).join();let j=seen.get(key);if(j===undefined){j=position.length/3;seen.set(key,j);position.push(P[i*3],P[i*3+1],P[i*3+2]);normal.push(N[i*4],N[i*4+1],N[i*4+2],0);color.push(...C.slice(i*4,i*4+4));}return j;});
    const [a,q,r]=ids.map(j=>position.slice(j*3,j*3+3)),u=q.map((v,i)=>v-a[i]),v=r.map((w,i)=>w-a[i]),area=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;if(area<1e-7)continue;
    close.push(...ids);if(area>small||[HEAD,TAIL,LAMP_A,LAMP_B,THIGH,SHIN].includes(C[t*12+3]))off.push(...ids);
  }};
  if(finer){take(b,[],far);take(finer,near,[]);}else take(b,near,far);
  return {position,normal,color,lists:[near,far]};
}
const CORNERS=2600;

export function buildAgents(scene,town){
  const uniforms={uCars:{value:null},uNight:{value:0},uRain:{value:0},uClock:{value:0},uCoats:{value:COATS.map(c=>new THREE.Color(c))}},dummy=new THREE.Object3D(),tint=new THREE.Color();dummy.rotation.order='YXZ';
  // One stretch of the mesh for each vehicle of the town; its shape is written there when it
  // comes by as another model.
  let bodies={},detail=0,round=null;const cars=town.life.room??town.life.cars.length,pooled=()=>town.vehicles?makePool(scene,{slots:Math.max(1,cars),room:[CORNERS,3600,5200][detail],cols:COLS,most:town.touch?[20000,46000,110000][detail]:[60000,180000,420000][detail],name:'vehicles'}):null,model=Array(cars).fill(null);
  let pool=pooled();if(pool){uniforms.uCars.value=pool.table;pool.use(agentMaterial(uniforms));}
  // Rounder bodies for a finer picture; the far ones stay as light as they were.
  const bodyFor=name=>{const b=town.vehicles[name]();if(!detail)return asBody(b);const n=b.normal,normal=new Float32Array(n.length/4*3);for(let i=0;i<n.length/4;i++)for(let k=0;k<3;k++)normal[i*3+k]=n[i*4+k];
    const r=round({position:b.position,normal,extra:[{array:b.color,size:4,whole:true}]},{keep:true,cut:detail+1}),m=new Float32Array(r.normal.length/3*4);for(let i=0;i<r.normal.length/3;i++)for(let k=0;k<3;k++)m[i*4+k]=r.normal[i*3+k]*127;return asBody(b,.013,{position:r.position,normal:m,color:r.extra[0]});};

  // Lamps: three per head, lit by colour alone.
  const lamps=[],addSignals=list=>{for(const s of list)for(const head of s.heads)head.lamps.forEach((p,i)=>lamps.push({...p,yaw:head.yaw,i,cluster:s.cluster,group:head.group,size:p.size}));lampAt.x=1e9;};
  // A big city has thousands of lamps; only those near the camera are drawn.
  const near=[],lampAt={x:1e9,z:1e9};addSignals(town.signals);const ROOM=town.growing?360:Math.min(360,Math.max(1,lamps.length));
  const lampMesh=new THREE.InstancedMesh(new THREE.CircleGeometry(1,10),new THREE.MeshBasicMaterial({color:0xffffff}),ROOM);
  lampMesh.frustumCulled=false;lampMesh.count=0;
  const ON=[0xff3b30,0xffc02e,0x35e07a],OFF=[0x3a100d,0x3a2c0c,0x0d3319],lit=new Int8Array(ROOM).fill(-1);
  for(let i=0;i<ROOM;i++)lampMesh.setColorAt(i,tint.setHex(0x111111));
  if(lamps.length||town.growing)scene.add(lampMesh);
  function pickLamps(p){
    if(near.length&&lamps.length<=ROOM&&lampAt.x<1e9||Math.hypot(p.x-lampAt.x,p.z-lampAt.z)<14)return;
    lampAt.x=p.x;lampAt.z=p.z;near.length=0;
    for(const l of lamps)if(lamps.length<=ROOM||near.length<ROOM&&Math.hypot(l.x-p.x,l.z-p.z)<170)near.push(l);
    near.forEach((l,i)=>{dummy.position.set(l.x,l.y,l.z);dummy.rotation.set(0,l.yaw,0);dummy.scale.setScalar(l.size);dummy.updateMatrix();lampMesh.setMatrixAt(i,dummy.matrix);});
    dummy.scale.set(1,1,1);lampMesh.count=near.length;lampMesh.instanceMatrix.needsUpdate=true;lit.fill(-1);
  }

  // Row by row what agentMaterial reads.
  const rgb=(o,hex,w)=>{tint.setHex(hex);pool.data[o]=tint.r;pool.data[o+1]=tint.g;pool.data[o+2]=tint.b;pool.data[o+3]=w;};
  function put(slot,v,x,y,z,yaw,tilt,pitch,two){
    const o=slot*COLS*4,d=pool.data;d[o]=x;d[o+1]=y;d[o+2]=z;d[o+3]=yaw;d[o+4]=tilt;d[o+5]=pitch;d[o+6]=v.odo;d[o+7]=v.knock?.rider||v.away?1:0;
    rgb(o+8,v.paint,two?v.id%COATS.length:v.siren?1:0);rgb(o+12,v.shirt??v.paint,v.brake?1:0);rgb(o+16,v.helmet??0xe9e6dc,v.signal??0);
  }
  let clock=0;const ahead=new THREE.Vector3();
  return {
    get pool(){return pool;},lampMesh,addSignals,
    shape(next,finer){if(next===detail||!pool)return;detail=next;round=finer;bodies={};model.fill(null);const old=pool,mesh=old.mesh;pool=pooled();uniforms.uCars.value=pool.table;pool.use(mesh.material);scene.remove(mesh);old.free();},
    // camera: the eye itself; around: draw behind it too, for mirrors.
    update(camera,range,around=false){
      camera.getWorldDirection(ahead);const eye=camera.position,cx=eye.x,cz=eye.z,now=town.life.time,dt=Math.max(0,Math.min(.1,now-clock)),shown=[];clock=now;uniforms.uClock.value=now%1000;
      if(pool)for(const [slot,v] of town.life.cars.entries()){
        if(!v.on)continue;v.odo=((v.odo??0)+v.v*dt*1.55)%6.2832;const d=Math.hypot(v.x-cx,v.z-cz);if(d>range||slot>=cars||!around&&(v.x-cx)*ahead.x+(v.z-cz)*ahead.z<-8)continue;
        // A hatch that is up is a body of its own.
        const shape=v.open?v.model+'Open':v.model;if(model[slot]!==shape){model[slot]=shape;pool.set(slot,bodies[shape]??=bodyFor(shape));}
        const yaw=Math.atan2(-v.fx,-v.fz);
        const two=v.kind==='scooter',lean=two?Math.max(-.35,Math.min(.35,Math.atan2(Math.sin(yaw-(v.seen??yaw)),Math.cos(yaw-(v.seen??yaw)))*5)):0;
        v.lean=(v.lean??0)+((v.knock?0:lean)-(v.lean??0))*.15;v.seen=yaw;
        // Lying on its side a scooter rests on its flank, not on its middle.
        const roll=v.knock?.roll??0,fast=Math.max(3,v.v),slip=Math.atan2(v.latV??0,fast);
        put(slot,v,v.x,.02+Math.abs(Math.sin(roll))*.13+(v.lift??0),v.z,yaw-slip,v.lean+roll-(two?slip*1.2:0),Math.max(-.03,Math.min(.022,(v.nod??0)*(two?.003:.0045))),two);
        shown.push([slot,d<(town.touch?[26,20,34]:[52,34,70])[detail]?0:1]);
      }
      pool?.draw(shown);
      // For the modelled riders (fineSit.js), which take the plain ones' places close by.
      if(pool)pool.mesh.userData.now={data:pool.data,shown,cars:town.life.cars,eye,rain:uniforms.uRain,cols:COLS};
      let dirty=false;pickLamps(eye);
      near.forEach((l,i)=>{
        const {light}=town.life.signal(l.cluster,l.group),on=light===['red','yellow','green'][l.i]?1:0;
        if(on===lit[i])return;
        lit[i]=on;dirty=true;lampMesh.setColorAt(i,tint.setHex(on?ON[l.i]:OFF[l.i]));
      });
      if(dirty)lampMesh.instanceColor.needsUpdate=true;
    },
    // Everyone on a scooter wears a raincoat while it rains, under bridges too.
    setRain(on){uniforms.uRain.value=on?1:0;},
    setNight(night){uniforms.uNight.value=night;}
  };
}

// Where each signal stands: a mast across the junction facing the traffic it holds.
export function placeSignals(graph,layout,clear,only=graph.signals){
  return only.map(cluster=>{
    const heads=[];
    for(const arm of cluster.arms){
      const d=Math.hypot(arm.q.x-arm.p.x,arm.q.z-arm.p.z),ox=(arm.q.x-arm.p.x)/d,oz=(arm.q.z-arm.p.z)/d,rx=oz,rz=-ox;
      const others=cluster.arms.filter(a=>a!==arm).map(a=>a.road.half),across=Math.max(...others);
      const side=arm.road.half+.75;
      const far={x:arm.p.x-ox*(across+1.6)+rx*side,z:arm.p.z-oz*(across+1.6)+rz*side},near={x:arm.p.x+ox*(across+3.4)+rx*side,z:arm.p.z+oz*(across+3.4)+rz*side};
      const pole=clear(far)?far:near,yaw=Math.atan2(ox,oz);
      const reach=Math.min(3.2,arm.road.half*.7),y=5.35;
      const center={x:pole.x-rx*reach,z:pole.z-rz*reach};
      // Seen by the driver: red on the left, green on the right.
      const lamps=[-1,0,1].map(k=>({x:center.x+rx*k*.42+ox*.17,y,z:center.z+rz*k*.42+oz*.17,size:.17}));
      heads.push({pole,yaw,reach,y,center,group:arm.group,lamps,rx,rz});
    }
    return {cluster,heads,p:cluster.p};
  });
}
export function drawSignals(signals,cellAt){
  for(const s of signals)for(const h of s.heads){
    const buffer=cellAt(h.pole).solid,at=frame({x:h.pole.x,z:h.pole.z,yaw:h.yaw});
    // Local +x is the driver's right; the arm reaches back over the road.
    box(buffer,at,0,2.9,0,.17,5.8,.17,0x6f767a);
    box(buffer,at,-h.reach/2,5.68,0,h.reach+.3,.11,.11,0x6f767a,{bottom:true});
    box(buffer,at,-h.reach,h.y,0,1.36,.46,.26,0x23282b,{bottom:true});
    box(buffer,at,0,2.35,.12,.3,.62,.16,0x23282b,{bottom:true});
  }
}
