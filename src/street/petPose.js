// How an animal holds itself and sets its feet. Feet are planted: where one lands it stays
// until it lifts, and the leg bends to reach it, so nobody slides. Gaits change with speed the
// way real ones do, by speed squared over the length of the leg. Lying, sitting, scratching and
// the like are poses blended over that. Out come turned bones, ready for the shader.
// Plain numbers only, so it runs under node.
import {B,BONES,HERON,rig} from './petShapes.js';

const PI=Math.PI,TAU=PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t);return t*t*(3-2*t);},turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
const LEGS=[[B.armL,B.chest,1],[B.armR,B.chest,1],[B.thighL,B.hips,-1],[B.thighR,B.hips,-1]];
// What a pose says, in this order; then four feet with side, height, along and how flat each lies.
const NAMES=['drop','pitch','roll','side','hipP','hipY','chestY','neckP','neckY','headP','headY','headR','jaw','tailP','tailY','curl','ears','body','blend'];
export const Q=Object.freeze(Object.fromEntries(NAMES.map((n,i)=>[n,i])));const FEET=NAMES.length,SIZE=FEET+16;
const feet=(q,i,x,y,z,flat=0)=>{const o=FEET+i*4;q[o]=x;q[o+1]=y;q[o+2]=z;q[o+3]=flat;},all=(q,o)=>{for(const k in o)q[Q[k]]=o[k];};
// Poses are written over a standing one. t: seconds in it, L: length of the back, c: a cat, r: the rig.
export const POSES={
  stand(){},
  sit(q,t,{r,c}){const L=r.L,a=Math.asin(clamp(.5/L*(c?1.1:1),0,.95)),dz=L*(Math.cos(a)-1);all(q,{pitch:a,hipP:.18,neckP:-a*.75,headP:-.05,tailP:-a*.6-r.fall*.55,curl:.3,blend:1,drop:.02});feet(q,0,0,0,c?.1:.02);feet(q,1,0,0,c?.1:.02);feet(q,2,-.07,.03,dz-.3,1.1);feet(q,3,.07,.03,dz-.3,1.1);},
  lie(q,t,{r,c}){all(q,{drop:-.44*(1-r.down*.9),pitch:.2*.74/r.L,hipP:.1,neckP:.1,headP:-.08,tailP:-.15-r.fall,tailY:.5,curl:.2-.5*r.fall,blend:1});feet(q,0,-.02,.015,c?.03:-.42,c?1.3:1.4);feet(q,1,.02,.015,c?.03:-.38,c?1.3:1.4);feet(q,2,-.1,.03,-.24,1.1);feet(q,3,.1,.03,-.24,1.1);},
  // Head down on the paws.
  doze(q,t,a){POSES.lie(q,t,a);all(q,{neckP:-.62,headP:.5,ears:.3});},
  // Flat out on one side, as the dogs of every lane do at noon.
  flat(q,t,{r}){all(q,{roll:1.42,side:.74,drop:-.57+.13*r.b.girth*.3,neckP:-.2,headP:.1,tailP:-.3-r.fall*.7,curl:-.2,body:1,blend:1,hipY:.06});feet(q,0,.02,.1,-.13,.3);feet(q,1,.0,.05,-.02,.2);feet(q,2,.02,.07,.02,.1);feet(q,3,0,.04,.12,.1);},
  // Rolled up, nose to tail.
  ball(q,t,a){const {r}=a;POSES.lie(q,t,a);all(q,{chestY:.55,hipY:-1.05,neckY:1.0,headY:.75,neckP:-.75,headP:.35,headR:.3,tailP:-.2-r.fall,tailY:-1.25,curl:-.1,ears:.25,body:1});feet(q,0,.08,.02,.1,1.3);feet(q,1,.1,.02,.16,1.3);feet(q,2,.02,.02,-.34,1.3);feet(q,3,.04,.02,-.3,1.3);},
  sniff(q,t){all(q,{neckP:-1.32,headP:.3+.08*Math.sin(t*9),neckY:.3*Math.sin(t*1.1),pitch:-.07,tailP:.1});},
  eat(q,t){all(q,{neckP:-1.28,headP:.2+.14*Math.sin(t*11),pitch:-.07,jaw:.12+.12*Math.sin(t*11)});},
  look(q,t){all(q,{neckP:.12,headY:.9*Math.sin(t*.9),headP:.06,ears:-.1});},
  up(q,t){all(q,{neckP:.38,headP:.3});},
  bark(q,t){const c=t%.62,k=c<.16?Math.sin(c/.16*PI):0;all(q,{neckP:.3+.12*k,headP:.16+.12*k,jaw:.1+.5*k,drop:.03*k,pitch:.05*k,ears:.2,tailP:.35});},
  howl(q,t,a){POSES.sit(q,t,a);const k=ease(t/.8);q[Q.neckP]+=.75*k;q[Q.headP]=.75*k;q[Q.jaw]=.25*k;},
  bow(q,t){const k=ease(t/.5);all(q,{pitch:-.5*k,drop:-.3*k,hipP:.35*k,neckP:.55*k,tailP:.6*k,blend:k});feet(q,0,0,0,-.26*k,.9*k);feet(q,1,0,0,-.26*k,.9*k);},
  shake(q,t){const k=Math.sin(t*34)*Math.max(0,1-t/1.3);all(q,{roll:.16*k,headR:-.6*k,neckP:-.2,ears:.5*k,tailY:.8*k});},
  scratch(q,t,a){POSES.sit(q,t,a);const k=Math.sin(t*26);all(q,{neckY:.45,headR:.35,neckP:q[Q.neckP]-.35,hipY:.2});feet(q,3,.03,.44+.045*k,-.42+.05*k,.5);},
  // Cats: washing, the arched back, stealing along.
  wash(q,t,a){POSES.sit(q,t,a);const c=t%5,k=ease(c/.4)*(1-ease((c-3.6)/.5)),l=Math.sin(t*7);feet(q,1,-.05*k,(.52+.07*l)*k,mix(.1,-.1,k),.6*k);q[Q.neckP]-=.42*k+.07*k*l;q[Q.headP]-=.2*k;q[Q.headY]=.2*k;},
  arch(q,t){const k=ease(t/.25);all(q,{pitch:-.34*k,hipP:.85*k,drop:.1*k,neckP:.1*k,headP:-.05*k,ears:.9*k,tailP:1.7*k,curl:-.2,jaw:.35*k,blend:k});feet(q,0,0,0,.1*k);feet(q,1,0,0,.1*k);feet(q,2,0,0,-.24*k);feet(q,3,0,0,-.24*k);},
  stalk(q,t){all(q,{drop:-.17,neckP:-.45,headP:.3,tailP:-.25,ears:-.1});},
  wee(q,t){const k=ease(t/.3)*(1-ease((t-2.6)/.35));all(q,{roll:-.14*k,hipP:0,tailP:.25*k,headY:-.5*k});feet(q,3,.3*k,.36*k,.02*k,.6*k);q[Q.blend]=.001;},
  ride(q,t,a){POSES.sit(q,t,a);all(q,{neckP:q[Q.neckP]+.1,jaw:.22+.05*Math.sin(t*9),headP:.02});},
  cower(q,t,{r}){all(q,{drop:-.14,pitch:-.05,neckP:-.5,headP:.2,ears:.9,tailP:-.5-r.fall,curl:-.4});}
};
// What counts as lying down: it takes a moment to get up from there.
export const LOW=new Set(['sit','lie','doze','flat','ball','howl','scratch','wash','ride']);

export function makePose(build){
  const bones=new Float32Array(BONES*12);for(let i=0;i<BONES;i++)bones[i*12]=bones[i*12+5]=bones[i*12+10]=1;
  const bird=build==='sparrows'||build==='heron'||build==='cage'||build==='pram',r=bird?null:rig(build);if(r)r.fall={sickle:1.35,down:.1,plume:.25,long:.2,brush:.2}[r.b.tail]??.25;
  return {bones,r,bird:bird?build:null,q:new Float32Array(SIZE),want:new Float32Array(SIZE),cycle:0,feet:null,fresh:true,wag:0,last:null,hand:null,collar:[0,0,0],bob:0};
}
// ---- Small matrices: three rows of four, kept in one list; a bone is moved as R * p + t.
const M=()=>new Float64Array([1,0,0,0,0,1,0,0,0,0,1,0]),euler=(x,y,z,o)=>{const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);
  // First about z, then x, then y.
  o[0]=c*e+d*b*f;o[1]=-c*f+d*b*e;o[2]=d*a;o[4]=a*f;o[5]=a*e;o[6]=-b;o[8]=-d*e+c*b*f;o[9]=d*f+c*b*e;o[10]=c*a;return o;};
const spare=M();
function joint(out,parent,p,x,y,z){
  const R=euler(x,y,z,spare),P=parent;for(let i=0;i<3;i++){const a=P[i*4],b=P[i*4+1],c=P[i*4+2],t=P[i*4+3];const u=a*R[0]+b*R[4]+c*R[8],v=a*R[1]+b*R[5]+c*R[9],w=a*R[2]+b*R[6]+c*R[10];out[i*4]=u;out[i*4+1]=v;out[i*4+2]=w;out[i*4+3]=a*p[0]+b*p[1]+c*p[2]+t-(u*p[0]+v*p[1]+w*p[2]);}
  return out;
}
const apply=(m,p,o)=>{for(let i=0;i<3;i++)o[i]=m[i*4]*p[0]+m[i*4+1]*p[1]+m[i*4+2]*p[2]+m[i*4+3];return o;},back=(m,p,o)=>{const a=p[0]-m[3],b=p[1]-m[7],c=p[2]-m[11];for(let i=0;i<3;i++)o[i]=m[i]*a+m[4+i]*b+m[8+i]*c;return o;};
const mats=Array.from({length:BONES},M),root=M(),v0=[0,0,0],v1=[0,0,0],v2=[0,0,0],none=[0,0,0];

const GAITS={walk:{off:[.25,.75,0,.5],duty:.63,lift:.13},trot:{off:[.5,0,0,.5],duty:.44,lift:.2},gallop:{off:[.46,.58,0,.1],duty:.27,lift:.3}};
export const gaitOf=(v,leg)=>{const f=v*v/(9.81*leg);return f<.5?'walk':f<2.6?'trot':'gallop';};

// a: the animal {x,y,z,yaw,v (along its heading, m/s), hop, pose, poseT, happy, pant, gaze, size}.
// Writes o.bones, in the world.
export function posePet(o,a,dt){
  if(o.bird)return BIRDS[o.bird](o,a,dt);
  const {r,q,want}=o,{at,L}=r,S=r.b.size,inv=1/S,cat=r.b.cat,v=a.v??0,leg=r.reach*S,t=a.poseT??0;
  want.fill(0);want[Q.neckP]=cat?-.1:0;
  const ctx={r,c:cat},gait=gaitOf(Math.abs(v),leg),F=v*v/(9.81*leg),go=clamp(Math.abs(v)/(.35+leg*.4)),run=clamp((F-2)/4);
  if(a.pose&&POSES[a.pose])POSES[a.pose](want,t,ctx);
  if(go>.02){// On the move the head goes forward and down, a cat's tail up, a fast dog's level.
    want[Q.neckP]+=(-.28-.35*run)*go*(a.pose==='sniff'?.2:1);want[Q.headP]+=(.2+.25*run)*go;want[Q.tailP]+=(cat?(run>.3?.25:1.15-.3*run):-.35*run)*go;want[Q.ears]+=.45*run;if(!cat&&F>.5)want[Q.jaw]+=.22;
  }else if(!want[Q.blend])want[Q.pitch]+=.006*Math.sin(a.clock*2.1);
  if(cat&&!go&&!a.pose)want[Q.tailP]-=.25;
  if(a.pant)want[Q.jaw]+=.24+.06*Math.sin(a.clock*17);
  if(a.gaze)for(const [k,m,top] of [['neckY',.55,.9],['headY',.45,.8]])want[Q[k]]+=clamp(a.gaze*m,-top,top);
  if(a.tuck){want[Q.tailP]-=.4+r.fall;want[Q.ears]+=.7;want[Q.drop]-=.05;}
  const rate=1-Math.exp(-(a.pose==='shake'||a.pose==='bark'||a.pose==='scratch'||a.pose==='arch'?30:go>.3?12:7)*dt);
  if(o.fresh)q.set(want);else for(let i=0;i<SIZE;i++)q[i]+=(want[i]-q[i])*rate;
  const low=q[Q.blend];

  // The trunk. Pitch turns about the shoulder, roll about the spine.
  const f=Math.max(.1,Math.abs(v)),stride=leg*(gait==='walk'?1.15+1.55*Math.sqrt(F):gait==='trot'?1.5+1.33*Math.sqrt(F):2.1+1.3*Math.sqrt(F)),freq=go>.02?f/stride:0;o.cycle=(o.cycle+freq*dt)%64;
  const c=o.cycle*TAU,bounce=go*(gait==='walk'?.012*Math.sin(c*2):gait==='trot'?.035*Math.abs(Math.sin(c)):.07*Math.sin(c+2.2)),rock=go*(gait==='gallop'?.11*Math.sin(c+.7):gait==='walk'?.012*Math.sin(c*2+1):0),flex=go*(gait==='gallop'?.34*Math.sin(c-.6):0),sway=go*(gait==='gallop'?0:.045*Math.sin(c));
  const spin=o.last?clamp(turn(a.yaw-o.last.yaw)/Math.max(dt,1e-3),-5,5):0;o.bend=mix(o.bend??0,spin*.09,1-Math.exp(-8*dt));
  const pitch=q[Q.pitch]+rock+(a.nose??0),roll=q[Q.roll]+(a.lean??0)-o.bend*run*.5,drop=q[Q.drop]+bounce-run*.04,hop=(a.hop??0)*inv;
  {// Root: yaw about the middle of the back, so it turns on the spot.
    const cy=Math.cos(a.yaw),sy=Math.sin(a.yaw),sx=Math.cos(a.yaw)*q[Q.side]*Math.sin(roll)*S,sz=-Math.sin(a.yaw)*q[Q.side]*Math.sin(roll)*S;
    root.set([cy*S,0,sy*S,a.x+sx,0,S,0,a.y??0,-sy*S,0,cy*S,a.z+sz]);
  }
  const chest=mats[0],SP=at[B.chest];joint(chest,root,SP,pitch,q[Q.chestY]+sway*.5+o.bend,roll);chest[7]+=(drop+hop)*S;
  const hips=joint(mats[1],chest,at[1],q[Q.hipP]-rock*.6+flex,q[Q.hipY]-sway-o.bend*1.8,0);
  // Breathing shows in the flanks; the shader has no such thing, so the chest turns a little.
  const br=.008*Math.sin((a.clock??0)*(a.pant?9:low>.5?1.5:2.4));
  const neck=joint(mats[2],chest,at[2],q[Q.neckP]-pitch*.35*(1-low)+br-.05*go*Math.sin(c*(gait==='walk'?2:1)),q[Q.neckY]+o.bend*1.1,0);
  const head=joint(mats[3],neck,at[3],q[Q.headP]-pitch*.3*(1-low)+(a.nod??0),q[Q.headY]+o.bend*.6,q[Q.headR]);
  joint(mats[4],head,at[4],-q[Q.jaw],0,0);
  const ears=q[Q.ears],flap=r.b.ears==='drop'||r.b.ears==='puff'?go*.22*Math.sin(c*2+.5):0,tic=Math.sin((a.clock??0)*.7+(a.id??0))>.985?.35:0;
  const lay=cat?1.1:.75,fold=cat?.35:.1;joint(mats[5],head,at[5],ears*lay,-ears*.5+tic,-flap+ears*fold);joint(mats[6],head,at[6],ears*lay,ears*.5,flap-ears*fold);
  // The tail wags from its root; a cat's tip has a life of its own.
  o.wag+=dt*(9+9*(a.happy??0));const wag=(cat?.16*Math.sin((a.clock??0)*1.1+(a.id??0)):(.05+.75*(a.happy??0))*Math.sin(o.wag)),tuck=q[Q.tailP];
  joint(mats[7],hips,at[7],tuck,q[Q.tailY]+wag,0);joint(mats[8],mats[7],at[8],q[Q.curl]+tuck*.25+(cat?.25*Math.sin((a.clock??0)*1.7+(a.id??0)):0),q[Q.tailY]*.6+wag*(cat?2.2:.5),0);

  // ---- The feet.
  const cy=Math.cos(a.yaw),sy=Math.sin(a.yaw),y0=a.y??0,vx=-sy*v,vz=-cy*v,G=GAITS[gait],fresh=o.fresh||!o.feet||Math.hypot(a.x-o.last.x,a.z-o.last.z)>1.2+Math.abs(v)*dt*2;
  o.feet??=[0,1,2,3].map(()=>({x:0,z:0,y:0,t:-1,dur:0,fx:0,fz:0,tx:0,tz:0}));
  const rest=(i,o_)=>{const p=r.feet[i],x=p[0]*S,z=p[2]*S;o_[0]=a.x+x*cy+z*sy;o_[2]=a.z-x*sy+z*cy;return o_;};
  let busy=0;for(const e of o.feet)if(e.t>=0)busy++;
  for(let i=0;i<4;i++){
    const e=o.feet[i],h=rest(i,v0);if(fresh||hop>.03&&!go){e.x=h[0];e.z=h[2];e.y=0;e.t=-1;}
    if(e.t<0){
      let dur=0,ahead=0;
      if(go>.05){const ph=((o.cycle-G.off[i])%1+1)%1;if(ph>=G.duty){dur=Math.max(.05,(1-ph)/Math.max(.2,freq));ahead=G.duty/Math.max(.2,freq)*.5;}
        // One left too far behind comes along whatever its turn.
        else if(Math.hypot(e.x-h[0],e.z-h[2])>leg*.95){dur=.08;ahead=.04;}}
      else if(low<.5&&busy<2&&Math.hypot(e.x-h[0],e.z-h[2])>.1*S){dur=.16;ahead=0;busy++;}
      if(dur){e.t=0;e.dur=dur;e.ahead=ahead;e.fx=e.x;e.fz=e.z;e.lift=(go>.05?G.lift:.08)*S;}
    }
    if(e.t>=0){
      e.t+=dt;const u=clamp(e.t/e.dur),left=Math.max(0,e.dur-e.t)+e.ahead,tx=h[0]+vx*left,tz=h[2]+vz*left,k=ease(u);e.x=mix(e.fx,tx,k);e.z=mix(e.fz,tz,k);e.y=Math.sin(u*PI)*e.lift;if(u>=1){e.t=-1;e.y=0;}
    }
    const [j,parent,knee]=LEGS[i],P=mats[parent],Sh=at[j],K=at[j+1],W=at[j+2],p0=r.feet[i],o4=FEET+i*4,lifted=e.y/S;
    // Planted in the world, or held where the pose wants it.
    v1[0]=e.x;v1[1]=y0+e.y+hop*S;v1[2]=e.z;
    if(low>.01||q[o4+1]>.02){
      const k=Math.max(low,clamp(q[o4+1]*6)),d=[p0[0]+q[o4],q[o4+1],p0[2]+q[o4+2]];
      if(q[Q.body]>.5)apply(i>1?hips:chest,d,v2);else{const x=d[0]*S,z=d[2]*S;v2[0]=a.x+x*cy+z*sy;v2[1]=y0+d[1]*S+hop*S;v2[2]=a.z-x*sy+z*cy;if(i>1){const back_=Math.cos(pitch);v2[0]+=0*back_;}}
      if(v2[1]<y0+.004)v2[1]=y0+.004;for(let n=0;n<3;n++)v1[n]=mix(v1[n],v2[n],k);if(k>.9&&q[Q.body]<.5&&!go){e.x=v1[0];e.z=v1[2];}
    }
    if(hop>.05){// In the air the legs fold.
      const k=clamp(hop*4);v1[1]+=.16*S*k;}
    // Into the trunk's own rest frame (which is also scaled back to withers heights).
    unscale(P,v1,v2,inv);
    // How the foot stands: flat on the ground whatever the trunk does, bent back while it swings.
    const tilt=-(parent?pitch+q[Q.hipP]-rock*.6+flex:pitch)*(1-q[Q.body]),flat=q[o4+3],curl=i<2?-Math.min(1.1,lifted*5.5):Math.min(.55,lifted*2.4),A3=tilt+flat+(i<2?curl:curl)*(1-low);
    const wy=W[1]-p0[1],wz=W[2]-p0[2],ca=Math.cos(A3),sa=Math.sin(A3),ty=v2[1]+wy*ca-wz*sa,tz=v2[2]+wy*sa+wz*ca,dy=ty-Sh[1],dz=tz-Sh[2];
    const l1=Math.hypot(K[1]-Sh[1],K[2]-Sh[2]),l2=Math.hypot(W[1]-K[1],W[2]-K[2]),d=clamp(Math.hypot(dy,dz),Math.abs(l1-l2)+.015,l1+l2-.002),to=Math.atan2(dz,dy),bend=Math.acos(clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1));
    // Elbows point back, knees forward. Straight down is the angle of (-1, 0).
    const th1=to-bend*knee,ky=Math.cos(th1)*l1,kz=Math.sin(th1)*l1,uy=Math.cos(to)*d,uz=Math.sin(to)*d,th2=Math.atan2(uz-kz,uy-ky),r1=th1-Math.atan2(K[2]-Sh[2],K[1]-Sh[1]),r2=th2-Math.atan2(W[2]-K[2],W[1]-K[1]),out=clamp(Math.atan2(v2[0]-Sh[0]-(p0[0]-Sh[0]),Math.max(.15,-dy)),-1.1,1.1);
    joint(mats[j],P,Sh,turn(r1),0,out);joint(mats[j+1],mats[j],K,turn(r2-r1),0,0);joint(mats[j+2],mats[j+1],W,turn(A3-r2),0,0);
  }
  // Hand the bones over; they expect corners in metres.
  for(let i=0;i<BONES;i++){const m=mats[i],b=o.bones,k=i*12;for(let n=0;n<12;n++)b[k+n]=n%4===3?m[n]:m[n]*inv;}
  const e=at[B.neck],g=at[B.head];v0[0]=0;v0[1]=mix(e[1],g[1],.52)-.02;v0[2]=mix(e[2],g[2],.52)+.1;apply(neck,v0,o.collar);
  o.last??={};o.last.x=a.x;o.last.z=a.z;o.last.yaw=a.yaw;o.fresh=false;return o;
}
function unscale(m,p,o,inv){back(m,p,o);for(let i=0;i<3;i++)o[i]*=inv*inv;return o;}

// ---- Birds and cages, by far simpler.
const put=(o,i,x,y,z,yaw,pitch=0,roll=0,pivot=none,s=1)=>{const R=euler(pitch,yaw,roll,spare),b=o.bones,k=i*12;for(let n=0;n<3;n++){for(let j=0;j<3;j++)b[k+n*4+j]=R[n*4+j]*s;b[k+n*4+3]=[x,y,z][n]-s*(R[n*4]*pivot[0]+R[n*4+1]*pivot[1]+R[n*4+2]*pivot[2]);}};
const copy=new Float64Array(12),bone=(o,i)=>{for(let n=0;n<12;n++)copy[n]=o.bones[i*12+n];return copy;},child=(o,i,parent,p,x,y,z)=>{const m=joint(mats[0],bone(o,parent),p,x,y,z);for(let n=0;n<12;n++)o.bones[i*12+n]=m[n];};
const BIRDS={
  // a.birds: five {x,y,z,yaw,hop,peck,fly}, in the world.
  sparrows(o,a){for(let i=0;i<5;i++){const b=a.birds[i],k=i*4,beat=b.fly?Math.sin((a.clock+i*.37)*62)*1.15:0;put(o,k,b.x,b.y,b.z,b.yaw,b.fly?.25:-b.peck*.75,0);child(o,k+1,k,[0,.07,-.04],b.fly?-.2:-b.peck*.3,b.look??0,0);for(const e of [0,1])child(o,k+2+e,k,[e?.02:-.02,.062,0],0,b.fly?(e?-.9:.9):0,b.fly?(e?1:-1)*(.35+beat):0);}return o;},
  heron(o,a){
    // It hardly moves: a slow step, and the neck going out when somebody comes near.
    const s=a.size??1,c=a.clock*.9,k=a.still?0:1,up=a.alert??0,step=Math.sin(c)*.35*k;put(o,0,a.x,a.y+(a.hop??0),a.z,a.yaw,a.hop?.1:-.05+up*.25,Math.sin(a.clock*.8)*.02,none,s);
    child(o,B.neck,0,HERON.neck,.15+up*.3-(a.peck??0)*1.5,(a.gaze??0)*.4,0);child(o,B.head,B.neck,HERON.head,-.15-up*.1+(a.peck??0)*.5,(a.gaze??0)*.6,0);
    for(const [j,e] of [[B.armL,-1],[B.armR,1]]){const w=step*e;child(o,j,0,[e*HERON.hip[0],HERON.hip[1],HERON.hip[2]],w+.05-up*.25+(a.hop?-1.1:0),0,0);child(o,j+1,j,[e*HERON.knee[0],HERON.knee[1],HERON.knee[2]],Math.max(0,-w)*1.4*(e?1:1),0,0);}
    return o;
  },
  cage(o,a){
    const s=Math.sin(a.clock*1.1+a.id)*.035;put(o,0,a.x,a.y,a.z,a.yaw,s,Math.cos(a.clock*.9+a.id)*.025,[0,.62,0]);for(let i=3;i<12;i+=4)o.bones[i]+=i===7?.62:0;
    const h=a.hopAt??0,side=a.side??0;child(o,1,0,[0,.13,0],0,a.turn??0,0);const b=o.bones,m=bone(o,0),dx=side*.07,dy=Math.sin(h*PI)*.06;for(let n=0;n<3;n++)b[12+n*4+3]+=m[n*4]*dx+m[n*4+1]*dy;child(o,2,1,[0,.18,-.025],a.sing?.25:-.1+.1*Math.sin(a.clock*5),Math.sin(a.clock*1.3+a.id)*1.1,0);return o;
  },
  pram(o,a){put(o,0,a.x,a.y,a.z,a.yaw,0,0);return o;}
};
