// Pieces every street page shares: route ribbon, target ring, start line, charms,
// ghost car, traffic the car can hit, and the chase camera.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import {distance} from '../sanchong/courses.js';

export function makeRouteMarks(scene){
  const ribbonMaterial=new THREE.MeshBasicMaterial({color:0x52f0c8,transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
  const ribbon=new THREE.Mesh(new THREE.BufferGeometry(),ribbonMaterial);ribbon.frustumCulled=false;scene.add(ribbon);
  function drawRibbon(path){
    const v=[];
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],d=distance(a,b)||1,nx=-(b.z-a.z)/d*.22,nz=(b.x-a.x)/d*.22;
      v.push(a.x+nx,.03,a.z+nz,b.x+nx,.03,b.z+nz,b.x-nx,.03,b.z-nz,a.x+nx,.03,a.z+nz,b.x-nx,.03,b.z-nz,a.x-nx,.03,a.z-nz);
    }
    ribbon.geometry.dispose();ribbon.geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3));
    ribbon.visible=v.length>0;
  }
  const marker=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.2,2.4,28,1,true),new THREE.MeshBasicMaterial({color:0x7dffb0,transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true}));
  scene.add(marker);
  const line=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));scene.add(line);
  function drawStartLine({start,yaw}){
    const right={x:Math.cos(yaw),z:-Math.sin(yaw)},forward={x:-Math.sin(yaw),z:-Math.cos(yaw)},v=[],c=[];
    for(let i=-4;i<4;i++)for(let j=0;j<2;j++){
      const shade=(i+j+8)%2?.01:.9,at=(a,b)=>[start.x+right.x*a+forward.x*b,.035,start.z+right.z*a+forward.z*b],x0=i*.8,x1=x0+.8,z0=(j-1)*.8,z1=z0+.8;
      for(const p of [at(x0,z0),at(x1,z0),at(x1,z1),at(x0,z0),at(x1,z1),at(x0,z1)]){v.push(...p);c.push(shade,shade,shade);}
    }
    line.geometry.dispose();line.geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3)).setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  }
  // Charms show how many are drawn; spin is a slow clock in radians.
  const dummy=new THREE.Object3D();
  // 平安符: a small red pouch with a gold band and cord.
  const charmMesh=(()=>{
    const v=[],c=[],quad=(p,rgb)=>{for(const i of [0,1,2,0,2,3]){v.push(...p[i]);c.push(...rgb);}};
    const slab=(w,h,d,y,rgb)=>{const x=w/2,z=d/2;for(const s of [1,-1]){quad([[-x*s,y,z*s],[x*s,y,z*s],[x*s,y+h,z*s],[-x*s,y+h,z*s]],rgb);quad([[x*s,y,z*s],[x*s,y,-z*s],[x*s,y+h,-z*s],[x*s,y+h,z*s]],rgb.map(k=>k*.75));}quad([[-x,y+h,z],[x,y+h,z],[x,y+h,-z],[-x,y+h,-z]],rgb);};
    slab(1,1.25,.28,0,[.72,.03,.03]);slab(1.06,.2,.32,.86,[1,.62,.08]);slab(.42,.62,.31,.16,[1,.72,.16]);slab(.1,.55,.1,1.25,[1,.62,.08]);
    const mesh=new THREE.InstancedMesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3)).setAttribute('color',new THREE.Float32BufferAttribute(c,3)),new THREE.MeshBasicMaterial({vertexColors:true}),12);
    mesh.count=0;mesh.frustumCulled=false;scene.add(mesh);return mesh;
  })();
  function drawCharms(list,spin){
    let n=0;
    for(const c of list){if(n>=charmMesh.instanceMatrix.count)break;dummy.position.set(c.x,1.05+Math.sin(spin*1.6+n)*.12,c.z);dummy.rotation.set(0,spin+n,0);dummy.updateMatrix();charmMesh.setMatrixAt(n++,dummy.matrix);}
    charmMesh.count=n;charmMesh.instanceMatrix.needsUpdate=true;
  }
  // The best lap drives along as a pale outline.
  const ghostMesh=(()=>{
    const v=[],slab=(w0,w1,y0,y1,a0,b0,a1,b1)=>{
      const p=[[-w0,y0,a0],[w0,y0,a0],[w0,y0,b0],[-w0,y0,b0],[-w1,y1,a1],[w1,y1,a1],[w1,y1,b1],[-w1,y1,b1]];
      for(const [a,b,c,d] of [[4,7,6,5],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]])for(const i of [a,b,c,a,c,d])v.push(...p[i]);
    };
    slab(.84,.8,.25,.82,-2,2,-1.95,1.95);slab(.72,.56,.82,1.28,-.75,1.35,-.15,.95);
    const mesh=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3)),new THREE.MeshBasicMaterial({color:0xbfeaff,transparent:true,opacity:.34,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true}));
    mesh.visible=false;mesh.frustumCulled=false;scene.add(mesh);return mesh;
  })();
  return {ribbon,drawRibbon,marker,line,drawStartLine,charmMesh,drawCharms,ghostMesh};
}

// Traffic the car can hit. Scooters and people swerve away instead.
export function makeTraffic(physics){
  const slot=(kind,w,h,l)=>({kind,body:new CANNON.Body({type:CANNON.Body.KINEMATIC,mass:0,collisionFilterGroup:2,shape:new CANNON.Box(new CANNON.Vec3(w,h,l))}),vehicle:null});
  const slots=[...Array.from({length:8},()=>slot('car',.87,.7,2.1)),slot('bus',1.18,1.4,4.9),slot('bus',1.18,1.4,4.9)];
  return {
    slots,
    clear(){for(const t of slots)if(t.vehicle){physics.removeBody(t.body);t.vehicle=null;}},
    sync(p,cars){
      const near=v=>v.on&&v.solid&&Math.abs(v.x-p.x)<26&&Math.abs(v.z-p.z)<26;
      for(const t of slots)if(t.vehicle&&!near(t.vehicle)){physics.removeBody(t.body);t.vehicle=null;}
      for(const v of cars){
        if(!near(v))continue;
        const big=v.kind==='bus';let slot=slots.find(t=>t.vehicle===v);
        if(!slot){slot=slots.find(t=>!t.vehicle&&(t.kind==='bus')===big);if(!slot)continue;slot.vehicle=v;physics.addBody(slot.body);}
        slot.body.position.set(v.x,big?1.45:.72,v.z);slot.body.velocity.set(v.fx*v.v,0,v.fz*v.v);slot.body.quaternion.setFromEuler(0,Math.atan2(-v.fx,-v.fz),0);
      }
    }
  };
}


// Behind the car, pulled in when a wall is in the way; circles slowly for the menu.
export function makeChaseCamera(camera,car,physics){
  const forwardVector=new THREE.Vector3(),ray=new CANNON.RaycastResult(),from=new CANNON.Vec3(),to=new CANNON.Vec3();
  let orbit=0;const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  let cameraYaw=0,snap=true;
  function update(dt,{view=null}={}){
    const p=car.position,v=car.velocity,speed=Math.hypot(v.x,v.z);
    forwardVector.set(0,0,-1).applyQuaternion(car.visualRoot.quaternion);
    let yaw=Math.atan2(-forwardVector.x,-forwardVector.z);
    if(view==='start'){
      // Behind the menu the camera drifts slowly to and fro beside the car.
      if(!still)orbit+=dt*.16;const a=yaw+Math.PI+.62+Math.sin(orbit)*.3,r=5.6;
      camera.position.set(p.x-Math.sin(a)*r,p.y+1.7,p.z-Math.cos(a)*r);camera.lookAt(p.x,p.y+.9,p.z);
      camera.fov=54;
      // Keep the car clear of the panel, which sits on the left of a wide screen.
      if(innerWidth>640)camera.setViewOffset(innerWidth,innerHeight,-innerWidth*.24,0,innerWidth,innerHeight);else camera.setViewOffset(innerWidth,innerHeight,0,innerHeight*.3,innerWidth,innerHeight);
      return;
    }
    if(camera.view?.enabled)camera.clearViewOffset();
    // Lean toward the direction of travel so a drift shows the car's side.
    if(speed>8&&v.x*forwardVector.x+v.z*forwardVector.z>0){
      const travel=Math.atan2(-v.x,-v.z),d=Math.atan2(Math.sin(travel-yaw),Math.cos(travel-yaw));
      yaw+=d*.55;
    }
    const turn=Math.atan2(Math.sin(yaw-cameraYaw),Math.cos(yaw-cameraYaw));
    cameraYaw+=turn*(snap?1:1-Math.exp(-6*dt));snap=false;
    const back=8,fx=-Math.sin(cameraYaw),fz=-Math.cos(cameraYaw);
    from.set(p.x,p.y+1.6,p.z);to.set(p.x-fx*back,p.y+4,p.z-fz*back);
    ray.reset();
    let fraction=1;
    if(physics.raycastClosest(from,to,{skipBackfaces:true,collisionFilterMask:1},ray)&&ray.body!==car.chassisBody){
      const full=from.distanceTo(to);fraction=Math.max(.3,(ray.distance-.3)/full);
    }
    camera.position.set(from.x+(to.x-from.x)*fraction,p.y+4+(1-fraction)*2,from.z+(to.z-from.z)*fraction);
    camera.lookAt(p.x+fx*6,p.y+.6,p.z+fz*6);
    const fov=62+10*Math.min(1,speed/60)+(car.nitroActive?7:0);
    camera.fov+=(fov-camera.fov)*(1-Math.exp(-5*dt));camera.updateProjectionMatrix();
  }
  return {update,aim(yaw){cameraYaw=yaw;snap=true;}};
}
