import * as THREE from 'three';

const ROUTE_COLORS=[
  [0x38f2d1,0xffa870],[0xff7acb,0x85e8ff],[0xffca62,0x9da6ff],[0x5ef2d5,0xffab63]
];
const WHITE=0xfff6d6, INK=0x142044;

export function createParadeGate(){
  const group=new THREE.Group();group.name='NeonParadeGate';
  group.userData.profile='neon-parade-v1';
  const boxes=[];
  const box=(x,y,z,w,h,d,tone,roll=0)=>boxes.push({x,y,z,w,h,d,tone,roll});
  for(const k of [-1,1]){
    box(k*6,.28,0,1.65,.56,1.55,'ink');
    box(k*6,2.72,0,.82,5.05,.76,'ink');
    for(let i=0;i<5;i++)box(k*6,1.01+i*.80,.44,.69,.54,.22,i%2?'white':'primary');
    box(k*5.44,5.49,0,2.2,.60,.75,'primary',-k*.49);
    box(k*6,4.89,.25,1.14,.36,.9,'secondary');
  }
  box(0,6.02,0,9.9,.74,1.06,'ink');
  for(let i=0;i<11;i++)box((i-5)*.80,6.04,.57,.76,.40,.12,i%2?'secondary':'white');
  // Track curbs frame only the approach to the current gate; they never affect collision.
  for(const k of [-1,1]) for(let i=0;i<8;i++)
    box(k*5.55,.066,.68+i*2.02,.56,.07,1.86,i%2?'white':'primary');
  const markers=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),
    new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false}),boxes.length);
  markers.name='ParadePaintAndFrame';
  const object=new THREE.Object3D(),color=new THREE.Color();
  for(let i=0;i<boxes.length;i++){
    const b=boxes[i];object.position.set(b.x,b.y,b.z);object.scale.set(b.w,b.h,b.d);object.rotation.z=b.roll;
    object.updateMatrix();markers.setMatrixAt(i,object.matrix);
  }
  markers.instanceMatrix.needsUpdate=true;markers.computeBoundingSphere();
  group.add(markers);
  let palette=-1;
  group.userData.setLook=(route,index,points,lapLine=false)=>{
    const point=points[index];
    const prior=index>0?points[index-1]:lapLine?points.at(-1):[point[0],point[1]+24];
    group.position.set(point[0],0,point[1]);
    const x=prior[0]-point[0],z=prior[1]-point[1];
    group.rotation.y=Math.atan2(x,z);
    group.userData.checkpointIndex=index;
    if(route!==palette){
      palette=route;
      const [primary,secondary]=ROUTE_COLORS[route]??ROUTE_COLORS[0];
      for(let i=0;i<boxes.length;i++)markers.setColorAt(i,color.setHex(
        {primary,secondary,white:WHITE,ink:INK}[boxes[i].tone]
      ));
      markers.instanceColor.needsUpdate=true;
    }
  };
  return group;
}
