// What stands beyond the fog: 觀音山 to the north-west, the 大屯 hills to the north,
// and the towers of Taipei across the river. A thin ring that travels with the car,
// drawn right after the sky. Outlines are invented; only the bearings are real.
import * as THREE from 'three';
import {distance,lerp} from '../sanchong/courses.js';
import {random} from '../sanchong/layout.js';

const RAD=Math.PI/180;
// Bearing, height and spread of each hill, all in degrees as seen from town.
const HILLS=[[312,6.4,9],[322,4.4,12],[300,3.4,12],[338,2,14],[2,4.2,12],[14,5.4,9],[25,4.8,8],[37,5.6,10],[52,3.2,14],[112,2.6,20],[150,1.7,20],[188,2.4,16],[210,1.9,14],[240,1.7,24],[270,2,22]];
export function hillAt(bearing){
  let h=.5;for(const [at,top,wide] of HILLS){const d=((bearing-at+540)%360-180)/wide;h=Math.max(h,top*Math.exp(-d*d));}
  return h+Math.sin(bearing*.9)*.12+Math.sin(bearing*2.3+1)*.1+Math.sin(bearing*5.1)*.05;
}
export function makeHorizon(radius){
  const v=[],info=[],rand=random(616);
  // North is up the map, toward -z.
  const point=(b,e,r=radius)=>[Math.sin(b*RAD)*r,Math.tan(e*RAD)*r,-Math.cos(b*RAD)*r];
  const quad=(b0,b1,l0,l1,h0,h1,kind,r)=>{for(const [b,e,t] of [[b0,l0,0],[b1,l1,0],[b1,h1,1],[b0,l0,0],[b1,h1,1],[b0,h0,1]]){v.push(...point(b,e,r));info.push(kind,t,b,e);}};
  for(let b=0;b<360;b+=1.5)quad(b,b+1.5,-3,-3,hillAt(b),hillAt(b+1.5),0,radius);
  const tower=(b,w,h)=>quad(b-w/2,b+w/2,-3,-3,h,h,1+rand()*.9,radius*.99);
  for(let b=58;b<176;b+=.9+rand()*1.3){const rise=1-Math.abs(b-112)/75;tower(b,.7+rand()*1.3,1+rise*(1+rand()*2.2));}
  for(const [w,h] of [[1.5,3.4],[1.2,5.2],[.85,6.6],[.2,7.9]])tower(119,w,h);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('info',new THREE.Float32BufferAttribute(info,4));
  const uniforms={uLow:{value:new THREE.Color()},uHill:{value:new THREE.Color()},uCity:{value:new THREE.Color()},uNight:{value:0}};
  const mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms,side:THREE.DoubleSide,depthWrite:false,
    vertexShader:'attribute vec4 info;varying vec4 vInfo;void main(){vInfo=info;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform vec3 uLow;uniform vec3 uHill;uniform vec3 uCity;uniform float uNight;varying vec4 vInfo;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  vec3 c=vInfo.x<.5?mix(uLow,uHill,.3+.5*vInfo.y):mix(uLow,uCity,.4+.3*fract(vInfo.x));
  if(vInfo.x>.5){vec2 g=vec2(vInfo.z*7.,vInfo.w*8.),q=fract(g);c+=uNight*step(.62,h(floor(g)))*step(.25,q.x)*step(.3,q.y)*vec3(.85,.66,.38)*.75;}
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`}));
  mesh.renderOrder=-9;mesh.frustumCulled=false;
  return {mesh,set(low,mode,dark,haze=0){
    uniforms.uLow.value.setHex(low);uniforms.uNight.value=dark;
    uniforms.uHill.value.setHex(mode==='night'?0x0a1222:mode==='evening'?0x6d5877:0x5b7f8c);uniforms.uCity.value.setHex(mode==='night'?0x0d1526:mode==='evening'?0x7a6276:0x7892a3);for(const u of ['uHill','uCity'])uniforms[u].value.lerp(uniforms.uLow.value,haze);
  }};
}

// The airport line runs on its own viaduct just outside the flood wall; a train
// passes, stops at the platform and carries on.
export function makeTrain(scene,rail){
  const at=[0];for(let i=1;i<rail.path.length;i++)at.push(at[i-1]+distance(rail.path[i-1],rail.path[i]));
  const total=at.at(-1),spot=s=>{let i=1;while(i<at.length-1&&at[i]<s)i++;return lerp(rail.path[i-1],rail.path[i],(s-at[i-1])/(at[i]-at[i-1]));};
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;const g=canvas.getContext('2d');
  g.fillStyle='#e9edf0';g.fillRect(0,0,256,64);g.fillStyle='#27435f';g.fillRect(0,14,256,24);g.fillStyle='#2f6fb5';g.fillRect(0,46,256,8);g.fillStyle='#e9edf0';for(const x of [40,124,208])g.fillRect(x,10,3,44);
  const glow=document.createElement('canvas');glow.width=256;glow.height=64;const e=glow.getContext('2d');e.fillStyle='#000';e.fillRect(0,0,256,64);e.fillStyle='#ffe9b8';for(let x=8;x<250;x+=42)e.fillRect(x,16,30,20);
  const map=new THREE.CanvasTexture(canvas),emissiveMap=new THREE.CanvasTexture(glow);map.colorSpace=emissiveMap.colorSpace=THREE.SRGBColorSpace;
  const side=new THREE.MeshLambertMaterial({map,emissiveMap,emissive:0xffffff,emissiveIntensity:0}),plain=new THREE.MeshLambertMaterial({color:0xdfe5e8});
  const LONG=20,CARS=4,mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(2.9,3.4,LONG-.7),[side,side,plain,plain,plain,plain],CARS),dummy=new THREE.Object3D();
  mesh.frustumCulled=false;scene.add(mesh);
  const stop=rail.stop+LONG*CARS/2,SPEED=21,WAIT=9;let s=0,way=1,held=0,done=false;
  return {mesh,get at(){return spot(Math.max(0,Math.min(total,s-LONG*CARS/2)));},
    light(dark){side.emissiveIntensity=dark;},
    update(dt,p,range){
      if(held>0)held-=dt;
      else{
        const left=(stop-s)*way,near=done?1:Math.min(1,.06+Math.abs(left)/110);s+=way*SPEED*near*dt;
        if(!done&&(stop-s)*way<=0){done=true;held=WAIT;}
        if(s>total+60||s<-60){way=-way;done=false;held=18;s=way>0?0:total;}
      }
      // Trains running the other way use the other track.
      let shown=0;
      for(let i=0;i<CARS;i++){
        const m=s-LONG*(i+.5);if(m<10||m>total-10)continue;
        const a=spot(m-7),b=spot(m+7),l=distance(a,b)||1,x=(a.x+b.x)/2-(b.z-a.z)/l*2.1*way,z=(a.z+b.z)/2+(b.x-a.x)/l*2.1*way;
        if(Math.hypot(x-p.x,z-p.z)>range)continue;
        dummy.position.set(x,rail.y+2,z);dummy.rotation.set(0,Math.atan2(b.x-a.x,b.z-a.z),0);dummy.updateMatrix();mesh.setMatrixAt(shown++,dummy.matrix);
      }
      mesh.count=shown;mesh.visible=shown>0;mesh.instanceMatrix.needsUpdate=true;
    }};
}
