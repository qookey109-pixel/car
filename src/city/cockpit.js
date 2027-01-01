// The view from the seat. The street is drawn first with the ride's own body left out; the
// cabin follows as a small scene of its own measured from the eye, so it can be as close as
// it is and never cuts into a wall. One picture looking back serves all mirrors.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CABINS,SKIN,SWEEP,equip,forearm,hand} from './cabins.js';

const PI=Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,k)=>a+(b-a)*k,smooth=(a,b,x)=>{const k=clamp((x-a)/(b-a),0,1);return k*k*(3-2*k);};
const V=(...p)=>new THREE.Vector3(...p),ease=(rate,dt)=>1-Math.exp(-rate*dt);
// Widest field that still shows the street to both sides on an upright phone.
export const fieldFor=(fov,aspect)=>clamp(Math.max(fov,2*Math.atan(Math.tan(25*PI/180)/aspect)*180/PI),fov,88);

// ---- Wipers, as plain numbers: a stroke there and back takes `stroke` seconds, one starts
// every `every` seconds. The glass remembers nothing: how long ago a blade passed a spot
// follows from the clock, and that decides which drops are there.
export const WIPE=Object.freeze({rest:.05,arc:1.72,inner:.09});
export const wiperPace=w=>w.drops[0]<1000?{stroke:1.25,every:3,rate:.42}:w.drops[0]<2000?{stroke:1.05,every:1.25,rate:1.1}:{stroke:.78,every:.8,rate:2.3};
// Turn of the blade, 0 at rest .. 1 at the far end.
export const wiperAt=(t,stroke)=>t>=stroke?0:.5-.5*Math.cos(2*PI*t/stroke);
// covered: 0 open sky .. 1 under a bridge. Rain falls on the glass only in the open.
export function makeWet(){
  const s={clock:0,last:3,dry:1e3,open:0,wet:0,falling:0,strokes:0,pace:WIPE_IDLE,running:false};
  return Object.assign(s,{
    update(dt,w,covered=0){
      const rain=w.drops[0]>0,falling=rain&&covered<.5;
      if(falling){s.pace=wiperPace(w);if(s.dry>0){s.open=0;s.dry=0;}s.open+=dt;}else s.dry+=dt;
      s.wet+=((rain?1:s.dry>4?0:s.wet)-s.wet)*ease(rain?1.6:.5,dt);if(s.wet<.004&&!rain)s.wet=0;
      // On a visor the wind clears what is no longer replaced.
      s.falling+=((falling?1:0)-s.falling)*ease(falling?1.6:.7,dt);
      // The blades finish their stroke, then rest once nothing falls any more.
      s.running=falling||s.dry<3&&s.wet>0;s.clock+=dt;
      if(s.clock>=s.pace.every&&s.running){const over=s.clock-s.pace.every,next=over<dt?over:0;s.last=s.clock-next;s.clock=next;s.strokes++;}
      return s;
    }
  });
}
const WIPE_IDLE={stroke:1.25,every:3,rate:.42};

const GLASS_VERTEX=`attribute vec3 pane;varying vec3 vPane;void main(){vPane=pane;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
// pane.xy: metres along and up the glass; pane.z: 0 side window, 1 windscreen, 2 visor.
const GLASS_FRAGMENT=`uniform float uTime,uWet,uRate,uDry,uOpen,uClock,uLast,uStroke,uNight,uHaze,uFalling;uniform vec4 uBlade;uniform vec2 uHalf;uniform vec3 uSky,uRoad;varying vec3 vPane;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float since(vec2 p){
  float s=1e3;
  for(int i=0;i<2;i++){
    vec2 d=p-vec2(i==0?uBlade.x:uBlade.z,-.02);float r=length(d),k=(atan(d.y,d.x)-${WIPE.rest.toFixed(3)})/${WIPE.arc.toFixed(3)};
    if(r>${WIPE.inner.toFixed(3)}&&r<(i==0?uBlade.y:uBlade.w)&&k>0.&&k<1.){float a=uStroke*acos(1.-2.*k)/6.28318,b=uStroke-a;s=min(s,uClock>b?uClock-b:uClock>a?uClock-a:uClock+uLast-b);}
  }
  return s;
}
// Seconds of rain a spot has had since it was last wiped.
float rained(vec2 p){float s=since(p);return s>900.?s:uDry>0.?max(0.,s-uDry):min(s,uOpen);}
// A drop is a small lens: it shows the street upside down, sky below and road above.
vec4 bead(vec2 d,float alpha){float l=length(d);if(l>1.)return vec4(0.);float rim=smoothstep(.45,1.,l);vec3 c=mix(uRoad,uSky,smoothstep(-.55,.75,-d.y))*(1.-.5*rim);c+=(uSky*.6+vec3(.5,.42,.3)*uNight)*smoothstep(.34,.1,length(d-vec2(-.28,.36)));return vec4(c,(1.-smoothstep(.8,1.,l))*alpha*(1.-.35*uNight));}
vec4 over(vec4 a,vec4 b){float o=b.a+a.a*(1.-b.a);return o<.001?vec4(0.):vec4((b.rgb*b.a+a.rgb*a.a*(1.-b.a))/o,o);}
vec4 drops(vec2 p,float cell,float lo,float hi,float seed,float share){
  vec2 g=p/cell,id=floor(g),f=g-id;float a=h(id+seed),b=h(id+seed+7.7),c=h(id+seed+3.1),q=h(id+seed+9.4);vec2 at=.32+.36*vec2(a,b);float r=mix(lo,hi,c*c);vec2 d=(f-at)/r;d.y*=.86;
  if(dot(d,d)>1.||q>share)return vec4(0.);
  float full=vPane.z>.5?1.-exp(-rained((id+at)*cell)*uRate):1.;float grow=smoothstep(q/share*.9,q/share*.9+.12,full);
  return grow<.02?vec4(0.):bead(d/mix(.45,1.,grow),.86*uWet);
}
// Now and then one gathers weight and runs down, leaving a thin trail.
vec4 runner(vec2 p){
  float cell=.058,x=p.x/cell,i=floor(x),k=h(vec2(i,4.)),y=p.y+uTime*(.05+.07*k)+k*5.,j=floor(y/.42),q=h(vec2(i,j));if(q>.42)return vec4(0.);
  float cx=.5+.22*sin(p.y*31.+q*40.)*(1.-.4*k),fy=y-j*.42;vec2 d=vec2((fract(x)-cx)*cell,fy-.05)/vec2(.0052,.0075);
  if(vPane.z>.5&&rained(p)*uRate<1.1)return vec4(0.);
  vec4 b=bead(d,.9*uWet);if(b.a>0.)return b;float trail=smoothstep(.0026,.0008,abs(fract(x)-cx)*cell)*step(.055,fy)*smoothstep(.3,.05,fy);return vec4(uSky*.9,trail*.3*uWet);
}
vec4 visor(vec2 p){
  float cell=.021;vec2 g=p/cell,id=floor(g);float k=h(id+1.3),t=uTime/(4.+5.*k)+k*9.,n=floor(t),age=fract(t),q=h(id+n*.73),edge=length((id+.5)*cell/uHalf);
  if(q>.42*uFalling*mix(.3,1.,smoothstep(.25,.9,edge)))return vec4(0.);
  vec2 at=vec2(.34+.32*h(id+n),.34+.32*h(id-n)),d=(g-id-at)/mix(.09,.2,h(id+n*1.9));
  return bead(d,.62*smoothstep(0.,.03,age)*(1.-smoothstep(.82,1.,age)));
}
void main(){
  vec2 p=vPane.xy;vec4 c;
  if(vPane.z>1.5)c=visor(p);
  else{
    float wetness=vPane.z>.5?1.-exp(-rained(p)*uRate*.5):1.;c=vec4(uSky*.92,uHaze*wetness*uWet);
    #ifdef FINE
    c=over(c,drops(p,.0092,.14,.27,1.,.55));
    #endif
    c=over(c,drops(p+.004,.017,.13,.28,2.,.6));c=over(c,drops(p,.036,.1,.22,3.,.4));c=over(c,runner(p));
  }
  if(c.a<.004)discard;gl_FragColor=c;
  #include <colorspace_fragment>
}`;

export function makeCockpit({renderer,scene,camera,rides,car,fit,touch=false,calm=false}){
  equip(fit);
  const stage=new THREE.Scene(),eye=new THREE.PerspectiveCamera(60,1,.03,8),hemi=new THREE.HemisphereLight(0xffffff,0x777777,2),sun=new THREE.DirectionalLight(0xffffff,1);stage.add(hemi,sun,sun.target);
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.04}),paintwork=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.05}),rubber=new THREE.MeshBasicMaterial({color:0x0c0e10}),needle=new THREE.MeshBasicMaterial({color:0xff5a2a});
  // What is behind, small and only as far as it matters.
  const REAR=touch?{w:384,h:128,far:75,every:3}:{w:896,h:299,far:150,every:1},back=new THREE.PerspectiveCamera(27,REAR.w/REAR.h,.2,REAR.far),picture=new THREE.WebGLRenderTarget(REAR.w,REAR.h,{samples:touch?0:4,colorSpace:THREE.SRGBColorSpace}),mirror=new THREE.MeshBasicMaterial({map:picture.texture,color:0xe4ebee});
  const u={uTime:{value:0},uWet:{value:0},uRate:{value:1},uDry:{value:0},uOpen:{value:0},uClock:{value:0},uLast:{value:3},uStroke:{value:1},uNight:{value:0},uHaze:{value:0},uFalling:{value:0},uBlade:{value:new THREE.Vector4()},uHalf:{value:new THREE.Vector2(.3,.17)},uSky:{value:new THREE.Color()},uRoad:{value:new THREE.Color()}};
  const glass=new THREE.ShaderMaterial({uniforms:u,vertexShader:GLASS_VERTEX,fragmentShader:GLASS_FRAGMENT,defines:touch?{}:{FINE:1},transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
  const wet=makeWet(),cabins=new Map(),still=o=>{o.matrixAutoUpdate=false;o.updateMatrix();return o;};
  const load={calls:0,triangles:0};let lights=null,frame=0,active=null,speed=0,surge=0,steer=0,roll=0,look=0,side=0,height=null,rpm=.1,head=null;

  const shaded=(kit,low,high)=>{
    const g=mergeGeometries(kit.list),p=g.attributes.position,c=g.attributes.color;
    // Footwells and undersides get little light.
    for(let i=0;i<p.count;i++){const k=mix(.3,1,smooth(low,high,p.getY(i)));c.setXYZ(i,c.getX(i)*k,c.getY(i)*k,c.getZ(i)*k);}
    return g;
  };
  function pane(list){
    const v=[],a=[];for(const {quad,uv,kind} of list)for(const i of [0,1,2,0,2,3]){v.push(...quad[i]);a.push(...uv[i],kind);}
    const m=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3)).setAttribute('pane',new THREE.Float32BufferAttribute(a,3)),glass);m.renderOrder=5;m.frustumCulled=false;return still(m);
  }
  function build(id){
    if(cabins.has(id))return cabins.get(id);
    const spec=CABINS[id](),group=new THREE.Group(),c={spec,group,needles:[],arms:[],blades:[]};group.visible=false;
    group.add(still(new THREE.Mesh(shaded(spec.body,spec.low,spec.high),material)));if(spec.paint)group.add(still(new THREE.Mesh(mergeGeometries(spec.paint.list),paintwork)));
    // The part that is steered, with the hands on it.
    const column=new THREE.Group(),turn=new THREE.Group(),{at,tilt,kit}=spec.column;column.position.set(...at);column.rotation.x=tilt;column.add(turn);group.add(column);
    const inner=new THREE.Group();if(!spec.column.centre)inner.position.set(-at[0],-at[1],-at[2]);turn.add(inner);inner.add(still(new THREE.Mesh(mergeGeometries(kit.list),material)));c.turn=turn;c.column=column;
    spec.hands.forEach((h,i)=>{
      const s=i?1:-1,m=new THREE.Mesh(mergeGeometries(hand(s,spec.glove??SKIN).list),material);m.position.set(...h.at);m.rotation.set(...h.turn);inner.add(m);
      const sleeve=new THREE.MeshStandardMaterial({vertexColors:true,color:spec.sleeve,roughness:.9}),arm=new THREE.Mesh(mergeGeometries(forearm().list),sleeve);arm.matrixAutoUpdate=false;arm.frustumCulled=false;group.add(arm);c.arms.push({hand:m,arm,elbow:V(...h.elbow),sleeve});
    });
    // Dials: a painted face, needles just above it.
    {
      const {panel}=spec,map=new THREE.CanvasTexture(panel.canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
      const face=new THREE.MeshBasicMaterial({map,transparent:true}),box=new THREE.Group(),[w,h]=panel.size,W=panel.canvas.width,H=panel.canvas.height,k=w/W;box.position.set(...panel.at);box.rotation.x=panel.turn;box.add(new THREE.Mesh(new THREE.PlaneGeometry(w,h),face));c.face=face;
      for(const n of panel.needles){
        const l=n.r*k*.8,g=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([-.0,-l*.02,0,l,-l*.008,0,l,l*.008,0,-l*.18,l*.03,0,-l*.18,-l*.03,0,l,0,0],3));g.setIndex([4,1,2,4,2,3]);
        const m=new THREE.Mesh(g,needle);m.position.set((n.x-W/2)*k,(H/2-n.y)*k,.003);const cap=new THREE.Mesh(new THREE.CircleGeometry(n.r*k*.1,16),rubber);cap.position.copy(m.position).setZ(.0036);box.add(m,cap);c.needles.push({...n,mesh:m,from:n.from??SWEEP[0],to:n.to??SWEEP[1]});
      }
      if(panel.gear){
        const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;const s=panel.gear.size,m=new THREE.Mesh(new THREE.PlaneGeometry(s,s),new THREE.MeshBasicMaterial({map:t}));m.position.set(...panel.gear.at);box.add(m);
        c.gear={shown:null,show(n){if(this.shown===n)return;this.shown=n;const g=canvas.getContext('2d');g.fillStyle='#0b0d0f';g.fillRect(0,0,64,64);g.fillStyle='#7dffb0';g.font='800 54px "Helvetica Neue",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(String(n),32,35);t.needsUpdate=true;}};
      }
      (panel.parent?inner:group).add(box);
    }
    // Mirrors: each shows its own part of the one picture, left and right swapped.
    {
      const list=spec.mirrors.map(m=>{
        const [w,h]=m.size,g=m.round?new THREE.CircleGeometry(.5,28):new THREE.PlaneGeometry(1,1),q=g.attributes.uv,[a,b]=m.view,tall=Math.min(1,(b-a)*REAR.w/REAR.h/(w/h)),v0=.5-tall/2;
        for(let i=0;i<q.count;i++)q.setXY(i,mix(b,a,q.getX(i)),v0+tall*q.getY(i));g.scale(w,h,1);
        g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...m.turn)).setPosition(...m.at));return g;
      }),m=new THREE.Mesh(mergeGeometries(list),mirror);(spec.column.bars?inner:group).add(m);
    }
    if(spec.glass){
      const {low,high,half}=spec.glass.screen,L=V(...low),up=V(...high).sub(L),len=up.length(),dir=up.clone().normalize(),out=V(1,0,0).cross(dir).normalize(),quad=[[low,-half[0]],[low,half[0]],[high,half[1]],[high,-half[1]]].map(([p,x])=>[p[0]+x,p[1],p[2]]);
      const panes=[{quad,uv:[[-half[0],0],[half[0],0],[half[1],len],[-half[1],len]],kind:1}];
      for(const q of spec.glass.sides)panes.push({quad:q,uv:q.map(p=>[p[2]*1.0+5,p[1]+3]),kind:0});
      group.add(pane(panes));
      // Blades lie on the outside of the glass and turn in its plane.
      const plane=new THREE.Group();plane.matrixAutoUpdate=false;plane.matrix.makeBasis(V(1,0,0),dir,out).setPosition(L);group.add(plane);const outside=out.z<0?1:-1;
      for(const {u:x,len:l} of spec.glass.wipers){
        const arm=new THREE.BoxGeometry(l*.62,.012,.008),blade=new THREE.BoxGeometry(l-WIPE.inner,.007,.012),rib=new THREE.BoxGeometry(l*.5,.011,.006);arm.translate(l*.31,-.006,.012*outside);blade.translate((l+WIPE.inner)/2,0,.004*outside);rib.translate((l+WIPE.inner)/2,0,.012*outside);
        const m=new THREE.Mesh(mergeGeometries([arm,blade,rib]),rubber);m.position.set(x,-.02,.004*outside);plane.add(m);c.blades.push(m);
      }
      c.blade=spec.glass.wipers.flatMap(b=>[b.u,b.len]);
    }
    if(spec.visor)group.add(c.visor=pane([{quad:[[-.3,-.17,-.16],[.3,-.17,-.16],[.3,.17,-.16],[-.3,.17,-.16]],uv:[[-.3,-.17],[.3,-.17],[.3,.17],[-.3,.17]],kind:2}]));
    stage.add(group);cabins.set(id,c);return c;
  }
  // The ride's own outside, out of the picture while one sits in it.
  const hidden=[],hide=o=>{if(o?.visible){o.visible=false;hidden.push(o);}};
  function bare(id){
    if(id==='car'){for(const o of car.visualRoot.children)if(o!==car.headlight&&o!==car.headlightTarget&&!o.isLight)hide(o);for(const m of car.wheelInstances)hide(m);}
    else if(id==='skate')hide(rides.build(id).group.getObjectByName('Head'));
    else{hide(rides.build(id).group);hide(car.nitroGlow);}
  }
  const from=V(),to=V(),axis=V(),q=new THREE.Quaternion(),UP=V(0,1,0),size=V(),middle=V(),tone=new THREE.Color(),LAMPS=new THREE.Color(0xffc98a);
  function sit(id){active=id;height=null;speed=0;surge=0;roll=0;look=0;side=0;for(const [n,c] of cabins)c.group.visible=n===id;}
  return {
    stage,eye,back,wet,build,picture,load,get active(){return active;},
    // Leaves the seat; the street camera goes back to how the chase view had it.
    leave(){if(!active)return;active=null;camera.near=.35;renderer.info.autoReset=true;camera.rotation.order='XYZ';camera.updateProjectionMatrix();},
    // Puts the street camera at the eye. p: player with yaw, s: how the ride moves.
    aim(dt,p,{gear=null,revs=null,trick=null,snap=false}={}){
      const id=rides.id,pos=car.position,v=car.velocity;if(active!==id)sit(id);if(snap)height=null;
      const along=v.x*p.fx+v.z*p.fz,fast=Math.hypot(v.x,v.z),first=height===null;
      if(dt>0){const a=clamp((along-speed)/dt,-30,30);surge+=(a-surge)*(first?0:ease(7,dt));}speed=along;
      const st=clamp(car.drive.steer??0,-1,1);steer+=(st-steer)*(first?1:ease(14,dt));
      // Glance into the bend, and toward where a slide is taking the ride.
      const slide=along>6?Math.atan2(-v.x*p.fz+v.z*p.fx,along):0;look+=((calm?0:st*.055*Math.min(1,fast/6))-clamp(slide,-.8,.8)*.28-look)*(first?1:ease(5,dt));
      const c=id==='skate'?null:build(id);if(c)c.group.visible=true;const two=id!=='car'&&id!=='van',lean=id==='car'?car.drive.roll??0:id==='skate'?0:rides.lean,k=calm?.25:1,fell=two?rides.spill??0:0;roll+=((lean*(two?.42:1)+fell*1.05)*k-roll)*(first?1:ease(12,dt));
      const y=Math.max(0,pos.y-.72);height=height===null?y:height+(y-height)*ease(9,dt);
      camera.rotation.order='YXZ';let tip;
      if(id==='skate'){
        head??=rides.build(id).group.getObjectByName('Head');head.updateWorldMatrix(true,false);from.setFromMatrixPosition(head.matrixWorld);side+=((trick?.h??0)*.05-side)*ease(6,dt);
        // The arms that keep the balance come into the picture in the air and on a rail.
        camera.position.set(from.x+p.fx*.03,from.y+.05,from.z+p.fz*.03);tip=-.33-side;
      }else{
        // Thrown over by a hard crash, the rider lies beside the bike for a moment.
        const [ex,ey,ez]=c.spec.eye,shift=two?-Math.sin(rides.lean)*.24*k-fell*.35*k:0,s=Math.sin(p.yaw),n=Math.cos(p.yaw),x=ex+shift;
        camera.position.set(pos.x+x*n+ez*s,height+ey-(two?(1-Math.cos(rides.lean))*.45*k+Math.abs(fell)*(ey-.62)*k:0),pos.z-x*s+ez*n);tip=c.spec.pitch;
      }
      const nod=k*clamp(surge*.0021,-.03,.018);
      camera.rotation.set(tip+nod*(id==='skate'?0:1),p.yaw+look,roll);
      const fov=fieldFor((c?.spec.fov??76)+(calm?0:6*Math.min(1,fast/50)+(car.nitroActive?4:0)),camera.aspect);
      camera.fov+=(fov-camera.fov)*(first?1:ease(5,dt));camera.near=.14;camera.updateProjectionMatrix();if(!c)return;
      eye.fov=camera.fov;eye.aspect=camera.aspect;eye.updateProjectionMatrix();eye.rotation.order='YXZ';eye.rotation.set(tip,look,0);
      // The body gives a little under braking and in bends.
      eye.position.set(k*clamp(car.drive.yawRate?-car.drive.yawRate*fast*.0011:0,-.02,.02),0,k*clamp(surge*.0016,-.03,.02));
      // Bars, hands and needles.
      const {spec}=c;
      if(spec.column.bars){c.turn.rotation.y=steer*spec.column.turn*Math.max(.14,1-Math.abs(along)/22);c.column.rotation.z=(rides.lean*k-roll)*.32*(1-Math.abs(fell));}else c.turn.rotation.z=steer*spec.column.turn;
      c.group.updateMatrixWorld(true);
      for(const a of c.arms){
        from.set(0,.01,.082).applyMatrix4(a.hand.matrixWorld);to.copy(a.elbow);axis.copy(to).sub(from);const l=axis.length();q.setFromUnitVectors(UP,axis.divideScalar(l));a.arm.matrix.compose(from,q,size.set(1,l,1));a.arm.matrixWorldNeedsUpdate=true;
      }
      // The coupé and the scooter have no gearbox to read, so theirs is made up.
      const tops=[11,19,28,39,62],g=tops.findIndex(t=>Math.abs(along)<t*.96),want=revs??(id==='scooter'?.2+.7*Math.min(1,Math.abs(along)/24):.14+.72*Math.abs(along)/tops[g<0?4:g]);rpm+=(want-rpm)*(first?1:ease(9,dt));
      for(const n of c.needles)n.mesh.rotation.z=mix(n.from,n.to,n.read?clamp(n.read==='rpm'?rpm:fast*3.6/n.max,0,1.04):n.fixed);
      if(gear!==null)c.gear?.show(gear);
      // A raincoat on two wheels when it pours, as seen from outside.
      for(const a of c.arms)a.sleeve.color.setHex(rides.pour&&spec.coat||spec.sleeve);
    },
    // The three pictures of a frame. sky: the weather in force, dark: 0 day .. 1 night.
    draw(dt,p,{sky,dark=0,covered=0,lite=false,wind=0,lift=1}){
      const id=rides.id,c=id==='skate'?null:cabins.get(id),info=renderer.info;info.autoReset=false;info.reset();bare(id);
      wet.update(dt,sky,covered);
      if(!c)load.calls=load.triangles=0;
      if(c&&frame++%(lite?REAR.every*2:REAR.every)===0){
        // Small things on the house fronts are lost at this size, and on a phone the shops farther
        // back too: the plain houses behind them stay.
        const kept=hidden.length,[,ry,rz]=c.spec.rear,fog=scene.fog,near=fog.near,far=fog.far;back.position.set(car.position.x-p.fx*rz,ry,car.position.z-p.fz*rz);
        // On a phone only what lies ahead of a market is there, none of which the mirror sees.
        if(touch)for(const o of scene.children)if(o.name==='markets'||o.name==='market air')hide(o);
        for(const o of scene.children)if(o.isGroup&&o.visible){
          for(const m of o.children)if(m.name==='detail'||m.name==='rooms')hide(m);
          const b=touch&&o.children.find(m=>m.name==='solid')?.geometry;if(b){b.boundingSphere??b.computeBoundingSphere();const q=b.boundingSphere.center,x=q.x-back.position.x,z=q.z-back.position.z;if(Math.hypot(x,z)>58||x*p.fx+z*p.fz>45)hide(o);}
        }
        back.rotation.order='YXZ';back.rotation.set(-.035,p.yaw+PI,0);
        fog.near=Math.min(near,REAR.far*.45);fog.far=Math.min(far,REAR.far);const ratio=renderer.getRenderTarget();renderer.setRenderTarget(picture);renderer.render(scene,back);renderer.setRenderTarget(ratio);load.calls=info.render.calls;load.triangles=info.render.triangles;fog.near=near;fog.far=far;
        while(hidden.length>kept)hidden.pop().visible=true;
      }
      renderer.render(scene,camera);while(hidden.length)hidden.pop().visible=true;
      if(!c)return;
      // The light of the street, dimmer inside.
      lights??={hemi:scene.children.find(o=>o.isHemisphereLight),sun:scene.children.find(o=>o.isDirectionalLight)};
      const closed=!c.spec.column.bars;hemi.color.copy(lights.hemi.color);hemi.groundColor.copy(lights.hemi.groundColor);hemi.intensity=lights.hemi.intensity*(closed?.62:.9)*lift;sun.color.copy(lights.sun.color);sun.intensity=lights.sun.intensity*(closed?.42:.85)*(1-covered*.8);
      sun.position.copy(lights.sun.position).sub(lights.sun.target.position).normalize().applyAxisAngle(UP,-p.yaw).multiplyScalar(5);
      c.face.color.setScalar(mix(.82,1.12,dark));needle.color.setHex(0xff5a2a).multiplyScalar(mix(.85,1.25,dark));mirror.color.setScalar(mix(.93,.8,dark));
      const pace=wet.pace;u.uTime.value=(u.uTime.value+dt)%900;u.uWet.value=wet.wet;u.uFalling.value=wet.falling<.02?0:wet.falling;u.uRate.value=pace.rate;u.uDry.value=wet.dry;u.uOpen.value=wet.open;u.uClock.value=wet.clock;u.uLast.value=wet.last;u.uStroke.value=pace.stroke;u.uNight.value=dark;u.uHaze.value=.05+.035*pace.rate;
      tone.copy(scene.fog.color);u.uSky.value.copy(tone).multiplyScalar(1.12);u.uSky.value.lerp(LAMPS,dark*.16);u.uRoad.value.copy(tone).multiplyScalar(mix(.2,.7,dark));
      const swing=wiperAt(wet.clock,pace.stroke);for(const b of c.blades)b.rotation.z=WIPE.rest-.02+swing*WIPE.arc;if(c.blade)u.uBlade.value.fromArray(c.blade);
      for(const o of c.group.children)if(o.material===glass)o.visible=wet.wet>0;
      renderer.autoClear=false;renderer.clearDepth();renderer.render(stage,eye);renderer.autoClear=true;
    }
  };
}
