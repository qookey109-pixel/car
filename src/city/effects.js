// Two small extras: seconds left on the signals ahead, and rain.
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

export function makeRain(scene){
  const N=700,v=new Float32Array(N*6),r=i=>{const s=Math.sin(i*91.7)*43758.5453;return s-Math.floor(s);};
  for(let i=0;i<N;i++){const x=(r(i)-.5)*44,y=r(i+.3)*18,z=(r(i+.6)-.5)*44;v.set([x,y,z,x+.05,y+.7,z],i*6);}
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uFall:{value:0},uEye:{value:new THREE.Vector3()},uTone:{value:.35}},
    vertexShader:`uniform float uFall;uniform vec3 uEye;void main(){vec3 p=position;p.x=mod(p.x-uEye.x+22.,44.)-22.+uEye.x;p.z=mod(p.z-uEye.z+22.,44.)-22.+uEye.z;float top=mod(float(gl_VertexID),2.);p.y=mod(position.y-top*.7-uFall,18.)+top*.7;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:'uniform float uTone;void main(){gl_FragColor=vec4(vec3(.82,.88,.94),uTone);}'});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(v,3));
  const mesh=new THREE.LineSegments(g,material);mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  return {mesh,update(dt,eye,on){mesh.visible=on;if(on){material.uniforms.uFall.value=(material.uniforms.uFall.value+dt*17)%18;material.uniforms.uEye.value.copy(eye);}}};
}
