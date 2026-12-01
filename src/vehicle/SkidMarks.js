import * as THREE from 'three';
export class SkidMarks{
  constructor(scene){
    this.capacity=300;this.cursor=0;this.count=0;this.last=[null,null];
    this.positions=new Float32Array(this.capacity*18);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(this.positions,3).setUsage(THREE.DynamicDrawUsage));g.setDrawRange(0,0);
    this.mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x050608,transparent:true,opacity:.48,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    this.mesh.name='PlayerSkidMarks';this.mesh.frustumCulled=false;this.mesh.visible=false;scene.add(this.mesh);
  }
  clear(){this.cursor=this.count=0;this.last=[null,null];this.mesh.geometry.setDrawRange(0,0);this.mesh.visible=false;}
  sample(wheels,active){
    if(!active){this.last[0]=this.last[1]=null;return;}
    for(let k=0;k<2;k++){
      const w=wheels[k+2],hit=w?.raycastResult;
      if(!w?.isInContact||!hit?.hasHit||hit.hitNormalWorld.y<.75){this.last[k]=null;continue;}
      const h=hit.hitPointWorld,x=h.x,y=h.y+.035,z=h.z,a=this.last[k];
      if(!a){this.last[k]={x,y,z};continue;}
      const dx=x-a.x,dz=z-a.z,d=Math.hypot(dx,dz);
      if(d<.45)continue;
      this.last[k]={x,y,z};if(d>4)continue;
      const wx=-dz/d*.105,wz=dx/d*.105;
      this.positions.set([a.x+wx,a.y,a.z+wz,a.x-wx,a.y,a.z-wz,x+wx,y,z+wz,x+wx,y,z+wz,a.x-wx,a.y,a.z-wz,x-wx,y,z-wz],this.cursor*18);
      this.cursor=(this.cursor+1)%this.capacity;this.count=Math.min(this.capacity,this.count+1);
      this.mesh.geometry.attributes.position.needsUpdate=true;this.mesh.geometry.setDrawRange(0,this.count*6);this.mesh.visible=true;
    }
  }
}
