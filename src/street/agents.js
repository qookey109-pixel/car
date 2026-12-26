// Draws the street life of town.js: one instanced mesh each for cars, small
// trucks, scooters and people, plus one for every signal lamp. Five draw calls.
import * as THREE from 'three';
import {Buffer,blob,box,extrude as pull,frame,wheelFace} from '../sanchong/meshKit.js';

// Part kinds carried in the vertex alpha.
const PAINT=20,HEAD=21,TAIL=22,LEFT=23,RIGHT=24,ARM_L=25,ARM_R=26,TAXI=27,COAT=28,CAPE=29,STRIPE=19,HELMET=30,RIDER=31,JACKET=32;
// Raincoats as seen on every rainy street: yellow, navy, pink, green, purple, red, pale blue.
const COATS=[0xf2c12b,0x27478f,0xe77fa6,0x2f8f63,0x7a5aa8,0xcf3b34,0xa9d4e6];
const HIP=.86,SHOULDER=1.36;

function agentMaterial(uniforms){
  const material=new THREE.MeshLambertMaterial({vertexColors:true});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
attribute vec3 tint;attribute vec4 act;varying vec3 vTone;varying float vGlow;uniform float uNight;uniform float uRain;uniform vec3 uCoats[${COATS.length}];`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
int part=int(color.a*255.+.5);
float swing=0.,pivot=${HIP};
if(part==${LEFT}||part==${ARM_R})swing=sin(act.x)*act.y;
if(part==${RIGHT}||part==${ARM_L})swing=-sin(act.x)*act.y;
if(part==${ARM_L}||part==${ARM_R}){pivot=${SHOULDER};swing=mix(swing,2.6,act.z);}
// Someone who fell: act is legs, arms, a small difference between the two sides, and 1 + knees (10 more with a helmet).
float side=(part==${LEFT}||part==${ARM_L})?1.:-1.;bool fallen=act.w>.5;
if(fallen){
  float knee=fract(act.w)*4.;swing=0.;
  if(part==${LEFT}||part==${RIGHT}){if(position.y<.47){float a=knee+side*act.z*.6,c=cos(a),s=sin(a),y=transformed.y-.46,z=transformed.z;transformed.y=.46+y*c+z*s;transformed.z=z*c-y*s;}swing=act.x+side*act.z;}
  if(part==${ARM_L}||part==${ARM_R})swing=act.y-side*act.z;
}
if(swing!=0.){float c=cos(swing),s=sin(swing),y=transformed.y-pivot,z=transformed.z;transformed.y=pivot+y*c+z*s;transformed.z=z*c-y*s;}
if(part==${TAXI}&&act.x<.5||part==${HELMET}&&act.w<9.)transformed=vec3(0.);
// A scooter lying down has lost its rider, coat and all.
if(act.w>.5&&(part==${RIDER}||part==${JACKET}||part==${COAT}||part==${CAPE}||part==${STRIPE}))transformed=vec3(0.);
if(uRain<.5&&(part==${COAT}||part==${CAPE}||part==${STRIPE})||part==${CAPE}&&act.x<4.)transformed=vec3(0.);
vTone=pow(color.rgb,vec3(2.2));vGlow=0.;
if(part==${COAT}||part==${CAPE})vTone*=uCoats[int(act.x+.5)];if(part==${STRIPE})vGlow=.25*uNight;
if(part==${PAINT}||part==${JACKET}||part==${ARM_L}||part==${ARM_R})vTone*=tint;
if(part==${HEAD}||part==${TAXI})vGlow=.35+uNight*1.1;
if(part==${TAIL})vGlow=.12+uNight*.5+act.y*1.2;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTone;varying float vGlow;')
      .replace('#include <color_fragment>','diffuseColor.rgb*=vTone;')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vTone*vGlow;');
  };
  material.customProgramCacheKey=()=>'street-agents-3';
  return material;
}

const at=(x,y,z)=>[x,y,z];
const extrude=(buffer,...shape)=>pull(buffer,at,...shape);
const wheels=(b,half,zs,r)=>{for(const z of zs)for(const s of [-1,1])wheelFace(b,(a,h)=>at(s*half,r+h,z+a),r,0x191b1e,s>0);};

function carGeometry(){
  const b=new Buffer();
  b.surf=PAINT;
  extrude(b,[[-2.05,.34],[-2.1,.66],[-1.15,.86],[1.35,.9],[2.02,.84],[2.08,.4]],.86,0xffffff,.8);
  extrude(b,[[-.42,1.36],[-.2,1.44],[.95,1.42],[1.2,1.34]],.66,0xffffff,.62);
  b.surf=0;extrude(b,[[-1.12,.86],[-.42,1.37],[1.2,1.36],[1.72,.88]],.78,0x26333d,.66);
  box(b,at,0,.36,0,1.76,.14,4.1,0x22262a);
  b.surf=HEAD;for(const x of [-.6,.6])box(b,at,x,.64,-2.06,.36,.14,.08,0xfff3cf);
  b.surf=TAIL;for(const x of [-.62,.62])box(b,at,x,.7,2.06,.34,.16,.07,0xe0261c);
  b.surf=TAXI;box(b,at,0,1.52,.2,.5,.16,.2,0xffe9a0);
  b.surf=0;box(b,at,0,.52,2.08,.5,.14,.04,0xf2f2ee);wheels(b,.875,[-1.3,1.28],.32);
  return b;
}
function truckGeometry(){
  const b=new Buffer();
  b.surf=PAINT;
  extrude(b,[[-2.2,.42],[-2.24,.95],[-1.85,1.05],[-.72,1.05],[-.72,.42]],.82,0xffffff);
  extrude(b,[[-1.72,1.76],[-1.55,1.84],[-.74,1.84],[-.74,1.7]],.74,0xffffff);
  b.surf=0;extrude(b,[[-2.04,1.02],[-1.72,1.78],[-.74,1.78],[-.74,1.02]],.77,0x26333d,.73);
  b.surf=PAINT;box(b,at,0,.66,.8,1.68,.1,2.9,0xd8d8d8,{bottom:true});
  for(const x of [-.82,.82])box(b,at,x,.88,.8,.06,.36,2.9,0xffffff);
  box(b,at,0,.88,2.23,1.68,.36,.06,0xffffff);
  b.surf=0;box(b,at,-.3,.96,.1,.95,.52,.95,0xb9853f);box(b,at,.35,.9,1.1,.8,.42,.9,0x3f8f4e);box(b,at,-.35,.92,1.4,.6,.44,.7,0xc9ccc6);
  box(b,at,0,.4,.2,1.5,.2,4,0x22262a);
  b.surf=HEAD;for(const x of [-.6,.6])box(b,at,x,.7,-2.23,.3,.16,.08,0xfff3cf);
  b.surf=TAIL;for(const x of [-.66,.66])box(b,at,x,.52,2.27,.24,.14,.06,0xe0261c);
  b.surf=0;wheels(b,.84,[-1.4,1.3],.3);
  return b;
}
// City bus: white body with a coloured skirt, wide glass and a lit route board.
function busGeometry(){
  const b=new Buffer(),L=4.9,W=1.18;
  box(b,at,0,1.72,0,W*2,2.3,L*2,0xeceee9);box(b,at,0,2.94,0,W*2-.2,.18,L*2-.5,0xd5d9d6);box(b,at,0,3.1,1.2,1.5,.2,2.2,0xc3c8c6);
  b.surf=PAINT;box(b,at,0,.74,0,W*2+.03,.62,L*2+.03,0xffffff);for(const s of [-1,1])box(b,at,s*(W+.005),2.72,0,.03,.24,L*2,0xffffff);
  b.surf=0;for(const s of [-1,1]){box(b,at,s*(W+.005),1.92,.1,.03,.98,L*2-1.5,0x26333d);for(let z=-3;z<4.2;z+=1.45)box(b,at,s*(W+.02),1.92,z,.03,.98,.1,0xdfe2dd);}
  // Doors are on the kerb side, which is the right.
  for(const z of [-3.9,.4])box(b,at,W+.03,1.5,z,.03,2,1.05,0x33434d);
  box(b,at,0,1.75,-L-.01,W*2-.24,1.25,.05,0x26333d);box(b,at,0,2,L+.01,W*2-.6,.7,.05,0x26333d);box(b,at,0,.36,0,W*2-.2,.2,L*2-.5,0x22262a);
  for(const s of [-1,1])box(b,at,s*(W+.16),2.1,-L-.12,.1,.5,.2,0x22262a);
  b.surf=HEAD;box(b,at,0,2.62,-L-.03,1.5,.26,.05,0xffb347);for(const x of [-.86,.86])box(b,at,x,.72,-L-.04,.34,.2,.06,0xfff3cf);
  b.surf=TAIL;for(const x of [-.95,.95])box(b,at,x,.95,L+.03,.18,.42,.06,0xe0261c);
  b.surf=0;box(b,at,0,.62,L+.04,.6,.16,.04,0xf2f2ee);wheels(b,W+.02,[-3.05,2.6],.48);
  return b;
}
function scooterGeometry(){
  const b=new Buffer();
  b.surf=PAINT;
  extrude(b,[[-.78,.36],[-.72,.98],[-.55,1],[-.42,.4]],.2,0xffffff,.17);
  extrude(b,[[-.02,.42],[.06,.72],[.86,.78],[.8,.44]],.19,0xffffff,.15);
  b.surf=0;box(b,at,0,.35,-.15,.34,.1,.62,0x2a2d31);box(b,at,0,.8,.36,.26,.1,.72,0x1c1e21);box(b,at,0,1.05,-.6,.62,.05,.06,0x2a2d31);
  for(const z of [-.7,.66])for(const s of [-1,1])wheelFace(b,(a,h)=>at(s*.07,.27+h,z+a),.27,0x15171a,s>0);
  b.surf=HEAD;box(b,at,0,.9,-.76,.18,.12,.06,0xfff3cf);b.surf=TAIL;box(b,at,0,.68,.86,.2,.08,.05,0xe0261c);
  // Rider: jacket in the scooter's own colour, plain trousers, round helmet.
  b.surf=JACKET;extrude(b,[[-.06,.86],[-.12,1.42],[.12,1.44],[.24,.86]],.2,0xdcdcdc,.22);
  for(const s of [-1,1])b.quad(s>0?[at(.3,1.02,-.56),at(.2,1.4,.04),at(.2,1.26,.06),at(.3,.94,-.52)]:[at(-.3,.94,-.52),at(-.2,1.26,.06),at(-.2,1.4,.04),at(-.3,1.02,-.56)],0xdcdcdc);
  b.surf=RIDER;for(const s of [-1,1]){box(b,at,s*.13,.8,-.1,.13,.14,.44,0x343a44);box(b,at,s*.13,.56,-.3,.12,.42,.13,0x343a44);}
  blob(b,at,0,1.6,-.02,.17,.34,0xe9e6dc,7);box(b,at,0,1.6,-.17,.22,.12,.05,0x20262b);
  // Raincoat over all that: body, a skirt over the knees, a tail over the seat, sleeves and
  // the hood behind the helmet. Some wear the cape that reaches over the handlebar.
  b.surf=COAT;extrude(b,[[-.12,.8],[-.17,1.44],[.15,1.5],[.31,.8]],.25,0xffffff,.25);extrude(b,[[-.44,.48],[-.4,.92],[-.02,1],[.08,.74],[-.3,.44]],.27,0xf2f2f2,.23);extrude(b,[[.12,.78],[.14,1],[.3,1],[.5,.6],[.42,.58]],.23,0xe6e6e6,.2);
  blob(b,at,0,1.47,.13,.14,.2,0xdedede,6);
  for(const s of [-1,1]){const p=[at(s*.36,1.09,-.56),at(s*.27,1.46,.08),at(s*.29,1.2,.1),at(s*.37,.9,-.52)],q=[at(s*.2,1.1,-.58),at(s*.2,1.48,.02),p[1],p[0]];b.quad(s>0?p:p.slice().reverse(),0xf2f2f2);b.quad(s>0?q:q.slice().reverse(),0xffffff);}
  b.surf=CAPE;extrude(b,[[-.68,.9],[-.66,1.12],[-.16,1.44],[-.05,1.2],[-.4,.7]],.36,0xffffff,.26);
  b.surf=STRIPE;extrude(b,[[-.15,1.14],[-.155,1.2],[.235,1.2],[.25,1.14]],.256,0xe6ecee);
  return b;
}
function personGeometry(){
  const b=new Buffer();
  for(const [surf,x] of [[LEFT,-.09],[RIGHT,.09]]){b.surf=surf;box(b,at,x,.66,0,.14,.4,.17,0x3c4250,{top:false,bottom:true});box(b,at,x,.26,0,.13,.4,.16,0x3c4250,{bottom:true});box(b,at,x,.05,-.04,.14,.1,.27,0x26282c);}
  b.surf=PAINT;extrude(b,[[-.11,.82],[-.13,1.42],[.11,1.42],[.12,.82]],.17,0xffffff,.21);
  for(const [surf,x] of [[ARM_L,-.26],[ARM_R,.26]]){b.surf=surf;box(b,at,x,1.12,0,.1,.54,.12,0xf0f0f0,{bottom:true});}
  b.surf=0;box(b,at,0,1.46,0,.1,.08,.1,0xd9a27c);blob(b,at,0,1.6,0,.125,.28,0xe0ae88,6);
  blob(b,at,0,1.67,.02,.14,.22,0x231d1a,6,false);
  b.surf=HELMET;blob(b,at,0,1.62,.01,.172,.34,0xe9e6dc,7);box(b,at,0,1.6,-.15,.22,.12,.06,0x20262b);
  return b;
}

export function buildAgents(scene,town){
  const uniforms={uNight:{value:0},uRain:{value:0},uCoats:{value:COATS.map(c=>new THREE.Color(c))}},material=agentMaterial(uniforms),dummy=new THREE.Object3D(),tint=new THREE.Color();dummy.rotation.order='YXZ';let rain=false;
  const make=(geometry,count)=>{
    const g=geometry.mesh(material).geometry,mesh=new THREE.InstancedMesh(g,material,count);
    g.setAttribute('tint',new THREE.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('act',new THREE.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(THREE.DynamicDrawUsage));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;scene.add(mesh);
    return mesh;
  };
  const LIMIT=64;
  const meshes={car:make(carGeometry(),LIMIT),truck:make(truckGeometry(),24),scooter:make(scooterGeometry(),LIMIT),...(town.buses?{bus:make(busGeometry(),6)}:{}),person:make(personGeometry(),96)};

  // Lamps: three per head, lit by colour alone.
  const lamps=[],addSignals=list=>{for(const s of list)for(const head of s.heads)head.lamps.forEach((p,i)=>lamps.push({...p,yaw:head.yaw,i,cluster:s.cluster,group:head.group,size:p.size}));lampAt.x=1e9;};
  // A big city has thousands of lamps; only those near the camera are drawn.
  const near=[],lampAt={x:1e9,z:1e9};addSignals(town.signals);const ROOM=town.growing?360:Math.min(360,Math.max(1,lamps.length));
  const lampMesh=new THREE.InstancedMesh(new THREE.CircleGeometry(1,10),new THREE.MeshBasicMaterial({color:0xffffff}),ROOM);
  lampMesh.frustumCulled=false;lampMesh.count=0;
  const ON=[0xff3b30,0xffc02e,0x35e07a],OFF=[0x3a100d,0x3a2c0c,0x0d3319],shown=new Int8Array(ROOM).fill(-1);
  for(let i=0;i<ROOM;i++)lampMesh.setColorAt(i,tint.setHex(0x111111));
  if(lamps.length||town.growing)scene.add(lampMesh);
  function pickLamps(p){
    if(near.length&&lamps.length<=ROOM&&lampAt.x<1e9||Math.hypot(p.x-lampAt.x,p.z-lampAt.z)<14)return;
    lampAt.x=p.x;lampAt.z=p.z;near.length=0;
    for(const l of lamps)if(lamps.length<=ROOM||near.length<ROOM&&Math.hypot(l.x-p.x,l.z-p.z)<170)near.push(l);
    near.forEach((l,i)=>{dummy.position.set(l.x,l.y,l.z);dummy.rotation.set(0,l.yaw,0);dummy.scale.setScalar(l.size);dummy.updateMatrix();lampMesh.setMatrixAt(i,dummy.matrix);});
    dummy.scale.set(1,1,1);lampMesh.count=near.length;lampMesh.instanceMatrix.needsUpdate=true;shown.fill(-1);
  }

  function put(mesh,x,y,z,yaw,scale,hex,a,b,c,tilt=0,d=0,pitch=0){
    const i=mesh.count;if(i>=mesh.instanceMatrix.count)return;
    dummy.position.set(x,y,z);dummy.rotation.set(pitch,yaw,tilt);dummy.scale.set(1,scale,1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    tint.setHex(hex);mesh.geometry.attributes.tint.setXYZ(i,tint.r,tint.g,tint.b);mesh.geometry.attributes.act.setXYZW(i,a,b,c,d);
    mesh.count=i+1;
  }
  // Down, getting up, or a rider on the way back to the scooter.
  function person(w){
    const hex=w.helmet&&rain?COATS[w.coat%COATS.length]:w.tint,cap=w.helmet?10:0;
    if(!w.fall){if(w.mode==='lift')return put(meshes.person,w.x,-.06,w.z,w.yaw,w.tall,hex,-.35,-1.1,.1,0,cap+1+.7/4,-.45);const s=Math.sin(w.phase)*.5;return put(meshes.person,w.x,.02,w.z,w.yaw,w.tall,hex,0,0,s,0,cap+1.001);}
    const {pose:[pitch,y,legs,knees,arms],y:up}=w.fall,far=.85*Math.sin(pitch);
    // They turn about their middle, so what lies there is where they were hit.
    put(meshes.person,w.x-Math.sin(w.yaw)*far,.02+y+up,w.z-Math.cos(w.yaw)*far,w.yaw,w.tall,hex,legs,arms,.1,0,cap+1+Math.min(.99,Math.max(.001,knees/4)),pitch);
  }
  return {
    meshes,lampMesh,addSignals,
    update(camera,range){
      const cx=camera.x,cz=camera.z;
      for(const m of Object.values(meshes))m.count=0;
      for(const v of town.life.cars){
        if(!v.on||Math.hypot(v.x-cx,v.z-cz)>range)continue;
        const yaw=Math.atan2(-v.fx,-v.fz);
        const lean=v.kind==='scooter'?Math.max(-.35,Math.min(.35,Math.atan2(Math.sin(yaw-(v.seen??yaw)),Math.cos(yaw-(v.seen??yaw)))*5)):0;
        v.lean=(v.lean??0)+((v.knock?0:lean)-(v.lean??0))*.15;v.seen=yaw;
        // Lying on its side a scooter rests on its flank, not on its middle.
        const roll=v.knock?.roll??0;put(meshes[v.kind],v.x,.02+Math.abs(Math.sin(roll))*.13,v.z,yaw,1,v.paint,v.kind==='scooter'?v.id%COATS.length:v.taxi?1:0,v.brake?1:0,0,v.lean+roll,v.knock?.rider?1:0);
      }
      for(const w of town.life.walkers){
        if(!w.on||Math.hypot(w.x-cx,w.z-cz)>range*.8)continue;
        if(w.fall)person(w);else{const moving=w.mode==='cross'||w.mode==='return'||w.mode==='walk'&&!w.still;
        put(meshes.person,w.x,.02,w.z,w.yaw,w.tall,w.tint,w.phase,moving?(w.run?.95:.55):w.run?.5:0,w.run?1:0);}
      }
      for(const w of town.life.riders??[])if(Math.hypot(w.x-cx,w.z-cz)<range*.8)person(w);
      for(const m of Object.values(meshes)){m.instanceMatrix.needsUpdate=true;m.geometry.attributes.tint.needsUpdate=true;m.geometry.attributes.act.needsUpdate=true;}
      let dirty=false;pickLamps(camera);
      near.forEach((l,i)=>{
        const {light}=town.life.signal(l.cluster,l.group),on=light===['red','yellow','green'][l.i]?1:0;
        if(on===shown[i])return;
        shown[i]=on;dirty=true;lampMesh.setColorAt(i,tint.setHex(on?ON[l.i]:OFF[l.i]));
      });
      if(dirty)lampMesh.instanceColor.needsUpdate=true;
    },
    // Everyone on a scooter wears a raincoat while it rains, under bridges too.
    setRain(on){rain=on;uniforms.uRain.value=on?1:0;},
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
