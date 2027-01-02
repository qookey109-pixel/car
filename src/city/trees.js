// Trees as they stand in 三重 and 蘆洲: broad banyans, round camphors, the flat storeys of
// Madagascar almonds, royal palms by a school. No conifers but the slim ones school yards have.
// Everything is a few quads with rounded normals; the leaves themselves are drawn by the shader.
import {SURF} from '../sanchong/meshKit.js';

// A finer finish for every crown (leaves.js), put in by finish.js where there is room for it.
let leaves=null,fine=1;export const useTrees=(f,n=1)=>{leaves=f;fine=n;};
const BARK=0x75685a,GREENS={banyan:[0x34703a,0x3d7a3c],camphor:[0x4c8a41,0x5a9446],almond:[0x57923f,0x65a045],palm:[0x4f8a3e,0x5b9444],pine:[0x2f6242,0x376b46]};
export const wobble=(a,b)=>{const v=Math.sin(a*12.9898+b*78.233)*43758.5453;return v-Math.floor(v);};
// Neighbours are mostly of one kind, as they were planted together.
export function speciesAt(x,z,school=false){
  const r=wobble(Math.floor(x/90),Math.floor(z/90)+3);
  return school?r<.5?'almond':r<.78?'palm':'pine':r<.34?'banyan':r<.8?'camphor':'almond';
}
const point=(buffer,p,n,hex,k,surf)=>{const l=Math.hypot(...n)||1,c=v=>Math.max(0,Math.min(255,Math.round(v*k)));buffer.position.push(p[0],p[1],p[2]);buffer.normal.push(n[0]/l*127,n[1]/l*127,n[2]/l*127,0);buffer.color.push(c(hex>>16&255),c(hex>>8&255),c(hex&255),surf);};
// Four corners {p,n,k}: place, normal, brightness.
const patch=(buffer,q,hex,surf=SURF.leaf)=>{for(const i of [0,1,2,0,2,3])point(buffer,q[i].p,q[i].n,hex,q[i].k,surf);};

// A lumpy round mass of leaves, darker below. rings: heights of its girdles, as angles.
function mass(buffer,at,cx,cy,cz,r,h,hex,n,rings,seed,base=true){
  const c=at(cx,cy,cz),spot=(a,up,i,j)=>{
    const j_=.78+.4*wobble(seed+i*3.1,j*7.7),p=at(cx+Math.cos(a)*Math.cos(up)*r*j_,cy+Math.sin(up)*h*(.85+.28*wobble(j+seed,i)),cz-Math.sin(a)*Math.cos(up)*r*j_);
    return {p,n:[(p[0]-c[0])/r,(p[1]-c[1])/h+.12,(p[2]-c[2])/r],k:(.92+.3*Math.sin(up))*(.92+.16*wobble(i,seed+j*2.3))};
  };
  const turn=wobble(seed,1)*6.283,loops=rings.map((up,j)=>Array.from({length:n},(_,i)=>spot(turn+(i+j*.5)/n*Math.PI*2,up,i,j)));
  for(let j=1;j<loops.length;j++)for(let i=0;i<n;i++){const k=(i+1)%n;patch(buffer,[loops[j-1][i],loops[j-1][k],loops[j][k],loops[j][i]],hex);}
  const top={p:at(cx,cy+h*.98,cz),n:[0,1,0],k:1.2},low={p:at(cx,cy-h*.62,cz),n:[0,-1,0],k:.58},last=loops[loops.length-1],first=loops[0];
  for(let i=0;i<n;i+=2){const b=(i+1)%n,d=(i+2)%n;patch(buffer,[top,last[i],last[b],last[d]],hex);if(base)patch(buffer,[low,first[d],first[b],first[i]],hex);}
  if(leaves&&buffer.fine&&!buffer.lite)leaves(buffer,at,cx,cy,cz,r,h,hex,seed,fine);
}
// A trunk or limb between two points, thinner at the end.
function limb(buffer,at,a,b,r0,r1,hex,sides=4){
  const ring=(q,r)=>Array.from({length:sides},(_,i)=>{const t=(i+.5)/sides*Math.PI*2,p=at(q[0]+Math.cos(t)*r,q[1],q[2]-Math.sin(t)*r),c=at(...q);return {p,n:[p[0]-c[0],.02,p[2]-c[2]],k:1};}),lo=ring(a,r0),hi=ring(b,r1);
  for(let i=0;i<sides;i++){const k=(i+1)%sides;patch(buffer,[lo[i],lo[k],{...hi[k],k:.72},{...hi[i],k:.72}],hex,SURF.plain);}
}
const SHAPE={
  banyan(buffer,at,x,z,k,seed,lite,[a,b]){
    limb(buffer,at,[x,0,z],[x+.1*k,2.7*k,z],.34*k,.22*k,BARK);
    if(!lite)for(const s of [-1,1])limb(buffer,at,[x,1.5*k,z],[x+s*1.1*k,3.2*k,z+s*.4*k],.17*k,.1*k,BARK,3);
    mass(buffer,at,x,4*k,z,2.35*k,1.55*k,a,8,lite?[-.35,.5]:[-.5,.1,.8],seed);
    mass(buffer,at,x+.9*k,4.9*k,z-.5*k,1.4*k,1.05*k,b,6,[-.2,.65],seed+5,false);
  },
  camphor(buffer,at,x,z,k,seed,lite,[a,b]){
    limb(buffer,at,[x,0,z],[x-.08*k,3.2*k,z],.19*k,.12*k,BARK);
    mass(buffer,at,x,4.25*k,z,1.85*k,1.6*k,a,8,lite?[-.4,.45]:[-.55,.05,.75],seed);
    mass(buffer,at,x-.6*k,5.4*k,z+.35*k,1.25*k,1.15*k,b,6,[-.25,.6],seed+5,false);
  },
  // Tall straight trunk, flat storeys of small leaves with air between them.
  almond(buffer,at,x,z,k,seed,lite,[a,b]){
    limb(buffer,at,[x,0,z],[x,7.2*k,z],.15*k,.05*k,0x857a6b);
    const n=8;[[3.3,2.2],[4.6,1.9],[5.8,1.45],[6.9,.85]].forEach(([y,r],s)=>{
      if(lite&&s===3)return;const c=at(x,y*k,z),turn=wobble(seed,s)*6.283,rim=Array.from({length:n},(_,i)=>{const q=r*k*(.72+.5*wobble(seed+i,s*3+1)),t=turn+i/n*Math.PI*2,p=at(x+Math.cos(t)*q,(y+.12*wobble(i,s+seed))*k,z-Math.sin(t)*q);return {p,n:[(p[0]-c[0])*.35,.9,(p[2]-c[2])*.35],k:1.08};});
      const top={p:at(x,(y+.5)*k,z),n:[0,1,0],k:.9},low={p:at(x,(y-.18)*k,z),n:[0,-1,0],k:.5},under=rim.map(v=>({...v,n:[v.n[0],-.7,v.n[2]],k:.68}));
      for(let i=0;i<n;i+=2){const e=(i+1)%n,d=(i+2)%n;patch(buffer,[top,rim[i],rim[e],rim[d]],s%2?b:a);patch(buffer,[low,under[d],under[e],under[i]],a);}
      // Sprays hang over the rim, so a storey seen from the road is leaves and not a plate.
      if(leaves&&buffer.fine&&!lite&&!buffer.lite)leaves(buffer,at,x,(y+.1)*k,z,r*k,.42*k,s%2?b:a,seed+s,fine);
    });
  },
  palm(buffer,at,x,z,k,seed,lite,[a,b]){
    limb(buffer,at,[x,0,z],[x,5.8*k,z],.24*k,.16*k,0xa9a497);limb(buffer,at,[x,5.8*k,z],[x,6.8*k,z],.15*k,.08*k,0x6f9a4c);
    const n=lite?8:11;for(let i=0;i<n;i++){
      const t=(i+.6*wobble(seed,i))/n*Math.PI*2,c=Math.cos(t),s=-Math.sin(t),v=(r,y,w)=>at(x+(c*r-s*w)*k,(y+6.7)*k,z+(s*r+c*w)*k),lift=(i%2?.75:.15)+.4*wobble(i,seed);
      const spine=[[.05,0,.1],[1.05,lift,.42],[2.05,lift-.95,.16]];
      for(let j=0;j<2;j++){const [r0,y0,w0]=spine[j],[r1,y1,w1]=spine[j+1],q=[v(r0,y0,w0),v(r1,y1,w1),v(r1,y1,-w1),v(r0,y0,-w0)],up={n:[c*.3,1,s*.3],k:j?.95:1.05},down={n:[c*.3,-1,s*.3],k:.62};
        patch(buffer,q.map(p=>({p,...up})),i%2?a:b);patch(buffer,q.slice().reverse().map(p=>({p,...down})),a);}
    }
  },
  // The slim pine of old school yards: short level branches, never a wide cone.
  pine(buffer,at,x,z,k,seed,lite,[a,b]){
    limb(buffer,at,[x,0,z],[x,8.4*k,z],.17*k,.04*k,BARK);
    const n=6,s=lite?4:5;for(let i=0;i<s;i++){const y=1.7+6*i/s,r=1.35*(1-i/s*.72);
      const rim=Array.from({length:n},(_,j)=>{const q=r*(.8+.4*wobble(seed+j,i)),t=(j+i*.5)/n*Math.PI*2,p=at(x+Math.cos(t)*q*k,y*k,z-Math.sin(t)*q*k),c=at(x,y*k,z);return {p,n:[p[0]-c[0],.7*k,p[2]-c[2]],k:1.06};}),top={p:at(x,(y+7/s)*k,z),n:[0,1,0],k:.8},low={p:at(x,(y+.25)*k,z),n:[0,-1,0],k:.45};
      for(let j=0;j<n;j+=2){const e=(j+1)%n,d=(j+2)%n;patch(buffer,[top,rim[j],rim[e],rim[d]],i%2?a:b);if(!lite)patch(buffer,[low,rim[d],rim[e],rim[j]].map(v=>({...v,n:[0,-1,0],k:.5})),a);}
    }
  }
};
// Size 1 stands 6 to 8 metres high. at: frame of whatever it belongs to.
export function tree(buffer,at,x,z,k=1,{lite=false,school=false,kind}={}){
  const [wx,,wz]=at(x,0,z),what=kind??speciesAt(wx,wz,school),seed=Math.abs(Math.round(wx*7+wz*13))%997;
  SHAPE[what](buffer,at,x,z,k*(.92+.16*wobble(wx,wz)),seed,lite,GREENS[what]);
}
// The same tree from afar: it always stands inside the near one, which is drawn over it.
export function farTree(buffer,at,k,{lite=false,school=false}={}){
  const [wx,,wz]=at(0,0,0),what=speciesAt(wx,wz,school),seed=Math.abs(Math.round(wx*7+wz*13))%997,s=k*(.92+.16*wobble(wx,wz)),[a]=GREENS[what],n=lite?4:6,slim=what==='pine';
  const [y,r,h,t]={banyan:[4,2,1.4,2.8],camphor:[4.5,1.6,1.7,3.2],almond:[5,1.5,2,3.4],palm:[6.6,1.3,.5,6.4],pine:[4.6,.7,3.6,1.4]}[what];
  limb(buffer,at,[0,0,0],[0,t*s,0],(slim?.12:.13)*s,.1*s,what==='palm'?0xa9a497:BARK,3);
  mass(buffer,at,0,y*s,0,r*s,h*s,a,n,[-.35,.5],seed,!lite);
}
