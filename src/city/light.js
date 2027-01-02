// Street light, building shadows and roofs for a city too big for one map: three small
// pictures from above cover the area around the car and are redrawn as it moves on.
import * as THREE from 'three';
import {buildingHeight,glowSpots,hull,makeSky} from '../street/ambientLight.js';
import {makeIndex} from './layout.js';
import {TALL} from './cover.js';

const SPAN=440;
export function buildCityLight(layout,{size=1024,cover}={}){
  const surface=()=>{const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,size,size);return {c,g};};
  const texture=c=>{const t=new THREE.CanvasTexture(c);t.flipY=false;t.generateMipmaps=false;t.minFilter=t.magFilter=THREE.LinearFilter;return t;};
  const glow=surface(),shade=surface(),roof=surface(),glowMap=texture(glow.c),shadeMap=texture(shade.c),roofMap=texture(roof.c);
  const uniforms={uGlow:{value:glowMap},uShade:{value:shadeMap},uRect:{value:new THREE.Vector4(0,0,1/SPAN,1/SPAN)},uShadow:{value:0},uCar:{value:new THREE.Vector4(0,0,0,-1)},uBeam:{value:new THREE.Vector4(34,1.1,.2,0)},uLobe:{value:new THREE.Vector2()},uSpot:{value:new THREE.Vector4()},uTint:{value:new THREE.Color(2.1,1.95,1.64)},uWet:{value:0},uCover:{value:roofMap},uLean:{value:new THREE.Vector2()}};
  const at={x:1e9,z:1e9,mode:''},lamps=makeIndex(48),houses=makeIndex(48),sky=makeSky();
  // Lamps and houses arrive block by block.
  const addBlock=({poles,buildings,props},landmarks=[])=>{
    for(const p of poles)if(p.lamp){const k=p.mast?0:2,x=p.x-p.nx*k,z=p.z-p.nz*k,lane=p.road.look==='lane';lamps.add({x,z,r:p.mast?17:lane?9:12,hex:'255,206,140',a:lane?.7:.85,lamp:true},x,z,x,z);}
    for(const s of glowSpots({poles:[],buildings:buildings.map(b=>b.look==='arcade'?{...b,look:'street'}:b),landmarks}))lamps.add(s,s.x,s.z,s.x,s.z);
    for(const b of [...buildings,...props])houses.add(b,b.x,b.z,b.x,b.z);at.mode='';
  };
  // The tubes in the culvert and the lamps on the posts below the freeway.
  const cool=(p,r,a)=>lamps.add({x:p.x,z:p.z,r,hex:'222,232,226',a,lamp:true},p.x,p.z,p.x,p.z);
  if(layout.bank)for(let v=-22;v<=22;v+=5.5)cool(layout.bank.culvert.point(0,v),9,.45);
  for(const q of layout.siwei?.sets??[])if(q.under&&q.id%2===0)cool({x:q.x+Math.sin(q.yaw)*-2.5,z:q.z+Math.cos(q.yaw)*-2.5},9,.75);
  // One soft disc per colour, drawn once and stamped.
  const discs=new Map(),disc=hex=>{
    if(!discs.has(hex)){
      const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),f=g.createRadialGradient(32,32,0,32,32,32);
      f.addColorStop(0,`rgba(${hex},1)`);f.addColorStop(.45,`rgba(${hex},.38)`);f.addColorStop(1,`rgba(${hex},0)`);g.fillStyle=f;g.fillRect(0,0,64,64);discs.set(hex,c);
    }
    return discs.get(hex);
  };
  let sunAt=[1,1,1],lampsOn=false,fine=false,lent=null;
  function redraw(p,mode){
    at.x=p.x;at.z=p.z;at.mode=mode;
    const x0=p.x-SPAN/2,z0=p.z-SPAN/2,k=size/SPAN;uniforms.uRect.value.set(x0,z0,1/SPAN,1/SPAN);
    if(lampsOn){
      const g=glow.g;g.globalCompositeOperation='source-over';g.globalAlpha=1;g.fillStyle='#000';g.fillRect(0,0,size,size);g.globalCompositeOperation='lighter';
      for(const s of lent?[...lamps.near(p.x,p.z,SPAN/2),...lent(p,SPAN/2)]:lamps.near(p.x,p.z,SPAN/2)){g.globalAlpha=s.a;g.drawImage(disc(s.hex),(s.x-s.r-x0)*k,(s.z-s.r-z0)*k,s.r*2*k,s.r*2*k);}
      glowMap.needsUpdate=true;
    }
    if(mode!=='night'||fine){
      const g=shade.g,l=Math.hypot(sunAt[0],sunAt[2]),run=l/sunAt[1];g.fillStyle='#000';g.globalCompositeOperation='source-over';g.fillRect(0,0,size,size);g.fillStyle=fine?'#f00':'#fff';
      for(const b of houses.near(p.x,p.z,SPAN/2)){
        const h=Math.min(18,buildingHeight(b))*run,dx=-sunAt[0]/l*h,dz=-sunAt[2]/l*h,s=Math.sin(b.yaw),c=Math.cos(b.yaw),pts=[];
        for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const x=b.x+c*i*b.w/2+s*j*b.d/2-x0,z=b.z-s*i*b.w/2+c*j*b.d/2-z0;pts.push([x*k,z*k],[(x+dx)*k,(z+dz)*k]);}
        g.beginPath();hull(pts).forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));g.closePath();g.fill();
      }
      // The foot of every wall in the green of the same picture: little sky reaches the ground there.
      if(fine){g.globalCompositeOperation='lighter';g.lineJoin='round';for(const [w,a] of [[6,40],[3.4,60],[1.5,80]]){g.strokeStyle=`rgb(0,${a},0)`;g.lineWidth=w*k;for(const b of houses.near(p.x,p.z,SPAN/2)){const s=Math.sin(b.yaw),c=Math.cos(b.yaw);g.beginPath();for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])g.lineTo((b.x+c*i*b.w/2+s*j*b.d/2-x0)*k,(b.z-s*i*b.w/2+c*j*b.d/2-z0)*k);g.closePath();g.stroke();}}}
      shadeMap.needsUpdate=true;
    }
    if(uniforms.uWet.value>0){
      // Roofs from above; where two lie over each other the higher one counts.
      const g=roof.g;g.globalCompositeOperation='source-over';g.fillStyle='#000';g.fillRect(0,0,size,size);g.globalCompositeOperation='lighten';
      // The culvert comes last and counts instead of the deck above it, a little wider, for its walls keep the wind out.
      for(const r of cover.near(p.x,p.z,SPAN/2).sort((a,b)=>(a.low?1:0)-(b.low?1:0))){if(r.low)g.globalCompositeOperation='source-over';const s=Math.sin(r.yaw),c=Math.cos(r.yaw);g.setTransform(c*k,-s*k,s*k,c*k,(r.x-x0)*k,(r.z-z0)*k);const q=r.leafy?140:255;g.fillStyle=`rgb(${Math.round(r.h/TALL*q)},${q},0)`;const w=r.w+(r.low?6:0);g.fillRect(-w/2,-r.d/2,w,r.d);}
      g.setTransform(1,0,0,1,0,0);roofMap.needsUpdate=true;
    }
  }
  addBlock({poles:[],buildings:[],props:[]},layout.landmarks.filter(l=>l.kind!=='park'));
  return {
    uniforms,sky,addBlock,fine(on){fine=on;at.mode='';},
    // Lamps that come and go, like those of a night market: a function of a place and a reach.
    lend(f){lent=f;},refresh(){at.mode='';},
    // w: the weather; dark: how far the lamps are up.
    set(mode,sun,top,low,w,dark){
      const u=sky.material.uniforms;u.uTop.value.setHex(top);u.uLow.value.setHex(low);u.uStars.value=mode==='night'?1-w.grey:0;u.uStorm.value=w.storm;u.uVeil.value=w.veil;uniforms.uWet.value=w.wet;lampsOn=dark>.1;
      uniforms.uShadow.value=mode==='night'?0:Math.max(0,1-w.grey*1.33);if(sun)sunAt=sun;at.mode='';
    },
    move(p,mode){if(at.mode!==mode||Math.hypot(p.x-at.x,p.z-at.z)>56)redraw(p,mode);},
    dispose(){glowMap.dispose();shadeMap.dispose();roofMap.dispose();}
  };
}
