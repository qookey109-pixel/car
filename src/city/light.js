// Street light and building shadows for a city too big for one map: two small
// pictures from above cover the area around the car and are redrawn as it moves on.
import * as THREE from 'three';
import {buildingHeight,glowSpots,hull,makeSky} from '../street/ambientLight.js';
import {makeIndex} from './layout.js';

const SPAN=440;
export function buildCityLight(layout,{size=1024}={}){
  const surface=()=>{const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,size,size);return {c,g};};
  const texture=c=>{const t=new THREE.CanvasTexture(c);t.flipY=false;t.generateMipmaps=false;t.minFilter=t.magFilter=THREE.LinearFilter;return t;};
  const glow=surface(),shade=surface(),glowMap=texture(glow.c),shadeMap=texture(shade.c);
  const uniforms={uGlow:{value:glowMap},uShade:{value:shadeMap},uRect:{value:new THREE.Vector4(0,0,1/SPAN,1/SPAN)},uShadow:{value:0},uCar:{value:new THREE.Vector4(0,0,0,-1)}};
  const lamps=makeIndex(48),houses=makeIndex(48),sky=makeSky();
  for(const s of glowSpots({poles:layout.poles,buildings:layout.buildings.map(b=>b.look==='arcade'?{...b,look:'street'}:b),landmarks:layout.landmarks.filter(l=>l.kind!=='park')}))lamps.add(s,s.x,s.z,s.x,s.z);
  for(const b of [...layout.buildings,...layout.props])houses.add(b,b.x,b.z,b.x,b.z);
  // One soft disc per colour, drawn once and stamped.
  const discs=new Map(),disc=hex=>{
    if(!discs.has(hex)){
      const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),f=g.createRadialGradient(32,32,0,32,32,32);
      f.addColorStop(0,`rgba(${hex},1)`);f.addColorStop(.45,`rgba(${hex},.38)`);f.addColorStop(1,`rgba(${hex},0)`);g.fillStyle=f;g.fillRect(0,0,64,64);discs.set(hex,c);
    }
    return discs.get(hex);
  };
  const at={x:1e9,z:1e9,mode:''};let sunAt=[1,1,1];
  function redraw(p,mode){
    at.x=p.x;at.z=p.z;at.mode=mode;
    const x0=p.x-SPAN/2,z0=p.z-SPAN/2,k=size/SPAN;uniforms.uRect.value.set(x0,z0,1/SPAN,1/SPAN);
    if(mode!=='morning'){
      const g=glow.g;g.globalCompositeOperation='source-over';g.globalAlpha=1;g.fillStyle='#000';g.fillRect(0,0,size,size);g.globalCompositeOperation='lighter';
      for(const s of lamps.near(p.x,p.z,SPAN/2)){g.globalAlpha=s.a;g.drawImage(disc(s.hex),(s.x-s.r-x0)*k,(s.z-s.r-z0)*k,s.r*2*k,s.r*2*k);}
      glowMap.needsUpdate=true;
    }
    if(mode!=='night'){
      const g=shade.g,l=Math.hypot(sunAt[0],sunAt[2]),run=l/sunAt[1];g.fillStyle='#000';g.fillRect(0,0,size,size);g.fillStyle='#fff';
      for(const b of houses.near(p.x,p.z,SPAN/2)){
        const h=Math.min(18,buildingHeight(b))*run,dx=-sunAt[0]/l*h,dz=-sunAt[2]/l*h,s=Math.sin(b.yaw),c=Math.cos(b.yaw),pts=[];
        for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const x=b.x+c*i*b.w/2+s*j*b.d/2-x0,z=b.z-s*i*b.w/2+c*j*b.d/2-z0;pts.push([x*k,z*k],[(x+dx)*k,(z+dz)*k]);}
        g.beginPath();hull(pts).forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));g.closePath();g.fill();
      }
      shadeMap.needsUpdate=true;
    }
  }
  return {
    uniforms,sky,
    set(mode,sun,top,low,rain=0){
      const u=sky.material.uniforms;u.uTop.value.setHex(top);u.uLow.value.setHex(low);u.uStars.value=mode==='night'?1-rain:0;
      uniforms.uShadow.value=mode==='night'?0:1-rain;if(sun)sunAt=sun;at.mode='';
    },
    move(p,mode){if(at.mode!==mode||Math.hypot(p.x-at.x,p.z-at.z)>56)redraw(p,mode);},
    dispose(){glowMap.dispose();shadeMap.dispose();}
  };
}
