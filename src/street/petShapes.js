// The animals of the street, each from one description: a skeleton, rings along it, and a coat
// that says which colour every spot has. How many corners are laid over the rings is asked for
// when a body is made, so the far, the near and the finest version always agree.
// Everything here is our own; plain numbers only, so it runs under node.
// Lengths count in withers heights: an animal stands at the origin, 1 high at the shoulder,
// its nose to -z, and is drawn at the size of its build.
export const B=Object.freeze({chest:0,hips:1,neck:2,head:3,jaw:4,earL:5,earR:6,tail:7,tip:8,armL:9,foreL:10,pawL:11,armR:12,foreR:13,pawR:14,thighL:15,shinL:16,footL:17,thighR:18,shinR:19,footR:20,lead:31});
export const BONES=21;
const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,ease=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const tint=(a,b,t)=>[16,8,0].reduce((o,s)=>o|Math.round(mix(a>>s&255,b>>s&255,clamp(t)))<<s,0);
export const shade=(hex,k)=>[16,8,0].reduce((o,s)=>o|clamp(Math.round((hex>>s&255)*k),0,255)<<s,0);
const hash=(x,y,z)=>{const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s);};
// Soft patches, the same for the same animal at every level.
const cloud=(x,y,z)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),s=v=>v*v*(3-2*v),u=s(x-X),v=s(y-Y),w=s(z-Z),h=(i,j,k)=>hash(X+i,Y+j,Z+k);return mix(mix(mix(h(0,0,0),h(1,0,0),u),mix(h(0,1,0),h(1,1,0),u),v),mix(mix(h(0,0,1),h(1,0,1),u),mix(h(0,1,1),h(1,1,1),u),v),w);};

// ---- Builds. size: metres at the shoulder; long: shoulder to hip; the rest scales the template.
const dog=more=>({size:.5,long:.74,girth:1,leg:1,low:0,head:1.2,muzzle:.86,snub:0,neck:.72,ears:'prick',tail:'sickle',fluff:0,cat:false,...more});
const cat=more=>({size:.25,long:.98,girth:1.02,leg:.88,low:.12,head:1.62,muzzle:.34,snub:.5,neck:.34,ears:'cat',tail:'long',fluff:0,cat:true,...more});
export const BUILDS=Object.freeze({
  tugou:dog({size:.49,girth:.97}),mutt:dog({size:.46,ears:'drop',tail:'down',girth:1.08,head:1.24}),pup:dog({size:.27,long:.66,girth:1.2,leg:1.2,low:.1,head:1.62,muzzle:.68,ears:'drop',tail:'down',neck:.5}),
  shiba:dog({size:.38,long:.7,girth:1.22,leg:1.12,head:1.42,muzzle:.66,tail:'curl',neck:.62,fluff:.2,small:.8}),corgi:dog({size:.3,long:1.22,girth:1.5,leg:1.6,low:.62,head:1.7,muzzle:.8,tail:'stub',neck:.42,fluff:.2,big:1.2}),
  golden:dog({size:.58,long:.8,girth:1.2,leg:1.15,head:1.2,muzzle:.84,ears:'drop',tail:'plume',fluff:.26,broad:1.05}),teddy:dog({size:.28,long:.62,girth:1.3,leg:1.9,head:1.72,muzzle:.5,ears:'puff',tail:'pom',fluff:.5,curly:1,neck:.62}),
  pom:dog({size:.22,long:.5,girth:1.5,leg:1.15,low:.2,head:1.6,muzzle:.48,tail:'fan',fluff:.85,neck:.42,small:.66}),maltese:dog({size:.24,long:.86,girth:1.4,leg:1.9,low:.3,head:1.66,muzzle:.48,ears:'puff',tail:'plume',fluff:.55,neck:.6}),
  frenchie:dog({size:.3,long:.8,girth:1.42,leg:1.5,low:.16,head:1.72,muzzle:.3,snub:.8,ears:'bat',tail:'stub',neck:.5,broad:1.18}),dachs:dog({size:.23,long:1.62,girth:1.4,leg:1.6,low:.7,head:1.75,muzzle:1.02,ears:'drop',tail:'down',neck:.55}),
  chihua:dog({size:.2,long:.72,girth:1.1,leg:.98,head:1.86,muzzle:.46,snub:.2,ears:'bat',tail:'sickle',neck:.62}),
  cat:cat(),fatcat:cat({girth:1.5,leg:1.02,size:.26}),longcat:cat({girth:1.3,fluff:.4,tail:'brush',leg:1.1}),kitten:cat({size:.15,long:.82,head:2.1,girth:1.2,leg:1.15})
});

// ---- Coats. Each gives the colour of a spot: p where it is (withers heights), n which way it
// looks, part what it belongs to, k the animal's own number.
const BELLY=(p,n)=>ease(.15,-.55,n[1])*ease(.95,.5,p[1]);
export const COATS=Object.freeze({
  black:(p,n,part,k)=>part==='body'&&p[2]<-.35&&n[2]<-.35&&Math.abs(p[0])<.07&&k%3===0?0xe9e4da:part==='paw'&&k%4===1?0xd9d2c4:tint(0x1e1c1b,0x342c27,BELLY(p,n)*.8),
  yellow:(p,n,part)=>part==='muzzle'?0x6a4a33:tint(tint(0xb9803f,0x9a6630,ease(.75,1.05,p[1])*.55),0xe6cb9e,Math.max(BELLY(p,n),part==='paw'?.75:0,part==='ear'?-.1:0)),
  tiger:(p,n,part,k)=>{const s=Math.sin(p[2]*34+Math.sin(p[1]*9+k)*1.6+Math.abs(p[0])*12);return part==='muzzle'?0x2a211d:tint(0x7a5232,0x2b201a,ease(.05,.75,s)*(part==='body'||part==='neck'||part==='leg'?1:.6));},
  cocoa:(p,n,part)=>tint(0x5a3826,0x8a6244,BELLY(p,n)*.8+(part==='paw'?.3:0)),
  white:(p,n,part,k)=>part==='muzzle'?0xd9cdbd:tint(0xe9e5da,0xcfc3ad,ease(.45,.05,p[1])*.8+(cloud(p[0]*6+k,p[1]*6,p[2]*6)-.5)*.3),
  patch:(p,n,part,k)=>(part==='head'||part==='ear')&&Math.abs(p[0])>.025?0x26221f:cloud(p[0]*2.2+k*7.3,p[1]*2.2,p[2]*2.6)>(part==='leg'||part==='paw'?.74:.55)?0x26221f:0xe8e4da,
  ginger:(p,n,part,k)=>(part==='head'||part==='ear')&&Math.abs(p[0])>.02?0xa86a35:cloud(p[0]*2.2+k*3.1,p[1]*2.2,p[2]*2.4)>(part==='leg'||part==='paw'?.76:.53)?0xa86a35:0xece7db,
  tan:(p,n,part)=>{const t=part==='muzzle'||part==='paw'?1:part==='leg'?ease(.5,.25,p[1]):part==='body'&&p[2]<-.45&&p[1]<.72?.9:0;return tint(0x201c1b,0xa8683a,Math.max(t,BELLY(p,n)*.6));},
  shiba:(p,n,part)=>tint(0xc5793a,0xf2e3c8,Math.max(BELLY(p,n)*1.2,part==='muzzle'?.9:0,part==='paw'?.8:0,part==='head'&&p[3]<-.02?.75:0,part==='neck'&&n[2]<-.2?.9:0,part==='tail'&&n[1]<.1?.6:0)),
  corgi:(p,n,part)=>Math.abs(p[0])<.03&&part==='head'||part==='muzzle'||part==='paw'||part==='neck'||part==='body'&&p[2]<-.68||BELLY(p,n)>.35||part==='leg'&&p[1]<.35?0xf4efe4:0xc9803f,
  golden:(p,n,part,k)=>tint(0xc8914f,0xecd2a0,Math.max(BELLY(p,n),part==='leg'||part==='paw'?.35:0,part==='tail'?.55:0,cloud(p[0]*7+k,p[1]*7,p[2]*5)*.4)),
  teddy:(p,n,part,k)=>{const c=[0xa9683a,0xe7d3ae,0x5a3a2a,0x8f8a86][k%4];return tint(shade(c,.78),shade(c,1.14),cloud(p[0]*17+k,p[1]*17,p[2]*17));},
  pom:(p,n,part,k)=>{const c=k%3?0xd08a46:0xf3eee2;return tint(c,shade(c,1.22),BELLY(p,n)+(part==='tail'?.6:0));},
  snow:(p,n,part,k)=>tint(0xf4f0e8,0xd9cfbf,cloud(p[0]*14+k,p[1]*5,p[2]*14)*.7),
  frenchie:(p,n,part,k)=>k%2?(part==='muzzle'?0x2b2625:part==='body'&&p[2]<-.45?0xe9e2d6:0x33302f):part==='muzzle'?0x3a302b:tint(0xcaa277,0xe8d5b5,BELLY(p,n)),
  dachs:(p,n,part)=>part==='muzzle'||part==='paw'||part==='leg'&&p[1]<.4?0xa8683a:tint(0x2a1f1b,0x8a5230,BELLY(p,n)),
  fawn:(p,n,part,k)=>tint(k%2?0xc99a64:0x2c2523,k%2?0xf2e6cf:0xb0763f,Math.max(BELLY(p,n),part==='muzzle'||part==='paw'?.8:0)),
  // Cats.
  orange:(p,n,part,k)=>mackerel(p,n,part,k,0xdc9148,0xb0622a,0xf4e4cb),tabby:(p,n,part,k)=>mackerel(p,n,part,k,0x8f8272,0x3a322c,k%2?0xf0ebe0:0xb3a692),silver:(p,n,part,k)=>mackerel(p,n,part,k,0xa9a9a8,0x47494b,0xeeecea),
  ink:(p,n,part,k)=>tint(0x1d1b1c,0x38302d,ease(.9,1,n[1])*.3),
  tuxedo:(p,n,part)=>part==='paw'||part==='muzzle'||part==='head'&&p[3]<-.03&&Math.abs(p[0])<.03+(-.02-p[3])*.35||part==='neck'&&n[2]<-.25||part==='body'&&(p[2]<-.66||n[1]<-.55)?0xf3f0e8:0x201e1f,
  calico:(p,n,part,k)=>{const a=cloud(p[0]*3+k*5.1,p[1]*2.5,p[2]*2.7),b=cloud(p[0]*3-k*3.7,p[1]*2.5+9,p[2]*2.7);return BELLY(p,n)>.3||part==='muzzle'||part==='paw'?0xf3efe6:a>.56?0xd98a42:b>.55?0x25211f:0xf1ede3;},
  tortie:(p,n,part,k)=>cloud(p[0]*9+k*3,p[1]*7,p[2]*7)>.55?0xa8622f:0x2a221f,
  cow:(p,n,part,k)=>part==='ear'||part==='head'&&p[4]>.03||part==='tail'||cloud(p[0]*2.4+k*2.3,p[1]*2.6,p[2]*2.3)>.57&&part!=='paw'?0x232021:0xf2efe8,
  pale:(p,n,part,k)=>part==='ear'||part==='tail'?0xe7ddd0:0xf3f0ea
});
function mackerel(p,n,part,k,base,dark,light){
  if(part==='muzzle'||part==='paw'&&k%2)return light;
  const s=part==='tail'?Math.sin(p[5]*30):part==='leg'?Math.sin(p[1]*38):part==='head'?(p[4]>.02?Math.sin(Math.abs(p[0])*130):Math.sin(p[4]*90+Math.abs(p[0])*60)*.6):Math.sin(p[2]*27+Math.sin(p[1]*7+k)*1.3),back=part==='body'&&p[1]>.9&&Math.abs(p[0])<.035?1:0;
  return tint(tint(base,dark,Math.max(back,ease(.25,.85,s))*.85),light,BELLY(p,n)*.95);
}
const IRIS=[0xc9a83a,0x8fae4a,0xd08a2e,0x7fb0a0];

// ---- The skeleton at rest: where each bone turns.
export function rig(build){
  const b=BUILDS[build]??build,L=b.long,low=b.low,y=v=>v*(1-low*.0)-0,Z=-L/2,H=L/2;
  // Short legs: everything below the trunk shrinks, the trunk comes down with it.
  const down=low*.62,leg=v=>v*(1-down*(1.25-1.1*v)),top=v=>1-(1-v)*(1+down*.3);
  const h=b.head,nl=b.neck,poll=[0,top(.86)+.31*nl,Z-.03-.2*nl];
  const at=[];at[B.chest]=[0,top(.72),Z];at[B.hips]=[0,top(.8),.02*L];at[B.neck]=[0,top(.84),Z+.03];at[B.head]=poll;at[B.jaw]=[0,poll[1]-.055*h,poll[2]-.02*h];
  for(const [e,s] of [[B.earL,-1],[B.earR,1]])at[e]=[s*(b.ears==='drop'||b.ears==='puff'?.088:.062)*h,poll[1]+.065*h,poll[2]+.01*h];
  at[B.tail]=[0,top(.88),H+.12];at[B.tip]=[0,top(.98),H+.3];
  const w=.106*Math.sqrt(b.girth)*(b.broad??1);
  for(const [k,s] of [[B.armL,-1],[B.armR,1]]){at[k]=[s*w,leg(.74),Z+.02];at[k+1]=[s*w,leg(.5),Z+.09];at[k+2]=[s*w*.97,leg(.14),Z+.065];}
  for(const [k,s] of [[B.thighL,-1],[B.thighR,1]]){at[k]=[s*w*.9,leg(.76),H];at[k+1]=[s*w*1.06,leg(.49),H-.1];at[k+2]=[s*w,leg(.235),H+.125];}
  const feet=[[-w*.97,0,Z+.05],[w*.97,0,Z+.05],[-w,0,H+.07],[w,0,H+.07]];
  return {b,at,feet,L,down,w,top,leg,poll,reach:leg(.72)};
}

// ---- Laying corners over rings.
class Skin{
  // fine: how closely; 1 as on a phone close by, 2 and more for the better pictures, below 1 far off.
  constructor(fine){this.fine=fine;this.position=[];this.normal=[];this.color=[];this.joint=[];this.index=[];}
  corner(p,n,hex,joint){const l=Math.hypot(...n)||1;this.position.push(...p);this.normal.push(Math.round(n[0]/l*127),Math.round(n[1]/l*127),Math.round(n[2]/l*127),0);this.color.push(hex>>16&255,hex>>8&255,hex&255,hex>16777215?0:255);this.joint.push(joint);return this.position.length/3-1;}
  // A grid of points becomes a smooth skin: normals come from the neighbours.
  grid(P,colour,joint,turned){
    const R=P.length,S=P[0].length-1,N=P.map((row,i)=>row.map((p,k)=>{
      const a=P[Math.max(0,i-1)][k],b=P[Math.min(R-1,i+1)][k],c=row[k?k-1:S-1],d=row[k<S?k+1:1],u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-c[0],d[1]-c[1],d[2]-c[2]],m=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...m);
      return l>1e-9?m.map(q=>q/l*(turned?-1:1)):null;
    }));
    // The ends are single points: they look the way the skin closes.
    for(const [i,o] of [[0,1],[R-1,R-2]])for(let k=0;k<=S;k++)if(!N[i][k]){const c=P[i][k],q=P[o][0].map((_,j)=>P[o].slice(0,S).reduce((s,p)=>s+p[j],0)/S),d=c.map((v,j)=>v-q[j]),l=Math.hypot(...d)||1;N[i][k]=d.map(v=>v/l);}
    const id=P.map((row,i)=>row.map((p,k)=>this.corner(p,N[i][k]??[0,1,0],colour(p,N[i][k]??[0,1,0],i/(R-1),k/S),joint(p,i/(R-1)))));
    for(let i=1;i<R;i++)for(let k=0;k<S;k++){const q=[id[i-1][k],id[i-1][k+1],id[i][k+1],id[i][k]],same=(a,b)=>[0,1,2].every(j=>this.position[a*3+j]===this.position[b*3+j]);for(const t of [[q[0],q[1],q[2]],[q[0],q[2],q[3]]])if(!same(t[0],t[1])&&!same(t[1],t[2])&&!same(t[0],t[2]))this.index.push(...(turned?[t[0],t[2],t[1]]:t));}
  }
  // rings: {c, r:[side, up, down], j:[bone, bone, share]}; the way through them is a smooth curve.
  // side is always x; up is square to the way the rings run.
  loft(rings,colour,{sides=9,steps=2,lump=null,round=1}={}){
    const f=this.fine,n=Math.max(3,Math.round(sides*Math.sqrt(f))),s=f<.35?0:Math.max(1,Math.round(steps*Math.sqrt(f)*.8)),C=rings.length-1;
    let list=[];
    if(!s){const keep=C>3?[0,Math.round(C*.3),Math.round(C*.65),C]:C>2?[0,1,C-1,C]:rings.map((_,i)=>i);list=[...new Set(keep)].map(i=>i);}
    else for(let i=0;i<C;i++)for(let k=0;k<s;k++)list.push(i+k/s);if(s)list.push(C);
    const at=(get,u)=>{const i=Math.min(C-1,Math.floor(u)),t=u-i,p=k=>get(rings[clamp(k,0,C)]),[a,b,c,d]=[p(i-1),p(i),p(i+1),p(i+2)];return b.map((_,j)=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t));};
    const jointAt=u=>{const i=Math.min(C-1,Math.floor(u)),t=u-i,a=rings[i].j,b=rings[i+1].j,sum={};for(const [j,k] of [[a,1-t],[b,t]]){sum[j[0]]=(sum[j[0]]??0)+k*(1-(j[2]??0));if(j[2])sum[j[1]]=(sum[j[1]]??0)+k*j[2];}const o=Object.entries(sum).sort((p,q)=>q[1]-p[1]);return o.length<2?pack(+o[0][0],0,0):pack(+o[0][0],+o[1][0],o[1][1]/(o[0][1]+o[1][1]));};
    const P=[],J=[],U=[];
    for(const u of list){
      const c=at(r=>r.c,u),r=at(r=>r.r,u).map(v=>Math.max(0,v)),a=at(r=>r.c,Math.max(0,u-.08)),b=at(r=>r.c,Math.min(C,u+.08)),d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(d[1],d[2])||1,up=[0,-d[2]/l,d[1]/l];
      P.push(Array.from({length:n+1},(_,k)=>{const t=(k%n+.5*(n%2?0:0))/n*TAU,x=Math.sin(t),y=Math.cos(t),q=y>0?r[1]:r[2],e=round===1?1:Math.pow(Math.max(Math.abs(x),Math.abs(y)),round-1),m=lump?1+lump(c,t,u/C)*(r[0]>.004?1:0):1;return [c[0]+x*r[0]*e*m,c[1]+up[1]*y*q*e*m,c[2]+up[2]*y*q*e*m];}));J.push(jointAt(u));U.push(u/C);
    }
    let row=-1;this.grid(P,(p,m,u)=>colour(p,m,U[Math.round(u*(P.length-1))]),(p,u)=>J[Math.round(u*(P.length-1))],true);
    return this;
  }
  ball(c,r,hex,j,{n=6,m=4}={}){
    const f=this.fine,N=Math.max(3,Math.round(n*Math.sqrt(f))),M=Math.max(2,Math.round(m*Math.sqrt(f))),P=Array.from({length:M+1},(_,i)=>{const a=-Math.PI/2+Math.PI*i/M,q=i===0||i===M?0:Math.cos(a),y=Math.sin(a);return Array.from({length:N+1},(_,k)=>{const t=(k%N)/N*TAU;return [c[0]+Math.sin(t)*q*r[0],c[1]+y*r[1],c[2]+Math.cos(t)*q*r[2]];});});
    this.grid(P,typeof hex==='function'?hex:()=>hex,()=>j,true);return this;
  }
  // A thin bar; flat: a strip seen from two sides only.
  bar(a,b,r,hex,j,n=3){const d=b.map((v,i)=>v-a[i]),l=Math.hypot(...d)||1,u=d.map(v=>v/l),h=Math.abs(u[1])<.9?[0,1,0]:[1,0,0],x=[u[1]*h[2]-u[2]*h[1],u[2]*h[0]-u[0]*h[2],u[0]*h[1]-u[1]*h[0]],m=Math.hypot(...x),X=x.map(v=>v/m),Y=[u[1]*X[2]-u[2]*X[1],u[2]*X[0]-u[0]*X[2],u[0]*X[1]-u[1]*X[0]];
    const P=[a,b].map(c=>Array.from({length:n+1},(_,k)=>{const t=(k%n)/n*TAU;return c.map((v,i)=>v+(X[i]*Math.cos(t)+Y[i]*Math.sin(t))*r);}));this.grid(P,()=>hex,()=>j,false);return this;}
}
// Two bones and how much the second pulls, in one number (read again in petScene.js).
export const pack=(a,b=0,w=0)=>a+b*32+Math.round(clamp(w)*63)*1024;

// ---- A four-legged animal. look: {build, coat, k, collar, leash, vest, clip}; fine as in Skin.
function beast(look,fine){
  const s=new Skin(fine),r=rig(look.build),{b,at,L,top,leg,w}=r,k=look.k??0,coat=COATS[look.coat],Z=-L/2,H=L/2,g=b.girth,puff=1+b.fluff,far=fine<.35,h=b.head,P=r.poll,mz=b.muzzle;
  const fur=part=>(p,n,u)=>{const q=[p[0],p[1],p[2],p[2]-P[2],p[1]-P[1],u];if(look.vest&&(part==='body'&&p[2]>Z-.02&&p[2]<H*.55&&n[1]>-.75))return Math.abs(p[2]-Z-.05)<.05||Math.abs(p[2]-H*.5)<.05?shade(look.vest,1.35):look.vest;return coat(q,n,part,k);};
  const lump=b.curly?(c,t,u)=>(hash(Math.round(t*5),Math.round(u*22),k)-.5)*.2:b.fluff>.3?(c,t,u)=>(hash(Math.round(t*9),Math.round(u*24),k)-.45)*.17:null;
  // Trunk: deep chest, tucked-up belly.
  const C=B.chest,D=B.hips,cy=v=>top(v),G=(x,u,d)=>[x*g*puff*(b.broad??1),u*(1+(g-1)*.35)*(1+b.fluff*.55),d*(1+(g-1)*.55)*(1+b.fluff*.7)];
  const T=b.cat?[[-.17,.72,.02,.02,.02,0],[-.1,.72,.1,.13,.12,0],[.03,.74,.125,.19,.17,0],[.36*L,.755,.135,.19,.19,.15],[.6*L,.755,.135,.19,.19,.65],[.86*L,.765,.13,.2,.17,1],[L+.06,.79,.105,.15,.14,1],[L+.15,.82,.02,.02,.03,1]]
    :[[-.19,.7,.02,.03,.03,0],[-.12,.69,.11,.14,.15,0],[.02,.71,.145,.23,.22,0],[.3*L,.72,.152,.235,.25,.1],[.56*L,.745,.138,.205,.195,.55],[.8*L,.785,.112,.17,.125,1],[L,.79,.12,.165,.14,1],[L+.11,.8,.085,.115,.12,1],[L+.16,.82,.02,.03,.04,1]];
  s.loft(T.map(([z,y,x,u,d,j])=>({c:[0,cy(y),Z+z],r:G(x,u,d),j:[C,D,j]})),fur('body'),{sides:far?6:10,steps:2,lump});
  // Neck.
  const N=B.neck,E=B.head,base=at[N],ruff=b.fluff>.1?1+b.fluff*.9:1,nr=b.cat?.82:1;
  s.loft([{c:[0,base[1]-.07,base[2]+.1],r:[.115*Math.sqrt(g),.17,.15],j:[C,N,.1]},{c:[0,mix(base[1],P[1],.3)-.01,mix(base[2],P[2],.3)],r:[.116*ruff*Math.sqrt(g),.14*ruff,.175*ruff],j:[N,C,.3]},{c:[0,mix(base[1],P[1],.7),mix(base[2],P[2],.7)],r:[.08*ruff*Math.sqrt(h)*(b.cat?1.0:1.06),.1*ruff,.115*ruff],j:[N,E,.25]},{c:[0,P[1]+.01,P[2]+.02],r:[.078*h,.08*h,.075*h],j:[E,N,.15]}],fur('neck'),{sides:far?5:8,steps:2,lump});
  if(look.collar){const q=.52,c=[0,mix(base[1],P[1],q),mix(base[2],P[2],q)],R=.102*ruff*(b.fluff>.3?.9:1);s.loft([-1,-.6,.6,1].map((e,i)=>({c:[0,c[1]+e*.018,c[2]-e*.012],r:[i%3?R*1.03:R*.7,(i%3?R*1.16:R*.8),(i%3?R*1.3:R*.8)],j:[N]})),()=>look.collar,{sides:8,steps:1});}
  // Head: skull, stop and muzzle in one skin; the jaw opens below it.
  const X=b.broad??1,cat_=b.cat,sn=b.snub,hp=(x,y,z)=>[x*h,P[1]+y*h,P[2]+z*h],len=.2*mz,stop=-.125;
  const R=cat_?[[.1,-.005,.02,.02,.02],[.07,0,.075,.07,.06],[0,.005,.103,.088,.085],[-.07,0,.098,.08,.08],[stop+.005,-.018,.066,.05,.055],[stop-.03,-.032,.04,.03,.034],[stop-.05,-.034,.012,.01,.012]]
    :[[.105,-.005,.02,.02,.02],[.075,0,.078,.072,.07],[0,.006,.108,.092,.088],[-.075,.004,.1,.08,.072],[stop,-.012,.08,.06,.058],[stop-.035,-.026,.06,.043,.045],[stop-len*.6,-.034,.05,.036,.036],[stop-len*.9,-.036,.042,.032,.028],[stop-len,-.034,.014,.014,.01]];
  const muzzleFrom=cat_?.62:.55,cheek=1+b.fluff*(b.curly?.45:.28);
  s.loft(R.map(([z,y,x,u,d],i)=>{const q=i<4||b.curly&&i<5?cheek:1+b.fluff*.15;return {c:hp(0,y,z),r:[x*h*X*q,u*h*q,d*h*q],j:[E]};}),(p,n,u)=>fur(u>muzzleFrom?'muzzle':'head')(p,n,u),{sides:far?6:9,steps:2,lump});
  if(!far){
    const J=B.jaw,dark=0x2a1c1b;s.loft([{c:hp(0,-.044,-.05),r:[.036*h*X*(cat_?.8:1),.014*h,.02*h],j:[J]},{c:hp(0,-.05,stop-len*.35),r:[.032*h*X,.006*h,.018*h],j:[J]},{c:hp(0,-.047,stop-len*.82),r:[.025*h*X,.005*h,.014*h],j:[J]},{c:hp(0,-.045,stop-len*.9),r:[.006*h,.004*h,.004*h],j:[J]}],(p,n,u)=>n[1]>.35?(Math.abs(p[0])<.014*h?0xb8605f:0x241a19):fur('muzzle')(p,n,u),{sides:8,steps:1});
    if(fine>=.8&&!cat_)s.ball(hp(0,-.046,stop-len*.45),[.02*h,.006*h,.05*h*Math.sqrt(mz)],0xd77f80,pack(J),{n:6,m:3});
    s.ball(hp(0,cat_?-.022:-.02,stop-len*(cat_?.0:.985)-(cat_?.05:0)),[(cat_?.013:.021)*h*X,(cat_?.009:.017)*h,(cat_?.008:.014)*h],cat_?[0xd98a86,0x3a2a28][k%2]:0x191718,pack(E),{n:6,m:4});
    for(const e of [-1,1]){
      const ex=(cat_?.052:.058)*X,ey=cat_?.022:.026,ez=stop+(cat_?.022:.02);
      if(cat_){s.ball(hp(e*ex,ey,ez),[.021*h,.02*h,.012*h],IRIS[k%4],pack(E),{n:7,m:4});s.ball(hp(e*ex*1.02,ey,ez-.0085),[.0075*h,.0165*h,.006*h],0x0d0c0c,pack(E),{n:5,m:3});}
      else s.ball(hp(e*ex,ey,ez),[.0165*h,.0165*h,.013*h],0x15110f,pack(E),{n:6,m:4});
      // A point of light in each eye, and a paler brow over it for the tan ones.
      if(fine>=.8)s.ball(hp(e*ex+.006,ey+.007,ez-(cat_?.0135:.0115)),[.0035*h,.0035*h,.003*h],0xffffff,pack(E),{n:4,m:2});
      if(look.coat==='tan'||look.coat==='dachs')s.ball(hp(e*.04,.06,stop+.03),[.014*h,.01*h,.012*h],0xa8683a,pack(E),{n:5,m:3});
    }
    if(cat_&&fine>=1.6)for(const e of [-1,1])for(const q of [-1,0,1])s.bar(hp(e*.03,-.034+q*.006,stop-.03),hp(e*.13,-.03+q*.028,stop-.005),.0011*h,0xf4f2ee,pack(E),3);
  }
  if(b.curly)s.loft([{c:hp(0,.05,.08),r:[.04*h,.03*h,.03*h],j:[E]},{c:hp(0,.06,.045),r:[.116*h,.08*h,.08*h],j:[E]},{c:hp(0,.07,-.03),r:[.12*h,.085*h,.08*h],j:[E]},{c:hp(0,.07,-.095),r:[.07*h,.05*h,.05*h],j:[E]},{c:hp(0,.055,-.115),r:[.01*h,.01*h,.01*h],j:[E]}],fur('head'),{sides:far?5:9,steps:1.5,lump});
  // Ears.
  for(const [J,e] of [[B.earL,-1],[B.earR,1]]){
    const q=at[J],inner=0xc08a7c,small=b.small??1,big=b.big??1,
      ear=(tip,wide,thick,bulge=0)=>{const path=[0,.35,.7,1].map(t=>[mix(q[0],q[0]+tip[0]*h*e,t)+e*bulge*Math.sin(t*Math.PI)*h,mix(q[1]-.02*h,q[1]+tip[1]*h,t),mix(q[2],q[2]+tip[2]*h,t)]),W=[1,.84,.5,.04];s.loft(path.map((c,i)=>({c,r:[wide*h*W[i],thick*h*W[i],thick*h*W[i]],j:[J]})),(p,n,u)=>n[2]<-.45&&u>.02&&u<.93&&!far?tint(inner,coat([...p,p[2]-P[2],p[1]-P[1],u],n,'ear',k),Math.abs(p[0]-q[0]-tip[0]*h*e*u)/(wide*h)*1.1):coat([...p,p[2]-P[2],p[1]-P[1],u],n,'ear',k),{sides:far?4:6,steps:1});};
    if(b.ears==='prick')ear([.035,.118*small*big,-.006],.054*Math.sqrt(big),.016);
    else if(b.ears==='bat')ear([.05,.17,-.004],.062,.016);
    // One in two of the street's cats has the tip of an ear clipped: caught, treated and let go again.
    else if(b.ears==='cat')ear([.034,look.clip&&e>0?.088:.118,-.006],.05,.014);
    else{const long=b.ears==='puff'?.17:.15,t=b.ears==='puff'?.045:.02;s.loft([{c:[q[0]-e*.02*h,q[1]+.01*h,q[2]],r:[.02*h,.04*h,.04*h],j:[J]},{c:[q[0]+e*.03*h,q[1]-.01*h,q[2]-.01*h],r:[t*h,.055*h,.055*h],j:[J]},{c:[q[0]+e*.035*h,q[1]-long*.6*h,q[2]-.015*h],r:[t*h,.055*h,.055*h],j:[J]},{c:[q[0]+e*.02*h,q[1]-long*h,q[2]-.015*h],r:[t*.4*h,.02*h,.02*h],j:[J]}],(p,n,u)=>shade(coat([...p,p[2]-P[2],p[1]-P[1],u],n,'ear',k),.88),{sides:far?4:7,steps:1,lump});}
  }
  // Legs.
  const th=b.leg*(far?1.15:1)*(1+b.fluff*.4),paw=(j,x,z)=>s.ball([x,.033*Math.min(1.4,th),z-.02],[.037*th,.032*Math.min(1.4,th),.056*Math.min(1.35,th)],fur('paw'),j,{n:6,m:4});
  for(const a of [B.armL,B.armR]){
    const [S,E1,W1]=[at[a],at[a+1],at[a+2]],col=fur('leg');
    s.loft([{c:[S[0]*.55,S[1]+.13,S[2]+.05],r:[.02,.03,.03],j:[C,a,.3]},{c:[S[0]*.7,S[1]+.03,S[2]+.035],r:[.046*Math.sqrt(g),.1,.09],j:[C,a,.5]},{c:[S[0]*.97,S[1]-.09,S[2]+.02],r:[.054*Math.sqrt(g)*Math.sqrt(th),.092,.085],j:[a,C,.25]},{c:[E1[0],E1[1]+.02,E1[2]-.005],r:[.048*th,.066*th,.066*th],j:[a,a+1,.45]},{c:[mix(E1[0],W1[0],.45),mix(E1[1],W1[1],.45),mix(E1[2],W1[2],.45)],r:[.036*th,.042*th,.042*th],j:[a+1]},{c:W1,r:[.032*th,.034*th,.034*th],j:[a+1,a+2,.5]},{c:[W1[0],.045,W1[2]-.012],r:[.03*th,.032*th,.032*th],j:[a+2]}],col,{sides:far?4:7,steps:far?1:1.4,lump:b.curly?lump:null});
    paw(pack(a+2),W1[0],r.feet[0][2]);
  }
  for(const a of [B.thighL,B.thighR]){
    const [S,K,F]=[at[a],at[a+1],at[a+2]],col=fur('leg');
    s.loft([{c:[S[0]*.5,S[1]+.12,S[2]+.03],r:[.02,.03,.03],j:[D,a,.3]},{c:[S[0]*.62,S[1]+.03,S[2]+.02],r:[.055*Math.sqrt(g),.12,.12],j:[D,a,.5]},{c:[S[0]*1.02,S[1]-.1,S[2]-.01],r:[.06*Math.sqrt(g)*th**.3,.13,.115],j:[a,D,.15]},{c:[K[0],K[1]+.01,K[2]+.03],r:[.052*th,.095*th**.5,.08*th**.5],j:[a,a+1,.5]},{c:[mix(K[0],F[0],.6),mix(K[1],F[1],.6),mix(K[2],F[2],.6)],r:[.033*th,.045*th,.045*th],j:[a+1]},{c:F,r:[.028*th,.034*th,.036*th],j:[a+1,a+2,.5]},{c:[F[0],F[1]*.5,mix(F[2],r.feet[2][2],.55)],r:[.028*th,.032*th,.032*th],j:[a+2]},{c:[F[0],.04,r.feet[2][2]+.012],r:[.029*th,.03*th,.03*th],j:[a+2]}],col,{sides:far?4:7,steps:far?1:1.4,lump:b.curly?lump:null});
    paw(pack(a+2),F[0],r.feet[2][2]);
  }
  // Tail: a way of its own for each sort. Points: how far back, how high, how thick.
  const [,ty,tz]=at[B.tail],tip=at[B.tip],W=TAILS[b.tail];
  s.loft(W.map(([z,y,q],i)=>{const u=i/(W.length-1);return {c:[0,ty+y,tz+z-.03],r:[q*(b.tail==='fan'?1.5:1),q,q],j:u<.3?[D,B.tail,.5+u]:[B.tail,B.tip,ease(.35,.75,u)]};}),fur('tail'),{sides:far?4:6,steps:far?1:2,lump:b.fluff>.3?lump:null});
  // The lead: a ribbon laid between two points by the shader; x which side, y how far along.
  if(look.leash){const n=far?4:9;for(const z of far?[0]:[0,1]){const id=[];for(let i=0;i<=n;i++)id.push([-1,1].map(e=>s.corner([e,i/n,z],[0,1,0],look.leash,pack(B.lead))));for(let i=0;i<n;i++)for(const q of [[id[i][0],id[i][1],id[i+1][1]],[id[i][0],id[i+1][1],id[i+1][0]]]){s.index.push(...q);if(z>=0)s.index.push(q[0],q[2],q[1]);}}}
  // From withers heights to metres.
  for(let i=0;i<s.position.length/3;i++)if(s.joint[i]!==pack(B.lead))for(let j=0;j<3;j++)s.position[i*3+j]*=b.size;
  return s;
}
const TAILS={
  sickle:[[-.03,-.03,.045],[.07,.07,.042],[.15,.22,.038],[.13,.36,.032],[.03,.43,.022],[-.04,.41,.004]],curl:[[-.03,-.03,.05],[.05,.08,.062],[.05,.22,.07],[-.07,.29,.07],[-.17,.22,.056],[-.17,.14,.01]],
  down:[[-.03,-.02,.04],[.06,-.05,.036],[.13,-.2,.032],[.17,-.36,.026],[.23,-.45,.016],[.27,-.48,.003]],stub:[[-.03,-.02,.05],[.02,0,.045],[.05,.02,.03],[.06,.025,.004]],
  plume:[[-.03,-.02,.045],[.09,-.01,.06],[.22,-.04,.085],[.36,-.05,.085],[.48,-.01,.055],[.54,.03,.005]],pom:[[-.03,-.02,.03],[.02,.08,.026],[.04,.16,.06],[.05,.24,.085],[.04,.31,.06],[.04,.34,.01]],
  fan:[[-.03,-.04,.05],[.03,.09,.1],[-.03,.22,.15],[-.15,.27,.15],[-.26,.22,.09],[-.3,.18,.02]],long:[[-.03,-.03,.05],[.1,-.03,.044],[.25,-.06,.04],[.42,-.06,.037],[.58,.01,.034],[.7,.12,.028],[.74,.17,.004]],
  brush:[[-.03,-.03,.05],[.1,-.03,.07],[.25,-.06,.1],[.42,-.05,.11],[.58,.02,.095],[.7,.12,.06],[.75,.17,.01]]
};

// ---- Birds, and the things animals come in.
const WREN={back:0x7a5638,cap:0x6b3e28,cheek:0xe8e2d4,bib:0x2a2321,belly:0xb9ab98};
// Five sparrows share one body: each has a trunk, a head and two wings of its own.
function sparrows(look,fine){
  const s=new Skin(fine),far=fine<.35;
  for(let i=0;i<5;i++){
    const t=pack(i*4),hd=pack(i*4+1);
    s.loft([{c:[0,.05,.045],r:[.006,.006,.006],j:[i*4]},{c:[0,.05,.025],r:[.022,.02,.02],j:[i*4]},{c:[0,.052,-.012],r:[.029,.026,.03],j:[i*4]},{c:[0,.066,-.04],r:[.02,.018,.022],j:[i*4]},{c:[0,.075,-.05],r:[.004,.004,.004],j:[i*4]}],(p,n)=>n[1]>.15?(cloud(p[0]*200,1,p[2]*130)>.5?WREN.back:0x4a3424):WREN.belly,{sides:6,steps:1});
    s.ball([0,.082,-.046],[.019,.018,.021],(p,n)=>n[1]>.25?WREN.cap:n[2]<-.6&&n[1]<-.1?WREN.bib:WREN.cheek,hd,{n:6,m:4});
    if(!far){s.loft([{c:[0,.081,-.06],r:[.006,.006,.006],j:[i*4+1]},{c:[0,.079,-.078],r:[.0008,.0008,.0008],j:[i*4+1]}],()=>0x22201f,{sides:4,steps:1});for(const e of [-1,1]){s.ball([e*.0165,.085,-.053],[.003,.003,.003],0x111010,hd,{n:4,m:2});s.bar([e*.01,.03,0],[e*.012,.0,-.006],.0016,0x9a7a5a,t,3);}}
    s.loft([{c:[0,.05,.04],r:[.011,.004,.004],j:[i*4]},{c:[0,.044,.085],r:[.013,.003,.003],j:[i*4]},{c:[0,.043,.09],r:[.002,.001,.001],j:[i*4]}],()=>0x4a3424,{sides:4,steps:1});
    for(const e of [-1,1])s.loft([{c:[e*.022,.06,-.025],r:[.006,.008,.008],j:[i*4+(e<0?2:3)]},{c:[e*.03,.056,.005],r:[.005,.018,.018],j:[i*4+(e<0?2:3)]},{c:[e*.02,.05,.055],r:[.002,.003,.003],j:[i*4+(e<0?2:3)]}],(p,n,u)=>u>.55?0x3a2a20:cloud(p[0]*200,p[1]*90,p[2]*90)>.5?WREN.cap:0xa8845c,{sides:5,steps:1});
  }
  return s;
}
// 黑冠麻鷺, the bird that stands stock still on every lawn: chestnut, a black cap, hunched.
function heron(look,fine){
  const s=new Skin(fine),far=fine<.35,N=B.neck,E=B.head,rust=0x8a5234,dark=0x2a2320,body=(p,n)=>n[1]<-.2?0xb98a62:tint(rust,0x4f3022,cloud(p[0]*50,p[1]*50,p[2]*26));
  s.loft([{c:[0,.27,.2],r:[.008,.008,.008],j:[0]},{c:[0,.285,.12],r:[.05,.035,.035],j:[0]},{c:[0,.3,0],r:[.085,.075,.08],j:[0]},{c:[0,.34,-.08],r:[.07,.06,.085],j:[0,N,.3]},{c:[0,.36,-.12],r:[.02,.02,.03],j:[N]}],body,{sides:8,steps:2});
  s.loft([{c:[0,.33,-.07],r:[.05,.05,.05],j:[0,N,.5]},{c:[0,.4,-.11],r:[.04,.042,.042],j:[N]},{c:[0,.46,-.1],r:[.034,.036,.036],j:[N,E,.5]},{c:[0,.49,-.11],r:[.03,.03,.03],j:[E]}],(p,n)=>n[2]<-.5?0xd9c2a0:0xa0603c,{sides:7,steps:2});
  s.loft([{c:[0,.5,-.03],r:[.004,.004,.004],j:[E]},{c:[0,.5,-.07],r:[.024,.024,.024],j:[E]},{c:[0,.5,-.125],r:[.028,.027,.027],j:[E]},{c:[0,.495,-.165],r:[.013,.013,.013],j:[E]},{c:[0,.488,-.25],r:[.002,.003,.003],j:[E]}],(p,n,u)=>u>.72?0x6b6a4a:n[1]>.1?dark:0xa0603c,{sides:6,steps:2});
  if(!far)for(const e of [-1,1]){s.ball([e*.024,.503,-.135],[.007,.007,.007],0xe8d04a,pack(E),{n:5,m:3});s.ball([e*.029,.503,-.137],[.0035,.0035,.0035],0x111010,pack(E),{n:4,m:2});}
  for(const [a,e] of [[B.armL,-1],[B.armR,1]]){s.bar([e*.03,.26,.02],[e*.03,.13,.035],.0085,0x6f7a4a,pack(a),4);s.bar([e*.03,.13,.035],[e*.03,.01,.02],.0065,0x6f7a4a,pack(a+1),4);if(!far)for(const q of [-.5,0,.5])s.bar([e*.03,.006,.02],[e*.03+Math.sin(q)*.055,.004,.02-Math.cos(q)*.055],.004,0x6f7a4a,pack(a+1),3);}
  return s;
}
export const HERON=Object.freeze({neck:[0,.34,-.08],head:[0,.47,-.1],hip:[.03,.26,.02],knee:[.03,.13,.035]});
// A bamboo cage on its hook under the arcade. The bird: bone 1 body, 2 head.
function cage(look,fine){
  const s=new Skin(fine),far=fine<.35,bamboo=[0xb98a4e,0x8a5a34,0xc9a566][look.k%3],J=pack(0),n=far?6:fine>=1.6?22:14,R=.165,round=(y,r,q)=>{const m=far?6:12;for(let i=0;i<m;i++){const a=i/m*TAU,b=(i+1)/m*TAU;s.bar([Math.sin(a)*r,y,Math.cos(a)*r],[Math.sin(b)*r,y,Math.cos(b)*r],q,bamboo,J,3);}};
  s.loft([{c:[0,-.02,0],r:[.0,.0,.0],j:[0]},{c:[0,-.021,0],r:[R*1.02,R*1.02,R*1.02],j:[0]},{c:[0,.018,0],r:[R*1.02,R*1.02,R*1.02],j:[0]},{c:[0,.019,0],r:[0,0,0],j:[0]}],()=>shade(bamboo,.72),{sides:12,steps:.1});
  round(.2,R,.0035);if(!far){round(.34,R*.72,.003);round(.1,R,.003);}
  for(let i=0;i<n;i++){const a=i/n*TAU,x=Math.sin(a),z=Math.cos(a),way=[[R,.0],[R,.22],[R*.72,.34],[.012,.4]];for(let k=1;k<4;k++)s.bar([x*way[k-1][0],way[k-1][1],z*way[k-1][0]],[x*way[k][0],way[k][1],z*way[k][0]],far?.0035:.0022,bamboo,J,3);}
  s.bar([0,.4,0],[0,.62,0],.004,0x6b6f72,J,4);s.ball([0,.4,0],[.016,.016,.016],bamboo,J,{n:6,m:3});s.bar([-R*.9,.12,0],[R*.9,.12,0],.005,shade(bamboo,.8),J,4);if(!far)s.ball([R*.75,.13,.05],[.02,.018,.02],0xe9e6df,J,{n:6,m:3});
  const c=[[0x8fae3a,0xd9d86a,0xf4f4ee],[0x3f8f4a,0xe8c23a,0xd8452e],[0x35302c,0x4a3a2e,0xd9a03a],[0xe8c84a,0xf2e6a0,0xe8c84a]][look.k%4];
  s.loft([{c:[0,.145,.075],r:[.004,.003,.003],j:[1]},{c:[0,.15,.035],r:[.016,.012,.012],j:[1]},{c:[0,.16,0],r:[.026,.026,.028],j:[1]},{c:[0,.178,-.025],r:[.018,.018,.02],j:[1]},{c:[0,.187,-.033],r:[.003,.003,.003],j:[1]}],(p,n)=>n[1]>-.1?c[0]:c[1],{sides:6,steps:1});
  s.ball([0,.192,-.03],[.018,.017,.02],(p,n)=>n[2]<-.3&&n[1]>-.3?c[2]:c[0],pack(2),{n:6,m:4});if(!far){s.loft([{c:[0,.19,-.046],r:[.005,.005,.005],j:[2]},{c:[0,.187,-.064],r:[.0008,.0008,.0008],j:[2]}],()=>0x3a2f28,{sides:4,steps:1});for(const e of [-1,1])s.ball([e*.0155,.195,-.038],[.003,.003,.003],0x111010,pack(2),{n:4,m:2});}
  return s;
}
// A pet's pram: a box of cloth with a window of net, a hood and four wheels.
function pram(look,fine){
  const s=new Skin(fine),far=fine<.35,c=[0x5f6f8a,0xb0647a,0x6f7f5a,0x3a3d42][look.k%4],J=pack(0),st=0x8d9499,x=.2,z0=-.3,z1=.3,y0=.42,y1=.68;
  const face=(q,hex)=>{const u=q[1].map((v,i)=>v-q[0][i]),v=q[3].map((w,i)=>w-q[0][i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],id=q.map(p=>s.corner(p,n,hex,J));s.index.push(id[0],id[1],id[2],id[0],id[2],id[3]);const back=q.map(p=>s.corner(p,n.map(v=>-v),shade(hex,.62),J));s.index.push(back[0],back[2],back[1],back[0],back[3],back[2]);};
  face([[-x,y0,z0],[-x,y0,z1],[-x,y1,z1],[-x,y1,z0]].reverse(),c);face([[x,y0,z0],[x,y0,z1],[x,y1,z1],[x,y1,z0]],c);face([[-x,y0,z0],[x,y0,z0],[x,y1-.05,z0],[-x,y1-.05,z0]].reverse(),c);face([[-x,y0,z1],[x,y0,z1],[x,y1,z1],[-x,y1,z1]],c);face([[-x,y0,z0],[-x,y0,z1],[x,y0,z1],[x,y0,z0]],shade(c,.7));
  for(const e of [-1,1])face([[e*(x+.002),y0+.06,z0+.07],[e*(x+.002),y0+.06,z1-.07],[e*(x+.002),y1-.05,z1-.07],[e*(x+.002),y1-.05,z0+.07]],0x23262a);
  // The hood over the half next to whoever pushes.
  const hood=[];for(let i=0;i<=(far?2:5);i++){const a=-.2+i/(far?2:5)*1.75;hood.push([y1+Math.cos(a)*.27,z1-.02-Math.sin(a)*.3]);}for(let i=1;i<hood.length;i++)face([[-x,hood[i-1][0],hood[i-1][1]],[-x,hood[i][0],hood[i][1]],[x,hood[i][0],hood[i][1]],[x,hood[i-1][0],hood[i-1][1]]].reverse(),shade(c,i%2?.84:.94));
  for(const e of [-1,1]){s.bar([e*.19,.1,z0+.04],[e*.19,1.0,.44],.012,st,J,4);s.bar([e*.19,.1,z1+.04],[e*.19,.62,-.08],.012,st,J,4);for(const z of [z0+.04,z1+.04]){s.ball([e*.195,.1,z],[.022,.1,.1],0x24282b,J,{n:far?4:10,m:far?2:3});if(!far)s.ball([e*.195,.1,z],[.03,.042,.042],st,J,{n:6,m:3});}}s.bar([-.2,1.0,.44],[.2,1.0,.44],.017,0x2a2d30,J,5);
  return s;
}
const MAKE={sparrows,heron,cage,pram};
// How closely the skin is laid at each distance, for the three picture settings.
export const FINE=Object.freeze({low:[.8,.36,.14],mid:[1.7,.7,.2],high:[4.2,1.6,.45]});
export const makeBody=(look,fine)=>(MAKE[look.build]??beast)(look,fine);
