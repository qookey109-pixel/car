import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import {TIME_OF_DAY,normalizeTimeOfDay} from '../world/CityDaylight.js';

// Continuous flat support avoids wheel-ray gaps at road joins. This is an
// isolated level: off-road terrain shares the collision plane, and road
// validity is evaluated against the very same estimated capsule footprints.
export function addFlatRoadWorld(scene,physics,course){
  const {minX,maxX,minZ,maxZ}=course.bounds,w=maxX-minX,d=maxZ-minZ,x=(minX+maxX)/2,z=(minZ+maxZ)/2;
  const base=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshLambertMaterial({color:0xa7baa0}));
  base.rotation.x=-Math.PI/2;base.position.set(x,-.012,z);scene.add(base);
  const ground=new CANNON.Body({mass:0,shape:new CANNON.Box(new CANNON.Vec3(w/2,.15,d/2)),position:new CANNON.Vec3(x,-.15,z),material:new CANNON.Material('asphalt')});
  physics.addBody(ground);
  const roadMat=new THREE.MeshLambertMaterial({color:0x414953}),markMat=new THREE.MeshBasicMaterial({color:0xe9efdf});
  const road=new THREE.Group();road.name='SanchongEstimatedRoads';scene.add(road);
  const joints=new Map();
  for(const s of course.segments){
    const dx=s.end.x-s.start.x,dz=s.end.z-s.start.z,len=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz);
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(s.halfWidth*2,len),roadMat);
    mesh.rotation.order='YXZ';mesh.rotation.set(-Math.PI/2,yaw,0);mesh.position.set((s.start.x+s.end.x)/2,.004,(s.start.z+s.end.z)/2);road.add(mesh);
    for(const p of [s.start,s.end]){
      const key=p.id,old=joints.get(key);
      if(!old||old.radius<s.halfWidth)joints.set(key,{p,radius:s.halfWidth});
    }
    for(let t=4;t<len-4;t+=7){
      const mark=new THREE.Mesh(new THREE.PlaneGeometry(.13,2.4),markMat);
      mark.rotation.order='YXZ';mark.rotation.set(-Math.PI/2,yaw,0);mark.position.set(s.start.x+dx*t/len,.021,s.start.z+dz*t/len);road.add(mark);
    }
  }
  for(const {p,radius} of joints.values()){
    const cap=new THREE.Mesh(new THREE.CircleGeometry(radius,32),roadMat);
    cap.rotation.x=-Math.PI/2;cap.position.set(p.x,.004,p.z);road.add(cap);
  }
  const start=course.points[0];
  const gate=new THREE.Mesh(new THREE.RingGeometry(2.6,2.82,32),new THREE.MeshBasicMaterial({color:0x8befb0,side:THREE.DoubleSide}));
  gate.rotation.x=-Math.PI/2;gate.position.set(start.x,.04,start.z);scene.add(gate);
  scene.background=new THREE.Color(0xb5d4e9);scene.fog=new THREE.Fog(0xb5d4e9,90,220);
  const hemi=new THREE.HemisphereLight(0xd9efff,0x788475,2.0);scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xfff1d3,2);sun.position.set(-50,80,30);scene.add(sun);
  function setTimeOfDay(value){
    const mode=normalizeTimeOfDay(value),p=TIME_OF_DAY[mode],night=mode==='night';
    scene.background.setHex(night?0x06111e:p.background);scene.fog.color.copy(scene.background);
    hemi.color.setHex(night?0x9fd7f5:p.hemi);hemi.groundColor.setHex(night?0x102535:p.ground);
    hemi.intensity=night?1.4:p.intensity[0];
    sun.color.setHex(night?0xffc995:p.sun);sun.intensity=night?.85:p.intensity[2];
    sun.position.set(...(night?[-90,140,60]:p.sunPosition));
    roadMat.color.setHex(night?0x283744:p.road);
    return mode;
  }
  return {ground,road,setTimeOfDay};
}
