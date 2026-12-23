// The player car's shape: fits the unchanged collision box, faces outwards, stays
// inside its triangle budget, draws in few batches, and matches the exported GLB.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {bodyShape,partArrays,wheelShape} from '../src/vehicle/carShape.js';
import {buildCarBody} from '../src/vehicle/CarBody.js';
import {buildPlayerGLB} from '../scripts/export-player-car-glb.mjs';
import {makeCar,makeWorld,settle} from './lib/drive-harness.mjs';
import {drawnSize,fitStreetCar} from '../src/sanchong/streetCar.js';

const parts=bodyShape(),wheels=wheelShape();
const triangles=parts.reduce((n,p)=>n+p.tris.length,0),wheelTriangles=wheels.reduce((n,p)=>n+p.tris.length,0)*4;
assert.equal(new Set(parts.map(p=>p.name)).size,parts.length,'part names are unique');
assert(triangles+wheelTriangles<4000,`car triangles ${triangles+wheelTriangles}`);
for(const part of [...parts,...wheels])for(const [name,values] of Object.entries(partArrays(part)))assert(values.every(Number.isFinite),part.name+' '+name);

const min=[9,9,9],max=[-9,-9,-9];
for(const part of parts)for(const tri of part.tris)for(const p of tri.slice(0,3))p.forEach((v,k)=>{min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);});
// Collision box: 1.86 x 3.8 m. Bodywork may overhang it by bumper and arch depth only.
assert(max[0]<=1.02&&min[0]>=-1.02&&max[2]<=2.13&&min[2]>=-2.13,'body stays close to the collision box '+min+' / '+max);
assert(min[1]>-.6&&max[1]<.95,'clear of the road, low roof');
assert(Math.abs(max[0]+min[0])<.001,'symmetric width');

// Seen from outside, the big panels must face the viewer.
const facing=(name,axis,sign)=>{
  const {position,normal}=partArrays(parts.find(p=>p.name===name));let ok=0,bad=0;
  for(let i=0;i<position.length;i+=9)if(Math.abs(normal[i+axis])>.6&&position[i+axis]*sign>.3)normal[i+axis]*sign>0?ok++:bad++;
  assert(ok>0&&bad===0,`${name} faces outwards (${ok}/${bad})`);
};
for(const sign of [1,-1]){facing('BodyUpper',0,sign);facing('BodyLower',0,sign);}
facing('Hood',1,1);facing('Cabin',1,1);
assert(partArrays(parts.find(p=>p.name==='Glass')).normal.every((v,i)=>i%3!==1||v>=-.001),'glass leans up and out');

const root=new THREE.Group(),scene=new THREE.Scene(),{bodyBatch,wheelInstances}=buildCarBody(root,scene);
const draws=root.children.filter(node=>node.visible).length;
assert.equal(draws,5,'body draw calls');assert(bodyBatch.savedDraws>=7);
assert.deepEqual(wheelInstances.map(m=>[m.name,m.count]),[['PlayerTires',4],['PlayerRims',4],['PlayerHubs',4]]);

const glb=fs.readFileSync(new URL('../public/models/vehicles/player_car.glb',import.meta.url));
assert(glb.equals(buildPlayerGLB()),'player_car.glb is out of date: node scripts/export-player-car-glb.mjs');

const env=makeWorld(),car=await makeCar(env);settle(env,[car]);
fitStreetCar(car);car._syncVisuals();
const size=drawnSize(car);
assert(size.width>1.65&&size.width<1.8&&size.length>3.8&&size.length<4.1,'street size '+JSON.stringify(size));
console.log(`Player car PASS · ${triangles} + ${wheelTriangles} tris · ${draws} body draws · GLB ${glb.length} bytes · street ${size.width.toFixed(2)} x ${size.length.toFixed(2)} m`);
