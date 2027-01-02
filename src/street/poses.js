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
  const v=[...p],J=JOINT,left=joint===J.legL||joint===J.armL||joint===J.handL||joint===J.phoneL,arm=joint>=J.armL&&joint<=J.handR||joint===J.phoneL||joint===J.phoneR;if(joint===J.rigid)return v;let upper=joint===J.upper||joint===J.head||joint===J.wet?1:0;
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
// Children are narrower too; grown-ups all have the same shoulders.
export const girth=tall=>Math.min(1,tall*1.12);
// The whole person: size, lying back, leaning over, facing.
export function stand(v,q,x,y,z,yaw){
  const wide=girth(q[P.tall]);v=[v[0]*wide,v[1]*q[P.tall],v[2]*wide];const cr=Math.cos(q[P.roll]),sr=Math.sin(q[P.roll]);[v[0],v[1]]=[v[0]*cr-v[1]*sr,v[1]*cr+v[0]*sr];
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
  bool arm=j>=${JOINT.armL}&&j<=${JOINT.handR}||j==${JOINT.phoneL}||j==${JOINT.phoneR};float high=v.y,upper=(j==${JOINT.upper}||j==${JOINT.head}||j==${JOINT.wet}||arm)?1.:0.;bool left=j==${JOINT.legL}||j==${JOINT.armL}||j==${JOINT.handL}||j==${JOINT.phoneL};
  if(j==${JOINT.wet}&&free.w<.5||(j==${JOINT.phoneL}||j==${JOINT.phoneR})&&row(7).a<.5){v=vec3(0.,-9.,0.);return;}
  if(j==${JOINT.legL}||j==${JOINT.legR}){if(v.y<${f(KNEE)})fwd(v,n,-(left?legs.z:legs.w),${f(KNEE)});fwd(v,n,left?legs.x:legs.y,${f(HIP)});}
  else if(arm){vec4 k=left?L:R;float s=left?-1.:1.,X=${f(SHOULDER[0])}*s;if(j>=${JOINT.handL}||v.y<${f(ELBOW)}){fwd(v,n,k.y,${f(ELBOW)});about(v,n,k.w*s,X);}fwd(v,n,k.x,${f(SHOULDER[1])});tip(v,n,k.z*s,vec2(X,${f(SHOULDER[1])}));}
  else if(j==${JOINT.head}){fwd(v,n,-b.z,${f(NECK)});about(v,n,b.y,0.);}
  else if(j==${JOINT.loose})v+=free.xyz;
  else if(j==${JOINT.body})upper=smoothstep(.86,1.08,high);
  if(upper>0.){about(v,n,b.x*upper,0.);fwd(v,n,-a.w*upper,${f(WAIST)});}
  float wide=min(1.,b.w*1.12);v*=vec3(wide,b.w,wide);tip(v,n,a.z,vec2(0.));fwd(v,n,a.y,0.);about(v,n,at.w,0.);v+=at.xyz+vec3(0.,a.x,0.);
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
  cup(q){arm(q,'R',.2,1.5,.08,.2);},boombox(q){arm(q,'L',2.15,1.55,.42,.1);},flag(q){arm(q,'R',.15,1.05,.42);},rod(q){arm(q,'R',.05,.85,.12);},toolbox(q){CARRY.briefcase(q);},handbag(q){arm(q,'L',.18,1.5,.16,.3);},
  pockets(q){arm(q,'L',-.18,.75,.2,.55);arm(q,'R',-.18,.75,.2,.55);},folded(q){arm(q,'L',.42,1.55,.02,1.35);arm(q,'R',.5,1.5,.02,1.3);},umbrella(q){arm(q,'L',.45,1.5,.02,.18);},pram(q){arm(q,'L',.55,.5,.02,.05);arm(q,'R',.55,.5,.02,.05);},leash(q,t=0){arm(q,'L',.3,.35,.08);q[P.looseX]=-.42;q[P.looseY]=Math.abs(Math.sin(t*7))*.02;q[P.looseZ]=-.72;},clutch(q){arm(q,'L',.1,1.25,.12,.35);},cane(q){const k=P.swingR;q[k]=.16+q[k]*.3;q[k+1]=.12;q[k+2]=.1;},tray(q){arm(q,'R',.75,1.45,.25,0);},
  dumbbells(q){for(const k of [P.swingL,P.swingR]){q[k]*=.4;q[k+1]=.3;q[k+2]=.2;}},pompoms(q){for(const k of [P.swingL,P.swingR]){q[k+1]=.9;q[k+2]=.3;}},scrap(q){arm(q,'L',-.5,.1,.1);arm(q,'R',-.5,.1,.1);q[P.bend]=Math.max(q[P.bend],.2);},cooler(q){const k=P.swingL;q[k]*=.3;q[k+1]=.04;q[k+2]=.14;}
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
  // Seated: hips at the height of the seat (crowd.js), knees over its edge.
  sit(q,t){q[P.legL]=q[P.legR]=1.5;q[P.kneeL]=1.5;q[P.kneeR]=1.45;q[P.bend]=.04+wave(t,.9,.02);arm(q,'L',.55,.75,.05,.12);arm(q,'R',.55,.75,.05,.12);q[P.look]=wave(t,.5,.35);},
  sitchat(q,t){ACTS.sit(q,t);const a=wave(t,2.7);arm(q,'R',.7+.2*a,1.1,.15,.2);q[P.look]=.6+wave(t,.7,.2);q[P.nod]=.05+.06*a;},sitphone(q,t){ACTS.sit(q,t);arm(q,'R',.55,1.5,.04,.42);arm(q,'L',.6,1.35,.04,.5);q[P.nod]=.45;q[P.look]=0;},
  nap(q,t){ACTS.sit(q,t);q[P.legL]=q[P.legR]=1.35;q[P.kneeL]=q[P.kneeR]=1.1;q[P.bend]=-.2;q[P.nod]=.42+wave(t,.8,.05);q[P.look]=.3;arm(q,'L',.4,1.4,.02,1.2);arm(q,'R',.45,1.4,.02,1.2);},read(q,t){ACTS.sit(q,t);arm(q,'L',.62,1.35,.06,.35);arm(q,'R',.62+.2*Math.max(0,wave(t,.5)-.93)*14,1.35,.06,.35);q[P.nod]=.4;q[P.look]=wave(t,.8,.12);},
  chess(q,t){ACTS.sit(q,t);const k=ease((t%7-4)/.6)*(1-ease((t%7-5.4)/.6));q[P.bend]=.25;q[P.nod]=.35;q[P.look]=0;arm(q,'R',.5+.75*k,1.75-1.3*k,.06,.3-.2*k);arm(q,'L',.55,1.3,.05,.8);},feed(q,t){ACTS.sit(q,t);const c=t%2.6,k=ease(c/.35)*(1-ease((c-.5)/.5));arm(q,'R',.6+.6*k,1.1-.9*k,.12,.1);q[P.nod]=.25;},
  // On the swing: legs out going forward, tucked under going back. The play sets how far.
  swing(q){q[P.legL]=q[P.legR]=1.5;q[P.kneeL]=q[P.kneeR]=1.2;arm(q,'L',1.15,1.25,.1);arm(q,'R',1.15,1.25,.1);},slide(q){q[P.legL]=q[P.legR]=1.35;q[P.kneeL]=q[P.kneeR]=.12;arm(q,'L',2.6,.2,.5);arm(q,'R',2.6,.2,.5);q[P.bend]=-.18;},climb(q,t){const a=wave(t,9);q[P.legL]=.55+.55*a;q[P.kneeL]=.8+.5*a;q[P.legR]=.55-.55*a;q[P.kneeR]=.8-.5*a;arm(q,'L',1.7-.4*a,.5,.05);arm(q,'R',1.7+.4*a,.5,.05);q[P.bend]=.2;},
  shove(q,t){const c=t%2.72,k=ease(c/.3)*(1-ease((c-.35)/.6));arm(q,'L',1.15+.3*k,1.1-1*k,.05);arm(q,'R',1.15+.3*k,1.1-1*k,.05);q[P.bend]=.08+.16*k;q[P.legL]=.25*k;q[P.legR]=-.2*k;},clap(q,t){const k=.5+.5*wave(t,16);arm(q,'L',.95,1.25,.02,.35+.35*k);arm(q,'R',.95,1.25,.02,.35+.35*k);},cheer(q,t){const j=Math.abs(wave(t,7));q[P.lift]=.16*j;arm(q,'L',2.7,.25,.35+.15*j);arm(q,'R',2.7,.25,.35+.15*j);q[P.kneeL]=q[P.kneeR]=.3*(1-j);q[P.nod]=-.15;},
  // Aunties in rows: everybody does the same step at the same time.
  steps(q,t){const b=t*4.2,s=Math.sin(b),d=Math.floor(t/6)%4,up=Math.max(0,s),on=Math.max(0,-s);q[P.legL]=.55*up;q[P.kneeL]=.9*up;q[P.legR]=.55*on;q[P.kneeR]=.9*on;q[P.lift]=-.02;q[P.roll]=s*.05;if(d===0){arm(q,'L',1.5+.5*s,.3,.35);arm(q,'R',1.5-.5*s,.3,.35);}else if(d===1){arm(q,'L',.1,.2,1.5+.7*s);arm(q,'R',.1,.2,1.5+.7*s);}else if(d===2){arm(q,'R',2.6,.3,.5+.3*s);arm(q,'L',-.1,1.35,.62,1.05);q[P.bend]=.06;}else{arm(q,'L',.95,1.25,.05,.3+.4*Math.abs(s));arm(q,'R',.95,1.25,.05,.3+.4*Math.abs(s));q[P.twist]=s*.5;}},
  yoga(q,t){const d=Math.floor(t/9)%3,k=ease(t%9/2)*(1-ease((t%9-7.4)/1.4));if(d===0){q[P.legR]=.95*k;q[P.kneeR]=2.1*k;q[P.roll]=.03*k;arm(q,'L',2.75*k,.5*k,.25);arm(q,'R',2.75*k,.5*k,.25);}else if(d===1){q[P.legL]=.95*k;q[P.kneeL]=.95*k;q[P.legR]=-.75*k;q[P.lift]=-.2*k;arm(q,'L',1.5*k,.02,.05);arm(q,'R',-1.4*k,.02,.05);}else{q[P.bend]=1.5*k;q[P.nod]=.3*k;arm(q,'L',1.5*k,.05,.05);arm(q,'R',1.5*k,.05,.05);}},
  waist(q,t){q[P.twist]=wave(t,2.4,.9);arm(q,'L',1.15,.9,.2,.3);arm(q,'R',1.15,.9,.2,.3);q[P.look]=-wave(t,2.4,.4);},stride(q,t){const s=wave(t,4);q[P.legL]=.6*s;q[P.legR]=-.6*s;arm(q,'L',1.1-.35*s,.5,.05);arm(q,'R',1.1+.35*s,.5,.05);q[P.lift]=.1;},wheel(q,t){const a=t*3;arm(q,'L',1.25+.35*Math.sin(a),.75+.35*Math.cos(a),.12);arm(q,'R',1.25-.35*Math.sin(a),.75-.35*Math.cos(a),.12);q[P.twist]=wave(t,3,.15);},curl(q,t){const k=.5+.5*wave(t,3);arm(q,'L',.12,.25+2*k,.12);arm(q,'R',.12,2.25-2*k,.12);q[P.bend]=-.05;},
  // Feather kicking, ball games.
  hacky(q,t){const k=Math.max(0,wave(t,4.6)),j=Math.max(0,-wave(t,4.6));q[P.legR]=.85*k;q[P.kneeR]=1.25*k;q[P.legL]=.5*j;q[P.kneeL]=.8*j;arm(q,'L',.3,.6,.7);arm(q,'R',.3,.6,.7);q[P.nod]=.3;},swat(q,t,u){const k=ease(u*4)*(1-ease(u*2.4-1));arm(q,'R',2.5*k+.5*(1-k),1.2*(1-k)+.2,.25);arm(q,'L',1.1*k+.3,.6,.3);q[P.twist]=.4-.9*k;q[P.nod]=-.3*k;q[P.lift]=.12*Math.sin(clamp(u*1.6,0,1)*PI);},
  ready(q,t){q[P.kneeL]=q[P.kneeR]=.62;q[P.legL]=.5;q[P.legR]=.38;q[P.lift]=-.13;q[P.bend]=.42;arm(q,'L',.75,.35,.22,.1);arm(q,'R',.75,.35,.22,.1);q[P.nod]=-.35;q[P.look]=wave(t,.9,.12);},guard(q,t){ACTS.ready(q,t);arm(q,'L',1.1,.5,.75);arm(q,'R',1.3+wave(t,3,.3),.4,.75);},
  // Behind the plate: down on the heels, mitt out.
  crouch(q){q[P.legL]=q[P.legR]=1.9;q[P.kneeL]=q[P.kneeR]=2.25;q[P.lift]=-.42;q[P.bend]=.3;q[P.nod]=-.25;arm(q,'L',1.25,.55,.05,.1);arm(q,'R',.3,1.1,.1,1);},call(q,t){q[P.bend]=.62;q[P.kneeL]=q[P.kneeR]=.6;q[P.legL]=q[P.legR]=.5;q[P.lift]=-.1;arm(q,'L',.62,.3,.15);arm(q,'R',.62,.3,.15);q[P.nod]=-.45;},
  out(q,t,u){const k=ease(u*5);arm(q,'R',1.3*k,2.1*k,.35,.1);arm(q,'L',.1,.4,.1);q[P.bend]=.1*k;},safe(q,t,u){const k=ease(u*5);arm(q,'L',.15,.1,1.5*k);arm(q,'R',.15,.1,1.5*k);q[P.bend]=.12;},
  // The pitch: hands together, knee up, long stride, arm over the top. Released at .62.
  pitch(q,t,u){const up=ease(u/.3)*(1-ease((u-.36)/.2)),go=ease((u-.38)/.24),after=ease((u-.62)/.2);q[P.legL]=1.35*up+.55*go*(1-.5*after);q[P.kneeL]=1.6*up+.35*go;q[P.legR]=-.5*go;q[P.kneeR]=.2+.5*go;q[P.lift]=-.12*go;q[P.twist]=-.55*up-.5*go*(1-after)+.5*after;q[P.bend]=-.08*up+.55*after;const c=ease((u-.42)/.2);arm(q,'R',go<.05?.85:-1.1+3.9*c-1.9*after,go<.05?1.9:.9-.7*c,go<.05?.02:.55*(1-after),go<.05?.5:0);arm(q,'L',go<.05?.85:1.4-1.2*after,go<.05?1.9:.25+.9*after,.1,go<.05?.5:.1);q[P.nod]=-.05-.3*after;},
  hurl(q,t,u){const c=ease((u-.2)/.3);q[P.legL]=.45*c;q[P.legR]=-.35*c;q[P.kneeR]=.3;q[P.twist]=-.6+1.1*c;arm(q,'R',-.7+3.2*c-1.6*ease((u-.55)/.3),1.3-1.1*c,.5*(1-c)+.05);arm(q,'L',1.3-1*c,.4,.15);q[P.bend]=.3*c;},
  // At the plate. waiting: the bat circles over the shoulder; swinging: once round, u 0..1.
  bats(q,t){q[P.legL]=.24;q[P.legR]=-.24;q[P.kneeL]=.4;q[P.kneeR]=.42;q[P.lift]=-.08;q[P.bend]=.2;q[P.twist]=-.45;arm(q,'R',1.5+wave(t,5,.05),1.7+wave(t,5,.08),.35,.5);arm(q,'L',1.25,1.0,-.1,.75);q[P.look]=1.35;},
  hit(q,t,u){const k=ease(u/.34),f=ease((u-.34)/.36);q[P.legL]=.24+.2*k;q[P.legR]=-.24-.1*k;q[P.kneeL]=.4-.25*k;q[P.kneeR]=.42+.2*k;q[P.lift]=-.08;q[P.bend]=.2-.12*f;q[P.twist]=-.75+1.35*k+.75*f;arm(q,'R',1.5-.1*k+.5*f,1.7-1.55*k+1.2*f,.35-.25*k,.5-.4*k+.6*f);arm(q,'L',1.25+.1*k+.4*f,1-.8*k+.9*f,-.1+.1*k,.75-.45*k);q[P.look]=1.35-1.3*k-.4*f;},
  grab(q,t,u){const k=Math.sin(clamp(u,0,1)*PI);q[P.bend]=.95*k;q[P.kneeL]=.75*k;q[P.kneeR]=.75*k;q[P.legL]=.7*k;q[P.legR]=.45*k;q[P.lift]=-.17*k;arm(q,'L',1.1*k,.15,.1);arm(q,'R',1.0*k,.3,.1);},reach(q){arm(q,'L',2.75,.12,.12);arm(q,'R',1.9,.8,.15);q[P.nod]=-.4;q[P.lift]=.03;},
  dunk(q,t,u){const k=ease(u/.3),j=clamp((u-.25)/.5,0,1);q[P.kneeL]=q[P.kneeR]=.6*(1-k);q[P.legL]=q[P.legR]=.4*(1-k);q[P.lift]=-.1*(1-k)+.42*4*j*(1-j);arm(q,'R',1+1.75*k,1.5-1.25*k,.08);arm(q,'L',1+1.5*k,1.5-1*k,.1);q[P.nod]=-.35*k;},pass(q,t,u){const k=ease(u*3);arm(q,'L',1.2,1.6-1.5*k,.08);arm(q,'R',1.2,1.6-1.5*k,.08);q[P.bend]=.1+.1*k;q[P.legL]=.25*k;},
  kick(q,t,u){const k=ease(u*3.2);q[P.legR]=-.6*(1-k)*Math.min(1,u*8)+1.05*k*(1-ease(u*2-1));q[P.kneeR]=.9*(1-k);arm(q,'L',.7*k,.3,.4);arm(q,'R',-.4*k,.3,.4);q[P.bend]=.1;},paint(q,t){arm(q,'L',.45,1.45,.1,.4);const k=wave(t,1.7);arm(q,'R',1.05+.15*k,.75+wave(t,2.9,.15),.05,.2+wave(t,1.1,.15));q[P.look]=t%6<1.6?.5:0;q[P.nod]=t%6<1.6?-.1:.1;q[P.looseX]=0;q[P.looseY]=0;q[P.looseZ]=-.72;},
  eat(q,t){const k=Math.max(0,wave(t,1.9))**2;arm(q,'R',.35+.55*k,1.55+.6*k,.06,.3+.25*k);q[P.nod]=.1+.1*k+(k<.05?.03*wave(t,11):0);},
  beat(q,t){const a=Math.max(0,wave(t,9)),b=Math.max(0,-wave(t,9));arm(q,'L',.5+.5*a,1.35,.1,.25);arm(q,'R',.5+.5*b,1.35,.1,.25);q[P.kneeL]=.15+.2*a;q[P.kneeR]=.15+.2*b;q[P.nod]=.15*a;},beg(q){arm(q,'L',.8,1.7,.02,.55);arm(q,'R',.75,1.5,.02,.3);q[P.nod]=.2;},
  // The 8+9 (turf.js): down on the heels with the arms over the knees, asking somebody over with two
  // fingers, showing off, and their way of fighting. A god's chair on the shoulder.
  squat(q,t){ACTS.crouch(q);q[P.lift]=-.56;q[P.nod]=-.15+wave(t,.7,.06);q[P.bend]=.36;q[P.look]=wave(t,.5,.5);arm(q,'L',1.1,.35,.12,.1);arm(q,'R',1.15+.12*wave(t,1.3),.3+.25*Math.max(0,wave(t,1.3)),.12,.1);},
  callout(q,t){arm(q,'R',1.45,.25+.5*Math.max(0,wave(t,6)),.1);arm(q,'L',-.1,1.2,.5,.8);q[P.nod]=-.24;q[P.bend]=-.06;q[P.roll]=wave(t,1.6,.05);q[P.legL]=.2;q[P.legR]=-.16;q[P.twist]=-.2;},
  brag(q,t){arm(q,'R',2.5+wave(t,5,.15),.35,.25);arm(q,'L',.3,1.5,.6,.2);q[P.nod]=-.25;q[P.bend]=-.08;q[P.twist]=wave(t,2.5,.25);q[P.legL]=.16;q[P.legR]=-.16;},
  guardup(q,t){arm(q,'R',.75+wave(t,4,.08),1.5,.25,.15);arm(q,'L',1.05+wave(t,4,-.08),1.45,.15,.4);q[P.bend]=.2;q[P.twist]=-.25;q[P.legL]=.26;q[P.legR]=-.22;q[P.kneeL]=q[P.kneeR]=.34;q[P.lift]=-.06+.02*Math.abs(wave(t,4));q[P.nod]=-.1;},
  smash(q,t,u){const up=ease(u/.34),go=ease((u-.36)/.16),back=ease((u-.66)/.34);arm(q,'R',.75+1.75*up-1.95*go+.2*back,1.5-.1*up-1.25*go+1.35*back,.2,.1);arm(q,'L',1.05+.7*up-1.1*go+.4*back,1.3-.6*go+.7*back,.1,.45);q[P.bend]=.2-.24*up+.5*go-.26*back;q[P.twist]=-.25-.35*up+.9*go-.55*back;q[P.legL]=.26+.25*go*(1-back);q[P.legR]=-.25;q[P.kneeL]=.3+.2*go*(1-back);q[P.kneeR]=.25;q[P.lift]=-.06-.04*go*(1-back);},
  slash(q,t,u){const up=ease(u/.34),go=ease((u-.38)/.16),back=ease((u-.66)/.34);arm(q,'R',.75+.95*up-1.05*go+.1*back,1.5-.3*up-1*go+1.3*back,.25+.75*up-.95*go+.2*back,.15-.3*up+.8*go-.5*back);arm(q,'L',1.0-.5*go+.5*back,1.4,.25,.4);q[P.twist]=-.25-.6*up+1.45*go-.85*back;q[P.bend]=.18+.2*go-.18*back;q[P.legL]=.26+.2*go*(1-back);q[P.legR]=-.25;q[P.kneeL]=q[P.kneeR]=.3;q[P.lift]=-.06;},
  jab(q,t,u){const go=ease((u-.3)/.18)*(1-ease((u-.58)/.3));arm(q,'R',.95+.55*go,1.75-1.65*go,.12,.25-.2*go);arm(q,'L',1.05,1.75,.1,.45);q[P.twist]=-.35+.95*go;q[P.bend]=.18+.12*go;q[P.legL]=.26+.15*go;q[P.legR]=-.24;q[P.kneeL]=q[P.kneeR]=.3;q[P.lift]=-.05;},
  reel(q,t,u){const k=Math.sin(clamp(u*1.05,0,1)*PI);q[P.bend]=-.38*k;q[P.nod]=-.4*k;q[P.look]=.8*k;q[P.twist]=.55*k;q[P.legL]=-.1*k;q[P.legR]=-.4*k;q[P.kneeR]=.5*k;arm(q,'L',.9*k,.7,.6*k);arm(q,'R',.5*k,.9,.55*k);},
  // Walked to the police car with the hands behind.
  cuffed(q,t){const s=Math.sin(t*6.4)*.32;q[P.legL]=s;q[P.legR]=-s;q[P.kneeL]=Math.max(0,-s);q[P.kneeR]=Math.max(0,s);q[P.nod]=.3;q[P.bend]=.12;arm(q,'L',-.52,.72,.04,.95);arm(q,'R',-.52,.72,.04,.95);},
  banner(q,t){arm(q,'R',.7+wave(t,3.4,.3),1.15,.3+wave(t,1.7,.3));},
  shoulder(q,t){const b=Math.abs(wave(t,3.4));arm(q,'R',2.1,1.9,.3,.3);arm(q,'L',.25,1.3,.35,.5);q[P.kneeL]=.2+.2*b;q[P.kneeR]=.2+.2*(1-b);q[P.lift]=-.02-.03*b;q[P.bend]=.1;q[P.nod]=.05+.1*b;},
  // Gods, lions and who goes with them (icons.js). The long arms swing straight, one against the other.
  godwalk(q,t){const s=wave(t,3.3);arm(q,'L',.12+.95*s,.1,.1);arm(q,'R',.12-.95*s,.1,.1);q[P.twist]=-.3*s;q[P.roll]=wave(t,1.65,.06);q[P.look]=.14*s;q[P.nod]=.05*Math.abs(s);},
  godshow(q,t){const s=wave(t,4.4);arm(q,'L',.3+1.35*s,.1,.14);arm(q,'R',.3-1.35*s,.1,.14);q[P.twist]=-.45*s;q[P.roll]=wave(t,2.2,.09);q[P.nod]=.1+.14*s;q[P.lift]=.03*Math.abs(s);},
  lionhead(q,t){const s=wave(t,5.2),open=Math.max(0,wave(t,2.6));arm(q,'L',2.25,1.3,.1,.25);arm(q,'R',2.25,1.3,.1,.25);q[P.twist]=.38*wave(t,1.9);q[P.bend]=.12+.1*s;q[P.nod]=.04+.32*open;q[P.look]=0;q[P.lift]=-.03+.03*Math.abs(s);},
  lionrear(q,t){const s=wave(t,6);arm(q,'L',2.4,1.1,.1,.25);arm(q,'R',2.4,1.1,.1,.25);q[P.twist]=.5*wave(t,2.6);q[P.bend]=-.14+.08*s;q[P.nod]=.12+.4*Math.max(0,wave(t,3.4));q[P.legL]=.75;q[P.kneeL]=1.35;q[P.legR]=.5;q[P.kneeR]=1.2;},
  lionback(q,t){q[P.bend]=1.32+.05*wave(t,5.2);arm(q,'L',2.5,.1,.05);arm(q,'R',2.5,.1,.05);q[P.twist]=.1*wave(t,1.9);q[P.nod]=-.1;q[P.lift]=-.05;},
  lionlift(q,t){q[P.bend]=.72+.03*wave(t,6);arm(q,'L',2.1,.3,.08);arm(q,'R',2.1,.3,.08);q[P.kneeL]=q[P.kneeR]=.75;q[P.legL]=.62;q[P.legR]=.5;q[P.lift]=-.12;},
  pennon(q,t){arm(q,'R',.5,1.05,.02,.35);arm(q,'L',.95,.85,.02,.7);q[P.bend]=-.05;q[P.roll]=wave(t,1.6,.025);},
  tease(q,t){const s=wave(t,4.2);arm(q,'R',1.5+.25*s,.9+.3*s,.45);arm(q,'L',.9,1.2,.7,-.3);q[P.bend]=.2+.08*s;q[P.roll]=.1*wave(t,2.1);q[P.twist]=.5*wave(t,1.3);q[P.look]=.2*s;q[P.lift]=-.03;},
  pound(q,t){const a=Math.max(0,wave(t,10)),b=Math.max(0,-wave(t,10));arm(q,'L',.95+.85*a,.75,.12,.2);arm(q,'R',.95+.85*b,.75,.12,.2);q[P.bend]=.14;q[P.nod]=.12*a;},
  crash(q,t){const k=Math.abs(wave(t,5))**.6;arm(q,'L',1.0+.3*k,1.05,.05+.3*k,.55-.3*k);arm(q,'R',1.0+.3*k,1.05,.05+.3*k,.55-.3*k);q[P.nod]=.06*k;},
  // Students, sellers, kitchens. cram: words on a small card, now and then eyes up to see if it stuck.
  cram(q,t){arm(q,'R',.75,1.6,.06,.5);const up=t%4>2.9;q[P.nod]=up?-.18:.34;q[P.look]=up?.25:0;},
  yawn(q,t,u){const k=Math.sin(clamp(u,0,1)*PI);arm(q,'L',.95*k+.1,2.1*k+.1,.15,.6*k);q[P.nod]=-.3*k;q[P.bend]=-.08*k;},
  hop(q,t){const s=Math.abs(wave(t,6.5));q[P.lift]=.1*s;arm(q,'L',.2,.5,.35+.35*s);arm(q,'R',.2,.5,.35+.35*s);q[P.nod]=-.1;q[P.roll]=wave(t,3.25,.05);},
  // Somebody else's walk, made fun of.
  mimic(q,t){const s=wave(t,5);arm(q,'L',.3+.3*s,1.9,.9,.1);arm(q,'R',.3-.3*s,1.9,.9,.1);q[P.roll]=.1*s;q[P.bend]=.18;q[P.nod]=-.25;q[P.kneeL]=.3+.3*Math.max(0,s);q[P.kneeR]=.3+.3*Math.max(0,-s);q[P.look]=.3*s;},
  mark(q,t){CARRY.books(q);arm(q,'R',.55+wave(t,7,.05),1.5,.02,.85+wave(t,7,.06));q[P.nod]=.42;q[P.look]=-.15;if(t%3.4>2.6){q[P.look]=wave(t,7,.3);q[P.nod]=.15;}},
  tuck(q,t,u){const k=Math.sin(clamp(u*1.1,0,1)*PI);arm(q,'R',1.35*k,2.25*k+.1,.35*k+.07,.25*k);q[P.roll]=.04*k;q[P.look]=.35*k;q[P.nod]=-.04;},
  selfie(q,t){arm(q,'R',1.62,.28,.1,.2);q[P.bend]=-.06;q[P.roll]=.07*wave(t,1.1);q[P.look]=.16;q[P.nod]=-.12;arm(q,'L',1.15,2.15,.45,.2);q[P.kneeL]=.3;},
  // Hands that talk in time, the knees with them.
  rap(q,t){const b=t*5.6,s=Math.sin(b),c=Math.cos(b/2),d=Math.floor(t/2.2)%3;q[P.lift]=-.05-.035*s;q[P.kneeL]=q[P.kneeR]=.3+.12*s;q[P.legL]=.2;q[P.legR]=.12;q[P.nod]=.1+.14*s;q[P.twist]=.25*c;q[P.roll]=.06*c;if(d===0){arm(q,'R',1.05+.35*s,.9+.35*s,.25,.2);arm(q,'L',-.05,.55,.25);}else if(d===1){arm(q,'R',.85+.3*c,1.25,.15,.75);arm(q,'L',.85-.3*c,1.25,.15,.75);}else{arm(q,'R',1.35,.35+.45*Math.max(0,s),.75);arm(q,'L',.5,1.35,.5,-.3);}},
  // The folder goes out in front, the other hand runs down the page, and a smile.
  pitch(q,t){const k=ease(t%6/.6)*(1-ease((t%6-4.6)/.7));arm(q,'L',.25+.75*k,1.35-.75*k,.1,.8-.3*k);arm(q,'R',.45+.5*k,1.4-.4*k+wave(t,4,.12)*k,.06,.45+wave(t,2,.12)*k);q[P.bend]=.06+.14*k;q[P.nod]=.06+.08*Math.max(0,wave(t,3));q[P.look]=wave(t,.8,.2);},
  tally(q,t){arm(q,'L',.45,1.15+wave(t,2.3,.08),.16,.1);q[P.nod]=.34;q[P.look]=-.2+wave(t,1.3,.12);},
  // Three on a hose: legs wide, leaning into it; who holds on behind.
  hosing(q,t){q[P.legL]=.5;q[P.legR]=-.42;q[P.kneeL]=.42;q[P.kneeR]=.22;q[P.lift]=-.1;q[P.bend]=.16+wave(t,17,.01);q[P.twist]=-.25;arm(q,'R',.7+wave(t,19,.02),.95,.02,.05);arm(q,'L',1.05,.7,-.05,.6);q[P.nod]=-.28;q[P.look]=.2+wave(t,1.1,.06);},
  hosehold(q,t){q[P.legL]=.45;q[P.legR]=-.4;q[P.kneeL]=.4;q[P.kneeR]=.25;q[P.lift]=-.09;q[P.bend]=.3+wave(t,13,.012);arm(q,'R',.75,.65,.05,.1);arm(q,'L',.85,.6,.02,.5);q[P.nod]=-.2;},
  pay(q,t,u){const k=ease(u*4)*(1-ease(u*3.4-2.3));arm(q,'R',.3+1.15*k,1.2-.95*k,.06,.1);q[P.bend]=.12*k;q[P.nod]=-.12*k;},
  // The ambulance crew: down on one knee beside somebody, and lifting together.
  tend(q,t){q[P.legL]=1.5;q[P.kneeL]=1.5;q[P.legR]=.05;q[P.kneeR]=1.6;q[P.lift]=-.42;q[P.bend]=.5;q[P.nod]=.35;arm(q,'L',.95+wave(t,3.1,.12),.5,.05,.25);arm(q,'R',.9+wave(t,4.3,.18),.6,.05,.3);},heave(q,t,u){const k=1-ease(u*1.2);q[P.bend]=.25+.55*k;q[P.legL]=q[P.legR]=.6*k;q[P.kneeL]=q[P.kneeR]=.95*k;q[P.lift]=-.16*k;arm(q,'L',.75+.4*k,.45,.05,.05);arm(q,'R',.75+.4*k,.45,.05,.05);},
  // Moods.
  folded(q){CARRY.folded(q);},  phone(q,t){CARRY.phone(q);q[P.swingR+3]+=wave(t,8,.03);},film(q,t){arm(q,'R',1.12,.62,.02,.35);arm(q,'L',1.05,.8,.02,.45);q[P.look]=wave(t,.6,.1);},watch(q,t){arm(q,'L',.62,1.5,.12,1.05);q[P.nod]=.38;q[P.look]=.25;q[P.kneeR]=.05+.18*Math.max(0,wave(t,9));},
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
