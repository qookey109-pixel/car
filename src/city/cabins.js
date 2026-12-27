// What one sees from the seat of each ride: dashboards, bars, dials, hands and mirrors, as
// plain shapes of our own. Everything is measured from the eye: x to the right, y up, -z
// ahead, metres. cockpit.js draws and moves them.
import * as THREE from 'three';
import {Kit} from './rideShapes.js';
import {bodyShape,partArrays} from '../vehicle/carShape.js';

const V=(x,y,z)=>new THREE.Vector3(x,y,z),FONT='"Helvetica Neue",Arial,sans-serif',PI=Math.PI;
const mix=(a,b,k)=>a+(b-a)*k;
export const SKIN=0xd9a47f;
// The size the coupé is drawn at comes from the page, which has it already.
let CAR_FIT=null;export const equip=fit=>{CAR_FIT=fit;};

// A hand closed round a bar that runs along x, wrist toward +z. side: 1 right, -1 left.
export function hand(side,hex){
  const k=new Kit();k.ball(.05,hex,[0,.02,.034],[.92,.44,.86],12);
  for(let i=0;i<4;i++){const x=-.0345+i*.023,r=i===0||i===3?.0098:.0112;k.limb(V(x,.03,.014),V(x*1.02,.021,-.022),r,r,hex,7);k.ball(r*1.05,hex,[x*1.02,.021,-.022],[1,1,1],7);k.limb(V(x*1.02,.021,-.022),V(x*1.02,-.012,-.021),r,r*.9,hex,7);}
  k.limb(V(-.036*side,.012,.036),V(-.052*side,.003,.002),.0135,.011,hex,7);k.ball(.0115,hex,[-.052*side,.003,.002],[1,1,1],7);
  k.limb(V(0,.016,.05),V(0,.008,.105),.03,.027,hex,10);
  return k;
}
// One forearm, a metre long along +y; it is stretched from wrist to elbow every frame.
export function forearm(){const k=new Kit();k.limb(V(0,0,0),V(0,1,0),.037,.056,0xffffff,14);k.limb(V(0,-.012,0),V(0,.05,0),.041,.041,0xd8d8d8,14);return k;}

// The case of a mirror, turned the way its glass is.
function shell(k,{at,turn,size:[w,h]},deep=.03,hex=0x15171a,rim=.008){
  const one=new Kit();one.slab([[-deep,-h*.36],[-deep,h*.36],[-.012-rim*.6,h/2+rim*.4],[-.002-rim,h/2+rim*.4],[-.002-rim,-h/2-rim*.4],[-.012-rim*.6,-h/2-rim*.4]],w/2+rim,hex,rim);
  const g=one.list[0];g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at));k.list.push(g);
}
// A flat-sided post from a to b, w wide and d deep.
function beam(k,a,b,w,d,hex){
  const y=b.clone().sub(a),l=y.length(),g=new THREE.CylinderGeometry(1,1,l,8,1);y.divideScalar(l);g.rotateY(PI/8);g.scale(w/2,1,d/2);
  const x=V(1,0,0).addScaledVector(y,-y.x).normalize(),z=x.clone().cross(y);g.applyMatrix4(new THREE.Matrix4().makeBasis(x,y,z).setPosition(a.clone().add(b).multiplyScalar(.5)));k.add(g,hex);
}

// ---- Dials. A face is painted once; the needles are separate and turn.
const sheet=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')];};
export const SWEEP=[PI*1.25,-PI*.25];
function dial(g,x,y,r,{max,step,ink='#ffb050',unit='',every=1,red=null,sub=2,from=SWEEP[0],to=SWEEP[1],size=.2}){
  g.save();g.translate(x,y);g.fillStyle='#0b0d0f';g.beginPath();g.arc(0,0,r,0,7);g.fill();g.strokeStyle='#4a4f55';g.lineWidth=r*.035;g.stroke();
  const at=k=>mix(from,to,k),n=max/step;g.textAlign='center';g.textBaseline='middle';
  if(red!==null){g.strokeStyle='#e0302a';g.lineWidth=r*.07;g.beginPath();g.arc(0,0,r*.88,-at(red/max),-to);g.stroke();}
  for(let i=0;i<=n*sub;i++){const a=at(i/(n*sub)),big=i%sub===0,q=big?.78:.85;g.strokeStyle=ink;g.lineWidth=r*(big?.035:.016);g.beginPath();g.moveTo(Math.cos(a)*r*q,-Math.sin(a)*r*q);g.lineTo(Math.cos(a)*r*.92,-Math.sin(a)*r*.92);g.stroke();
    if(big&&(i/sub)%every===0){g.fillStyle=ink;g.font=`600 ${r*size}px ${FONT}`;g.fillText(String(Math.round(i/sub*step)),Math.cos(a)*r*.6,-Math.sin(a)*r*.6);}}
  g.fillStyle=ink;g.globalAlpha=.8;g.font=`500 ${r*.13}px ${FONT}`;g.fillText(unit,0,r*.38);g.globalAlpha=1;g.restore();
}
const lampRow=(g,list)=>{for(const [x,y,hex] of list){g.fillStyle=hex;g.beginPath();g.arc(x,y,7,0,7);g.fill();}};

// ---- The white coupé: low seat, a boxy hood over orange dials, popped-up lamps on the bonnet.
// Turns a point of carShape.js into one seen from this seat.
const SEAT={x:-.33,y:1.12,z:.24},ROAD=-.64;
const fromCar=([x,y,z])=>[x*CAR_FIT.x-SEAT.x,(y-ROAD)*CAR_FIT.y-SEAT.y,z*CAR_FIT.z-SEAT.z];
function coupe(){
  const VINYL=0x34373b,DARK=0x1d1f22,SOFT=0x44484d,LINER=0xa9a498,k=new Kit(),mid=-SEAT.x;
  const paint=new Kit();
  for(const part of bodyShape()){
    if(!['Hood','PopUps','BodyUpper'].includes(part.name))continue;
    const a=partArrays(part),p=[],n=[],c=[];
    for(let i=0;i<a.position.length;i+=9){
      if(Math.max(a.position[i+2],a.position[i+5],a.position[i+8])>-.55)continue;
      for(let j=i;j<i+9;j+=3){p.push(...fromCar(a.position.subarray(j,j+3)));n.push(...a.normal.subarray(j,j+3));c.push(...a.color.subarray(j,j+3));}
    }
    const g=new THREE.BufferGeometry();for(const [name,v] of [['position',p],['normal',n],['color',c]])g.setAttribute(name,new THREE.Float32BufferAttribute(v,3));paint.list.push(g);
  }
  // Dashboard across the car, a ledge for the passenger, the hood over the dials.
  k.slab([[-1,-.226],[-.66,-.222],[-.622,-.236],[-.605,-.285],[-.625,-.35],[-.575,-.385],[-.585,-.7],[-1,-.7]],.72,VINYL,.012,[mid,0,0]);
  k.slab([[-.76,-.208],[-.68,-.166],[-.55,-.158],[-.528,-.166],[-.532,-.18],[-.60,-.19],[-.65,-.21]],.186,VINYL,.012);
  for(const s of [-1,1])k.slab([[-.64,-.18],[-.538,-.172],[-.545,-.335],[-.64,-.335]],.008,VINYL,.005,[s*.182,0,0]);
  k.box(.35,.12,.01,DARK,[0,-.27,-.583],[-.28,0,0]);
  // Vents, radio, heater slides and a clock in the middle; the lid of the glove box.
  const vent=(x,w)=>{k.box(w,.058,.02,DARK,[x,-.268,-.606]);for(let i=0;i<4;i++)k.box(w-.012,.004,.014,SOFT,[x,-.288+i*.0135,-.6],[.5,0,0]);k.box(.006,.05,.016,SOFT,[x,-.268,-.597]);};
  vent(.29,.115);vent(.415,.115);vent(-.285,.1);vent(.98,.11);
  k.slab([[-.63,-.31],[-.592,-.315],[-.545,-.47],[-.52,-.7],[-.63,-.7]],.14,SOFT,.008,[.352,0,0]);
  k.box(.21,.052,.012,DARK,[.352,-.36,-.58],[-.28,0,0]);k.box(.1,.02,.004,0x9fb7a4,[.352,-.355,-.572],[-.28,0,0]);
  for(const s of [-1,1]){const knob=new THREE.CylinderGeometry(.0115,.013,.02,14);k.add(knob,0xb9bdc0,[.352+s*.088,-.36,-.568],[PI/2-.28,0,0]);}
  for(let i=0;i<5;i++)k.box(.013,.008,.006,0xc9ccce,[.312+i*.02,-.376,-.571],[-.28,0,0]);
  for(let i=0;i<3;i++){k.box(.19,.005,.006,DARK,[.352,-.415-i*.022,-.558]);k.box(.012,.013,.012,[0xc8452f,0xc9ccce,0x4f86b8][i],[.3+i*.045,-.415-i*.022,-.552]);}
  k.box(.42,.004,.006,DARK,[.77,-.30,-.602]);k.box(.42,.004,.006,DARK,[.77,-.43,-.575]);k.box(.05,.014,.012,0x8d9296,[.77,-.325,-.603]);
  // Pillars, roof edge, lining and the tops of the doors.
  const low=s=>V(mid+s*.695,-.215,-.985),top=s=>V(mid+s*.572,.245,-.40);
  for(const s of [-1,1]){
    beam(k,low(s),top(s),.05,.036,LINER);beam(k,top(s),V(mid+s*.572,.25,.5),.05,.04,LINER);
    k.slab([[-.99,-.225],[-.4,-.232],[.5,-.225],[.5,-.8],[-.99,-.8]],.045,VINYL,.02,[mid+s*.735,0,0]);k.box(.022,.02,1.2,DARK,[mid+s*.7,-.214,-.3]);
    // The foot of the door mirror.
    k.slab([[-.89,-.245],[-.88,-.222],[-.85,-.222],[-.84,-.245]],.07,0x15171a,.005,[mid+s*.8,0,0]);
  }
  beam(k,top(-1),top(1),.04,.04,LINER);k.box(1.2,.02,1,LINER,[mid,.274,.08]);
  for(const x of [0,mid*2])k.box(.36,.014,.14,0x8f8a80,[x,.252,-.32],[-.08,0,0]);
  k.limb(V(mid,.235,-.42),V(mid,.15,-.52),.007,.007,DARK,6);
  // A sport wheel: three dark spokes, thick rim.
  const w=new Kit(),R=.182;w.add(new THREE.TorusGeometry(R,.0145,12,48),0x1a1c1f);
  for(const a of [0,PI,-PI/2])for(const o of [-.016,.016]){const c=Math.cos(a),s=Math.sin(a);w.limb(V(c*.03-s*o,s*.03+c*o,.0),V(c*R-s*o*.8,s*R+c*o*.8,0),.0075,.0065,0x3b3f44,6);}
  for(const a of [0,PI,-PI/2])w.box(a===-PI/2?.045:.15,a===-PI/2?.15:.032,.006,0x26292d,[Math.cos(a)*.095,Math.sin(a)*.095,0]);
  w.add(new THREE.CylinderGeometry(.047,.055,.03,24),0x202327,[0,0,.012],[PI/2,0,0]);w.add(new THREE.CylinderGeometry(.03,.03,.006,20),0xc1382c,[0,0,.029],[PI/2,0,0]);
  const [c,g]=sheet(1024,336);g.fillStyle='#101214';g.fillRect(0,0,1024,336);
  dial(g,300,172,150,{max:200,step:20,unit:'km/h',size:.17,sub:2});dial(g,724,172,150,{max:8,step:1,unit:'x1000 rpm',red:6.5,size:.22});
  dial(g,512,96,72,{max:4,step:1,every:9,unit:'油',sub:1});dial(g,512,250,72,{max:4,step:1,every:9,unit:'水溫',sub:1});lampRow(g,[[90,40,'#2b5f35'],[934,40,'#2b5f35'],[90,300,'#6a2320'],[934,300,'#4d4a20']]);
  const out={
    eye:[SEAT.x,SEAT.y,SEAT.z],pitch:-.07,fov:60,body:k,paint,low:-.62,high:-.16,
    column:{at:[0,-.292,-.415],tilt:-.38,kit:w,turn:.85,centre:true},
    hands:[-1,1].map(s=>({at:[s*R*.96,.052,0],turn:[-.15,0,-s*(PI/2-.22)],elbow:[s*.31,-.56,-.08]})),sleeve:0x3c536e,
    panel:{at:[0,-.268,-.575],turn:-.28,size:[.336,.11],canvas:c,needles:[{x:300,y:172,r:150,read:'kmh',max:200},{x:724,y:172,r:150,read:'rpm',max:8},{x:512,y:96,r:72,fixed:.7},{x:512,y:250,r:72,fixed:.48}]},
    mirrors:[{at:[mid,.13,-.515],turn:[.03,-.3,0],size:[.165,.046],view:[.26,.74]},{at:[mid-.88,-.158,-.822],turn:[0,.24,0],size:[.15,.092],view:[.57,.97]},{at:[mid+.88,-.158,-.822],turn:[0,-.5,0],size:[.15,.092],view:[.03,.43]}],
    rear:[0,1.02,2],
    glass:{
      screen:{low:[mid,-.215,-.972],high:[mid,.215,-.425],half:[.675,.555]},wipers:[{u:-.43,len:.53},{u:.13,len:.5}],
      sides:[[[mid-.70,-.2,-.86],[mid-.7,-.2,.4],[mid-.575,.2,.4],[mid-.575,.2,-.4]]]
    }
  };
  for(const m of out.mirrors)shell(k,m,m.at[1]>0?.022:.05);return out;
}

// ---- The Hoohoo van: high seat over the front axle, flat big wheel, tall outside mirrors.
function van(){
  const GREY=0x4b5250,DARK=0x24282a,SOFT=0x5d6663,LINER=0xb8b5a6,GREEN=0x1f5a41,k=new Kit(),mid=.42;
  k.slab([[-.93,-.405],[-.62,-.372],[-.572,-.39],[-.555,-.45],[-.585,-.54],[-.56,-.8],[-.93,-.8]],.8,GREY,.018,[mid,0,0]);
  k.slab([[-.88,-.38],[-.82,-.222],[-.71,-.197],[-.668,-.203],[-.67,-.215],[-.75,-.227],[-.77,-.38]],.196,GREY,.014);
  for(const s of [-1,1])k.slab([[-.76,-.217],[-.68,-.211],[-.655,-.385],[-.76,-.385]],.009,GREY,.005,[s*.19,0,0]);
  k.box(.36,.12,.01,DARK,[0,-.316,-.728],[-.3,0,0]);
  const vent=x=>{k.box(.12,.05,.02,DARK,[x,-.42,-.558],[-.2,0,0]);for(let i=0;i<3;i++)k.box(.108,.005,.014,SOFT,[x,-.434+i*.014,-.549],[.4,0,0]);};vent(.34);vent(.48);vent(-.29);vent(1.12);
  // A tray on the ledge with delivery slips and a pen, a radio below.
  k.box(.42,.012,.17,DARK,[.86,-.372,-.72]);k.box(.42,.03,.01,SOFT,[.86,-.36,-.632]);k.box(.15,.006,.105,0xf1ede0,[.78,-.362,-.72],[0,.22,0]);k.box(.15,.006,.105,0xf6d8de,[.8,-.356,-.715],[0,-.08,0]);k.limb(V(.95,-.358,-.76),V(1.02,-.358,-.66),.005,.005,0x2f62a8,6);
  k.box(.2,.055,.012,DARK,[.41,-.492,-.552],[-.1,0,0]);k.box(.09,.02,.005,0x9fb7a4,[.41,-.486,-.543]);
  const low=s=>V(mid+s*.75,-.42,-.89),top=s=>V(mid+s*.72,.36,-.64);
  for(const s of [-1,1]){
    beam(k,low(s),top(s),.075,.05,LINER);k.slab([[-.95,-.40],[-.3,-.33],[.4,-.33],[.4,-1],[-.95,-1]],.045,GREEN,.02,[mid+s*.83,0,0]);k.box(.024,.022,1,DARK,[mid+s*.785,-.35,-.1],[.0,0,0]);
    k.limb(V(mid+s*.78,.2,-.76),V(mid+s*1.0,.11,-.83),.008,.008,DARK,6);k.limb(V(mid+s*.79,-.24,-.84),V(mid+s*1.0,-.11,-.83),.008,.008,DARK,6);
  }
  beam(k,top(-1),top(1),.05,.05,LINER);k.box(1.5,.02,.9,LINER,[mid,.4,-.2]);
  const w=new Kit(),R=.205;w.add(new THREE.TorusGeometry(R,.0125,12,48),0x1a1c1f);
  for(const a of [.35,PI-.35])w.limb(V(Math.cos(a)*-.02,-Math.sin(a)*.02,0),V(Math.cos(a)*R,-Math.sin(a)*R,0),.017,.013,0x2b2f32,8);
  w.add(new THREE.CylinderGeometry(.062,.07,.035,24),0x2b2f32,[0,0,.008],[PI/2,0,0]);w.add(new THREE.CylinderGeometry(.04,.04,.006,20),0xef4f93,[0,0,.028],[PI/2,0,0]);
  const [c,g]=sheet(1024,360);g.fillStyle='#14171a';g.fillRect(0,0,1024,360);dial(g,512,186,164,{max:140,step:20,unit:'km/h',ink:'#f2efe4',size:.18});dial(g,190,196,112,{max:4,step:1,every:9,unit:'油',ink:'#f2efe4',sub:1});dial(g,834,196,112,{max:4,step:1,every:9,unit:'水溫',ink:'#f2efe4',sub:1});lampRow(g,[[330,40,'#2b5f35'],[694,40,'#2b5f35']]);
  const out={
    eye:[-.42,1.66,-1.2],pitch:-.14,fov:62,body:k,low:-.8,high:-.28,
    column:{at:[0,-.455,-.42],tilt:-1.0,kit:w,turn:.85,centre:true},
    hands:[-1,1].map(s=>({at:[s*R*.95,.075,0],turn:[.45,0,-s*(PI/2-.3)],elbow:[s*.32,-.66,-.1]})),sleeve:0x6b7a52,
    panel:{at:[0,-.314,-.72],turn:-.3,size:[.336,.118],canvas:c,needles:[{x:512,y:186,r:164,read:'kmh',max:140},{x:190,y:196,r:112,fixed:.6},{x:834,y:196,r:112,fixed:.45}]},
    mirrors:[{at:[mid-1.03,-.004,-.79],turn:[0,.3,0],size:[.172,.29],view:[.74,.95]},{at:[mid+1.03,-.004,-.79],turn:[0,-.6,0],size:[.172,.29],view:[.05,.26]}],
    rear:[0,1.7,2.25],
    glass:{screen:{low:[mid,-.415,-.875],high:[mid,.36,-.63],half:[.73,.70]},wipers:[{u:-.5,len:.6},{u:.12,len:.58}],sides:[[[mid-.785,-.33,-.8],[mid-.785,-.33,.3],[mid-.74,.36,.3],[mid-.74,.36,-.6]]]}
  };
  for(const m of out.mirrors)shell(k,m,.05,0x15171a,.012);return out;
}

// ---- Two wheels: bars, grips, levers, mirrors on stalks and the clocks between them.
const bikeHands=(x,y,z,elbow)=>[-1,1].map(s=>({at:[s*x,y,z],turn:[.12,s*-.42,s*-.1],elbow:[s*elbow[0],elbow[1],elbow[2]]}));
const stalks=(w,DARK,y=-.33)=>{
  for(const s of [-1,1]){
    w.limb(V(.235*s,y+.01,-.71),V(.3*s,y+.12,-.75),.0065,.0065,DARK,8).limb(V(.3*s,y+.12,-.75),V(.345*s,y+.19,-.762),.0065,.0065,DARK,8);
    const m=new THREE.SphereGeometry(1,20,12,0,PI*2,0,PI/2);m.rotateX(-PI/2);m.scale(.09,.062,.034);m.computeVertexNormals();w.add(m,DARK,[.355*s,-.1,-.735],[0,s*-.22,0]);
    w.add(new THREE.TorusGeometry(1,.06,6,28),DARK,[.355*s,-.1,-.733],[0,s*-.22,0],[.088,.06,.06]);
  }
};
const bikeMirrors=[-1,1].map(s=>({at:[.355*s,-.1,-.729],turn:[.02,s*-.22,0],size:[.168,.112],round:true,view:s<0?[.58,.96]:[.04,.42]}));
const GRIPS=(w,DARK)=>{for(const s of [-1,1]){
  w.limb(V(.265*s,-.335,-.69),V(.42*s,-.353,-.62),.0175,.0175,0x15171a,12).limb(V(.418*s,-.353,-.621),V(.436*s,-.355,-.613),.0215,.0215,0x3a3e42,12);
  w.box(.05,.04,.045,DARK,[.24*s,-.332,-.70],[0,s*-.42,0]);w.box(.012,.012,.012,s>0?0xc8382c:0xd9b23a,[.24*s,-.312,-.684]);
  w.limb(V(.225*s,-.335,-.735),V(.31*s,-.343,-.728),.0065,.006,0xb9bfc3,8).limb(V(.31*s,-.343,-.728),V(.425*s,-.357,-.672),.006,.0055,0xb9bfc3,8);w.ball(.009,0xb9bfc3,[.427*s,-.357,-.671],[1,1,1],8);
}};
function moto(){
  const PAINT=0x1f5fae,DARK=0x23272b,METAL=0x8d959a,k=new Kit(),w=new Kit();
  k.ball(.2,PAINT,[0,-.555,-.43],[.9,.78,1.4],28);k.ball(.2,0xf1ede2,[0,-.551,-.43],[.22,.79,1.4],28);k.add(new THREE.CylinderGeometry(.027,.029,.012,22),0xb4babd,[0,-.393,-.44],[-.05,0,0]);
  k.ball(.09,DARK,[0,-.5,-.72],[1.1,1,1],16);for(const s of [-1,1])k.limb(V(.09*s,-.40,-.76),V(.09*s,-1.05,-1.02),.026,.028,METAL,12);
  // Top clamp with its bolts and key, bar, cables.
  w.slab([[-.795,-.39],[-.795,-.378],[-.69,-.374],[-.675,-.386]],.1,0x4d5358,.005);for(const s of [-1,1])w.add(new THREE.CylinderGeometry(.021,.021,.02,16),0x5c6266,[.09*s,-.362,-.755]);w.add(new THREE.CylinderGeometry(.013,.015,.018,14),DARK,[0,-.358,-.70]);w.box(.004,.022,.014,0xc9ced1,[0,-.342,-.70]);
  w.limb(V(-.1,-.345,-.735),V(.1,-.345,-.735),.0135,.0135,DARK,10);for(const s of [-1,1]){w.limb(V(.1*s,-.345,-.735),V(.2*s,-.33,-.72),.0135,.0135,DARK,10).limb(V(.2*s,-.33,-.72),V(.27*s,-.335,-.69),.0135,.0135,DARK,10);w.box(.035,.03,.05,METAL,[.045*s,-.352,-.735]);
    w.limb(V(.225*s,-.345,-.745),V(.13*s,-.39,-.86),.005,.005,0x121416,6).limb(V(.13*s,-.39,-.86),V(.05*s,-.47,-.88),.005,.005,0x121416,6);}
  w.box(.044,.028,.036,0x9c977f,[.195,-.304,-.735],[0,-.2,0]);w.box(.048,.007,.04,DARK,[.195,-.288,-.735],[0,-.2,0]);
  // Two round clocks with the gear between them, the headlamp ahead.
  for(const s of [-1,1])w.add(new THREE.CylinderGeometry(.056,.046,.05,26),DARK,[.062*s,-.296,-.822],[PI/2-.42,0,0]);w.box(.07,.05,.04,DARK,[0,-.296,-.826],[-.42,0,0]);
  w.ball(.098,DARK,[0,-.43,-.9],[1,.95,.95],20);w.add(new THREE.TorusGeometry(.092,.009,8,28),0xb9bfc3,[0,-.43,-.955]);for(const s of [-1,1]){w.limb(V(.07*s,-.43,-.9),V(.15*s,-.43,-.89),.008,.008,DARK,6);w.ball(.026,0xf0932b,[.17*s,-.43,-.89],[1.2,.8,1],12);}
  stalks(w,DARK);GRIPS(w,DARK);
  const [c,g]=sheet(1024,520);g.clearRect(0,0,1024,520);dial(g,252,260,226,{max:12,step:1,unit:'x1000 rpm',ink:'#eef2f4',red:10,size:.15});dial(g,772,260,226,{max:180,step:20,unit:'km/h',ink:'#eef2f4',size:.15});
  return {
    eye:[0,1.42,.3],pitch:-.15,fov:64,body:k,low:-.75,high:-.34,
    column:{at:[0,-.44,-.8],tilt:0,kit:w,turn:.42,bars:true},hands:bikeHands(.345,-.345,-.655,[.33,-.60,-.2]),sleeve:0x2b2f36,coat:0x1d6fb8,glove:0x22252a,
    panel:{at:[0,-.283,-.79],turn:-.42,size:[.232,.118],canvas:c,parent:'column',needles:[{x:252,y:260,r:226,read:'rpm',max:12},{x:772,y:260,r:226,read:'kmh',max:180}],gear:{at:[0,-.045,.004],size:.026}},
    mirrors:bikeMirrors,rear:[0,1.15,1.1],visor:true
  };
}
function scooter(){
  const PAINT=0xd9583a,DARK=0x25292d,CREAM=0xeee6d4,k=new Kit(),w=new Kit();
  k.slab([[-.74,-.56],[-.66,-.52],[-.6,-.56],[-.58,-1],[-.74,-1]],.2,CREAM,.03);k.slab([[-.82,-.6],[-.76,-.53],[-.7,-.54],[-.72,-1],[-.84,-1]],.215,PAINT,.03);k.box(.05,.02,.03,DARK,[0,-.6,-.585]);k.limb(V(0,-.6,-.585),V(0,-.625,-.555),.007,.007,0xc9ced1,6);
  // Plastic cowl round the bar, clock in the middle, a slim lamp ahead.
  w.ball(.17,PAINT,[0,-.36,-.795],[.95,.52,.66],28);w.ball(.12,PAINT,[0,-.45,-.76],[1,.9,.62],20);for(const s of [-1,1])w.limb(V(.1*s,-.352,-.79),V(.245*s,-.337,-.70),.05,.03,PAINT,14);
  w.slab([[-.845,-.285],[-.80,-.262],[-.725,-.302],[-.735,-.33],[-.85,-.33]],.094,DARK,.016);w.box(.13,.03,.02,0xfff3cf,[0,-.36,-.9]);
  stalks(w,DARK,-.325);GRIPS(w,DARK);
  const [c,g]=sheet(768,400);g.fillStyle='#14181b';g.fillRect(0,0,768,400);dial(g,384,262,236,{max:120,step:20,unit:'km/h',ink:'#f5f7f4',size:.15,from:PI*1.02,to:-PI*.02,sub:4});g.fillStyle='#14181b';g.fillRect(0,330,768,70);
  g.fillStyle='#a8c4ae';g.fillRect(330,338,108,44);g.fillStyle='#1c2a20';g.font=`700 34px ${FONT}`;g.textAlign='center';g.fillText('12580',384,372,96);dial(g,92,96,70,{max:4,step:1,every:9,unit:'油',ink:'#f5f7f4',sub:1,from:PI*1.02,to:-PI*.02});lampRow(g,[[676,60,'#2b5f35'],[676,110,'#5a2420'],[676,160,'#274a70']]);
  return {
    eye:[0,1.47,.3],pitch:-.15,fov:64,body:k,low:-.85,high:-.34,
    column:{at:[0,-.44,-.8],tilt:0,kit:w,turn:.42,bars:true},hands:bikeHands(.345,-.345,-.655,[.36,-.60,-.18]),sleeve:0x4d8a72,coat:0xf2c12b,glove:SKIN,
    panel:{at:[0,-.264,-.751],turn:-1.08,size:[.17,.0885],canvas:c,parent:'column',needles:[{x:384,y:262,r:236,read:'kmh',max:120,from:PI*1.02,to:-PI*.02},{x:92,y:96,r:70,fixed:.65,from:PI*1.02,to:-PI*.02}]},
    mirrors:bikeMirrors,rear:[0,1.2,1.05],visor:true
  };
}
export const CABINS={car:coupe,van,moto,scooter};
