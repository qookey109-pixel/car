// What can be driven in the open city besides the white coupé: a geared street bike
// (檔車), an ordinary scooter (一般摩托車), the Hoohoo delivery van and a skateboard that
// does tricks (tricks.js, drawn by skater.js). All of them are our own
// designs, with no maker's shape, badge or livery. The planar drive model and the
// suspension stay the shared ones; a ride brings its own numbers, box and looks.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {fillPolygon} from './layout.js';
import {buildSkater} from './skater.js';

export const RIDES=Object.freeze({
  car:{name:'白色跑車',note:'什麼都會一點，甩尾最順',half:[.93,.34,1.9],mass:1200,track:null,back:8,up:4,drive:{}},
  moto:{name:'檔車',note:'起步最猛，過彎壓得低，可以自己打檔',half:[.36,.34,1.02],mass:260,track:.34,back:5.4,up:2.75,lean:.82,
    drive:{acceleration:20,accelFade:.6,maxSpeed:46,brake:22,steerSpeed:2.55,steerRise:.2,steerReturn:.13,highSpeedSteer:.3,lateralFriction:.8,driftSteer:1.2,reverseMax:2.5}},
  scooter:{name:'一般摩托車',note:'輕巧好鑽，巷子裡最靈活',half:[.36,.34,.92],mass:190,track:.34,back:5,up:2.7,lean:.66,
    drive:{acceleration:11.5,accelFade:.6,maxSpeed:27,brake:17,steerSpeed:3,steerRise:.15,steerReturn:.1,highSpeedSteer:.52,lateralFriction:.78,driftSteer:1.15,reverseMax:2}},
  van:{name:'Hoohoo 小貨車',note:'又高又重，轉彎慢慢來',half:[.86,.5,2.1],mass:2400,track:.72,back:9,up:4.9,lean:-.085,
    drive:{acceleration:9,accelFade:.5,maxSpeed:31,brake:14,steerSpeed:1.8,steerRise:.28,steerReturn:.15,highSpeedSteer:.42,driftFriction:.93,driftSteer:1.12,reverseMax:8}},
  skate:{name:'滑板',note:'會跳、會轉板、會滑欄杆，連著做分數往上加',half:[.36,.34,.62],mass:75,track:.34,back:4.5,up:2.35,lean:.4,
    drive:{acceleration:8.5,accelFade:.55,maxSpeed:16,brake:12,drag:.998,steerSpeed:2.9,steerRise:.14,steerReturn:.1,highSpeedSteer:.55,lateralFriction:.82,driftFriction:.955,driftSteer:1.3,reverseMax:1.5,boostCap:1.4,boostAccel:2.6}}
});
// How long a two-wheeler lies on its side after a hard crash, and how far over it is.
export const SPILL=1.6;
export const spillAt=t=>{if(t<=0||t>=SPILL)return 0;const k=t<.24?t/.24:t>SPILL-.5?(SPILL-t)/.5:1;return k*k*(3-2*k);};
export const rideOf=id=>RIDES[id]?id:'car';
// Best times are kept per ride; the coupé keeps the plain route name.
export const recordId=(route,ride)=>ride==='car'?route:`${route}@${ride}`;

const V=(x,y,z)=>new THREE.Vector3(x,y,z),UP=V(0,1,0);
// Collects coloured shapes and turns them into one mesh.
class Kit{
  constructor(){this.list=[];}
  add(g,hex,at=null,turn=null,scale=null){
    g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');
    if(scale)g.scale(...scale);if(turn)g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)));if(at)g.translate(...at);
    if(scale)g.computeVertexNormals();
    const c=new THREE.Color(hex),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);
    g.setAttribute('color',new THREE.BufferAttribute(a,3));this.list.push(g);return this;
  }
  box(w,h,d,hex,at,turn){return this.add(new THREE.BoxGeometry(w,h,d),hex,at,turn);}
  ball(r,hex,at,scale=[1,1,1],n=14){const g=new THREE.SphereGeometry(r,n,Math.ceil(n*.7));g.scale(...scale);g.computeVertexNormals();return this.add(g,hex,at);}
  // A tapered tube from a to b.
  limb(a,b,r0,r1,hex,n=10){
    const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r1,r0,d.length(),n,1);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP,d.clone().normalize()));const m=a.clone().add(b).multiplyScalar(.5);g.translate(m.x,m.y,m.z);return this.add(g,hex);
  }
  // A side outline pulled across the width, edges rounded.
  slab(points,half,hex,round=.03,at=null){
    let area=0;points.forEach(([z,y],i)=>{const q=points[(i+1)%points.length];area+=z*q[1]-q[0]*y;});
    const line=(area>0?points:[...points].reverse()),n=line.length,v=[],push=(...p)=>p.forEach(q=>v.push(...q));
    // Each corner moves out along the mitre of its two edges.
    const out=line.map((p,i)=>{
      const a=line[(i+n-1)%n],b=line[(i+1)%n],e=(p,q)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1])||1;return [(q[1]-p[1])/l,-(q[0]-p[0])/l];},u=e(a,p),w=e(p,b),k=Math.max(.35,1+u[0]*w[0]+u[1]*w[1]);
      return [(u[0]+w[0])/k,(u[1]+w[1])/k];
    });
    const rings=[[0,-half],[.7,-half+round*.3],[1,-half+round],[1,half-round],[.7,half-round*.3],[0,half]].map(([k,x])=>line.map(([z,y],i)=>[x,y+out[i][1]*round*k,z+out[i][0]*round*k]));
    for(let r=0;r<5;r++)for(let i=0;i<n;i++){const j=(i+1)%n,a=rings[r][i],b=rings[r][j],c=rings[r+1][j],d=rings[r+1][i];push(a,c,b,a,d,c);}
    for(const t of fillPolygon(line.map(([z,y])=>({x:z,z:y})))){
      const [a,b,c]=t,left=(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)>0,[p,q,o]=left?t:[a,c,b];
      push(...[p,o,q].map(k=>[half,k.z,k.x]),...[p,q,o].map(k=>[-half,k.z,k.x]));
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();return this.add(g,hex,at);
  }
  mesh(material){const m=new THREE.Mesh(mergeGeometries(this.list),material);m.castShadow=false;return m;}
}
const wheel=(r,w,rim,spokes=5)=>{
  const k=new Kit(),t=w/2;k.add(new THREE.TorusGeometry(r-t,t,8,26),0x17191b,null,[0,Math.PI/2,0]);
  k.add(new THREE.TorusGeometry(r-w*.98,w*.16,6,22),rim,null,[0,Math.PI/2,0],[1,1,1]);
  for(let i=0;i<spokes;i++){const a=i/spokes*Math.PI*2;k.box(w*.34,(r-w)*1.02,r*.14,rim,[0,Math.cos(a)*(r-w)/2,Math.sin(a)*(r-w)/2],[a,0,0]);}
  k.add(new THREE.CylinderGeometry(r*.2,r*.2,w*1.05,12),0x5c6266,null,[0,0,Math.PI/2]);
  k.add(new THREE.CylinderGeometry(r*.5,r*.5,.012,20),0x9aa1a5,[w*.55,0,0],[0,0,Math.PI/2]);
  return k;
};
// Someone in the saddle: jacket, jeans and a helmet. hip, hand, knee and foot are given
// for the right side and mirrored.
function rider({hip,chest,head,hand,elbow,knee,foot,jacket,trousers,helmet,full}){
  const k=new Kit(),m=(p,s)=>V(p[0]*s,p[1],p[2]),H=V(...hip),C=V(...chest);
  k.limb(H,C,.155,.19,jacket,12);k.ball(.17,trousers,hip,[1.05,.8,1.1]);k.ball(.2,jacket,chest,[1.12,.72,.84]);
  k.limb(C.clone().add(V(0,.1,-.01)),V(...head).add(V(0,-.09,.01)),.06,.055,0xd9a47f);
  for(const s of [-1,1]){
    const shoulder=C.clone().add(V(.19*s,.06,0)),E=m(elbow,s),A=m(hand,s),K=m(knee,s),F=m(foot,s),L=H.clone().add(V(.1*s,-.02,-.02));
    k.limb(shoulder,E,.066,.052,jacket);k.ball(.056,jacket,E.toArray());k.limb(E,A,.05,.04,jacket);k.ball(.05,0x22252a,A.toArray(),[1,.9,1.2]);
    k.limb(L,K,.092,.068,trousers);k.ball(.07,trousers,K.toArray());k.limb(K,F,.06,.046,trousers);
    k.box(.09,.08,.25,0x1f2226,[F.x,F.y-.03,F.z-.05]);
  }
  k.ball(.148,helmet,head,[.96,1.04,1.1],24);
  if(full){k.ball(.1,helmet,[head[0],head[1]-.072,head[2]-.082],[1.08,.74,.95],18);k.ball(.15,0x14191f,[head[0],head[1]+.012,head[2]-.02],[.985,.56,1.03],24);}
  else{k.ball(.105,0xd9a47f,[head[0],head[1]-.045,head[2]-.05],[.95,1.05,.95]);k.ball(.15,0x2b3640,[head[0],head[1]+.03,head[2]-.02],[.985,.36,1.03],24);}
  return k;
}
// The same rider dressed for rain, helmet and gloves as before. suit: jacket and over-trousers
// in two colours; otherwise the long one-piece coat that hangs over the knees and the seat.
function raincoat(who,{coat,trim,suit}){
  const k=rider({...who,jacket:coat,trousers:suit?trim:who.trousers}),H=V(...who.hip),C=V(...who.chest),N=V(...who.head),m=(p,s)=>V(p[0]*s,p[1],p[2]),SHINE=0xe6ecee;
  const spine=C.clone().sub(H),on=t=>H.clone().addScaledVector(spine,t);
  k.limb(on(-.12),on(1.05),.225,.215,coat,16);k.ball(.232,coat,[C.x,C.y+.02,C.z],[1.12,.72,.9],16);
  k.limb(on(.5),on(.62),.2265,.2255,SHINE,16);k.limb(on(.36),on(.42),.2275,.227,trim,16);
  // The hood lies folded behind the helmet.
  k.limb(C.clone().add(V(0,.13,.01)),N.clone().add(V(0,-.1,.03)),.125,.1,coat,12);k.ball(.12,coat,[0,C.y+.17,C.z+.13],[1.15,.62,.85]);
  for(const s of [-1,1]){
    const S=C.clone().add(V(.2*s,.07,0)),E=m(who.elbow,s),A=m(who.hand,s),K=m(who.knee,s),F=m(who.foot,s),L=H.clone().add(V(.1*s,.01,-.02)),wrist=E.clone().lerp(A,.86);
    k.limb(S,E,.095,.08,coat);k.ball(.082,coat,E.toArray());k.limb(E,wrist,.078,.07,coat);k.limb(E.clone().lerp(A,.5),E.clone().lerp(A,.62),.0785,.0775,SHINE);
    if(suit){k.limb(L,K,.115,.09,trim);k.ball(.092,trim,K.toArray());k.limb(K,F,.085,.078,trim);k.limb(K.clone().lerp(F,.55),K.clone().lerp(F,.68),.0835,.0825,SHINE);}
    else{const drop=K.clone().add(V(.02*s,-.25,.03));k.limb(L,K,.14,.135,coat,12);k.ball(.136,coat,K.toArray(),[1,.8,1]);k.limb(K.clone().add(V(0,.03,0)),drop,.135,.155,coat,12);k.limb(drop.clone().add(V(0,.045,0)),drop.clone().add(V(0,-.005,0)),.16,.166,trim,12);}
  }
  if(!suit){
    const lap=H.clone().lerp(V(0,who.knee[1],who.knee[2]),.55);k.ball(.2,coat,[0,lap.y+.03,lap.z],[1.05,.5,1.35]);
    const [,y,z]=who.hip;k.slab([[z-.06,y+.1],[z+.2,y+.06],[z+.36,y-.24],[z+.3,y-.27],[z+.1,y-.06],[z-.06,y-.04]],.21,coat,.03);k.box(.4,.03,.05,trim,[0,y-.25,z+.335],[.5,0,0]);
  }
  return k;
}
const RED=0xd8202a;
function moto(){
  const PAINT=0x1f5fae,DARK=0x23272b,METAL=0x8d959a,k=new Kit(),f=new Kit(),lamps=[];
  // Frame, engine and exhaust.
  k.limb(V(0,.9,-.4),V(0,.42,-.18),.035,.035,DARK).limb(V(0,.84,-.34),V(0,.74,.34),.035,.03,DARK);
  for(const s of [-1,1]){k.limb(V(.08*s,.7,.12),V(.09*s,.36,.16),.028,.028,DARK).limb(V(.09*s,.36,.16),V(.09*s,.31,.68),.034,.026,DARK).limb(V(.1*s,.74,.42),V(.1*s,.42,.52),.03,.026,METAL);k.box(.14,.03,.05,DARK,[.2*s,.33,.16]);}
  k.box(.27,.24,.36,0x3a3f44,[0,.42,-.03]);k.box(.23,.2,.2,0x6b7277,[0,.6,-.1],[-.25,0,0]);for(let i=0;i<4;i++)k.box(.27,.014,.23,0x4b5156,[0,.54+i*.045,-.09-i*.011],[-.25,0,0]);
  k.add(new THREE.CylinderGeometry(.1,.1,.32,16),0x565d62,[0,.4,.02],[0,0,Math.PI/2]);
  k.limb(V(.07,.6,-.22),V(.1,.32,-.2),.024,.024,METAL).limb(V(.1,.32,-.2),V(.14,.28,.2),.024,.026,METAL).limb(V(.14,.28,.2),V(.2,.4,.64),.042,.052,METAL).limb(V(.2,.4,.64),V(.205,.415,.7),.046,.03,DARK);
  // Tank, seat and tail.
  k.ball(.2,PAINT,[0,.84,-.14],[.84,.72,1.45],20);k.box(.1,.012,.4,0xf1ede2,[0,.985,-.14]);k.slab([[-.42,.76],[-.3,.9],[.02,.86],[.1,.72],[-.2,.66]],.15,PAINT,.04);
  k.slab([[.08,.78],[.14,.85],[.42,.84],[.7,.92],[.74,.88],[.44,.75],[.12,.73]],.125,DARK,.04);k.slab([[.36,.72],[.44,.8],[.82,.94],[.84,.88],[.5,.7]],.1,PAINT,.03);
  k.box(.12,.02,.3,DARK,[0,.68,.88],[.55,0,0]);k.box(.24,.14,.012,0xf3f3ee,[0,.58,1],[-.25,0,0]);
  // The turning end: forks, bars, lamp and guard, drawn about the steering head.
  for(const s of [-1,1]){f.limb(V(.09*s,.98,-.36),V(.09*s,.3,-.68),.026,.03,METAL).limb(V(.03*s,1.03,-.35),V(.3*s,1.08,-.32),.014,.014,DARK).limb(V(.26*s,1.075,-.32),V(.4*s,1.06,-.27),.02,.02,0x16181a);
    f.limb(V(.25*s,1.09,-.34),V(.34*s,1.25,-.36),.008,.008,DARK);f.ball(.06,DARK,[.36*s,1.27,-.35],[1.15,.7,.3]);f.ball(.032,0xf0932b,[.17*s,.93,-.5],[1.3,.8,1]);}
  f.box(.22,.03,.1,DARK,[0,.99,-.37]);f.ball(.105,DARK,[0,.95,-.47],[1,1,.95],16);f.add(new THREE.CylinderGeometry(.09,.09,.02,20),0xfff3cf,[0,.95,-.572],[Math.PI/2,0,0]);
  f.add(new THREE.CylinderGeometry(.05,.05,.05,16),0x1b1e21,[0,1.06,-.42],[.9,0,0]);f.add(new THREE.TorusGeometry(.325,.05,6,16,1.7),PAINT,[0,.3,-.68],[.5,Math.PI/2,0]);
  const who={hip:[0,.93,.26],chest:[0,1.27,-.06],head:[0,1.56,-.18],hand:[.34,1.08,-.29],elbow:[.36,1.08,.02],knee:[.22,.78,-.14],foot:[.2,.37,.18],jacket:0x2b2f36,trousers:0x34435c,helmet:0xf1efe8,full:true};
  return {body:k,fork:f,head:V(0,.98,-.36),front:{r:.3,w:.11,at:[0,.3,-.68]},rear:{r:.3,w:.15,at:[0,.3,.68]},rim:0xc9a24a,tail:[.13,.05,.03,0,.9,.85],
    rider:rider(who),coat:raincoat(who,{coat:0x1d6fb8,trim:0x1b2738,suit:true})};
}
function scooter(){
  const PAINT=0xd9583a,DARK=0x25292d,CREAM=0xeee6d4,k=new Kit(),f=new Kit();
  k.slab([[-.02,.5],[.06,.74],[.74,.78],[.86,.62],[.72,.42],[.3,.36],[.02,.36]],.17,PAINT,.05);k.slab([[.02,.75],[.08,.82],[.36,.82],[.5,.86],[.78,.85],[.78,.78],[.04,.73]],.15,DARK,.04);
  k.slab([[-.5,.28],[-.48,.34],[.1,.36],[.1,.26],[-.4,.24]],.17,DARK,.03);k.slab([[-.62,.34],[-.5,.92],[-.42,.94],[-.42,.36],[-.5,.28]],.2,PAINT,.05);k.slab([[-.44,.4],[-.4,.88],[-.36,.84],[-.38,.4]],.15,CREAM,.02);
  k.box(.3,.04,.2,DARK,[0,.86,.9]);for(const s of [-1,1])k.limb(V(.12*s,.8,.76),V(.14*s,.87,.98),.012,.012,DARK);
  k.limb(V(.17,.3,.3),V(.19,.34,.86),.05,.06,0x8d959a);k.box(.13,.16,.42,0x3a3f44,[-.13,.3,.5]);k.box(.22,.13,.012,0xf3f3ee,[0,.54,.93],[-.2,0,0]);k.box(.14,.26,.02,DARK,[0,.46,.88],[-.2,0,0]);
  for(const s of [-1,1])k.ball(.03,0xf0932b,[.13*s,.66,.87],[1.3,.8,.8]);
  for(const s of [-1,1]){f.limb(V(.07*s,.62,-.56),V(.08*s,.25,-.66),.024,.026,0x8d959a);f.limb(V(.08*s,1,-.46),V(.24*s,1.04,-.42),.026,.018,PAINT);f.limb(V(.22*s,1.035,-.42),V(.36*s,1.03,-.36),.019,.019,0x16181a);
    f.limb(V(.2*s,1.05,-.44),V(.27*s,1.24,-.46),.008,.008,DARK);f.ball(.055,DARK,[.28*s,1.27,-.45],[1.1,.75,.3]);}
  f.ball(.13,PAINT,[0,1,-.48],[1.15,.78,.8],16);f.ball(.075,0xfff3cf,[0,.99,-.56],[1.25,.8,.45]);f.box(.16,.05,.03,0x1b1e21,[0,1.08,-.43],[.7,0,0]);f.limb(V(0,.95,-.46),V(0,.6,-.55),.04,.05,DARK);
  f.add(new THREE.TorusGeometry(.275,.06,6,14,1.9),PAINT,[0,.25,-.66],[.42,Math.PI/2,0]);
  const who={hip:[0,.92,.26],chest:[0,1.32,.16],head:[0,1.62,.1],hand:[.31,1.05,-.35],elbow:[.33,1.08,-.02],knee:[.13,.74,-.2],foot:[.12,.42,-.24],jacket:0x4d8a72,trousers:0x4a4f57,helmet:0xf3c84b,full:false};
  return {body:k,fork:f,head:V(0,.98,-.46),front:{r:.25,w:.11,at:[0,.25,-.66]},rear:{r:.25,w:.12,at:[0,.25,.62]},rim:0xc4c9cc,tail:[.2,.06,.03,0,.72,.9],
    rider:rider(who),coat:raincoat(who,{coat:0xf2c12b,trim:0x2f5f9e,suit:false})};
}
// The Hoohoo lettering and its apple, drawn stroke by stroke: round letters with a
// little bounce, and a whole red apple with two leaves and a smile.
export function paintLivery(g,w,h){
  g.fillStyle='#fae4a8';g.fillRect(0,0,w,h);g.fillStyle='#1f5a41';g.fillRect(0,h*.86,w,h*.14);g.fillStyle='#ef4f93';g.fillRect(0,h*.825,w,h*.018);
  const apple=(x,y,r)=>{
    g.save();g.translate(x,y);g.lineCap=g.lineJoin='round';
    g.fillStyle='#d92f2f';g.beginPath();g.moveTo(0,-r*.72);g.bezierCurveTo(r*.45,-r*1.12,r*1.12,-r*.8,r*1.02,r*.05);g.bezierCurveTo(r*.94,r*.72,r*.42,r*1.02,0,r*.9);g.bezierCurveTo(-r*.42,r*1.02,-r*.94,r*.72,-r*1.02,r*.05);g.bezierCurveTo(-r*1.12,-r*.8,-r*.45,-r*1.12,0,-r*.72);g.fill();
    g.strokeStyle='#6b4326';g.lineWidth=r*.13;g.beginPath();g.moveTo(0,-r*.7);g.quadraticCurveTo(r*.02,-r*1.02,r*.1,-r*1.2);g.stroke();
    for(const [s,k] of [[1,1],[-1,.78]]){g.fillStyle=s>0?'#3f9a4d':'#5fb35a';g.beginPath();g.moveTo(r*.03*s,-r*.88);g.quadraticCurveTo(r*.3*s*k,-r*1.42*k-r*.1,r*.82*s*k,-r*1.16);g.quadraticCurveTo(r*.5*s*k,-r*.78,r*.03*s,-r*.88);g.fill();}
    g.fillStyle='rgba(255,255,255,.55)';g.beginPath();g.ellipse(-r*.55,-r*.35,r*.14,r*.26,.5,0,7);g.fill();
    g.fillStyle='#3a1512';for(const s of [-1,1]){g.beginPath();g.ellipse(r*.32*s,-r*.02,r*.09,r*.13,0,0,7);g.fill();}
    g.fillStyle='rgba(255,170,170,.75)';for(const s of [-1,1]){g.beginPath();g.ellipse(r*.6*s,r*.24,r*.15,r*.09,0,0,7);g.fill();}
    g.strokeStyle='#3a1512';g.lineWidth=r*.085;g.beginPath();g.arc(0,r*.14,r*.3,.35,Math.PI-.35);g.stroke();g.restore();
  };
  const x0=w*.33,u=w*.107,base=h*.62;g.strokeStyle='#ef4f93';g.lineCap=g.lineJoin='round';g.lineWidth=w*.034;
  const tall=(x,lift,big)=>{const top=base-h*(big?.42:.4)+lift,b=base+lift;g.beginPath();g.moveTo(x,top);g.lineTo(x,b);if(big){g.moveTo(x+u*.72,top+h*.02);g.lineTo(x+u*.72,b);g.moveTo(x,(top+b)/2+h*.02);g.quadraticCurveTo(x+u*.36,(top+b)/2-h*.05,x+u*.72,(top+b)/2+h*.01);}else{g.moveTo(x,b-h*.12);g.bezierCurveTo(x+u*.1,b-h*.27,x+u*.62,b-h*.27,x+u*.62,b-h*.08);g.lineTo(x+u*.62,b);}g.stroke();};
  const ring=(x,lift)=>{g.beginPath();g.ellipse(x,base-h*.1+lift,u*.3,h*.105,0,0,7);g.stroke();};
  tall(x0,0,true);ring(x0+u*1.33,h*.01);ring(x0+u*2.2,-h*.02);tall(x0+u*2.82,0,false);ring(x0+u*4.05,h*.01);ring(x0+u*4.92,-h*.02);
  apple(w*.145,h*.46,h*.24);
}
function van(){
  const GREEN=0x1f5a41,CREAM=0xfae4a8,DARK=0x23272b,GLASS=0x243039,k=new Kit();
  // Cab over the front wheels, box behind it.
  k.slab([[-2.12,.42],[-2.14,.98],[-1.86,1.86],[-1.72,1.95],[-.92,1.95],[-.92,.42]],.83,GREEN,.07);k.slab([[-2.135,1.04],[-1.88,1.78],[-1.83,1.78],[-2.09,1.04]],.72,GLASS,.02,[0,.01,-.085]);
  for(const s of [-1,1]){k.slab([[-1.86,1.08],[-1.66,1.74],[-1.06,1.74],[-1.06,1.08]],.01,GLASS,.004,[.845*s,0,0]);k.box(.012,.62,.012,0x153f2d,[.85*s,.74,-1.04]);k.box(.02,.03,.16,0xc9cdcf,[.86*s,.98,-1.16]);
    k.limb(V(.84*s,1.42,-1.92),V(1*s,1.46,-1.98),.012,.012,DARK);k.box(.05,.26,.14,DARK,[1.01*s,1.4,-1.99]);k.box(.26,.13,.05,0xfff3cf,[.58*s,.7,-2.2]);k.box(.1,.13,.05,0xf0932b,[.76*s,.7,-2.19]);}
  k.box(1.64,.2,.12,0x33383c,[0,.42,-2.19]);k.box(1.2,.05,.03,CREAM,[0,.88,-2.205]);k.box(.34,.15,.02,0xf3f3ee,[0,.42,-2.26]);
  k.box(1.7,1.72,2.94,CREAM,[0,1.42,.62]);k.box(1.74,.06,2.98,GREEN,[0,2.29,.62]);k.box(1.74,.05,2.98,GREEN,[0,.57,.62]);
  for(const x of [-.86,.86])for(const z of [-.84,2.08])k.box(.05,1.74,.05,GREEN,[x,1.42,z]);
  k.box(1.5,.16,3.9,DARK,[0,.42,.1]);k.box(1.6,.12,.1,DARK,[0,.4,2.12]);k.box(.32,.15,.02,0xf3f3ee,[0,.5,2.18]);
  return {body:k,wheels:[[-.72,-1.42],[.72,-1.42],[-.72,1.3],[.72,1.3]],r:.31,w:.2,tail:[.12,.2,.03,.72,.5,2.14],twin:true};
}

export function makeRides(scene,car){
  const paint=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.08}),cloth=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}),vinyl=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.34}),lamp=new THREE.MeshBasicMaterial({color:0x7a1016}),models=new Map();
  let id='car',pour=false,lean=0,spin=0,over=0,restY=null;
  const body=car.chassisBody,inertia=body.inertia.clone(),carWheels=car.vehicle.wheelInfos.map(w=>w.chassisConnectionPointLocal.clone()),base={...car.driveParams};
  // Raincoats go on when it rains and stay on until the weather is dry again.
  const dress=person=>{person.children[0].visible=!pour;person.children[1].visible=pour;};
  function build(name){
    if(models.has(name))return models.get(name);
    if(name==='skate'){const model=buildSkater();model.wear(pour);model.group.name='Ride-skate';model.group.visible=false;model.group.traverse(o=>{o.frustumCulled=false;});scene.add(model.group);models.set(name,model);return model;}
    const spec={moto,scooter,van}[name](),group=new THREE.Group(),tilt=new THREE.Group(),wheels=[];group.name='Ride-'+name;group.add(tilt);
    tilt.add(spec.body.mesh(paint));
    let fork=null,person=null;
    const brake=new THREE.Mesh(new THREE.BoxGeometry(...spec.tail.slice(0,3)),lamp);brake.position.set(...spec.tail.slice(3));tilt.add(brake);
    if(spec.twin){const b=brake.clone();b.position.x*=-1;tilt.add(b);}
    if(spec.fork){
      fork=new THREE.Group();fork.position.copy(spec.head);const m=spec.fork.mesh(paint);m.position.copy(spec.head).negate();fork.add(m);tilt.add(fork);
      for(const [which,parent] of [[spec.front,fork],[spec.rear,tilt]]){const w=wheel(which.r,which.w,spec.rim).mesh(paint);w.position.set(...which.at);if(parent===fork)w.position.sub(spec.head);w.userData.r=which.r;parent.add(w);wheels.push(w);}
      person=new THREE.Group();person.add(spec.rider.mesh(cloth),spec.coat.mesh(vinyl));tilt.add(person);dress(person);
    }else{
      const g=wheel(spec.r,spec.w,0xc8cdd0,6);const geometry=mergeGeometries(g.list);
      // The van leans on its springs; the wheels stay on the road.
      for(const [x,z] of spec.wheels){const w=new THREE.Mesh(geometry,paint);w.position.set(x,spec.r,z);w.userData.r=spec.r;w.userData.front=z<0;w.rotation.order='YXZ';group.add(w);wheels.push(w);}
      const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=600;paintLivery(canvas.getContext('2d'),1024,600);const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
      const sign=new THREE.MeshStandardMaterial({map,roughness:.5});
      for(const s of [-1,1]){const p=new THREE.Mesh(new THREE.PlaneGeometry(2.84,1.62),sign);p.position.set(.856*s,1.43,.62);p.rotation.y=Math.PI/2*s;tilt.add(p);}
      const back=new THREE.Mesh(new THREE.PlaneGeometry(1.6,.94),sign);back.position.set(0,1.62,2.1);tilt.add(back);
    }
    group.visible=false;group.traverse(o=>{o.frustumCulled=false;});scene.add(group);
    const model={group,tilt,fork,person,wheels};models.set(name,model);return model;
  }
  // The coupé's own parts, hidden while something else is driven; its headlight stays.
  // Pieces merged into one batch are already hidden and must stay so.
  const own=car.visualRoot.children.filter(o=>o!==car.headlight&&o!==car.headlightTarget&&o!==car.underglowLight&&o.visible&&o.name!=='BrakeLights'&&o!==car.nitroGlow);
  return {
    own,get id(){return id;},get spec(){return RIDES[id];},build,
    use(next){
      id=rideOf(next);const spec=RIDES[id],[x,y,z]=spec.half;
      body.removeShape(body.shapes[0]);body.addShape(new CANNON.Box(new CANNON.Vec3(x,y,z)),new CANNON.Vec3(0,.12+(y-.34),0));
      // One set of springs and inertia for all, so nothing new can tip over.
      body.inertia.copy(inertia);body.invInertia.set(1/inertia.x,1/inertia.y,1/inertia.z);body.updateInertiaWorld(true);
      car.vehicle.wheelInfos.forEach((w,i)=>{const c=carWheels[i];w.chassisConnectionPointLocal.set(spec.track?Math.sign(c.x)*spec.track:c.x,c.y,spec.track?Math.sign(c.z)*z*.66:c.z);});
      car.probes=id==='car'?null:[[-x,-z],[x,-z],[0,-z],[-x,-z/2],[x,-z/2],[-x,z/2],[x,z/2],[-x,z],[x,z],[0,z]].map(([a,b])=>[a*.98,b*.98]);
      Object.assign(car.driveParams,base,spec.drive);car.chase={back:spec.back,up:spec.up};
      for(const o of own)o.visible=id==='car';for(const m of car.wheelInstances)m.visible=id==='car';
      for(const [name,m] of models)m.group.visible=name===id;if(id!=='car')build(id).group.visible=true;
      car.headlight.position.set(0,id==='van'?.1:.34,-z-.1);lean=0;
    },
    wear(on){pour=on;for(const m of models.values()){if(m.person)dress(m.person);m.wear?.(on);}},get pour(){return pour;},
    drive:()=>({...base,...RIDES[id].drive}),
    // Stand the drawn ride where the physics body is.
    sync(dt,{braking=false,rest=.72,trick=null,push=false,spill=0}={}){
      over=spill;
      if(id==='car')return;
      const m=build(id),spec=RIDES[id],p=body.position,q=body.quaternion,d=car.drive,v=body.velocity,yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z)),f=-v.x*Math.sin(yaw)-v.z*Math.cos(yaw);
      const pull=f*(d.yawRate??0)/9.8,want=trick&&trick.mode!=='roll'?0:spec.lean>0?Math.max(-spec.lean,Math.min(spec.lean,Math.atan(pull)*.92)):Math.max(-1,Math.min(1,pull/1.4))*spec.lean;
      lean+=(want-lean)*(1-Math.exp(-(spec.lean>0?9:6)*dt));spin-=f*dt;
      m.group.position.set(p.x,Math.max(0,p.y-rest),p.z);m.group.rotation.set(0,yaw,0);m.tilt.rotation.z=lean+(1.32-Math.sign(over)*lean)*over;if(over){m.group.position.y+=Math.abs(over)*.16;}
      const turn=(d.steer??0)*.42*Math.max(.12,1-Math.abs(f)/22);
      if(m.fork)m.fork.rotation.y=turn;
      for(const w of m.wheels){w.rotation.x=(spin/w.userData.r)%(Math.PI*2);if(w.userData.front)w.rotation.y=turn;}
      if(m.pose)car.nitroGlow.visible=false;m.pose?.(dt,{...trick,speed:Math.abs(f),push,steer:d.steer??0});
      // The rider tucks in at speed and shifts into the bend.
      if(m.person){m.person.rotation.z=lean*.14-over*.3;m.person.rotation.x=-Math.min(.16,Math.max(0,f-12)*.006);}
      lamp.color.setHex(braking?0xff2a35:0x7a1016);
    },
    get lean(){return lean;},get spill(){return over;}
  };
}
