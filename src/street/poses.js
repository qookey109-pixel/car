// How a figure is bent into shape: 24 numbers a person, the arithmetic that turns the corners
// (the same in the shader and, for tests, in plain numbers), and the poses themselves.
// Angles in radians: legs and arms swing forward, knees fold back, elbows fold forward, out
// lifts an arm sideways, turn brings the forearm across the body.
import {ELBOW,HIP,JOINT,KNEE,NECK,SHOULDER,WAIST} from './figures.js';

const NAMES=['lift','pitch','roll','bend','twist','look','nod','tall','legL','legR','kneeL','kneeR','swingL','elbowL','outL','turnL','swingR','elbowR','outR','turnR','looseX','looseY','looseZ','wet'];
export const P=Object.freeze(Object.fromEntries(NAMES.map((n,i)=>[n,i]))),SIZE=NAMES.length;
const PI=Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};

// ---- The arithmetic. x stays, y and z turn: forward (down goes to -z, -z goes up).
const fwd=(v,a,py=0,pz=0)=>{const c=Math.cos(a),s=Math.sin(a),y=v[1]-py,z=v[2]-pz;v[1]=py+y*c-z*s;v[2]=pz+z*c+y*s;},about=(v,a,px=0,pz=0)=>{const c=Math.cos(a),s=Math.sin(a),x=v[0]-px,z=v[2]-pz;v[0]=px+x*c+z*s;v[2]=pz+z*c-x*s;};
export function place(p,joint,q){
  const v=[...p],J=JOINT,left=joint===J.legL||joint===J.armL||joint===J.handL||joint===J.phoneL,arm=joint>=J.armL&&joint<=J.handR||joint>=J.phoneL;let upper=joint===J.upper||joint===J.head||joint===J.wet?1:0;
  if(joint===J.legL||joint===J.legR){if(v[1]<KNEE)fwd(v,-q[left?P.kneeL:P.kneeR],KNEE);fwd(v,q[left?P.legL:P.legR],HIP);}
  else if(arm){
    const k=left?P.swingL:P.swingR,side=left?-1:1,X=SHOULDER[0]*side;
    if(joint>=J.handL||v[1]<ELBOW){fwd(v,q[k+1],ELBOW);about(v,q[k+3]*side,X);}
    fwd(v,q[k],SHOULDER[1]);const c=Math.cos(q[k+2]*side),s=Math.sin(q[k+2]*side),x=v[0]-X,y=v[1]-SHOULDER[1];v[0]=X+x*c-y*s;v[1]=SHOULDER[1]+y*c+x*s;upper=1;
  }else if(joint===J.head){fwd(v,-q[P.nod],NECK);about(v,q[P.look]);}
  else if(joint===J.loose){v[0]+=q[P.looseX];v[1]+=q[P.looseY];v[2]+=q[P.looseZ];return v;}
  else if(joint===J.body)upper=ease((p[1]-.86)/.22);
  if(upper){about(v,q[P.twist]*upper);fwd(v,-q[P.bend]*upper,WAIST);}
  return v;
}
// The whole person: size, lying back, leaning over, facing.
export function stand(v,q,x,y,z,yaw){
  v=[v[0],v[1]*q[P.tall],v[2]];const cr=Math.cos(q[P.roll]),sr=Math.sin(q[P.roll]);[v[0],v[1]]=[v[0]*cr-v[1]*sr,v[1]*cr+v[0]*sr];
  const c=Math.cos(q[P.pitch]),s=Math.sin(q[P.pitch]);[v[1],v[2]]=[v[1]*c-v[2]*s,v[2]*c+v[1]*s];about(v,yaw);return [v[0]+x,v[1]+y+q[P.lift],v[2]+z];
}
const f=v=>Number(v).toFixed(3);
export const SHADER=`
uniform sampler2D uFolk;attribute vec2 person;
vec4 row(int i){return texelFetch(uFolk,ivec2(i,int(person.x+.5)),0);}
void fwd(inout vec3 v,inout vec3 n,float a,float py){float c=cos(a),s=sin(a),y=v.y-py,z=v.z;v.y=py+y*c-z*s;v.z=z*c+y*s;n.yz=vec2(n.y*c-n.z*s,n.z*c+n.y*s);}
void about(inout vec3 v,inout vec3 n,float a,float px){float c=cos(a),s=sin(a),x=v.x-px,z=v.z;v.x=px+x*c+z*s;v.z=z*c-x*s;n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);}
void tip(inout vec3 v,inout vec3 n,float a,vec2 at){float c=cos(a),s=sin(a);vec2 p=v.xy-at;v.xy=at+vec2(p.x*c-p.y*s,p.y*c+p.x*s);n.xy=vec2(n.x*c-n.y*s,n.y*c+n.x*s);}
void figure(inout vec3 v,inout vec3 n){
  vec4 at=row(0),a=row(1),b=row(2),legs=row(3),L=row(4),R=row(5),free=row(6);int j=int(person.y+.5);
  bool arm=j>=${JOINT.armL}&&j<=${JOINT.handR}||j>=${JOINT.phoneL};float high=v.y,upper=(j==${JOINT.upper}||j==${JOINT.head}||j==${JOINT.wet}||arm)?1.:0.;bool left=j==${JOINT.legL}||j==${JOINT.armL}||j==${JOINT.handL}||j==${JOINT.phoneL};
  if(j==${JOINT.wet}&&free.w<.5||j>=${JOINT.phoneL}&&row(7).a<.5){v=vec3(0.,-9.,0.);return;}
  if(j==${JOINT.legL}||j==${JOINT.legR}){if(v.y<${f(KNEE)})fwd(v,n,-(left?legs.z:legs.w),${f(KNEE)});fwd(v,n,left?legs.x:legs.y,${f(HIP)});}
  else if(arm){vec4 k=left?L:R;float s=left?-1.:1.,X=${f(SHOULDER[0])}*s;if(j>=${JOINT.handL}||v.y<${f(ELBOW)}){fwd(v,n,k.y,${f(ELBOW)});about(v,n,k.w*s,X);}fwd(v,n,k.x,${f(SHOULDER[1])});tip(v,n,k.z*s,vec2(X,${f(SHOULDER[1])}));}
  else if(j==${JOINT.head}){fwd(v,n,-b.z,${f(NECK)});about(v,n,b.y,0.);}
  else if(j==${JOINT.loose})v+=free.xyz;
  else if(j==${JOINT.body})upper=smoothstep(.86,1.08,high);
  if(upper>0.){about(v,n,b.x*upper,0.);fwd(v,n,-a.w*upper,${f(WAIST)});}
  v.y*=b.w;tip(v,n,a.z,vec2(0.));fwd(v,n,a.y,0.);about(v,n,at.w,0.);v+=at.xyz+vec3(0.,a.x,0.);
}`;

// ---- Poses. Each writes over a pose that already holds the walk or the stand.
const arm=(q,side,swing,elbow=.12,out=.07,turn=0)=>{const k=side==='L'?P.swingL:P.swingR;q[k]=swing;q[k+1]=elbow;q[k+2]=out;q[k+3]=turn;};
const wave=(t,s,k=1)=>Math.sin(t*s)*k;
// phase: where the step is, v: metres a second, m: how this person moves (makeMind in cast.js).
export function walk(q,phase,v,m){
  const fast=clamp((v-1.9)/1.4,0,1),A=clamp(.2+.17*v,.2,.62)*(m.step??1),s=Math.sin(phase),c=Math.cos(phase),fold=.55+.95*fast,go=clamp(v/.35,0,1);
  q[P.legL]=A*s*go;q[P.legR]=-A*s*go;q[P.kneeL]=(.07+fold*Math.max(0,c))*go;q[P.kneeR]=(.07+fold*Math.max(0,-c))*go;
  q[P.lift]=go*(-.012-A*A*.2*Math.abs(s)+fast*.05*Math.abs(c)+(m.bounce??0)*Math.abs(c));
  const e=.16+fast*1.25+(m.elbow??0),k=(m.swing??1)*(.9+fast*.4)*A*go,o=.07+(m.wide??0);
  arm(q,'L',-k*s+(m.elbow??0)*-.1,e,o,fast*.35);arm(q,'R',k*s+(m.elbow??0)*-.1,e,o,fast*.35);
  q[P.bend]=(m.stoop??0)+fast*.14+(m.lean??0)*go;q[P.twist]=-s*.09*go*(m.swagger??1);q[P.roll]=c*(.012+(m.sway??0))*go;q[P.nod]=(m.nod??0);q[P.look]=0;
}
export const strideRate=(v,m)=>{const A=clamp(.2+.17*v,.2,.62)*(m.step??1);return v*PI/(1.72*Math.sin(A)*(1+clamp((v-1.9)/1.4,0,1)*.45));};
// Standing about: weight from one leg to the other, breathing.
export function idle(q,t,m){
  const w=Math.sin(t*.37+m.off),b=Math.sin(t*1.7+m.off);q[P.legL]=q[P.legR]=0;q[P.kneeL]=.05+.1*Math.max(0,w);q[P.kneeR]=.05+.1*Math.max(0,-w);q[P.roll]=w*.022;q[P.lift]=-.004;q[P.bend]=(m.stoop??0)+b*.012;q[P.twist]=w*.05;q[P.nod]=m.nod??0;q[P.look]=0;
  arm(q,'L',.03+b*.01,.18+(m.elbow??0),.08+(m.wide??0));arm(q,'R',.03+b*.01,.18+(m.elbow??0),.08+(m.wide??0));
}
// What someone holds or how they carry their arms, whatever the legs do.
export const CARRY={
  briefcase(q){const k=P.swingR;q[k]*=.35;q[k+1]=.05;q[k+2]=.1;},bags(q){for(const k of [P.swingL,P.swingR]){q[k]*=.25;q[k+1]=.04;q[k+2]=.13;}},
  books(q){arm(q,'L',.12,1.45,.1,.95);},board(q){arm(q,'L',.25,1.35,.1,.8);},carton(q){arm(q,'L',.62,.95,.06,.05);arm(q,'R',.62,.95,.06,.05);q[P.bend]-=.09;},
  bat(q){arm(q,'R',.35,2.3,.16,.1);},behind(q){arm(q,'L',-.42,.62,.1,2.2);arm(q,'R',-.42,.62,.1,2.2);},trolley(q){arm(q,'R',-.62,.1,.24);},
  broom(q){arm(q,'R',.55,1.35,.06,.35);arm(q,'L',.95,.5,.02,.75);},guitar(q){arm(q,'L',.55,1.35,.42,-.5);arm(q,'R',.2,1.3,.28,1.05);},phone(q){arm(q,'R',.35,1.55,.06,.42);q[P.nod]=Math.max(q[P.nod],.42);},
  cup(q){arm(q,'R',.2,1.5,.08,.2);},flag(q){arm(q,'R',.15,1.05,.42);},rod(q){arm(q,'R',.05,.85,.12);},toolbox(q){CARRY.briefcase(q);},handbag(q){arm(q,'L',.18,1.5,.16,.3);},
  pockets(q){arm(q,'L',-.18,.75,.2,.55);arm(q,'R',-.18,.75,.2,.55);},folded(q){arm(q,'L',.42,1.55,.02,1.35);arm(q,'R',.5,1.5,.02,1.3);},umbrella(q){arm(q,'L',.45,1.5,.02,.18);},cooler(q){const k=P.swingL;q[k]*=.3;q[k+1]=.04;q[k+2]=.14;}
};
// Things people do for a while. t: seconds since it began, u: how far through, 0 to 1.
export const ACTS={
  // Kinds.
  bat(q,t){const c=t%4.6,load=ease(c/.9)*(1-ease((c-1.5)/.22)),hit=ease((c-1.5)/.3)*(1-ease((c-2.7)/.9));q[P.legL]=.22+hit*.1;q[P.legR]=-.22;q[P.kneeL]=.2;q[P.kneeR]=.3;q[P.lift]=-.05;q[P.bend]=.16;q[P.twist]=-.75*load+1.25*hit;arm(q,'R',.95+.25*hit,1.15-.75*hit,.15,.55);arm(q,'L',1.05,.75-.4*hit,-.12,.7);q[P.look]=.75*load-1*hit+.2;},
  dribble(q,t){const b=Math.abs(Math.cos(t*5.2)),c=t%9;q[P.legL]=.3;q[P.legR]=-.2;q[P.kneeL]=q[P.kneeR]=.45;q[P.lift]=-.09;q[P.bend]=.3;
    if(c<7.2){arm(q,'R',.55-.2*b,.75+.35*b,.2,0);arm(q,'L',.4,1.2,.35,.2);q[P.looseX]=.3;q[P.looseY]=.12+.66*b;q[P.looseZ]=-.42;q[P.look]=wave(t,.9,.5);}
    // Now and then a shot straight up, caught again.
    else{const k=c-7.2,up=ease(k/.45);q[P.legL]=q[P.legR]=0;q[P.kneeL]=q[P.kneeR]=.4*(1-up);q[P.lift]=k>.45&&k<.95?Math.sin((k-.45)/.5*PI)*.28:-.05*(1-up);q[P.bend]=.1;arm(q,'R',.8+1.7*up,1.4-1*up,.05,.3);arm(q,'L',.8+1.6*up,1.4-.8*up,.05,.3);const h=clamp((k-.45)/1.2,0,1);q[P.looseX]=.05;q[P.looseY]=k<.45?1.2+.8*up:2+4*h*(1-h)*1.3-h*.8;q[P.looseZ]=-.42;q[P.nod]=-.4*up;}},
  taichi(q,t){const a=Math.sin(t*.55),b=Math.cos(t*.55),c=Math.sin(t*.275);q[P.legL]=.35+.12*c;q[P.legR]=-.3-.1*c;q[P.kneeL]=.45+.15*a;q[P.kneeR]=.35-.15*a;q[P.lift]=-.12-.03*a;q[P.twist]=.55*c;q[P.look]=.3*c;arm(q,'L',1+.5*a,.55+.35*b,.35+.3*b,.35);arm(q,'R',1-.5*a,.55-.35*b,.35-.3*b,.35);},
  dance(q,t){const b=t*7.4,h=Math.sin(b/2),d=Math.floor(t/3.2)%4,s=Math.sin(b/4);q[P.lift]=-.07-.04*Math.cos(b);q[P.kneeL]=.4+.3*Math.max(0,h);q[P.kneeR]=.4+.3*Math.max(0,-h);q[P.legL]=.25+.3*Math.max(0,h);q[P.legR]=.25+.3*Math.max(0,-h);q[P.roll]=s*.09;q[P.nod]=.12+.12*Math.cos(b);
    if(d===0){arm(q,'L',.9+.7*h,1.4,.3,.5);arm(q,'R',.9-.7*h,1.4,.3,.5);}else if(d===1){arm(q,'L',.2,.3+.9*Math.max(0,h),1.45);arm(q,'R',.2,.3+.9*Math.max(0,-h),1.45);q[P.twist]=s*.4;}else if(d===2){arm(q,'L',2.3+.3*h,.9,.5);arm(q,'R',2.3-.3*h,.9,.5);}else{arm(q,'R',2.4+.3*h,.2,.4);arm(q,'L',.1,1.7,.55,.9);q[P.twist]=s*.6;}},
  strum(q,t){arm(q,'L',.55,1.35+wave(t,1.3,.12),.42,-.5);arm(q,'R',.2,1.28+wave(t,11,.12),.28,1.05);q[P.nod]=.12+wave(t,3.6,.08);q[P.roll]=wave(t,1.8,.045);q[P.kneeR]=.15+.12*Math.abs(wave(t,1.8));q[P.look]=wave(t,.4,.35);},
  sweep(q,t){const a=wave(t,2.6);q[P.bend]=.28;q[P.twist]=.1+.42*a;arm(q,'R',.55,1.35,.06,.35);arm(q,'L',.95,.5,.02,.75);q[P.nod]=.3;q[P.legL]=.14;q[P.legR]=-.12;},
  hawk(q,t){const c=t%6;if(c<3){arm(q,'R',1.75+wave(t,9,.28),.75+wave(t,9,.35),.12);q[P.look]=wave(t,1.1,.5);}else{arm(q,'L',.55,1.45,.1,.9);arm(q,'R',.6+wave(t,5,.2),1.3,.1,.75);q[P.nod]=.35;}q[P.bend]=.06;},
  stir(q,t){arm(q,'R',.75+wave(t,5.5,.12),1.05+Math.cos(t*5.5)*.12,.08,.35+wave(t,5.5,.25));arm(q,'L',.55,1.3,.12,.3);q[P.nod]=.35;q[P.bend]=.1;},
  direct(q,t){const c=t%7;arm(q,'L',.1,.4,.1);if(c<3.6){arm(q,'R',.35,.1,1.5);q[P.look]=wave(t,1.4,.7);arm(q,'L',1.45,.12,.05);}else{arm(q,'R',.6+wave(t,4,.45),1.1+wave(t,4,.4),.5);q[P.look]=-.4;}},
  photo(q,t){arm(q,'L',.85,1.95,.12,.42);arm(q,'R',.85,1.95,.12,.42);q[P.bend]=-.03+wave(t,.7,.05);q[P.look]=wave(t,.5,.25);q[P.kneeL]=.25;q[P.legL]=.16;},
  letter(q,t){arm(q,'L',.35,1.55,.05,.45);arm(q,'R',.45+wave(t,3,.15),1.5,.05,.6);q[P.nod]=t%3<2?.42:-.1;q[P.look]=t%3<2?0:.4;},
  fix(q,t){q[P.bend]=.55;q[P.kneeL]=.55;q[P.kneeR]=.5;q[P.legL]=.55;q[P.legR]=.2;q[P.lift]=-.13;arm(q,'R',.9+wave(t,7,.14),.7,.05,.3);arm(q,'L',.95,.55,.05,.2);q[P.nod]=.2;},
  sip(q,t){const k=ease((t%4)/.5)*(1-ease((t%4-1.8)/.5));arm(q,'R',.25+.5*k,1.5+.62*k,.08,.2+.3*k);q[P.nod]=.05*k;},
  salute(q){arm(q,'R',1.1,2.25,.75,.35);q[P.bend]=-.03;},patrol(q,t){CARRY.behind(q);q[P.look]=wave(t,.6,.8);},comb(q,t){arm(q,'R',1.6+wave(t,4,.2),1.7,.35,.5);arm(q,'L',1.2,1.9,.3,.6);q[P.look]=.2;},
  jog(q,t){const s=Math.sin(t*9);q[P.legL]=.55*Math.max(0,s);q[P.legR]=.55*Math.max(0,-s);q[P.kneeL]=1.1*Math.max(0,s);q[P.kneeR]=1.1*Math.max(0,-s);q[P.lift]=.025*Math.abs(Math.cos(t*9));arm(q,'L',-.5*s,1.5,.1,.3);arm(q,'R',.5*s,1.5,.1,.3);},
  stretch(q,t,u){const k=ease(u*4)*(1-ease(u*4-3));arm(q,'L',.2,.5,.07+2.5*k,0);arm(q,'R',.2,.5,.07+2.5*k,0);q[P.bend]=-.14*k;q[P.nod]=-.25*k;},
  // Moods.
  phone(q,t){CARRY.phone(q);q[P.swingR+3]+=wave(t,8,.03);},film(q,t){arm(q,'R',1.12,.62,.02,.35);arm(q,'L',1.05,.8,.02,.45);q[P.look]=wave(t,.6,.1);},watch(q,t){arm(q,'L',.62,1.5,.12,1.05);q[P.nod]=.38;q[P.look]=.25;q[P.kneeR]=.05+.18*Math.max(0,wave(t,9));},
  look(q,t){q[P.look]=wave(t,1.5,.9);q[P.twist]=wave(t,1.5,.2);},confused(q,t){q[P.look]=wave(t,3,.7);arm(q,'R',1.25,2.25,.35,.3);q[P.roll]=.03;},shrug(q,t,u){const k=ease(u*5)*(1-ease(u*5-4));arm(q,'L',.2+.2*k,1.4*k+.15,.1+.45*k,-.5*k);arm(q,'R',.2+.2*k,1.4*k+.15,.1+.45*k,-.5*k);q[P.look]=wave(t,4,.18);q[P.nod]=.08;},
  headshake(q,t){q[P.look]=wave(t,7,.35);arm(q,'L',-.05,1.35,.55,1);q[P.nod]=.12;},
  fist(q,t){arm(q,'R',2.05+wave(t,15,.28),1.15+wave(t,15,.3),.25);arm(q,'L',-.12,1.35,.62,1.05);q[P.bend]=.12;q[P.legL]=.2;q[P.legR]=-.14;q[P.nod]=-.05;},scold(q,t){arm(q,'R',1.5+wave(t,10,.1),.25+wave(t,10,.12),.02);arm(q,'L',-.12,1.35,.62,1.05);q[P.bend]=.14+wave(t,5,.05);q[P.legL]=.24;q[P.legR]=-.1;},stamp(q,t){const k=Math.max(0,wave(t,9));q[P.legR]=.6*k;q[P.kneeR]=.9*k;arm(q,'L',.1,.5,.25);arm(q,'R',.1,.5,.25);q[P.bend]=.12;},
  arms(q,t){arm(q,'L',.45+wave(t,6,.15),1.25,.35,-.55);arm(q,'R',.45+wave(t,6,.15),1.25,.35,-.55);q[P.bend]=.08;q[P.look]=wave(t,3,.2);},
  hello(q,t){arm(q,'R',.25,.55+wave(t,10,.35),2.35);q[P.look]=.1;q[P.nod]=-.05;},nodding(q,t){q[P.nod]=.1+.16*Math.abs(wave(t,5));},bow(q,t,u){const k=Math.sin(clamp(u*1.15,0,1)*PI);q[P.bend]=.62*k;q[P.nod]=.3*k;arm(q,'L',.1,.15,.03);arm(q,'R',.1,.15,.03);},thanks(q,t,u){const k=Math.sin(clamp(u*1.1,0,1)*PI);q[P.bend]=.35*k;q[P.nod]=.2*k;arm(q,'R',1.05*k+.1,1.9*k,.12);},
  startle(q,t,u){const k=1-ease(u*1.6-.6);arm(q,'L',1.5*k,1.5*k,.6*k,.2);arm(q,'R',1.5*k,1.5*k,.6*k,.2);q[P.kneeL]=q[P.kneeR]=.45*k;q[P.legL]=q[P.legR]=.28*k;q[P.lift]=-.05*k+(u<.4?Math.sin(u/.4*PI)*.16:0);q[P.bend]=-.1*k;},
  cower(q,t){arm(q,'L',1.6,2.2,.3,.5);arm(q,'R',1.6,2.2,.3,.5);q[P.bend]=.5;q[P.nod]=.4;q[P.kneeL]=q[P.kneeR]=.85;q[P.legL]=q[P.legR]=.6;q[P.lift]=-.17+wave(t,30,.004);},
  pant(q,t){q[P.bend]=.72+wave(t,6,.05);arm(q,'L',.62,.3,.12);arm(q,'R',.62,.3,.12);q[P.kneeL]=q[P.kneeR]=.35;q[P.legL]=q[P.legR]=.25;q[P.lift]=-.03;q[P.nod]=-.2;},chest(q,t){arm(q,'R',.55+wave(t,5,.05),1.95,.08,.95);q[P.bend]=.1+wave(t,4,.03);q[P.nod]=.1;},
  dust(q,t){const s=wave(t,8);q[P.bend]=.3;q[P.nod]=.25;arm(q,'L',.45+.25*s,.45,.05,.25);arm(q,'R',.45-.25*s,.45,.05,.25);},back(q,t){arm(q,'R',-.55,1.2,.3,1.6);q[P.bend]=.22+wave(t,3,.04);arm(q,'L',.2,.4,.15);q[P.look]=wave(t,2,.3);},
  gasp(q,t){arm(q,'L',.95,2.1,.12,.6);arm(q,'R',.95,2.1,.12,.6);q[P.bend]=-.05;},point(q,t){arm(q,'R',1.42+wave(t,4,.05),.08,.05);q[P.look]=wave(t,2,.12);},peek(q,t){q[P.bend]=.2;q[P.roll]=wave(t,1.2,.09);q[P.nod]=-.12;CARRY.behind(q);},
  tell(q,t){const a=wave(t,3.1),b=wave(t,4.3);arm(q,'R',.55+.25*a,1.2+.3*b,.15+.12*b,.15);arm(q,'L',.3+.15*b,1.1+.25*a,.12,.2);q[P.nod]=.06*b;q[P.look]=.12*a;},listen(q,t){q[P.nod]=.04+.1*Math.max(0,wave(t,2.2));q[P.roll]=.03;},laugh(q,t){q[P.bend]=.12+wave(t,13,.045);q[P.nod]=-.15+wave(t,13,.06);arm(q,'R',.35,1.9,.1,.9);arm(q,'L',.15,1.2,.1,.9);},
  cover(q){arm(q,'R',2.05,1.35,.3,.75);arm(q,'L',2.05,1.35,.3,.75);q[P.bend]+=.16;q[P.nod]=.25;},skyward(q,t){q[P.nod]=-.45;arm(q,'R',1.2,1.15,.3,-.2);q[P.look]=wave(t,1,.25);},twirl(q,t){arm(q,'R',.3,.3,1.2);arm(q,'L',.3,.3,1.2);q[P.nod]=-.3;}
};
// Falling and getting up: knock.js gives [lean back, height, legs, knees, arms].
export function fallen(q,[pitch,,legs,knees,arms]){q[P.pitch]=pitch;q[P.legL]=-legs-.1;q[P.legR]=-legs+.1;q[P.kneeL]=Math.max(0,knees+.06);q[P.kneeR]=Math.max(0,knees-.06);arm(q,'L',-arms+.1,.35,.25);arm(q,'R',-arms-.1,.35,.25);q[P.bend]=q[P.twist]=q[P.roll]=q[P.look]=q[P.lift]=0;q[P.nod]=.1;}
