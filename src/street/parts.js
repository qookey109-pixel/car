// Pieces of the street page: route ribbon, target ring, start line,
// ghost car and the chase camera.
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
  return {ribbon,drawRibbon,marker,line,drawStartLine,ghostMesh};
}

// Behind the car, pulled in when a wall is in the way.
// ceiling(p): how high it may go there, below a low slab.
export function makeChaseCamera(camera,car,physics,ceiling){
  const forwardVector=new THREE.Vector3(),ray=new CANNON.RaycastResult(),from=new CANNON.Vec3(),to=new CANNON.Vec3();
  let cameraYaw=0,snap=true;
  function update(dt){
    const p=car.position,v=car.velocity,speed=Math.hypot(v.x,v.z);
    forwardVector.set(0,0,-1).applyQuaternion(car.visualRoot.quaternion);
    let yaw=Math.atan2(-forwardVector.x,-forwardVector.z);
    // Lean toward the direction of travel so a drift shows the car's side.
    if(speed>8&&v.x*forwardVector.x+v.z*forwardVector.z>0){
      const travel=Math.atan2(-v.x,-v.z),d=Math.atan2(Math.sin(travel-yaw),Math.cos(travel-yaw));
      yaw+=d*.55;
    }
    const turn=Math.atan2(Math.sin(yaw-cameraYaw),Math.cos(yaw-cameraYaw));
    cameraYaw+=turn*(snap?1:1-Math.exp(-6*dt));snap=false;
    const {back,up}=car.chase??{back:8,up:4},fx=-Math.sin(cameraYaw),fz=-Math.cos(cameraYaw);
    from.set(p.x,p.y+1.6,p.z);to.set(p.x-fx*back,p.y+up,p.z-fz*back);
    ray.reset();
    let fraction=1;
    if(physics.raycastClosest(from,to,{skipBackfaces:true,collisionFilterMask:1},ray)&&ray.body!==car.chassisBody){
      const full=from.distanceTo(to);fraction=Math.max(.3,(ray.distance-.3)/full);
    }
    camera.position.set(from.x+(to.x-from.x)*fraction,p.y+up+(1-fraction)*2,from.z+(to.z-from.z)*fraction);
    if(ceiling)camera.position.y=Math.min(camera.position.y,ceiling(camera.position));
    camera.lookAt(p.x+fx*6,p.y+.6,p.z+fz*6);
    const fov=62+10*Math.min(1,speed/60)+(car.nitroActive?7:0);
    camera.fov+=(fov-camera.fov)*(1-Math.exp(-5*dt));camera.updateProjectionMatrix();
  }
  return {update,aim(yaw){cameraYaw=yaw;snap=true;}};
}
