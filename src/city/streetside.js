// What the photographs of 三重 and 蘆洲 show along the big streets and the town's edge: the
// planted strip with its trees and two-armed lamps, the grass bank of the levee, the noise
// barriers of the freeway and the steel mast at the foot of 中山路. Typical shapes, estimated sizes.
import {SURF,blob,box,flat,frame,front} from '../sanchong/meshKit.js';

const KERB=0xb9b5aa,HEDGE=[0x55703f,0x5f7a45,0x4d6639],LEAF=[0x587a45,0x6b8c50],TRUNK=0x857a6b,STEEL=0x9ba3a2;
const wobble=(a,b)=>{const v=Math.sin(a*12.9898+b*78.233)*43758.5453;return v-Math.floor(v);};

// Kerb, soil and hedge, for the far view that is always there. The ends are striped for drivers.
export function drawStrip(solid,m){
  const at=frame(m),h=m.d/2,w=m.w/2,z0=m.first?-h+1.6:-h,z1=m.last?h-1.6:h,mid=(z0+z1)/2,len=z1-z0,n=Math.max(1,Math.round(len/6));
  box(solid,at,0,.11,0,m.w,.22,m.d,KERB,{back:m.first,top:false});flat(solid,m.x,m.z,m.yaw,m.w,m.d,.222,0x77704f);
  for(let i=0;i<n;i++){
    const roll=wobble(Math.round(m.x)+i,Math.round(m.z));if(roll<.12)continue;
    box(solid,at,0,.46,z0+len*(i+.5)/n,m.w-.36,.5+roll*.16,len/n-.12,HEDGE[Math.floor(roll*2.99)],{back:true});
  }
  for(const [on,z] of [[m.first,-h],[m.last,h]])if(on)for(let i=0;i<4;i++)box(solid,at,-w+m.w*(i+.5)/4,.3,z-Math.sign(z)*.18,m.w/4,.6,.36,i%2?0x26282a:0xe0b030);
}
// A Madagascar almond: straight bare trunk, loose tufts of small leaves in storeys, leaning out
// now to one side, now to the other.
export function stripTree(solid,at,z,k,seed,lite){
  box(solid,at,0,2.4*k,z,.19,4.8*k,.19,TRUNK,{top:false});
  const tufts=[[3.9,1.35,.5],[4.7,1.5,.62],[5.6,1.15,.7],[6.4,.7,.6]];
  for(const [s,[y,r,h]] of tufts.entries()){
    if(lite&&s===2)continue;const a=wobble(seed,s)*6.28,o=r*.38;
    blob(solid,at,Math.cos(a)*o,y*k,z-Math.sin(a)*o,r*k*(.9+.3*wobble(s,seed)),h*1.5*k,LEAF[s>1?1:s%2],lite?5:7,!lite||s<2);
  }
}
// Two lamps on one post.
export function drawMast(solid,lit,p){
  const at=frame({x:p.x,z:p.z,yaw:Math.atan2(-p.nx,-p.nz)});
  box(solid,at,0,4.2,0,.17,8.4,.17,STEEL,{top:false});box(solid,at,0,.45,0,.34,.9,.34,0x7f8786,{top:false});
  for(const s of [-1,1]){
    solid.quad([at(.05,8.2,0),at(.05,8.85,s*2),at(.05,8.95,s*2),at(.05,8.4,0)],STEEL);solid.quad([at(-.05,8.4,0),at(-.05,8.95,s*2),at(-.05,8.85,s*2),at(-.05,8.2,0)],STEEL);solid.quad([at(-.06,8.4,0),at(.06,8.4,0),at(.06,8.95,s*2),at(-.06,8.95,s*2)],STEEL);
    box(solid,at,0,8.93,s*2.3,.28,.12,.8,0xc3c9c8);const q=[at(-.12,8.86,s*2.3-.33),at(.12,8.86,s*2.3-.33),at(.12,8.86,s*2.3+.33),at(-.12,8.86,s*2.3+.33)];lit.quad(q,0xffe9c0);
  }
}
// The levee as a bank of grass rising away from the street, with a low wall at its foot.
export function drawBank(solid,w){
  const at=frame(w),a=-w.w/2,b=w.w/2,f=w.d/2,H=5.2,D=10.5;
  box(solid,at,0,.45,f-.2,w.w,.9,.4,0xb5b1a6,{back:false});
  solid.quad([at(a,.8,f-.4),at(b,.8,f-.4),at(b,H,f-D),at(a,H,f-D)],0x6a8752);
  solid.quad([at(a,H,f-D),at(b,H,f-D),at(b,H,f-D-3.4),at(a,H,f-D-3.4)],0xa7a498);
  front(solid,at,a,b,H,H+.9,f-D-.1,0x9aa3a1);front(solid,(x,y,z)=>at(-x,y,-z),a,b,H,H+.9,-(f-D-.12),0x9aa3a1);
  solid.quad([at(b,H,f-D-3.4),at(a,H,f-D-3.4),at(a,-.1,f-D-13),at(b,-.1,f-D-13)],0x5f8a4b);
}
// Panels on the edge of the freeway: x across the deck, from its frame.
export function drawBarrier(solid,quadAt,x,length,hex){
  const y0=1.05,y1=3.1,n=Math.max(1,Math.round(length/8));solid.surf=SURF.rib;
  for(const s of [1,-1]){const v=(z,y)=>quadAt(x+s*.05,y,z);const p=[v(1,y0),v(-1,y0),v(-1,y1),v(1,y1)];solid.quad(s>0?p:[p[1],p[0],p[3],p[2]],hex);}
  solid.surf=SURF.plain;
  for(let i=0;i<=n;i++){const z=1-2*i/n;for(const s of [1,-1]){const q=[quadAt(x+s*.12,y0-.4,z+.012),quadAt(x+s*.12,y0-.4,z-.012),quadAt(x+s*.12,y1+.05,z-.012),quadAt(x+s*.12,y1+.05,z+.012)];solid.quad(s>0?q:[q[1],q[0],q[3],q[2]],0x7d8784);}}
}
// The steel lattice on a stout pillar that everybody sees at 中山一路 and 中山二路. Its place comes
// from two photographs taken 20 m apart, its height is estimated.
export function drawLattice(solid,m){
  const at=frame(m);box(solid,at,0,.25,0,m.w,.5,m.d,0xc9a53a,{bottom:false});box(solid,at,0,.55,0,m.w-.5,.2,m.d-.5,0x5d8745);
  box(solid,at,0,3.4,0,2.2,6.2,2.2,0xb9ab9c);box(solid,at,0,6.9,0,4.4,.9,4.4,0x93a5aa,{bottom:true});box(solid,at,0,7.9,0,6.4,1.1,6.4,0x9db0b5,{bottom:true});
  const bar=(p,q,t=.09)=>{for(const [dx,dz] of [[t,0],[0,t]]){const u=[at(p[0]-dx,p[1],p[2]-dz),at(p[0]+dx,p[1],p[2]+dz),at(q[0]+dx,q[1],q[2]+dz),at(q[0]-dx,q[1],q[2]-dz)];solid.quad(u,0x8f9a9d);solid.quad([u[1],u[0],u[3],u[2]],0x7b8689);}};
  const N=5,Y=i=>8.4+i*4.4,R=i=>2.7-i*.42;
  for(let i=0;i<N;i++){
    const c=j=>{const k=[[1,1],[1,-1],[-1,-1],[-1,1]][j%4];return k;},P=(i,j)=>[c(j)[0]*R(i),Y(i),c(j)[1]*R(i)];
    for(let j=0;j<4;j++){bar(P(i,j),P(i+1,j),.13);bar(P(i+1,j),P(i+1,j+1));bar(P(i,j),P(i+1,j+1),.06);bar(P(i,j+1),P(i+1,j),.06);}
  }
}
