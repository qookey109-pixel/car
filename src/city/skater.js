// The skateboard and who stands on it: our own shapes, no maker's
// mark. The rider is a handful of rounded limbs posed anew every frame from where feet,
// hips and hands should be, so knees bend, arms swing out and the back foot kicks along.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const DECK=.135,HOODIE=0xf0b429,JEANS=0x2c3b5e,SKIN=0xd9a47f,SHOE=0xf4f1ea,CAPE=0x5cc4b0,LEG=.43,ARM=[.29,.27],PI=Math.PI;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),mix=(a,b,k)=>a+(b-a)*k,smooth=k=>{k=Math.max(0,Math.min(1,k));return k*k*(3-2*k);};
function tinted(g,hex){g=g.index?g.toNonIndexed():g;const c=new THREE.Color(hex),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;}
const put=(g,x,y,z)=>{g.translate(x,y,z);return g;};

// Deck with both ends kicked up, two trucks and four wheels; origin on the ground below it.
function boardMesh(material){
  const list=[],outline=new THREE.Shape(),w=.115,l=.31;
  outline.moveTo(-w,-l);outline.lineTo(-w,l);outline.absarc(0,l,w,PI,0,true);outline.lineTo(w,-l);outline.absarc(0,-l,w,0,-PI,true);
  // Drawn flat, then the ends are bent upward past the trucks.
  const deck=(y,thick,hex,grow=0)=>{
    const g=new THREE.ExtrudeGeometry(outline,{depth:thick,bevelEnabled:false,curveSegments:8,steps:1});g.rotateX(PI/2);g.translate(0,y,0);if(grow)g.scale(1-grow,1,1-grow*.3);
    const p=g.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i),over=Math.max(0,Math.abs(z)-.27);p.setY(i,p.getY(i)+over*.42);}g.computeVertexNormals();g.deleteAttribute('uv');list.push(tinted(g,hex));
  };
  deck(DECK,.012,0x24272b);deck(DECK-.012,.014,0xd9482b);
  for(const z of [-.225,.225]){
    list.push(tinted(put(new THREE.BoxGeometry(.05,.035,.07),0,DECK-.043,z),0xb9c0c4),tinted(put(new THREE.BoxGeometry(.17,.022,.03),0,.047,z),0xb9c0c4));
    for(const x of [-.095,.095]){const g=new THREE.CylinderGeometry(.036,.036,.045,12);g.rotateZ(PI/2);list.push(tinted(put(g,x,.036,z),0xf6e7b0));}
  }
  return new THREE.Mesh(mergeGeometries(list.map(g=>{g.deleteAttribute('uv');return g.index?g.toNonIndexed():g;})),material);
}
// 三蘆 in brush letters under the deck, seen when the board turns over.
function underside(){
  const c=document.createElement('canvas');c.width=128;c.height=384;const g=c.getContext('2d');
  g.fillStyle='#d9482b';g.fillRect(0,0,128,384);g.fillStyle='#ffd34d';g.beginPath();g.arc(64,192,54,0,7);g.fill();g.fillStyle='#a81f1c';g.textAlign='center';g.textBaseline='middle';g.font='900 104px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';g.fillStyle='#fff6e0';g.fillText('三',64,70);g.fillText('蘆',64,316);
  g.fillStyle='#a81f1c';g.font='900 64px "PingFang TC","Noto Sans TC",sans-serif';g.fillText('溜',64,196);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(.2,.4),new THREE.MeshStandardMaterial({map,roughness:.6}));m.rotation.x=PI/2;m.position.y=DECK-.0275;return m;
}
function headMesh(material){
  const list=[],ball=(r,hex,at,s=[1,1,1],n=16)=>{const g=new THREE.SphereGeometry(r,n,Math.ceil(n*.7));g.scale(...s);g.computeVertexNormals();g.deleteAttribute('uv');list.push(tinted(put(g,...at),hex));};
  ball(.105,SKIN,[0,0,0],[.92,1.12,1]);ball(.13,0x1f8f86,[0,.045,.012],[.98,.86,1.1],22);
  const brim=new THREE.CylinderGeometry(.137,.14,.022,22);brim.scale(.98,1,1.12);brim.deleteAttribute('uv');list.push(tinted(put(brim,0,.03,.01),0x176f68));
  for(const s of [-1,1])ball(.013,0x22252a,[.04*s,-.01,-.098],[1,1.2,.6],8);
  for(const z of [-.05,.02,.09]){const g=new THREE.BoxGeometry(.035,.012,.045);g.deleteAttribute('uv');list.push(tinted(put(g,0,.155,z),0x123f3c));}
  return new THREE.Mesh(mergeGeometries(list.map(g=>g.index?g.toNonIndexed():g)),material);
}
// Barrel, wider head and a lens that glows; it shines toward -z.
function torchMesh(material){
  const list=[],tube=(r0,r1,l,z,hex)=>{const g=new THREE.CylinderGeometry(r0,r1,l,14);g.rotateX(-PI/2);g.deleteAttribute('uv');list.push(tinted(put(g,0,0,z),hex));};
  tube(.019,.019,.14,.02,0x24282c);tube(.034,.021,.045,-.07,0x24282c);tube(.036,.036,.022,-.1,0xd9482b);
  const torch=new THREE.Group(),lens=new THREE.Mesh(new THREE.CircleGeometry(.031,16),new THREE.MeshBasicMaterial({color:0xffffff}));lens.rotation.y=PI;lens.position.z=-.112;torch.add(new THREE.Mesh(mergeGeometries(list),material),lens);torch.name='Torch';return torch;
}
// Middle joint of a limb from a to b that bends toward pole.
function joint(a,b,l1,l2,pole,out){
  const d=b.clone().sub(a),far=Math.min(l1+l2-1e-3,Math.max(.05,d.length()));d.normalize();
  const k=Math.max(-1,Math.min(1,(l1*l1+far*far-l2*l2)/(2*l1*far))),side=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();
  return out.copy(a).addScaledVector(d,l1*k).addScaledVector(side,l1*Math.sqrt(1-k*k));
}

export function buildSkater(){
  const paint=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6}),cloth=new THREE.MeshStandardMaterial({roughness:.85});
  const group=new THREE.Group(),tilt=new THREE.Group(),board=new THREE.Group(),rider=new THREE.Group(),head=headMesh(paint);head.name='Head';
  board.add(boardMesh(paint),underside());board.rotation.order=rider.rotation.order='YXZ';
  const colours=[JEANS,JEANS,JEANS,JEANS,HOODIE,HOODIE,HOODIE,HOODIE,HOODIE,JEANS,SHOE,SHOE,SKIN,SKIN,SKIN,HOODIE,CAPE,CAPE],limbs=new THREE.InstancedMesh(new THREE.CapsuleGeometry(1,2,4,10),cloth,colours.length);
  // In the rain a thin knee-long poncho goes over everything: two more limbs, wider than
  // the body, and sleeves in its colour.
  let pour=false,lit=false;
  const wear=on=>{pour=on;cloth.roughness=on?.4:.85;colours.forEach((c,i)=>limbs.setColorAt(i,new THREE.Color(on&&c===HOODIE?CAPE:c)));limbs.instanceColor.needsUpdate=true;limbs.count=colours.length-(on?0:2);};wear(false);
  // A flashlight for the leading hand, taken out when it gets dark.
  const torch=torchMesh(paint);torch.visible=false;rider.add(torch);
  const light=on=>{lit=on;torch.visible=on;};
  const shade=new THREE.Mesh(new THREE.CircleGeometry(.5,20),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.34,depthWrite:false}));shade.rotation.x=-PI/2;shade.position.y=.028;
  rider.add(limbs,head);rider.name='skater';tilt.add(board,rider);group.add(shade,tilt);
  // Where things are now, eased toward where they should be.
  const now={hip:.7,crouch:.12,front:V(.2,1,-.4),back:V(0,1,.45),lean:.05,sit:0,kick:0,cycle:0,time:0,push:0};
  const m=new THREE.Matrix4(),x=V(),y=V(),z=V(),mid=V(),knee=V(),elbow=V();let n=0;
  // One capsule from a to b, r wide, optionally flattened along its own side.
  const limb=(a,b,r,flat=1,side=null)=>{
    y.copy(b).sub(a);const l=y.length()||1e-3;y.divideScalar(l);x.copy(side??(Math.abs(y.x)<.9?V(1,0,0):V(0,0,1)));x.addScaledVector(y,-x.dot(y)).normalize();z.crossVectors(x,y);
    mid.copy(a).add(b).multiplyScalar(.5);m.makeBasis(x.multiplyScalar(r*flat),y.multiplyScalar((l+r*1.2)/4),z.multiplyScalar(r)).setPosition(mid);limbs.setMatrixAt(n++,m);
  };
  function pose(dt,{mode='roll',h=0,vy=0,flip=null,spin=null,turn=0,bail=0,land=0,speed=0,push=false,steer=0}={}){
    const ease=1-Math.exp(-13*dt),air=mode==='air',grind=mode==='grind',down=mode==='bail';now.time+=dt;
    // Kicking along: the back foot reaches for the road and sweeps past.
    now.push+=((push&&mode==='roll'&&speed<13?1:0)-now.push)*(1-Math.exp(-7*dt));if(now.push>.02)now.cycle=(now.cycle+dt*1.15)%1;else now.cycle=0;
    const c=now.cycle,kick=now.push*(c<.18?smooth(c/.18):c<.5?1:c<.7?1-smooth((c-.5)/.2):0),sweep=c<.18?-.18:c<.5?mix(-.18,.62,(c-.18)/.32):.62;
    const want=down?0:grind?.3+Math.sin(now.time*7)*.015:air?.2+.16*Math.max(0,1-Math.abs(vy)/5):.1+Math.min(.13,speed*.009)+land*.26+Math.abs(steer)*.07-now.push*.03;
    now.crouch+=(want-now.crouch)*(land>.6?Math.min(1,ease*2.4):ease);now.sit=down?smooth(bail<.2?bail/.2:bail>.75?(1-bail)/.25:1):Math.max(0,now.sit-dt*5);
    const sit=now.sit,hipY=mix(.83-now.crouch,.03,sit),wobble=grind?Math.sin(now.time*9)*.05:0;
    const hips=V(mix(-.05-now.crouch*.28,-.42,sit),hipY,.02-kick*.06),chest=V(hips.x+mix(.07+now.crouch*.42,-.13,sit),hipY+mix(.5-now.crouch*.18,.42,sit),-.03+wobble);
    const free=air||grind,F=down?V(-.5,.02,-.36):free?V(chest.x+.08,chest.y+.18+wobble*2,-.62):V(chest.x+.2,chest.y-.3,-.4-kick*.08),B=down?V(-.62,.02,.36):free?V(chest.x-.02,chest.y+.24-wobble*2,.6):V(chest.x+.02,chest.y-.26+kick*.08,.46-kick*.1);
    if(lit&&!down)F.set(chest.x+.2,chest.y-.12+(free?.12:0),-.5);
    const swing=1-Math.exp(-(free?16:9)*dt);now.front.lerp(F,swing);now.back.lerp(B,swing);
    // Ankles above the deck; the kicking or tumbling feet are on the road, a deck lower.
    const f=V(mix(0,.16,sit),mix(.075,-.05,sit),mix(-.215,-.24,sit)),b=V(mix(mix(0,.2,kick),.12,sit),mix(mix(.075,.075-DECK+.012,kick),-.05,sit),mix(mix(.225,sweep,kick),.26,sit));
    const pole=V(1,.1,0);n=0;
    const hf=V(hips.x,hips.y,hips.z-.085),hb=V(hips.x,hips.y,hips.z+.085),toes=V(1,0,0),across=V(0,0,1);
    joint(hf,f,LEG,LEG-.02,V(1,sit,-.35),knee);const kf=knee.clone();joint(hb,b,LEG,LEG-.02,V(1,sit,.35),knee);const kb=knee.clone();
    limb(hf,kf,.082);limb(hb,kb,.082);limb(kf,f,.06);limb(kb,b,.06);
    const sf=V(chest.x-.01,chest.y,chest.z-.19),sb=V(chest.x-.01,chest.y,chest.z+.19),arms=[];
    for(const [s,hand,k] of [[sf,now.front,-1],[sb,now.back,1]]){const e=hand.clone();const d=e.clone().sub(s);if(d.length()>.545)e.copy(s).addScaledVector(d.normalize(),.545);joint(s,e,...ARM,V(-.55,-.8,.2*k),elbow);arms.push([s,elbow.clone(),e]);}
    limb(arms[0][0],arms[0][1],.056);limb(arms[1][0],arms[1][1],.056);limb(arms[0][1],arms[0][2],.047);limb(arms[1][1],arms[1][2],.047);
    limb(V(hips.x+.01,hips.y+.08,hips.z),V(chest.x,chest.y+.02,chest.z),.125,1.45,across);limb(V(hips.x,hips.y-.01,hips.z),V(hips.x,hips.y+.07,hips.z),.115,1.35,across);
    // Shoes lie across the board, toes over its edge; a kicking foot points ahead.
    for(const [a,k] of [[f,0],[b,kick]]){const way=toes.clone().multiplyScalar(1-k).add(V(0,0,-k)).normalize();limb(V(a.x-way.x*.055,a.y-.04,a.z-way.z*.055),V(a.x+way.x*.11,a.y-.045,a.z+way.z*.11),.044,1.15,V(way.z,0,-way.x));}
    for(const a of arms){const d=a[2].clone().sub(a[1]).normalize();limb(a[2],a[2].clone().addScaledVector(d,.05),.046);}
    // It keeps pointing down the road while the rider turns.
    if(lit){torch.position.copy(arms[0][2]).add(V(0,.02,-.03));torch.rotation.set(-.1,-turn,0,'YXZ');}
    limb(V(chest.x,chest.y+.07,chest.z),V(chest.x+.035,chest.y+.17,chest.z-.005),.052);limb(V(chest.x-.05,chest.y+.095,chest.z-.085),V(chest.x-.05,chest.y+.095,chest.z+.085),.062);
    if(pour){const hem=V(mix(hips.x+(kf.x+kb.x)/2,hips.x*2+.3,sit)*.5+.02,hips.y-mix(.24,.02,sit),hips.z);limb(V(chest.x,chest.y+.03,chest.z),V(hips.x+.01,hips.y,hips.z),.165,1.4,across);limb(V(hips.x+.01,hips.y+.04,hips.z),hem,.19,1.38,across);}
    // For the modelled rider (fineSit.js): the same joints. While it is there only the poncho of
    // all these limbs is still drawn.
    rider.userData.to={hips,chest,hipAt:[hf,hb],knees:[kf,kb],feet:[f,b],shoulders:[sf,sb],elbows:[arms[0][1],arms[1][1]],hands:[arms[0][2],arms[1][2]],turn:Math.atan2(Math.sin(turn),Math.cos(turn)),pour};
    const worn=rider.userData.fine;head.visible=!worn;if(worn)for(let i=0;i<colours.length-2;i++)limbs.setMatrixAt(i,m.makeScale(0,0,0));
    limbs.instanceMatrix.needsUpdate=true;
    head.position.set(chest.x+.05,chest.y+.25,chest.z-.015);head.rotation.set(mix(0,-.25,sit),-Math.atan2(Math.sin(turn),Math.cos(turn)),0);
    // The board leaves the feet for a moment when it turns over or round, and rolls away after a fall.
    const over=Math.sin(PI*Math.min(1,Math.max(flip??0,spin??0))),run=down?Math.sin(PI*Math.min(1,bail*1.05)):0;
    board.position.set(run*.25,h-over*.05,-run*1.5);board.rotation.set(air?Math.max(-.12,Math.min(.5,vy*.085))*Math.cos(turn):0,turn+(spin??0)*PI*2,(flip??0)*PI*2);
    rider.position.set(0,h+DECK+over*.17,0);rider.rotation.y=turn;
    const k=1/(1+h*.5);shade.scale.set(.62*k+.1,1.05*k,1);shade.material.opacity=.36*k;
  }
  pose(1,{});
  return {group,tilt,wheels:[],person:null,fork:null,pose,wear,light,torch};
}
