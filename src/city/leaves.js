// Finer trees for 中 and 高: the crowns of trees.js with small sprays of leaves standing out all
// over them, so the outline is leaves and no longer a smooth ball.
import {PART,SURF} from '../sanchong/meshKit.js';

const wobble=(a,b)=>{const v=Math.sin(a*12.9898+b*78.233)*43758.5453;return v-Math.floor(v);};
// Called by trees.js with each crown it has drawn: centre, width, height, colour.
export function leafyTree(buffer,at,cx,cy,cz,r,h,hex,seed,fine){
  const n=Math.round((150+270*(fine-1))*Math.min(1.5,r*r/3.2)*(h<r*.35?.55:1)),c=at(cx,cy,cz),surf=SURF.leaf,size=fine>1?.3:.3;
  for(let i=0;i<n;i++){
    // Even over the crown, fewer below.
    const up=1-1.75*(i+.5)/n,a=i*2.39996+seed,s=Math.sqrt(Math.max(0,1-up*up)),k=.84+.3*wobble(seed+i,3),out=[Math.cos(a)*s,up,-Math.sin(a)*s],p=at(cx+out[0]*r*k,cy+out[1]*h*k,cz+out[2]*r*k);
    const nx=(p[0]-c[0])/r,ny=(p[1]-c[1])/h,nz=(p[2]-c[2])/r,l=Math.hypot(nx,ny,nz)||1,N=[nx/l,ny/l+.15,nz/l];
    // Two directions across the spray, tipped out of the surface at random.
    const t=wobble(i,seed)*6.283,q=.5+wobble(i*3.1,seed+1),tilt=(wobble(i*5.3,seed+2)-.5)*1.5,ux=-N[2],uz=N[0],m=Math.hypot(ux,uz)||1,U=[ux/m,0,uz/m],W=[N[1]*U[2],N[2]*U[0]-N[0]*U[2],-N[1]*U[0]],ca=Math.cos(t),sa=Math.sin(t),e=size*q;
    const A=[0,1,2].map(j=>(U[j]*ca+W[j]*sa)*e+N[j]*e*tilt),B=[0,1,2].map(j=>(W[j]*ca-U[j]*sa)*e*.62),shade=(.78+.34*(out[1]*.5+.5))*(.82+.4*wobble(i*1.7,seed+4)),paint=[16,8,0].map(b=>Math.max(0,Math.min(255,Math.round((hex>>b&255)*shade))));
    const corner=[[-1,0],[0,-1],[1,0],[0,1]].map(([x,y])=>p.map((v,j)=>v+A[j]*x+B[j]*y));
    // Seen from both sides. How long the normal is, and its fourth number, tell where on the spray a
    // point is: on 高 single leaves are cut out of it (finish.js).
    const o=Math.hypot(...N);
    for(const list of [[0,1,2,0,2,3],[0,2,1,0,3,2]])for(const j of list){buffer.position.push(...corner[j]);const g=j%2?60:110;buffer.normal.push(N[0]*g/o,N[1]*g/o,N[2]*g/o,j%2?0:j?120:-120);buffer.color.push(...paint,surf);}
  }
}

// Scooters parked at the kerb: the ones of the traffic (street/vehicles.js) without their riders,
// a few sorts side by side.
export function parkedScooter(models,round,cut){
  const sorts=['scooter','retro','escooter','sport','scooter'],off=new Set([PART.RIDER,PART.JACKET,PART.HELMET,PART.COAT,PART.CAPE,PART.STRIPE,PART.THIGH,PART.SHIN]),made=new Map();
  const shapeOf=name=>{
    if(made.has(name))return made.get(name);const b=models[name](),P=[],N=[],C=[];
    for(let t=0;t<b.position.length/9;t++){if(off.has(b.color[t*12+3]))continue;for(let i=t*3;i<t*3+3;i++){P.push(b.position[i*3],b.position[i*3+1],b.position[i*3+2]);N.push(b.normal[i*4],b.normal[i*4+1],b.normal[i*4+2]);C.push(b.color[i*4],b.color[i*4+1],b.color[i*4+2],b.color[i*4+3]===PART.PAINT?1:0);}}
    const r=cut>1?round({position:P,normal:N,extra:[{array:C,size:4,whole:true}]},{keep:true,cut}):{position:P,normal:N.map(v=>v/127),extra:[C]};made.set(name,r);return r;
  };
  return (buffer,p,paint,x,z)=>{
    const o=p(0,0,0),s=shapeOf(sorts[Math.abs(Math.round(o[0]*5.3+o[2]*7.7))%sorts.length]),X=p(1,0,0).map((v,i)=>v-o[i]),Z=p(0,0,1).map((v,i)=>v-o[i]),tint=[16,8,0].map(b=>paint>>b&255),{position:P,normal:N,extra:[C]}=s;
    // The models drive toward -z, the parked ones point to +z.
    for(let i=0;i<P.length/3;i++){const a=-P[i*3],c=-P[i*3+2],n=-N[i*3],m=-N[i*3+2];buffer.position.push(o[0]+X[0]*a+Z[0]*c,P[i*3+1],o[2]+X[2]*a+Z[2]*c);buffer.normal.push((X[0]*n+Z[0]*m)*127,N[i*3+1]*127,(X[2]*n+Z[2]*m)*127,0);for(let k=0;k<3;k++)buffer.color.push(C[i*4+3]?C[i*4+k]*tint[k]/255|0:C[i*4+k]);buffer.color.push(0);}
  };
}

// Round things: smooth all over for goods, pots and lanterns, leaves for whatever is green.
export function finerBlob(buffer,at,cx,cy,cz,r,h,hex,base){
  const R=hex>>16&255,G=hex>>8&255,B=hex&255,surf=buffer.surf;
  if(G>R+18&&G>B+18&&r>.15){
    const n=Math.round(Math.min(60,14+r*70)),seed=Math.abs(cx*13.7+cz*7.3+cy*3.1),e=Math.min(.2,.07+r*.16);
    for(let i=0;i<n;i++){
      const up=1-1.5*(i+.5)/n,a=i*2.39996+seed,s=Math.sqrt(Math.max(0,1-up*up)),k=.55+.5*wobble(seed+i,3),x=cx+Math.cos(a)*s*r*k,y=cy+up*h*.62*k,z=cz-Math.sin(a)*s*r*k,t=wobble(i,seed)*6.283,c=Math.cos(t)*e,d=Math.sin(t)*e,f=(.72+.5*(up*.5+.5))*(.8+.4*wobble(i*1.7,seed)),tone=[R,G,B].map(v=>Math.min(255,Math.round(v*f))),q=[at(x-c,y-e*.3,z-d),at(x+d*.5,y-e*.7,z-c*.5),at(x+c,y+e*.5,z+d),at(x-d*.5,y+e*.9,z+c*.5)],o=at(0,0,0),p=at(Math.cos(a)*s,0,-Math.sin(a)*s),N=[(p[0]-o[0])*100,(up*.8+.3)*100,(p[2]-o[2])*100],o_=Math.hypot(...N);
      for(const list of [[0,1,2,0,2,3],[0,2,1,0,3,2]])for(const j of list){buffer.position.push(...q[j]);const g=(j%2?60:110)/o_;buffer.normal.push(N[0]*g,N[1]*g,N[2]*g,j%2?0:j?120:-120);buffer.color.push(...tone,SURF.leaf);}
    }
    return true;
  }
  const m=r>.3?12:8,rows=[-1.25,-.62,0,.62,1.25],o=at(0,0,0),dir=(x,z)=>{const p=at(x,0,z);return [p[0]-o[0],p[2]-o[2]];},spot=(j,i)=>{const u=rows[j],a=i/m*Math.PI*2,c=Math.cos(u),x=Math.cos(a)*c,z=-Math.sin(a)*c,[nx,nz]=dir(x,z);return {p:at(cx+x*r,cy+Math.sin(u)*h*.6,cz+z*r),n:[nx*127,Math.sin(u)*127,nz*127]};};
  const tri=(...v)=>{for(const {p,n} of v){buffer.position.push(...p);buffer.normal.push(...n,0);buffer.color.push(R,G,B,surf);}};
  for(let i=0;i<m;i++){for(let j=base?1:2;j<rows.length;j++){const a=spot(j-1,i),b=spot(j-1,i+1),c=spot(j,i+1),d=spot(j,i);tri(a,b,c);tri(a,c,d);}tri(spot(4,i),spot(4,i+1),{p:at(cx,cy+h*.6,cz),n:[0,127,0]});}
  return true;
}
