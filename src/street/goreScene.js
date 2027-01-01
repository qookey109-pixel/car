// Draws gore.js: stains as flat splashes that darken whatever lies below them, so they can fade
// without a trace, and drops as small beads. Two draw calls at most, none while nobody bleeds.
import * as THREE from 'three';
export function makeGoreScene(scene,gore,{touch=false}={}){
  const mesh=(geometry,material,n,name)=>{const m=new THREE.InstancedMesh(geometry,material,n);m.frustumCulled=false;m.count=0;m.visible=false;m.name=name;m.renderOrder=2;scene.add(m);return m;};
  // A splash: an uneven blot with a few specks thrown off it, 1 m across.
  const at=[],blot=(x,z,r,n,k)=>{const p=i=>{const a=i%n/n*Math.PI*2,q=r*(.78+.3*Math.sin(i%n*2.7+k)+.12*Math.sin(i%n*5.1));return [x+Math.sin(a)*q,0,z+Math.cos(a)*q];};for(let i=0;i<n;i++)at.push(x,0,z,...p(i),...p(i+1));};
  blot(0,0,.42,13,0);for(const [x,z,r] of [[.5,.28,.08],[-.47,.36,.06],[.1,.66,.09],[-.3,-.54,.07],[.58,-.2,.05],[.22,.86,.05]])blot(x,z,r,5,x*9);
  const flat=new THREE.BufferGeometry();flat.setAttribute('position',new THREE.Float32BufferAttribute(at,3));
  const stains=mesh(flat,new THREE.MeshBasicMaterial({color:0xffffff,blending:THREE.MultiplyBlending,premultipliedAlpha:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),touch?60:170,'stains');
  const drops=mesh(new THREE.OctahedronGeometry(1),new THREE.MeshLambertMaterial({color:0xa30f12}),touch?36:110,'drops');
  const o=new THREE.Object3D(),c=new THREE.Color(),white=new THREE.Color(0xffffff),red=new THREE.Color(0x8c1216);
  return {
    stains,drops,
    update(eye){
      let n=0;for(const s of gore.stains){if(Math.hypot(s.x-eye.x,s.z-eye.z)>(touch?34:60))continue;o.position.set(s.x,.084+n%7*.0015,s.z);o.rotation.set(0,s.yaw,0);o.scale.set(s.size*2,1,s.size*2*s.long);o.updateMatrix();stains.setMatrixAt(n,o.matrix);stains.setColorAt(n++,c.copy(white).lerp(red,s.fade));}
      stains.count=n;stains.visible=n>0;if(n){stains.instanceMatrix.needsUpdate=true;stains.instanceColor.needsUpdate=true;}
      n=0;o.rotation.set(0,0,0);for(const d of gore.drops){o.position.set(d.x,d.y,d.z);o.scale.setScalar(d.size);o.updateMatrix();drops.setMatrixAt(n++,o.matrix);}
      drops.count=n;drops.visible=n>0;if(n)drops.instanceMatrix.needsUpdate=true;
    }
  };
}
