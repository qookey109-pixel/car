// Draws the slide rails that rails.js places.
import * as THREE from 'three';
import {RAIL} from './tricks.js';

// The rails near the board, out only while it is ridden. One draw call for all of them.
export function makeRailScene(scene,rails){
  const ROOM=150,H=RAIL.height,mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial({emissive:0x3a0c20}),ROOM),o=new THREE.Object3D(),BAR=new THREE.Color(0xff4f9a),POST=new THREE.Color(0x4a5359);
  mesh.name='Rails';mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;for(let i=0;i<ROOM;i++)mesh.setColorAt(i,BAR);scene.add(mesh);let at=null;
  return {
    mesh,
    update(p,on,range=130){
      mesh.visible=on;if(!on||at&&Math.hypot(at.x-p.x,at.z-p.z)<10)return;at={x:p.x,z:p.z};let n=0;
      const add=(x,y,z,yaw,w,h,l,c)=>{if(n>=ROOM)return;o.position.set(x,y,z);o.rotation.set(0,yaw,0);o.scale.set(w,h,l);o.updateMatrix();mesh.setMatrixAt(n,o.matrix);mesh.setColorAt(n++,c);};
      const near=rails.near(p.x,p.z,range).map(r=>({r,d:Math.hypot((r.a.x+r.b.x)/2-p.x,(r.a.z+r.b.z)/2-p.z)})).filter(q=>q.d<range).sort((a,b)=>a.d-b.d);
      for(const {r} of near){
        const yaw=Math.atan2(r.b.x-r.a.x,r.b.z-r.a.z),posts=Math.max(2,Math.round(r.length/3.4)+1);if(n+posts+1>ROOM)break;
        add((r.a.x+r.b.x)/2,H-.04,(r.a.z+r.b.z)/2,yaw,.11,.08,r.length,BAR);
        for(let i=0;i<posts;i++){const k=(.35+(r.length-.7)*i/(posts-1))/r.length;add(r.a.x+(r.b.x-r.a.x)*k,(H-.08)/2,r.a.z+(r.b.z-r.a.z)*k,yaw,.05,H-.08,.05,POST);}
      }
      mesh.count=n;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
    }
  };
}
