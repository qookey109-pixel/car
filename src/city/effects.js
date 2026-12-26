// Seconds left on the signals ahead.
import * as THREE from 'three';

// A lit two-digit box beside each lamp row, for the signals near the car.
export function makeCountdowns(scene,town){
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=48;const g=canvas.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,320,48);g.fillStyle='#fff';g.font='900 44px "Arial Black",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';
  for(let i=0;i<10;i++)g.fillText(String(i),i*32+16,26,30);
  const map=new THREE.CanvasTexture(canvas),ROOM=48,geometry=new THREE.PlaneGeometry(.78,.56),info=new THREE.InstancedBufferAttribute(new Float32Array(ROOM*3),3);
  geometry.setAttribute('info',info);
  const material=new THREE.ShaderMaterial({uniforms:{map:{value:map}},
    vertexShader:'attribute vec3 info;varying vec2 vUv;varying vec3 vInfo;void main(){vUv=uv;vInfo=info;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D map;varying vec2 vUv;varying vec3 vInfo;void main(){
  float side=step(.5,vUv.x),digit=mix(vInfo.x,vInfo.y,side);vec2 p=vec2(fract(vUv.x*2.),vUv.y);
  float ink=texture2D(map,vec2((digit+.1+p.x*.8)/10.,p.y)).r*step(0.,digit);
  vec3 tone=vInfo.z<.5?vec3(1.,.2,.14):vInfo.z<1.5?vec3(1.,.7,.1):vec3(.2,1.,.45);
  gl_FragColor=vec4(mix(vec3(.02),tone,ink),1.);
  #include <colorspace_fragment>
}`});
  const mesh=new THREE.InstancedMesh(geometry,material,ROOM),dummy=new THREE.Object3D(),heads=[];mesh.frustumCulled=false;mesh.count=0;scene.add(mesh);
  let at=null,near=[];
  const addSignals=list=>{at=null;for(const s of list)for(const h of s.heads)heads.push({cluster:s.cluster,group:h.group,yaw:h.yaw,x:h.center.x+h.rx*1.12+Math.sin(h.yaw)*.17,y:h.y,z:h.center.z+h.rz*1.12+Math.cos(h.yaw)*.17});};
  addSignals(town.signals);
  return {
    mesh,heads,addSignals,
    update(p){
      if(!at||Math.hypot(at.x-p.x,at.z-p.z)>12){
        at={x:p.x,z:p.z};near=heads.filter(h=>Math.hypot(h.x-p.x,h.z-p.z)<110).slice(0,ROOM);
        near.forEach((h,i)=>{dummy.position.set(h.x,h.y,h.z);dummy.rotation.set(0,h.yaw,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.count=near.length;mesh.instanceMatrix.needsUpdate=true;
      }
      near.forEach((h,i)=>{const {light,left}=town.life.signal(h.cluster,h.group),n=Math.min(99,Math.ceil(left));info.setXYZ(i,n>9?Math.floor(n/10):-1,n%10,light==='red'?0:light==='yellow'?1:2);});
      info.needsUpdate=true;
    }
  };
}
