// Blood, as plain numbers: drops that fly from a blow, stains they leave on the ground, and the
// pool under somebody who stays down. Stains fade, sooner in the rain. Only grown-ups are ever
// hit (knock.js, turf.js). goreScene.js draws it. No imports, so it runs under node.
export function makeGore({small=false}={}){
  const MOST=small?{drops:36,stains:60}:{drops:110,stains:170},LIFE=46,FADE=16,drops=[],stains=[],pools=[];let seed=7;
  const r=()=>{seed=Math.imul(seed^seed>>>15,0x2c1b3c6d)+0x9e3779b9|0;const h=Math.imul(seed^seed>>>13,0x297a2d39);return ((h^h>>>16)>>>0)/4294967296;};
  const stain=(x,z,size,long=1,yaw=r()*6.28)=>{if(stains.length>=MOST.stains)stains.shift();const s={x,z,size,long,yaw,age:0,fade:1};stains.push(s);return s;};
  return {
    drops,stains,LIFE,
    clear(){drops.length=stains.length=pools.length=0;},
    // From a blow at (x, y, z), thrown along (dx, dz); force about 1 for a fist, 3 for a blade.
    spill(x,y,z,dx,dz,force=1){
      for(let n=Math.round((small?3:6)*force);n>0;n--){if(drops.length>=MOST.drops)drops.shift();const a=(r()-.5)*1.9,c=Math.cos(a),s=Math.sin(a),v=(.5+r()*1.5)*(1+force*.35);drops.push({x,y:y+(r()-.5)*.15,z,vx:(dx*c-dz*s)*v,vz:(dz*c+dx*s)*v,vy:.5+r()*(1.1+force*.35),size:.012+r()*.014+force*.003});}
    },
    // Under somebody lying there: grows for a while.
    pool(x,z,size){pools.push({s:stain(x,z,.06),to:size});},
    step(dt,rain=false){
      for(let i=drops.length-1;i>=0;i--){const d=drops[i];d.vy-=9.8*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;if(d.y<=.03){drops.splice(i,1);const v=Math.hypot(d.vx,d.vz);stain(d.x,d.z,d.size*(2.2+r()*2.6),1+Math.min(1.6,v*.45),Math.atan2(d.vx,d.vz));}}
      for(let i=pools.length-1;i>=0;i--){const p=pools[i];p.s.size+=(p.to-p.s.size)*Math.min(1,dt*.5);if(p.to-p.s.size<.01||p.s.age>12)pools.splice(i,1);}
      for(let i=stains.length-1;i>=0;i--){const s=stains[i];s.age+=dt*(rain?3.5:1);s.fade=Math.min(1,(LIFE-s.age)/FADE);if(s.fade<=0)stains.splice(i,1);}
    }
  };
}
