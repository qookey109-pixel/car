// Everything solid in town, kept as plain rectangles; the ones near the car are handed to the
// physics world, the others taken out again.
import * as CANNON from 'cannon-es';
import {makeIndex} from './layout.js';

export function makeWalls(physics,reach=34){
  const index=makeIndex(48),live=new Map();
  return {
    live,wall:(b,h)=>index.addRect({x:b.x,z:b.z,yaw:b.yaw,w:b.w,d:b.d,h,strip:Boolean(b.trees)}),near:(x,z,r)=>index.near(x,z,r),
    stream(p){
      const want=new Set(index.near(p.x,p.z,reach));
      for(const [w,body] of live)if(!want.has(w)){physics.removeBody(body);live.delete(w);}
      for(const w of want)if(!live.has(w)){
        const body=new CANNON.Body({mass:0,shape:new CANNON.Box(new CANNON.Vec3(w.w/2,w.h/2,w.d/2)),position:new CANNON.Vec3(w.x,w.h/2,w.z)});
        // Turning a body does not refresh the box around it, and with the old one a slanting
        // house could be driven into: the search for contacts passed it over.
        body.quaternion.setFromEuler(0,w.yaw,0);body.updateAABB();physics.addBody(body);live.set(w,body);
      }
    }
  };
}
