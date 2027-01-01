// Everything solid in town, kept as plain rectangles; the ones near the car are handed to the
// physics world, the others taken out again.
import * as CANNON from 'cannon-es';
import {makeIndex} from './layout.js';

export function makeWalls(physics,reach=34){
  const index=makeIndex(48),live=new Map(),gone=new Set(),shut=(b,on)=>{b.collisionResponse=on;b.collisionFilterGroup=on?1:0;};
  return {
    live,// park: a parked car, 1 an ordinary one, 2 a long one.
    wall(b,h,park=0){const w={x:b.x,z:b.z,yaw:b.yaw??0,w:b.w,d:b.d,h,park,strip:Boolean(b.trees),booth:Boolean(b.booth),off:false};index.addRect(w);return w;},
    // off: packed away for now, like a market stall out of hours.
    near:(x,z,r)=>index.near(x,z,r).filter(w=>!w.off),
    // Takes one wall out of the way of everything, or puts it back.
    open(w,on){if(on)gone.add(w);else gone.delete(w);const b=live.get(w);if(b)shut(b,!on);},
    stream(p){
      const want=new Set(index.near(p.x,p.z,reach).filter(w=>!w.off&&(!w.booth||Math.hypot(w.x-p.x,w.z-p.z)<20)));
      for(const [w,body] of live)if(!want.has(w)){physics.removeBody(body);live.delete(w);}
      for(const w of want)if(!live.has(w)){
        const body=new CANNON.Body({mass:0,shape:new CANNON.Box(new CANNON.Vec3(w.w/2,w.h/2,w.d/2)),position:new CANNON.Vec3(w.x,w.h/2,w.z)});
        // Turning a body does not refresh the box around it, and with the old one a slanting
        // house could be driven into: the search for contacts passed it over.
        body.quaternion.setFromEuler(0,w.yaw,0);body.updateAABB();if(gone.has(w))shut(body,false);physics.addBody(body);live.set(w,body);
      }
    }
  };
}
