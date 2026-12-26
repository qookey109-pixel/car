// What the route picker shows: every timed route, grouped by part of town, with its
// shape drawn over the real streets under it.
import {distance} from '../sanchong/courses.js';

export const TOWNS=Object.freeze(['三重','蘆洲','三重＋蘆洲']);
// An old link, or the front page, names a route with or without the real- prefix.
export const routeNamed=(routes,name)=>routes.find(r=>r.id===name||r.id==='real-'+name)??null;
export const kilometres=m=>m<1000?`${Math.round(m/10)*10} 公尺`:`${(m/1000).toFixed(1)} 公里`;

export function drawRoute(canvas,roads,{path,start},{width=240,height=132}={}){
  canvas.width=width;canvas.height=height;const g=canvas.getContext('2d');
  const xs=path.map(p=>p.x),zs=path.map(p=>p.z),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs),cx=(x0+x1)/2,cz=(z0+z1)/2;
  const k=Math.min((width-30)/Math.max(x1-x0,1),(height-26)/Math.max(z1-z0,1)),at=p=>[(p.x-cx)*k+width/2,(p.z-cz)*k+height/2],reach=Math.hypot(width,height)/2/k;
  g.fillStyle='#24333b';g.fillRect(0,0,width,height);g.lineCap=g.lineJoin='round';
  // Back lanes only where they would not run together into one grey patch.
  g.strokeStyle='#5d727d';
  for(const r of roads){
    if(r.look==='lane'&&k<.06||distance(r.a,{x:cx,z:cz})>reach+120)continue;
    g.lineWidth=Math.max(.8,r.half*2*k);g.beginPath();g.moveTo(...at(r.a));g.lineTo(...at(r.b));g.stroke();
  }
  g.strokeStyle='#52f0c8';g.lineWidth=4;g.beginPath();path.forEach((p,i)=>i?g.lineTo(...at(p)):g.moveTo(...at(p)));g.stroke();
  const [x,y]=at(start);g.fillStyle='#ffd34d';g.strokeStyle='#4a0d0b';g.lineWidth=2;g.beginPath();g.arc(x,y,6,0,7);g.fill();g.stroke();
  return canvas;
}
