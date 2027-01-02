// Body paint must not come through a windscreen or rear window, also after city/refine.js has
// rounded the bodies for 中 and 高.
import assert from 'node:assert/strict';
import {VEHICLES} from '../src/street/vehicles.js';
import {round} from '../src/city/refine.js';

const GLASS=new Set([0x1f2b34,0x2c3a42,0x11181d]);
// Meant to stand in front of glass: the seats of the open car, the bed over the camper's cab
// and the tall tail lamps of the people carrier.
const MEANT=new Set(['cabrio','camper','mpv']);
const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// How far along d from o the triangle lies.
function hit(o,d,[a,b,c]){
  const e1=sub(b,a),e2=sub(c,a),p=cross(d,e2),det=dot(e1,p);if(Math.abs(det)<1e-9)return null;
  const s=sub(o,a),u=dot(s,p)/det;if(u<-1e-6||u>1+1e-6)return null;
  const q=cross(s,e1),v=dot(d,q)/det;return v<-1e-6||u+v>1+1e-6?null:dot(e2,q)/det;
}
function rounded(b,cut){
  if(!cut)return b;
  const normal=new Float32Array(b.normal.length/4*3);for(let i=0;i<b.normal.length/4;i++)for(let k=0;k<3;k++)normal[i*3+k]=b.normal[i*4+k];
  const r=round({position:b.position,normal,extra:[{array:b.color,size:4,whole:true}]},{keep:true,cut});
  return {position:r.position,color:r.extra[0]};
}
let checked=0;
for(const [name,make] of Object.entries(VEHICLES)){
  if(MEANT.has(name))continue;
  // cut 2 is 中, cut 3 is 高 (street/agents.js).
  for(const cut of [2,3]){
    const b=rounded(make(),cut),glass=[],other=[];
    for(let i=0;i<b.position.length/9;i++){
      const p=[0,1,2].map(k=>b.position.slice((i*3+k)*3,(i*3+k)*3+3)),c=b.color.slice(i*12,i*12+3);
      (GLASS.has(c[0]<<16|c[1]<<8|c[2])?glass:other).push(p);
    }
    for(const g of glass){
      let n=cross(sub(g[1],g[0]),sub(g[2],g[0]));const l=Math.hypot(...n);if(l<1e-6)continue;n=n.map(v=>v/l);
      // Screens face mostly forwards or back.
      // (l is twice the area: the thin ends of window strips along a bus are left out.)
      if(l<.15||!(Math.abs(n[0])<.5&&Math.abs(n[2])>.3))continue;
      checked++;
      // Only what lies within reach of this pane: the checks on GitHub have little time to spare.
      const near=other.filter(t=>[0,1,2].every(k=>Math.min(t[0][k],t[1][k],t[2][k])<=Math.max(g[0][k],g[1][k],g[2][k])+.06&&Math.max(t[0][k],t[1][k],t[2][k])>=Math.min(g[0][k],g[1][k],g[2][k])-.06));
      for(let i=0;i<8;i++)for(let j=0;j<8-i;j++){
        const u=(i+1/3)/8,v=(j+1/3)/8,from=g[0].map((x,k)=>x+u*(g[1][k]-x)+v*(g[2][k]-x));
        for(const t of near){const s=hit(from,n,t);assert(s===null||s<.001||s>.05,`${name} cut ${cut}: paint ${(s*1000).toFixed(0)} mm outside the screen at ${from.map(x=>x.toFixed(2))}`);}
      }
    }
  }
}
assert(checked>100,'screens were found');
console.log(`Glass PASS · ${checked} screen triangles clear`);
