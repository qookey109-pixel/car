// What can be driven in the open city besides the white coupé: a geared street bike
// (檔車), an ordinary scooter (一般摩托車), the Hoohoo delivery van and a skateboard that
// does tricks (tricks.js, drawn by skater.js). All of them are our own
// designs, with no maker's shape, badge or livery. The planar drive model and the
// suspension stay the shared ones; a ride brings its own numbers, box and looks.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export const RIDES=Object.freeze({
  car:{name:'白色跑車',note:'什麼都會一點，甩尾最順',half:[.93,.34,1.9],mass:1200,track:null,back:8,up:4,drive:{acceleration:5.4}},
  moto:{name:'檔車',note:'起步最猛，過彎壓得低，可以自己打檔',half:[.36,.34,1.02],mass:260,track:.34,back:5.4,up:2.75,lean:.82,
    drive:{acceleration:6.2,accelFade:.6,maxSpeed:46,brake:22,steerSpeed:2.55,steerRise:.2,steerReturn:.13,highSpeedSteer:.3,lateralFriction:.8,driftSteer:1.2,reverseMax:2.5}},
  scooter:{name:'一般摩托車',note:'輕巧好鑽，巷子裡最靈活',half:[.36,.34,.92],mass:190,track:.34,back:5,up:2.7,lean:.66,
    drive:{acceleration:3.3,accelFade:.6,maxSpeed:27,brake:17,steerSpeed:3,steerRise:.15,steerReturn:.1,highSpeedSteer:.52,lateralFriction:.78,driftSteer:1.15,reverseMax:2}},
  van:{name:'Hoohoo 小貨車',note:'又高又重，轉彎慢慢來',half:[.86,.5,2.1],mass:2400,track:.72,back:9,up:4.9,lean:-.085,
    drive:{acceleration:2.4,accelFade:.5,maxSpeed:31,brake:14,steerSpeed:1.8,steerRise:.28,steerReturn:.15,highSpeedSteer:.42,driftFriction:.93,driftSteer:1.12,reverseMax:8}},
  skate:{name:'滑板',note:'會跳、會翻板，落在粉紅欄杆上會滑，連著做分數往上加',half:[.36,.34,.62],mass:75,track:.34,back:4.5,up:2.35,lean:.4,
    drive:{acceleration:1.8,accelFade:.55,maxSpeed:7,brake:12,drag:.998,steerSpeed:2.9,steerRise:.14,steerReturn:.1,highSpeedSteer:.8,lateralFriction:.82,driftFriction:.955,driftSteer:1.3,reverseMax:1.5,boostCap:1.4,boostAccel:2.6}}
});
// How long a two-wheeler lies on its side after a hard crash, and how far over it is.
export const SPILL=1.6;
export const spillAt=t=>{if(t<=0||t>=SPILL)return 0;const k=t<.24?t/.24:t>SPILL-.5?(SPILL-t)/.5:1;return k*k*(3-2*k);};
export const rideOf=id=>RIDES[id]?id:'car';
// Best times are kept per ride; the coupé keeps the plain route name.
export const recordId=(route,ride)=>ride==='car'?route:`${route}@${ride}`;

export function makeRides(scene,car){
  const paint=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.08}),cloth=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}),vinyl=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.34}),lamp=new THREE.MeshBasicMaterial({color:0x7a1016}),models=new Map();
  // How they look is in rideShapes.js; load() has to have finished before build() or use().
  let shapes=null,loading=null;
  const load=()=>loading??=import('./rideShapes.js').then(m=>{shapes=m;},e=>{loading=null;throw e;});
  let id='car',pour=false,lean=0,spin=0,over=0,restY=null;
  const body=car.chassisBody,inertia=body.inertia.clone(),carWheels=car.vehicle.wheelInfos.map(w=>w.chassisConnectionPointLocal.clone()),base={...car.driveParams,cornerKeep:1};
  // Raincoats go on when it rains and stay on until the weather is dry again.
  const dress=person=>{person.children[0].visible=!pour;person.children[1].visible=pour;};
  function build(name){
    if(models.has(name))return models.get(name);
    if(name==='skate'){const model=shapes.buildSkater();model.wear(pour);model.group.name='Ride-skate';model.group.visible=false;model.group.traverse(o=>{o.frustumCulled=false;});scene.add(model.group);models.set(name,model);return model;}
    const {wheel,mergeGeometries,paintLivery}=shapes,spec=shapes.SHAPES[name](),group=new THREE.Group(),tilt=new THREE.Group(),wheels=[];group.name='Ride-'+name;group.add(tilt);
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
  // The coupé's own parts, hidden while something else is driven; the light belongs to
  // whatever is in use (headlights.js).
  // Pieces merged into one batch are already hidden and must stay so.
  const own=car.visualRoot.children.filter(o=>o!==car.headlight&&o!==car.headlightTarget&&o!==car.underglowLight&&o.visible&&o.name!=='BrakeLights'&&o!==car.nitroGlow);
  return {
    own,load,get loaded(){return Boolean(shapes);},get id(){return id;},get spec(){return RIDES[id];},build,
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
      lean=0;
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
