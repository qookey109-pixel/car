// The modelled riders' hands are on the handlebars: every seat of fineSit.js is posed from the
// kit, and the palm is measured against the grip of what it rides.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {dressFine,readKit} from '../src/street/fineLook.js';
import {OWN,SEATS,clothes,plain,sit} from '../src/street/fineSit.js';

const dir=new URL('../public/people/',import.meta.url),raw=gunzipSync(readFileSync(new URL('mid.bin',dir))),kit=readKit(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
const TREE={spine:'hips',chest:'spine',neck:'chest',head:'neck',clavL:'chest',armL:'clavL',foreL:'armL',handL:'foreL',clavR:'chest',armR:'clavR',foreR:'armR',handR:'foreR',thighL:'hips',calfL:'thighL',footL:'calfL',thighR:'hips',calfR:'thighR',footR:'calfR'};
// The body as fine.js builds it, and where its palms end up once bent.
function person(look,who){
  const d=dressFine(kit,look,who),names=[...kit.bones,'loose','phoneL','phoneR','wet','still'],bones=Object.fromEntries(names.map(k=>[k,new THREE.Bone()])),J=d.joints,root=new THREE.Group();
  for(const k of kit.bones){const p=J[k],q=TREE[k]&&J[TREE[k]];bones[k].position.set(...(q?p.map((v,i)=>v-q[i]):p));(TREE[k]?bones[TREE[k]]:root).add(bones[k]);}
  for(const k of ['loose','still','wet'])root.add(bones[k]);for(const S of ['L','R'])bones['hand'+S].add(bones['phone'+S]);
  const palm=S=>{const at=kit.bones.indexOf('hand'+S),sum=new THREE.Vector3(),rest=new THREE.Vector3(...J['hand'+S]);let n=0;
    for(let i=0;i<d.position.length/3;i++)if(d.bone[i*4]===at&&d.weight[i*4]>.9){sum.add(new THREE.Vector3(d.position[i*3],d.position[i*3+1],d.position[i*3+2]));n++;}
    return sum.divideScalar(n).sub(rest).applyMatrix4(bones['hand'+S].matrixWorld);};
  return {joints:J,bones,root,palm};
}
// Grips: [half the width between them, height, fore-aft], from vehicles.js and rideShapes.js.
const bar=(y,z)=>[.29,y,z+.03],bike=(y=1.04,z=-.4)=>[.24,y,z+.03];
const GRIPS={scooter:bar(1.05,-.6),retro:bar(1.06,-.58),escooter:bar(1.07,-.56),courier:bar(1.05,-.6),bagman:bar(1.05,-.6),gasman:bar(1.05,-.6),doggy:bar(1.05,-.6),post:bar(1.05,-.6),melon:bar(1.05,-.6),duo:bar(1.05,-.6),family:bar(1.05,-.6),
  sport:bar(1.06,-.6),tuned:bar(1.03,-.6),moto:bar(1.07,-.54),bigbike:bar(1.02,-.6),patrol:bar(1.07,-.54),cart:[.2,.98,-.5],
  share:bike(),lady:bike(),mama:bike(),pupilbike:bike(),race:bike(.96,-.5),trike:bike(1.04,-.56)};
const OWN_GRIPS={moto:[.33,1.067,-.295],scooter:[.29,1.033,-.39]};
const rows=[];
function measure(name,seat,look,who,grip){
  const p=person(look,who),to=seat.hips?.isVector3?seat:plain(seat);sit(p,to);
  let worst=0;for(const [i,S] of ['L','R'].entries()){const g=new THREE.Vector3((i?1:-1)*grip[0],grip[1],grip[2]),at=p.palm(S);worst=Math.max(worst,at.distanceTo(g));}
  rows.push([name,+worst.toFixed(3)]);
}
for(const [model,list] of Object.entries(SEATS)){
  const s=list[0],grip=GRIPS[model];assert(grip,`${model}: no grip written down`);
  // Men and women, several faces and builds.
  for(let seed=0;seed<8;seed++){const v={id:seed,paint:0x4a5a70},extra=typeof s.wear==='function'?s.wear(v):{hat:['lid',0xe9e6dc,{open:true}],top:v.paint,...s.wear};
    measure(model,s.seat(seed),clothes(seed*7+5,extra),{seed:seed*7+5,tall:1},grip);}
}
for(const [id,set] of Object.entries(OWN))measure('own '+id,set.seat,clothes(3,{...set.wear,...set.dry}),{seed:41,tall:1},OWN_GRIPS[id]);
const worst=new Map();for(const [n,v] of rows)worst.set(n,Math.max(v,worst.get(n)??0));
if(process.env.SHOW)console.log([...worst].map(([n,v])=>`${n} ${(v*100).toFixed(1)} cm`).join('\n'));
for(const [n,v] of worst)assert(v<.05,`${n}: a palm is ${(v*100).toFixed(1)} cm from its grip`);
console.log('Rider grips PASS · '+worst.size+' vehicles, worst palm '+(Math.max(...worst.values())*100).toFixed(1)+' cm off the grip');
