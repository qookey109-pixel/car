// The modelled people (fine.js) sitting and standing on what they ride: the player's two motor
// bikes and the skateboard, and the riders of the town's traffic close by. A body is bent by
// where its hips, chest, hands and feet should be, not by the walking numbers of poses.js.
// Loaded with fine.js, so none of it is in the first load. Until a body is ready, and at 低,
// the riders drawn the plain way stay.
import * as THREE from 'three';
import {PEDAL} from '../sanchong/meshKit.js';

const V=(...p)=>new THREE.Vector3(...p),PI=Math.PI,X=V(1,0,0),Y=V(0,1,0);
const TREE={spine:'hips',chest:'spine',neck:'chest',head:'neck',clavL:'chest',armL:'clavL',foreL:'armL',handL:'foreL',clavR:'chest',armR:'clavR',foreR:'armR',handR:'foreR',thighL:'hips',calfL:'thighL',footL:'calfL',thighR:'hips',calfR:'thighR',footR:'calfR'};

// ---- Bending a body. Everything is in the body's own space: y up, facing -z, left is -x.
// A bone lying along `a` in the body as modelled, swung from where its parent holds it (`q`) to
// lie along `b`: the shortest way, so that sleeves and trouser legs are not wrung.
const swing=(a,q,b)=>new THREE.Quaternion().setFromUnitVectors(a.clone().applyQuaternion(q).normalize(),b.clone().normalize()).multiply(q);
// The middle joint of a limb from s to e with bones l and m long, bending toward pole.
export function middle(s,e,l,m,pole){
  const d=e.clone().sub(s),far=Math.min(l+m-1e-3,Math.max(Math.abs(l-m)+1e-3,d.length()));d.normalize();
  const k=Math.max(-1,Math.min(1,(l*l+far*far-m*m)/(2*l*far))),side=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();
  return s.clone().addScaledVector(d,l*k).addScaledVector(side,l*Math.sqrt(1-k*k));
}
// How far the middle of the hand is from the wrist, and how much inward of the line of the arm.
const PALM=.1,IN=.035;
// What the arms have to do to get the palms on the grips: shoulders forward first, then the back
// leans further, and last the rider slides up the seat.
function stretch(person,to){
  const J=person.joints,r=k=>V(...J[k]),hips=to.hips.clone(),back=to.chest.clone().sub(to.hips),far=['L','R'].map(S=>r('fore'+S).distanceTo(r('arm'+S))+r('hand'+S).distanceTo(r('fore'+S))+PALM*.8);
  for(let i=0;;i++){
    const lean=new THREE.Quaternion().setFromUnitVectors(r('neck').sub(r('hips')).normalize(),back.clone().normalize()),clavs=[],short=['L','R'].map((S,k)=>{
      const clav=r('clav'+S).sub(r('hips')).applyQuaternion(lean).add(hips),arm=r('arm'+S).sub(r('clav'+S)).applyQuaternion(lean),want=to.hands[k].clone().sub(clav).normalize(),bend=arm.angleTo(want);
      const q=new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(arm.clone().normalize(),want),Math.min(1,.4/Math.max(bend,1e-3)));clavs[k]=q.clone().multiply(lean);
      return clav.add(arm.applyQuaternion(q)).distanceTo(to.hands[k])-far[k];});
    if(Math.max(...short)<=0||i>=24)return {hips,lean,clavs};
    if(i<16)back.applyAxisAngle(X,-.04);else hips.z-=.02;
  }
}
// to: {hips, chest (a point the back leans toward), hands, elbows, feet (ankles), knees (left,
// right; elbows and knees are the way each one bends), yaw, pitch (of the head), grip (the hands
// are palms resting on something, and the body must get them there)}.
export function sit(person,to){
  const J=person.joints,B=person.bones,turned={},at={},r=k=>V(...J[k]),rest=(a,b)=>r(b).sub(r(a));
  const reached=to.grip?stretch(person,to):null,hips=reached?.hips??to.hips;
  const lean=reached?.lean??new THREE.Quaternion().setFromUnitVectors(rest('hips','neck').normalize(),to.chest.clone().sub(to.hips).normalize()),level=new THREE.Quaternion().setFromEuler(new THREE.Euler(to.pitch??0,to.yaw??0,0,'YXZ'));
  const set=(k,q)=>{turned[k]=q;const p=TREE[k];at[k]=p?rest(p,k).applyQuaternion(turned[p]).add(at[p]):hips.clone();if(p)B[k].quaternion.copy(turned[p]).invert().multiply(q);else{B[k].quaternion.copy(q);B[k].position.copy(at[k]);}};
  set('hips',new THREE.Quaternion().slerp(lean,.35));set('spine',new THREE.Quaternion().slerp(lean,.85));set('chest',lean);set('neck',lean.clone().slerp(level,.6));set('head',level);
  for(const [i,S] of ['L','R'].entries()){
    const limb=(root,mid,end,goal,pole)=>{const s=rest(TREE[root],root).applyQuaternion(turned[TREE[root]]).add(at[TREE[root]]),a=r(mid).distanceTo(r(root)),b=r(end).distanceTo(r(mid)),m=middle(s,goal,a,b,pole);
      set(root,swing(rest(root,mid),turned[TREE[root]],m.clone().sub(s)));set(mid,swing(rest(mid,end),turned[root],goal.clone().sub(m)));};
    set('clav'+S,reached?.clavs[i]??lean);
    // The grip is under the palm; the wrist stops short of it, and the hand tips down over it.
    const grip=to.hands[i],shoulder=rest('clav'+S,'arm'+S).applyQuaternion(turned['clav'+S]).add(at['clav'+S]),along=grip.clone().sub(shoulder).normalize(),wrist=grip.clone().addScaledVector(along,-PALM);
    for(let n=0;n<(to.grip?3:1);n++){
      limb('arm'+S,'fore'+S,'hand'+S,wrist,to.elbows[i]);
      if(!to.grip)break;
      along.copy(rest('fore'+S,'hand'+S).applyQuaternion(turned['fore'+S])).normalize();along.y-=.45;along.normalize();wrist.copy(grip).addScaledVector(along,-PALM).add(V(i?IN:-IN,.036,0));
    }
    set('hand'+S,to.grip?swing(rest('fore'+S,'hand'+S),turned['fore'+S],along):turned['fore'+S]);
    limb('thigh'+S,'calf'+S,'foot'+S,to.feet[i],to.knees[i]);set('foot'+S,new THREE.Quaternion().setFromAxisAngle(Y,to.toes?.[i]??0));
    B['phone'+S].scale.setScalar(1e-4);
  }
  B.wet.scale.setScalar(1e-4);person.root.updateMatrixWorld(true);return at;
}
// Both sides from the right-hand one.
const both=([x,y,z])=>[V(-x,y,z),V(x,y,z)];
export const plain=({hips,chest,hand,foot,elbow=[.45,-.5,.7],knee=[.18,.25,-1]})=>({grip:true,hips:V(...hips),chest:V(...chest),hands:both(hand),feet:both(foot),elbows:both(elbow),knees:both(knee)});

// ---- What they wear. Colours follow the plain riders.
const SKINS=[0xe8bb98,0xdca680,0xc98f6a,0xf0c7a0],HAIRS=[0x1d1816,0x1d1816,0x2e211c,0x4a3224,0x8a6a4a,0x9a9894],CUTS={man:['short','crop','perm','short'],woman:['bob','long','pony','bun','long']};
export const clothes=(seed,more)=>{const n=(k,m)=>(Math.imul(seed^k*0x9e3779b1,0x2c1b3c6d)>>>16)%m,woman=more.woman??n(1,5)<2;
  return {skin:SKINS[n(2,SKINS.length)],woman,hair:CUTS[woman?'woman':'man'][n(3,woman?5:4)],hairHex:HAIRS[n(4,HAIRS.length)],top:0x4a5a70,bottom:0x343a44,shoe:0x26282c,sleeve:'long',legs:'long',...more,gear:more.gear??[]};};
const helmet=(hex,open=true)=>['lid',hex,{open}];
// The player's own: as the plain figure was dressed.
export const OWN={
  moto:{seat:{hips:[0,.95,.27],chest:[0,1.3,-.08],hand:[.33,1.067,-.295],foot:[.2,.42,.18],elbow:[.7,-.4,.5],knee:[.25,.3,-1]},
    wear:{woman:false,hair:'short',hairHex:0x1d1816,skin:0xdca680,bottom:0x34435c,shoe:0x1f2226,gloves:0x22252a,hat:helmet(0xf1efe8,false)},dry:{top:0x2b2f36,gear:[]},coat:{top:0x1d6fb8,bottom:0x1b2738}},
  scooter:{seat:{hips:[0,.94,.26],chest:[0,1.38,.15],hand:[.29,1.033,-.39],foot:[.12,.46,-.25],elbow:[.6,-.6,.4],knee:[.1,.5,-1]},
    wear:{woman:false,hair:'short',hairHex:0x1d1816,skin:0xdca680,bottom:0x4a4f57,shoe:0x26282c,hat:helmet(0xf3c84b)},dry:{top:0x4d8a72,gear:[]},coat:{top:0xf2c12b,bottom:0x4a4f57}}
};
const SKATER={wear:{woman:false,hair:'short',hairHex:0x1d1816,skin:0xdca680,bottom:0x2c3b5e,shoe:0xf4f1ea,hat:['cap',0x1f8f86,{brim:0x176f68}]},dry:{top:0xf0b429,gear:[]},coat:{top:0x5cc4b0}};

// ---- The traffic. A scooter seats its rider where vehicles.js has the plain one.
const COATS=[0xf2c12b,0x27478f,0xe77fa6,0x2f8f63,0x7a5aa8,0xcf3b34,0xa9d4e6];
// bar: [height, fore-aft] of the grips, as each model's bar() has them.
const motor=(tuck=0,foot=[.15,.46,-.27],[y,z]=[1.05,-.6])=>()=>({hips:[0,.95,.06],chest:[0,1.38,.05-tuck*.55],hand:[.29,y,z+.03],foot,knee:[.14,.4,-1]});
const pedals=(tuck=0,[by,bz]=[1.04,-.4])=>turn=>{const [cy,cz]=PEDAL.crank,[hy,hz]=PEDAL.hip,step=a=>V(0,cy-PEDAL.arm*Math.cos(a)+.08,cz-PEDAL.arm*Math.sin(a)+.05);
  const o=plain({hips:[0,hy+.04,hz],chest:[0,hy+.44,hz-.44*tuck-.04],hand:[.24,by,bz+.03],foot:[.1,0,0],elbow:[.6,-.5,.3],knee:[.06,.3,-1]});o.feet=[step(turn+PI).setX(-.1),step(turn).setX(.1)];return o;};
const pillion=(z,k=1)=>()=>({hips:[0,.93,z],chest:[0,1.34*k+.9*(1-k),z-.08],hand:[.17,1.1,z-.3],foot:[.22,.5,z-.22],elbow:[.8,-.5,.2],knee:[.2,.6,-1]});
// [seat, what is worn, {size, kid}]; a model not listed here keeps its plain rider only.
const rider=(seat,wear={},more={})=>({seat,wear,...more}),lid=v=>helmet(v.helmet??0xe9e6dc),mine=(v,extra)=>({top:v.shirt??v.paint,hat:lid(v),...extra});
const cyclist=(tuck,wear,bar)=>rider(pedals(tuck,bar),wear,{turns:true});
export const SEATS={
  scooter:[rider(motor())],retro:[rider(motor(0,undefined,[1.06,-.58]))],escooter:[rider(motor(0,undefined,[1.07,-.56]))],courier:[rider(motor())],bagman:[rider(motor())],gasman:[rider(motor())],doggy:[rider(motor())],
  sport:[rider(motor(.12,undefined,[1.06,-.6]))],tuned:[rider(motor(.02,undefined,[1.03,-.6]))],moto:[rider(motor(.1,[.17,.46,.04],[1.07,-.54]))],bigbike:[rider(motor(.42,[.18,.48,.16],[1.02,-.6]),v=>mine(v,{hat:helmet(v.helmet??0x24272b,false)}))],
  post:[rider(motor(),v=>mine(v,{top:0x2f8a57,bottom:0x24502f}))],patrol:[rider(motor(.02,[.17,.46,.04],[1.07,-.54]),{top:0xe4e8ec,bottom:0x22262e,woman:false,hat:helmet(0xf4f4f1)})],
  melon:[rider(motor(),{woman:false,hair:'crop',hairHex:0x1d1816,skin:0xcf9a76,top:0xf3f2ec,sleeve:'none',belly:.035,bottom:0x3f5f8a,legs:'short',shoe:0xf1f3f3,strap:0x2b62b8,sandals:1,hat:['melon',0x6fbf4a],gear:[['quid']]})],
  duo:[rider(motor()),rider(pillion(.48),{top:0x5b9a8b,bottom:0x4a5a78,hat:helmet(0xf0c65a)})],
  family:[rider(motor()),rider(pillion(.5),{top:0x5b9a8b,bottom:0x4a5a78,hat:helmet(0xf0c65a)}),
    rider(()=>({hips:[0,.9,-.34],chest:[0,1.2,-.36],hand:[.14,1.02,-.54],foot:[.08,.44,-.36]}),{top:0xe0553a,hat:helmet(0xe77fa6)},{size:.55,kid:true})],
  mama:[cyclist(0,{bottom:0x34476b,hat:undefined}),rider(()=>({hips:[0,.98,.66],chest:[0,1.3,.68],hand:[.1,1.04,.42],foot:[.14,.68,.5]}),{top:0xf2c12b,hat:helmet(0xe0483a)},{size:.55,kid:true})],
  cart:[rider(()=>({hips:[0,.82,.16],chest:[0,1.24,.12],hand:[.2,.98,-.5],foot:[.12,.44,-.3]}),{hairHex:0x9a9894,hat:undefined})],
  share:[cyclist(0,{hat:undefined,gear:[['pack',0x3a3d42]]})],lady:[cyclist(0,{woman:true,bottom:0x7d3b46,hat:['sun',0xe2cf9a]})],
  race:[cyclist(.95,{bottom:0x1d1f23,shoe:0xd6f25a,sleeve:'short',legs:'short',hat:helmet(0xf4f4f1)},[.96,-.5])],
  pupilbike:[cyclist(0,{bottom:0x2f3a50,hat:['cap',0xf2c12b],gear:[['pack',0x2f5fa8]]})],
  trike:[cyclist(0,{hairHex:0x9a9894,bottom:0x46505e,hat:['cone',0xd8b878]},[1.04,-.56])]
};
// How many vehicles' riders at once, and how near: by level, on a phone and elsewhere.
const ROOM={mid:{touch:{most:2,range:14},desk:{most:6,range:18}},high:{touch:{most:4,range:18},desk:{most:14,range:26}}};

// make(look, who) promises a body of fine.js. level(): 'mid', 'high' or null.
export function makeSeats(scene,{make,ready,level,touch=false}){
  const taken=new Map(),own={};let pool=null,busy=0,frame=0;
  const order=(look,who,done)=>{busy++;make(look,who).then(o=>{busy--;o.mesh.matrixAutoUpdate=true;done(o);},()=>{busy--;});};
  const hide=(mesh,off)=>mesh.geometry.setDrawRange(0,off?0:Infinity);
  // ---- The player's bikes: the two bodies hang in the group that leans (rides.js).
  // The bars turn with the front wheel and the rider's group leans on its own: the palms go
  // where the grips are now.
  function hold(body,state,set){
    const to=plain(set.seat),{fork,at}=state;
    if(fork){at.updateMatrix();const back=at.matrix.clone().invert();for(const g of to.hands)g.sub(fork.position).applyAxisAngle(Y,fork.rotation.y).add(fork.position).applyMatrix4(back);}
    sit(body,to);
  }
  function bike(id,group){
    let state=own[id];
    if(!state){const old=group.getObjectByName('rider'),coat=group.getObjectByName('coat');if(!old||!coat)return;const at=old.parent,fork=at.parent.children.find(o=>o!==at&&o.isGroup&&o.children.length);state=own[id]={old,coat,at,fork,bodies:{},asked:{}};const shell=coat.userData.shell;if(shell){shell.visible=false;state.at.add(shell);state.shell=shell;}}
    const wet=state.coat.visible,kind=wet?'coat':'dry',set=OWN[id];
    if(!state.asked[kind]&&busy<2){state.asked[kind]=true;order(clothes(3,{...set.wear,...set[kind]}),{seed:41,tall:1,mood:'soft'},o=>{hold(o,state,set);o.mesh.visible=false;state.at.add(o.mesh);state.bodies[kind]=o;});}
    const now=state.bodies[kind];if(now&&state.fork){const key=state.fork.rotation.y.toFixed(3)+state.at.rotation.x.toFixed(3)+state.at.rotation.z.toFixed(3);if(now.key!==key){now.key=key;hold(now,state,set);}}hide(state.old,!!state.bodies.dry);hide(state.coat,!!state.bodies.coat);
    for(const [k,o] of Object.entries(state.bodies))o.mesh.visible=k===kind&&!!now;if(state.shell)state.shell.visible=wet&&!!state.bodies.coat;
  }
  // ---- The skater: skater.js says every frame where feet, hips and hands are.
  function skate(group,eye){
    const at=group.getObjectByName('skater'),to=at?.userData.to;if(!to)return;const state=own.skate??=({at,bodies:{},asked:{}}),wet=to.pour,kind=wet?'coat':'dry';
    if(!state.asked[kind]&&busy<2){state.asked[kind]=true;order(clothes(3,{...SKATER.wear,...SKATER[kind]}),{seed:41,tall:1,mood:'smile'},o=>{o.mesh.visible=false;o.mesh.rotation.set(0,-PI/2,0);state.at.add(o.mesh);state.bodies[kind]=o;});}
    const now=state.bodies[kind];at.userData.fine=!!now;for(const [k,o] of Object.entries(state.bodies))o.mesh.visible=o===now&&k===kind;if(!now)return;
    // From the board's space into the body's: it stands across the board, facing +x.
    const a=p=>V(p.z,p.y,-p.x),mid=(p,q,r)=>a(q).sub(a(p).add(a(r)).multiplyScalar(.5));
    sit(now,{hips:a(to.hips).add(V(0,.04,0)),chest:a(to.chest),feet:to.feet.map(a),knees:[0,1].map(i=>mid(to.hipAt[i],to.knees[i],to.feet[i]).add(V(0,0,-.05))),hands:to.hands.map(a),elbows:[0,1].map(i=>mid(to.shoulders[i],to.elbows[i],to.hands[i]).add(V(0,-.02,.02))),yaw:Math.max(-1.3,Math.min(1.3,PI/2-to.turn))});
    // Seen from its own eyes the head is out of the way.
    if(eye){at.updateWorldMatrix(true,false);now.bones.head.scale.setScalar(at.localToWorld(to.chest.clone().add(V(0,.25,0))).distanceTo(eye)<.45?1e-4:1);now.root.updateMatrixWorld(true);}
  }
  const plainAgain=()=>{
    for(const [id,state] of Object.entries(own)){if(id==='skate')state.at.userData.fine=false;else{hide(state.old,false);hide(state.coat,false);if(state.shell)state.shell.visible=false;}for(const o of Object.values(state.bodies))o.mesh.visible=false;}
    for(const t of taken.values())for(const o of t.bodies)if(o)o.mesh.visible=false;
  };
  const drop=t=>{for(const o of t.bodies)if(o){scene.remove(o.mesh);o.mesh.geometry.dispose();o.mesh.skeleton.dispose();}};
  function traffic(data,shown,cars,eye,rain,cols){
    const q=ROOM[level()][touch?'touch':'desk'],near=[];
    for(const [slot] of shown){const v=cars[slot],o=slot*cols*4;if(!SEATS[v.model]||data[o+7])continue;const d=Math.hypot(data[o]-eye.x,data[o+2]-eye.z),was=taken.get(v)?.used===frame-1;if(d<(was?q.range*1.2:q.range))near.push({v,o,d:was?d*.85:d});}
    near.sort((a,b)=>a.d-b.d);
    for(const {v,o} of near.slice(0,q.most)){
      const key=v.model+(rain?'+':'')+v.paint+'/'+v.helmet;let t=taken.get(v);
      if(t&&t.key!==key){drop(t);taken.delete(v);t=null;}
      if(!t){if(busy)continue;const list=SEATS[v.model];t={key,list,bodies:[],ready:0,used:frame};taken.set(v,t);
        list.forEach((s,i)=>{const seed=(v.id??0)*7+i*131+5,coat=COATS[(v.id??0)%COATS.length],extra=typeof s.wear==='function'?s.wear(v):{...(i?{}:mine(v)),...s.wear};
          order(clothes(seed,rain?{...extra,top:coat,sleeve:'long',gear:[]}:extra),{seed,kid:!!s.kid,tall:s.size??1},body=>{body.mesh.visible=false;body.mesh.scale.setScalar(s.size??1);scene.add(body.mesh);t.bodies[i]=body;t.ready++;if(taken.get(v)!==t)drop(t);else if(!s.turns)bend(body,s,0);});});}
      t.used=frame;if(t.ready<t.list.length)continue;
      // The plain rider goes (2), in the rain the coat stays over the new one (3).
      data[o+7]=rain?3:2;
      t.list.forEach((s,i)=>{const m=t.bodies[i].mesh;if(s.turns)bend(t.bodies[i],s,data[o+6]);m.position.set(data[o],data[o+1],data[o+2]);m.rotation.set(data[o+5],data[o+3],data[o+4],'YXZ');m.visible=true;});
    }
    for(const [v,t] of taken)if(t.used!==frame){for(const o of t.bodies)if(o)o.mesh.visible=false;if(taken.size>q.most*2+3&&t.ready===t.list.length){drop(t);taken.delete(v);}}
  }
  // Seats are told in the world's measure; a smaller body is bent in its own.
  function bend(body,s,turn){
    const seat=s.seat(turn),to=seat.hips?.isVector3?seat:plain(seat),k=1/(s.size??1);
    if(k!==1)for(const key of ['hips','chest','hands','feet'])for(const p of [to[key]].flat())p.multiplyScalar(k);
    sit(body,to);
  }
  return {
    step(){
      frame++;if(!ready())return;if(!level()){plainAgain();return;}
      if(!pool?.parent)pool=scene.children.find(o=>o.name==='vehicles');const now=pool?.userData.now;
      for(const o of scene.children)if(o.visible&&o.name.startsWith('Ride-')){const id=o.name.slice(5);if(OWN[id])bike(id,o);else if(id==='skate')skate(o,now?.eye);}
      if(now)traffic(now.data,now.shown,now.cars,now.eye,now.rain.value>.5,now.cols);
    }
  };
}
