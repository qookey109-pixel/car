// What keeps the rain off: every raised deck in town and every arcade along the pavements,
// as plain rectangles with the height of their underside. The decks drawn by CityScene come
// from the same list, so whatever is built in the air also stays dry below.
import {distance,lerp} from '../sanchong/courses.js';
import {makeIndex} from './layout.js';

// Decks in short pieces, each {at, ...} with at the point that places it: the freeway,
// the bridges climbing out of town, the airport line and its station.
export function deckPieces(layout){
  const out=[],add=(at,piece)=>out.push({at,piece}),{freeway,rail}=layout;
  for(let i=1;i<freeway.path.length;i++){const p=freeway.path[i-1],q=freeway.path[i],n=Math.ceil(distance(p,q)/30);for(let k=0;k<n;k++){const a=lerp(p,q,k/n),b=lerp(p,q,(k+1)/n);add(lerp(a,b,.5),{a,b});}}
  for(const {path,half,y} of freeway.decks??[])for(let i=1;i<path.length;i++){const p=path[i-1],q=path[i],n=Math.ceil(distance(p,q)/30);for(let k=0;k<n;k++){const a=lerp(p,q,k/n),b=lerp(p,q,(k+1)/n);add(lerp(a,b,.5),{a,b,half,y0:y,y1:y,high:true});}}
  for(const b of layout.barriers){
    if(b.gate)continue;
    const u={x:Math.sin(b.yaw),z:Math.cos(b.yaw)},p=s=>({x:b.x+u.x*s,z:b.z+u.z*s});
    for(let s=6;s<246;s+=20)add(p(s+10),{a:p(s),b:p(s+20),y0:Math.min(8,(s-6)*.13),y1:Math.min(8,(s+14)*.13),half:b.half,tower:s===146});
  }
  for(let i=1;i<rail.path.length;i++){const a=rail.path[i-1],b=rail.path[i],n=Math.ceil(distance(a,b)/40);for(let k=0;k<n;k++)add(lerp(a,b,(k+.5)/n),{rail:true,a:lerp(a,b,k/n),b:lerp(a,b,(k+1)/n),y0:rail.y,y1:rail.y,half:rail.half});}
  if(rail.station)add(rail.station,{station:rail.station});
  return out;
}
export const DECK=8.6,THICK=.9,CEILING=3.4;
// 騎樓: how deep the covered walk under a house is, 0 for a plain front.
export const arcadeDepth=b=>b.look==='arcade'?Math.min(2.6,b.d*.4):b.look==='main'||b.look==='round'?2.2:0;

// The roof over the ground in front of a house: its arcade, or the canvas of a market stall.
function eaves(b){
  if(b.kind==='school'||b.kind==='shrine')return null;
  const market=b.look==='market',deep=market?4.05:arcadeDepth(b);if(!deep)return null;
  const s=b.d/2-deep/2+(market?2.55:0);
  return {x:b.x+Math.sin(b.yaw)*s,z:b.z+Math.cos(b.yaw)*s,yaw:b.yaw,w:b.w+.5,d:deep,h:market?2.75:CEILING};
}
function under(layout,d){
  if(d.station)return {...d.station,w:18.6,d:92,h:layout.rail.y-THICK};
  const low=Math.min(d.y0??DECK,d.y1??DECK)-THICK;if(low<2)return null;
  return {x:(d.a.x+d.b.x)/2,z:(d.a.z+d.b.z)/2,yaw:Math.atan2(d.b.x-d.a.x,d.b.z-d.a.z),w:(d.half??layout.freeway.half)*2,d:distance(d.a,d.b)+1,h:low};
}
const holds=(r,x,z)=>{const dx=x-r.x,dz=z-r.z,s=Math.sin(r.yaw),c=Math.cos(r.yaw);return Math.abs(dx*c-dz*s)<=r.w/2&&Math.abs(dx*s+dz*c)<=r.d/2;};

export function makeCover(layout){
  const roofs=makeIndex(48);
  for(const s of layout.stations??[])roofs.addRect({...s.station,h:4.73});
  for(const {piece} of deckPieces(layout)){const r=under(layout,piece);if(r)roofs.addRect(r);}
  if(layout.bank)roofs.addRect({...layout.bank.roof,low:true});
  const covered=(x,z,y)=>{let h=0;for(const r of roofs.near(x,z))if(r.h>y&&r.h>h&&holds(r,x,z))h=r.h;return h;};
  return {
    addBlock({buildings}){for(const b of buildings){const r=eaves(b);if(r)roofs.addRect(r);}},
    near:(x,z,r)=>roofs.near(x,z,r),
    // Height of the roof that keeps a point dry, 0 in the rain. lean: how far a drop drifts
    // for each metre it falls; the drop is followed back up along it.
    over(x,z,lean={x:0,z:0},y=0){
      // A low roof below a high one still keeps off what blows in under the high one.
      // Its walls leave only the wind along it.
      const b=layout.bank?.roof;if(b&&b.h>y&&holds(b,x,z)){const s=Math.sin(b.yaw),c=Math.cos(b.yaw),l=(lean.x*s+lean.z*c)*(b.h-y);if(holds(b,x-s*l,z-c*l))return b.h;}
      const h=covered(x,z,y);return h&&covered(x-lean.x*(h-y),z-lean.z*(h-y),y)?h:0;}
  };
}

// The same rule for the shaders. The picture from above holds height in red and cover in
// green, so a soft edge still gives the right height.
export const TALL=17;
export const COVER_GLSL=`uniform sampler2D uCover;uniform vec4 uRect;uniform vec2 uLean;
float roofed(vec2 p,float y,vec2 lean){
  vec2 c=texture2D(uCover,(p-uRect.xy)*uRect.zw).rg;if(c.g<.3)return 0.;float high=c.r/c.g*${TALL}.;
  if(high<y)return 0.;return smoothstep(.35,.65,c.g)*smoothstep(.35,.65,texture2D(uCover,(p-lean*(high-y)-uRect.xy)*uRect.zw).g);
}`;
