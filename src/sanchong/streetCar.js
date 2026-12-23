// The shared kart car is drawn 2.3 m wide and 1.6 m tall, bigger than a real car
// beside 1:1 streets. On the district page it is drawn at street-car size; the
// collision box (1.86 x 3.8 m) and handling stay exactly the same.
import * as THREE from 'three';

export const CAR_FIT=Object.freeze({x:.79,y:.75,z:.97,wheel:.85,wheelWidth:.8});
const TYRE_RADIUS=.37;

export function fitStreetCar(car){
  car.visualRoot.scale.set(CAR_FIT.x,CAR_FIT.y,CAR_FIT.z);
  const inverse=new THREE.Quaternion(),local=new THREE.Vector3(),dummy=new THREE.Object3D(),sync=car._syncVisuals.bind(car);
  const size=new THREE.Vector3(CAR_FIT.wheelWidth,CAR_FIT.wheel,CAR_FIT.wheel);
  car._syncVisuals=()=>{
    sync();
    const p=car.chassisBody.position,q=car.chassisBody.quaternion;
    car.wheelMeshes.forEach((wheel,i)=>{
      inverse.set(q.x,q.y,q.z,q.w).invert();
      local.set(wheel.position.x-p.x,wheel.position.y-p.y,wheel.position.z-p.z).applyQuaternion(inverse);
      local.x*=CAR_FIT.x;local.z*=CAR_FIT.z;
      // A smaller tyre sits lower so it still touches the road.
      local.y-=TYRE_RADIUS*(1-CAR_FIT.wheel);
      inverse.invert();local.applyQuaternion(inverse);
      dummy.position.set(p.x+local.x,p.y+local.y,p.z+local.z);dummy.quaternion.copy(wheel.quaternion);dummy.scale.copy(size);dummy.updateMatrix();
      for(const mesh of car.wheelInstances)mesh.setMatrixAt(i,dummy.matrix);
    });
    for(const mesh of car.wheelInstances)mesh.instanceMatrix.needsUpdate=true;
  };
}

// Red bar and road glow shown while the brake is held.
export function addBrakeLights(car){
  const group=new THREE.Group();
  const bar=new THREE.Mesh(new THREE.BoxGeometry(1.8,.24,.08),new THREE.MeshBasicMaterial({color:0xff2a35}));
  bar.position.set(0,.34,1.98);
  const glow=new THREE.Mesh(new THREE.PlaneGeometry(2.3,1.5),new THREE.MeshBasicMaterial({color:0xff1f2d,transparent:true,opacity:.5,blending:THREE.AdditiveBlending,depthWrite:false}));
  glow.rotation.x=-Math.PI/2;glow.position.set(0,-.5,2.7);
  group.add(bar,glow);group.visible=false;group.name='BrakeLights';
  car.visualRoot.add(group);
  return group;
}

// Outer size of the drawn car in metres (width, length, height above the road).
export function drawnSize(car){
  const box=new THREE.Box3(),part=new THREE.Box3(),matrix=new THREE.Matrix4(),root=car.visualRoot;
  root.updateMatrixWorld(true);
  const toLocal=root.matrixWorld.clone().invert();
  root.traverse(node=>{
    // Glows are light, not bodywork.
    if(!node.isMesh||node===car.underglow||node===car.nitroGlow||node.parent?.name==='BrakeLights')return;
    matrix.multiplyMatrices(toLocal,node.matrixWorld);
    if(node.isInstancedMesh){node.computeBoundingBox();part.copy(node.boundingBox);}
    else{node.geometry.computeBoundingBox();part.copy(node.geometry.boundingBox);}
    box.union(part.applyMatrix4(matrix));
  });
  const scale=root.scale,roof=car.chassisBody.position.y+box.max.y*scale.y;
  return {width:(box.max.x-box.min.x)*scale.x,length:(box.max.z-box.min.z)*scale.z,height:roof};
}
