// Running into things on the street, worked out flat on the ground: a car that is hit is
// shoved away and drives back into its lane, a scooter goes down with its rider, someone on
// foot falls and bleeds if it was a hard one, a cement pole does not give way.
// Plain numbers only, so it runs under node; main.js hands the result on to the driven box.
import {distance} from '../sanchong/courses.js';
import {makeSpacing} from './spacing.js';

// Kilograms. What the player drives brings its own (rides.js).
export const MASS=Object.freeze({car:1350,truck:1900,bus:12000,scooter:190,person:68});
// Speeds in m/s that part a touch from a fall, and a fall from being thrown.
export const FALL=Object.freeze({sit:1.3,thrown:3.6,most:9.5,scooter:1.2,shove:.55});
// Every model of vehicle has its own weight (models.js).
const weight=v=>v.mass??MASS[v.kind];
const BOUNCE=.24,RUB=.25,GRAVITY=9.8,SKID={along:5.6,across:8.2,scooter:5,person:6.6,spin:2.6};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),ease=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t;

// ---- Turned boxes. hw and hl are half the width and half the length; forward is local -z.
const axes=b=>{const s=Math.sin(b.yaw),c=Math.cos(b.yaw);return [c,-s,s,c];};
// How two boxes overlap: the way out of it (from a to b), how deep, and where they touch.
export function touch(a,b){
  const dx=b.x-a.x,dz=b.z-a.z,A=axes(a),B=axes(b);if(Math.hypot(dx,dz)>Math.hypot(a.hw,a.hl)+Math.hypot(b.hw,b.hl))return null;
  let best=null;
  for(const [x,z] of [[A[0],A[1]],[A[2],A[3]],[B[0],B[1]],[B[2],B[3]]]){
    const d=dx*x+dz*z,ra=a.hw*Math.abs(A[0]*x+A[1]*z)+a.hl*Math.abs(A[2]*x+A[3]*z),rb=b.hw*Math.abs(B[0]*x+B[1]*z)+b.hl*Math.abs(B[2]*x+B[3]*z),depth=ra+rb-Math.abs(d);
    if(depth<=0)return null;if(!best||depth<best.depth-1e-6)best={depth,nx:d<0?-x:x,nz:d<0?-z:z};
  }
  // The touching spot: corners of one box that lie in the other, averaged.
  let x=0,z=0,n=0;const add=(p,q,Q)=>{for(const u of [-1,1])for(const v of [-1,1]){const cx=p.x+Q[0]*p.hw*u+Q[2]*p.hl*v,cz=p.z+Q[1]*p.hw*u+Q[3]*p.hl*v,ex=cx-q.x,ez=cz-q.z,W=q===a?A:B;if(Math.abs(ex*W[0]+ez*W[1])<=q.hw+.03&&Math.abs(ex*W[2]+ez*W[3])<=q.hl+.03){x+=cx;z+=cz;n++;}}};
  add(a,b,A);add(b,a,B);
  if(n){best.x=x/n;best.z=z/n;}else{best.x=a.x+dx/2;best.z=a.z+dz/2;}
  return best;
}
// The nearest way from a box to a round thing beside it.
export function reach(box,x,z,r){
  const [cx,cz,sx,sz]=axes(box),dx=x-box.x,dz=z-box.z,u=dx*cx+dz*cz,v=dx*sx+dz*sz,pu=clamp(u,-box.hw,box.hw),pv=clamp(v,-box.hl,box.hl);
  let eu=u-pu,ev=v-pv,d=Math.hypot(eu,ev);
  if(d>=r)return null;
  if(d>1e-6){eu/=d;ev/=d;return {nx:eu*cx+ev*sx,nz:eu*cz+ev*sz,depth:r-d,x:box.x+pu*cx+pv*sx,z:box.z+pu*cz+pv*sz};}
  const gu=box.hw-Math.abs(u),gv=box.hl-Math.abs(v);if(gu<gv){eu=Math.sign(u)||1;ev=0;d=gu;}else{eu=0;ev=Math.sign(v)||1;d=gv;}
  return {nx:eu*cx+ev*sx,nz:eu*cz+ev*sz,depth:r+d,x,z};
}
const inertia=b=>b.mass*(b.hw*b.hw+b.hl*b.hl)/3;
// Trades momentum between two bodies at a touch; b may be fixed. Returns the closing speed.
export function strike(a,b,t,{bounce=BOUNCE,rub=RUB,fixed=false}={}){
  const ax=t.x-a.x,az=t.z-a.z,bx=t.x-b.x,bz=t.z-b.z,ia=1/a.mass,ja=1/inertia(a),ib=fixed?0:1/b.mass,jb=fixed?0:1/inertia(b);
  const speed=()=>[(b.vx||0)+(b.spin||0)*bz-a.vx-a.spin*az,(b.vz||0)-(b.spin||0)*bx-a.vz+a.spin*ax],push=(jx,jz)=>{
    a.vx-=jx*ia;a.vz-=jz*ia;a.spin-=(az*jx-ax*jz)*ja;if(fixed)return;b.vx+=jx*ib;b.vz+=jz*ib;b.spin+=(bz*jx-bx*jz)*jb;
  },weigh=(x,z)=>ia+ib+(az*x-ax*z)**2*ja+(bz*x-bx*z)**2*jb;
  const [ux,uz]=speed(),closing=-(ux*t.nx+uz*t.nz);if(closing<=0)return 0;
  const j=(1+(closing>1?bounce:0))*closing/weigh(t.nx,t.nz);push(t.nx*j,t.nz*j);
  const [wx,wz]=speed(),tx=-t.nz,tz=t.nx,along=wx*tx+wz*tz,k=clamp(-along/weigh(tx,tz),-rub*j,rub*j);push(tx*k,tz*k);
  return closing;
}

// ---- Someone who falls. Shapes are [lean back, height, legs, knees, arms].
const STAND=[0,0,0,0,0],SIT=[.22,-.73,-1.42,.32,.55],BACK=[1.5,.15,-.12,.4,-.75],FRONT=[-1.5,.13,.08,.25,2.5],SQUAT=[-.4,-.4,-1.25,1.95,-.5],BOW=[-.5,-.02,.12,.1,-.5];
const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],ease(clamp(t,0,1))));
// The person's own body: s is the speed they are thrown at, d the way.
export function knockDown(w,s,dx,dz,rand=Math.random){
  const thrown=s>=FALL.thrown,front=!thrown?false:-Math.sin(w.yaw)*dx-Math.cos(w.yaw)*dz>.25,speed=Math.min(FALL.most,s);
  w.fall={stage:'drop',t:0,thrown,front,turn:front?Math.atan2(-dx,-dz):Math.atan2(dx,dz),vx:dx*speed*(thrown?.92:.5),vz:dz*speed*(thrown?.92:.5),y:0,vy:thrown?Math.min(3.1,.9+speed*.24):0,rest:(thrown?1.5:1)+rand()*.9,pose:STAND};
  w.hx=w.hz=0;w.run=false;w.brisk=0;
}
// Returns true once they stand again. Someone hurt stays down until rescue.js has been.
// free(x,z,r) pushes a round thing out of the walls.
function stepFall(w,dt,free){
  const f=w.fall;f.t+=dt;if(f.stage==='held')return false;w.yaw+=wrap(f.turn-w.yaw)*Math.min(1,dt*14);
  const slide=()=>{const v=Math.hypot(f.vx,f.vz),k=v?Math.max(0,v-SKID.person*dt)/v:0;f.vx*=k;f.vz*=k;return v;};
  const move=()=>{
    const n=Math.max(1,Math.ceil(Math.hypot(f.vx,f.vz)*dt/.15)),far=.62*Math.abs(Math.sin(f.pose[0])),ux=Math.sin(w.yaw),uz=Math.cos(w.yaw);
    for(let i=0;i<n;i++){
      const x=w.x,z=w.z;w.x+=f.vx*dt/n;w.z+=f.vz*dt/n;
      for(const k of far>.2?[1,-1,0]:[0]){const o=free(w.x+ux*far*k,w.z+uz*far*k,.3);if(!o)continue;if(o===true){w.x=x;w.z=z;f.vx=f.vz=0;break;}w.x+=o.x;w.z+=o.z;const l=Math.hypot(o.x,o.z)||1,nx=o.x/l,nz=o.z/l,into=f.vx*nx+f.vz*nz;if(into<0){f.vx-=into*nx*1.2;f.vz-=into*nz*1.2;}}
    }
  },next=stage=>{f.stage=stage;f.t=0;f.from=f.pose;};
  if(f.stage==='drop'){
    if(f.thrown){
      f.vy-=GRAVITY*dt;f.y+=f.vy*dt;const down=f.front?FRONT:BACK;f.pose=blend(STAND,down,f.t/.42);
      if(f.y<=0){f.y=0;f.vy=0;slide();}
      move();if(f.t>.42&&f.y<=0&&Math.hypot(f.vx,f.vz)<.12)next('rest');
    }else{f.pose=blend(STAND,SIT,f.t/.4);slide();move();if(f.t>.4)next('rest');}
  }else if(f.stage==='rest'){slide();move();f.pose=f.from;if(f.t>f.rest&&!f.hurt)next(f.thrown&&!f.front?'sit':'squat');}
  else if(f.stage==='sit'){f.pose=blend(f.from,SIT,f.t/.7);if(f.t>.95)next('squat');}
  else if(f.stage==='squat'){f.pose=blend(f.from,SQUAT,f.t/.55);if(f.t>.6)next('rise');}
  else if(f.stage==='rise'){f.pose=blend(f.from,BOW,f.t/.5);if(f.t>.75)next('done');}
  else{f.pose=blend(f.from,STAND,f.t/.3);if(f.t>.3){w.fall=null;return true;}}
  return false;
}

// cars and walkers are the town's own lists. world: {near(x,z,r) -> walls, inside(p), poles(x,z,r)}.
export function makeKnocks({cars,walkers,sample,world,lanesNear,leave,choose,replace,replaceWalker,rand,aside=null,hurt=null}){
  let events=[];const riders=[],hazards=[],pushing=new Map();
  const half=v=>({hw:v.width/2-(v.kind==='scooter'?0:.02),hl:v.length/2-.03});
  const yawOf=v=>Math.atan2(-v.fx,-v.fz),boxOf=v=>({x:v.x,z:v.z,yaw:v.knock?v.knock.yaw:yawOf(v),...half(v)});
  const wallsAt=(x,z,r)=>{
    if(!world)return [];const out=[];
    for(const w of world.near(x,z,r))out.push(w.hw?w:{x:w.x,z:w.z,yaw:w.yaw??0,hw:w.w/2,hl:w.d/2});
    for(const p of world.poles?.(x,z,r)??[])out.push({x:p.x,z:p.z,yaw:0,hw:.13,hl:.13,pole:p});
    return out;
  };
  // What a round thing has to move by to be clear of the walls; true when there is no way.
  const free=(x,z,r)=>{
    if(!world)return null;let mx=0,mz=0;
    for(let n=0;n<3;n++){let hit=false;for(const w of wallsAt(x+mx,z+mz,r+.2)){const t=reach(w,x+mx,z+mz,r);if(!t)continue;if(t.depth>r+.4)return true;hit=true;mx+=t.nx*(t.depth+.005);mz+=t.nz*(t.depth+.005);}if(!hit)break;}
    if(world.inside&&!world.inside({x:x+mx,z:z+mz}))return true;
    return mx||mz?{x:mx,z:mz}:null;
  };

  // ---- Vehicles.
  // Turns a vehicle of the town into a body that slides.
  function loosen(v){
    if(v.knock&&v.knock.stage==='slide'){v.knock.calm=0;return v.knock;}
    leave(v);const old=v.knock,yaw=old?old.yaw:yawOf(v);
    v.knock={stage:'slide',t:0,since:old?.since??0,calm:0,yaw,vx:v.fx*v.v,vz:v.fz*v.v,spin:0,mass:weight(v),roll:old?.roll??0,down:old?.down??0,rider:old?.rider??null,wedged:0};
    v.v=0;v.stun=0;v.dodge=0;v.shift=0;v.passing=false;v.hx=v.hz=0;v.missed=6;v.brake=true;return v.knock;
  }
  const bodyOf=v=>Object.assign(boxOf(v),{mass:weight(v),vx:v.knock?v.knock.vx:v.fx*v.v,vz:v.knock?v.knock.vz:v.fz*v.v,spin:v.knock?.spin??0});
  // A scooter that is struck hard enough lies down, away from the blow, and its rider comes off.
  function tip(v,k,nx,nz,s){
    if(k.down)return;
    const side=nx*Math.cos(k.yaw)-nz*Math.sin(k.yaw);k.down=side>0?-1:1;k.mass=120;
    const w={rider:true,helmet:true,on:true,x:v.x,z:v.z,yaw:k.yaw,tint:v.shirt??v.paint,coat:v.id,tall:1,phase:0,pace:1.5,mode:'fall',still:false,wears:v.wears};
    const l=Math.hypot(k.vx,k.vz)||1;knockDown(w,Math.max(FALL.thrown,Math.min(FALL.most,l*.95+s*.12)),k.vx/l,k.vz/l,rand);k.rider=w;riders.push(w);if(s>4)hurt?.(w,s,k.vx/l,k.vz/l);
  }
  // Carries a blow from one body over to a vehicle of the town.
  function shove(v,b,t,closing){
    const now=bodyOf(v),gain=Math.hypot(b.vx-now.vx,b.vz-now.vz);
    if(v.kind==='scooter'){
      if(gain<FALL.scooter&&!v.knock){v.hx=(v.hx??0)+t.nx*(t.depth+.05);v.hz=(v.hz??0)+t.nz*(t.depth+.05);return false;}
    }else if(gain<FALL.shove&&!v.knock){
      // Leaning on a car for a while does move it.
      const n=(pushing.get(v)??0)+1;pushing.set(v,n);if(n<24){v.stun=Math.max(v.stun,1.2);v.v=0;return false;}
    }
    pushing.delete(v);const k=loosen(v);k.vx=b.vx;k.vz=b.vz;k.spin=clamp(b.spin,-3.2,3.2);if(v.kind==='scooter')tip(v,k,t.nx,t.nz,closing);return true;
  }
  function slide(v,dt){
    const k=v.knock,n=Math.max(1,Math.ceil((Math.hypot(k.vx,k.vz)+Math.abs(k.spin)*2)*dt/.18)),h=dt/n,size=half(v),r=Math.hypot(size.hw,size.hl);k.wedged=Math.max(0,k.wedged-dt);
    for(let i=0;i<n;i++){
      const x=v.x,z=v.z,yaw=k.yaw;v.x+=k.vx*h;v.z+=k.vz*h;k.yaw=wrap(k.yaw+k.spin*h);
      let stuck=false;
      for(let pass=0;pass<4;pass++){
        let deep=null;const b={x:v.x,z:v.z,yaw:k.yaw,...size};
        for(const w of wallsAt(v.x,v.z,r+.1)){const t=touch(b,w);if(t&&(!deep||t.depth>deep.t.depth))deep={t,w};}
        if(!deep){stuck=false;break;}
        const {t,w}=deep,a={...b,mass:k.mass,vx:k.vx,vz:k.vz,spin:k.spin},s=strike(a,w,t,{fixed:true,bounce:.2,rub:.35});Object.assign(k,{vx:a.vx,vz:a.vz,spin:clamp(a.spin,-3.2,3.2),wedged:.15});
        if(s>2.5)events.push({type:'bump',kind:'wall',x:t.x,z:t.z,force:s*.5});if(w.pole&&s>1.5)events.push({type:'pole',pole:w.pole,force:s*Math.min(1.3,k.mass/1200),nx:t.nx,nz:t.nz});
        v.x-=t.nx*(t.depth+.004);v.z-=t.nz*(t.depth+.004);stuck=true;
      }
      // Never into a wall, never past the edge of town: back to where it still fitted.
      if(stuck||world?.inside&&!world.inside(v)){v.x=x;v.z=z;k.yaw=yaw;k.vx*=-.1;k.vz*=-.1;k.spin*=-.2;k.wedged=.15;}
    }
    const s=Math.sin(k.yaw),c=Math.cos(k.yaw);let f=-k.vx*s-k.vz*c,g=k.vx*c-k.vz*s;const slow=(q,a)=>Math.sign(q)*Math.max(0,Math.abs(q)-a*dt);
    if(v.kind==='scooter'){const m=Math.hypot(f,g)||1,q=slow(m,SKID.scooter)/m;f*=q;g*=q;}else{f=slow(f,SKID.along);g=slow(g,SKID.across);}
    k.vx=-f*s+g*c;k.vz=-f*c-g*s;k.spin=slow(k.spin*Math.exp(-1.4*dt),SKID.spin);v.fx=-Math.sin(k.yaw);v.fz=-Math.cos(k.yaw);
    k.calm=Math.hypot(k.vx,k.vz)<.12&&Math.abs(k.spin)<.12?k.calm+dt:0;
  }
  // Room to stand where it is, clear of every wall and inside the town.
  const fits=v=>{const q=boxOf(v);q.hw-=.02;q.hl-=.02;return !wallsAt(v.x,v.z,Math.hypot(q.hw,q.hl)).some(w=>touch(q,w))&&!(world?.inside&&!world.inside(v));};
  // Vehicles sliding into others pass the blow on.
  function chain(v){
    const k=v.knock;if(Math.hypot(k.vx,k.vz)<.4)return;const mine=()=>Object.assign(boxOf(v),{mass:k.mass,vx:k.vx,vz:k.vz,spin:k.spin});
    for(const o of cars){
      if(o===v||!o.on||Math.abs(o.x-v.x)+Math.abs(o.z-v.z)>16)continue;const a=mine(),b=bodyOf(o),t=touch(a,b);if(!t)continue;
      const s=strike(a,b,t);if(s>.3){Object.assign(k,{vx:a.vx,vz:a.vz,spin:clamp(a.spin,-3.2,3.2)});shove(o,b,t,s);if(s>1.5)events.push({type:'bump',kind:o.kind,x:t.x,z:t.z,force:s*.6});}
      v.x-=t.nx*t.depth*.5;v.z-=t.nz*t.depth*.5;if(!fits(v)){v.x+=t.nx*t.depth*.5;v.z+=t.nz*t.depth*.5;}
    }
    for(const w of walkers)if(w.on&&!w.fall&&Math.abs(w.x-v.x)+Math.abs(w.z-v.z)<8){const t=reach(boxOf(v),w.x,w.z,.28);if(t)person(w,t,k.vx*t.nx+k.vz*t.nz,k.vx,k.vz);}
  }
  function person(w,t,closing,vx,vz){
    // Children are always quick enough: they are never knocked down, only out of the way.
    if(closing<FALL.sit||w.nimble){w.hx=(w.hx??0)+t.nx*(t.depth+.04);w.hz=(w.hz??0)+t.nz*(t.depth+.04);w.x+=t.nx*t.depth;w.z+=t.nz*t.depth;return false;}
    const side=.35*(vx*-t.nz+vz*t.nx),x=t.nx*closing-t.nz*side,z=t.nz*closing+t.nx*side,l=Math.hypot(x,z)||1;
    knockDown(w,l,x/l,z/l,rand);w.x+=t.nx*t.depth;w.z+=t.nz*t.depth;events.push({type:'fall',x:w.x,z:w.z,force:l});if(l>=FALL.thrown)hurt?.(w,l,x/l,z/l);return true;
  }
  // The way back: a gentle curve from where it came to rest into a lane that points the same way.
  function wayBack(v,player){
    const k=v.knock,options=[];
    for(const lane of lanesNear(v)){
      if(lane.path.length<9)continue;let best=null;
      for(let s=1;s<lane.path.length-6;s+=1.5){const p=sample(lane.path,s,{}),d=distance(p,v);if(!best||d<best.d)best={d,s,p};}
      if(!best||best.d>15)continue;const turn=Math.abs(wrap(Math.atan2(-best.p.fx,-best.p.fz)-k.yaw));if(turn>1.75)continue;options.push({lane,...best,cost:best.d+turn*5});
    }
    options.sort((a,b)=>a.cost-b.cost);
    for(const {lane,s,p,d} of options.slice(0,3)){
      const way={lane,s,ox:v.x-p.x,oz:v.z-p.z,yaw:k.yaw,length:Math.min(lane.path.length-s-1,7+d*1.3),u:0};
      let good=true;for(let u=0;u<=way.length&&good;u+=.8){const q=along(way,u),b={...q,...half(v)};b.hw-=.06;b.hl-=.06;
        if(u>1.2&&wallsAt(q.x,q.z,3.2).some(w=>touch(b,w)))good=false;
        if(cars.some(o=>o!==v&&o.on&&Math.abs(o.x-q.x)+Math.abs(o.z-q.z)<12&&touch(b,{...boxOf(o),hw:half(o).hw+.25,hl:half(o).hl+.5})))good=false;
        if(touch(b,{x:player.x,z:player.z,yaw:player.yaw??0,hw:(player.width??1.86)/2+.3,hl:2.4}))good=false;
        if(hazards.some(h=>h!==v&&!h.lane&&Math.hypot(h.x-q.x,h.z-q.z)<1.6))good=false;}
      if(good)return way;
    }
    return null;
  }
  function along(way,u){
    const p=sample(way.lane.path,way.s+u,{}),t=clamp(u/way.length,0,1),q=1-ease(t),e=.4,n=sample(way.lane.path,way.s+u+e,{}),r=1-ease(clamp((u+e)/way.length,0,1));
    const x=p.x+way.ox*q,z=p.z+way.oz*q,to=Math.atan2(-(n.x+way.ox*r-x),-(n.z+way.oz*r-z)),lane=Math.atan2(-p.fx,-p.fz),aim=lane+clamp(wrap(to-lane),-.6,.6);
    return {x,z,yaw:wrap(way.yaw+wrap(aim-way.yaw)*ease(clamp(u/(way.length*.6),0,1)))};
  }
  const hidden=(o,p)=>{const dx=o.x-p.x,dz=o.z-p.z,d=Math.hypot(dx,dz);return d>70||d>16&&dx*p.fx+dz*p.fz<-6;};
  function stepVehicle(v,dt,player){
    const k=v.knock;k.t+=dt;k.since+=dt;v.brake=k.stage!=='back';
    if(k.stage==='slide'){slide(v,dt);chain(v);if(k.calm>.15){k.stage='wait';k.t=0;}}
    const flat=k.down*1.36;
    if(v.kind==='scooter'&&k.down){
      const w=k.rider;
      if(k.stage!=='lift'){k.roll+=(flat-k.roll)*Math.min(1,dt*11);
        // The rider walks over and picks it up.
        if(k.stage==='wait'&&w&&!w.fall&&distance(w,v)<1.05){k.stage='lift';k.t=0;w.yaw=Math.atan2(-(v.x-w.x),-(v.z-w.z));w.mode='lift';}
      }else{k.roll=flat*(1-ease(clamp(k.t/1.1,0,1)));if(k.t>1.35){dismiss(k);k.down=0;k.roll=0;k.mass=MASS.scooter;k.stage='wait';k.t=.6;}}
    }
    if(k.stage==='wait'&&!k.down&&k.t>1.3&&(Math.floor(k.t*60)%20===0)){const way=wayBack(v,player);if(way){k.way=way;k.stage='back';k.t=0;k.v=0;v.lane=way.lane;v.s=way.s;v.link=null;v.plan=choose(way.lane,v);}}
    if(k.stage==='back'){
      const w=k.way,q=along(w,w.u),fx=-Math.sin(q.yaw),fz=-Math.cos(q.yaw),blocked=(x,z,r)=>{const dx=x-q.x,dz=z-q.z,a=dx*fx+dz*fz;return a>0&&a<v.length/2+r+1.2&&Math.abs(-dx*fz+dz*fx)<v.width/2+r;};
      const hold=blocked(player.x,player.z,1.6)||cars.some(o=>o!==v&&o.on&&Math.abs(o.x-v.x)+Math.abs(o.z-v.z)<14&&blocked(o.x,o.z,o.length*.35))||hazards.some(h=>h!==v&&!h.lane&&blocked(h.x,h.z,.6));
      k.v=clamp(k.v+(hold?-7:1.6)*dt,0,Math.min(3.6,v.top));w.u+=k.v*dt;v.v=k.v;v.brake=hold;v.s=w.s+w.u;const p=along(w,w.u);v.x=p.x;v.z=p.z;k.yaw=p.yaw;v.fx=-Math.sin(p.yaw);v.fz=-Math.cos(p.yaw);
      if(w.u>=w.length){v.knock=null;v.blocked=0;v.patience=0;return;}
      if(k.t>12){k.stage='wait';k.t=1;v.v=0;}
    }
    // Whatever could not sort itself out leaves once nobody looks, and after a while in any case.
    if(k.since>7&&k.stage!=='slide'&&hidden(v,player)||k.since>(v.kind==='scooter'?34:26))forget(v,player);
  }
  const dismiss=k=>{if(!k?.rider)return;const i=riders.indexOf(k.rider);if(i>=0)riders.splice(i,1);k.rider=null;};
  function forget(v,player){dismiss(v.knock);v.knock=null;replace(v,player);}

  // ---- People on foot. Returns true while they are not back on their own path.
  function walkTo(w,x,z,dt,pace=1.45){
    const d=Math.hypot(x-w.x,z-w.z),s=Math.min(d,pace*dt);if(d<1e-4)return 0;
    w.x+=(x-w.x)/d*s;w.z+=(z-w.z)/d*s;const o=free(w.x,w.z,.24);if(o===true){w.x-=(x-w.x)/d*s;w.z-=(z-w.z)/d*s;}else if(o){w.x+=o.x;w.z+=o.z;}
    w.phase+=dt*6.4;w.yaw+=wrap(Math.atan2(-(x-w.x),-(z-w.z))-w.yaw)*Math.min(1,dt*8);return d;
  }
  function stepPerson(w,dt,player){
    if(w.fall){
      if(stepFall(w,dt,free)&&!w.rider&&!w.play){
        // Back to the nearest spot of the footpath they were on.
        let best=null;for(const path of [w.path,w.path.twin])for(let s=0;s<=path.length;s+=1.2){const p=sample(path.line,s,{}),d=distance(p,w)+(path===w.path?0:1.5);if(!best||d<best.d)best={d,s,path};}
        w.path=best.path;w.s=best.s;w.push=w.beside=aside?.(w,w.s)??0;w.mode='return';w.wait=0;w.end=undefined;
      }
      return true;
    }
    if(w.mode!=='return')return false;
    const p=sample(w.path.line,w.s,{}),k=w.path.side*w.beside;p.x-=p.fz*k;p.z+=p.fx*k;if(w.go===0&&w.wait<9){w.wait+=dt;if(w.face!==undefined)w.yaw+=wrap(w.face-w.yaw)*Math.min(1,dt*6);return true;}w.wait+=dt;
    if(walkTo(w,p.x,p.z,dt)<.12){w.mode='walk';w.x=p.x;w.z=p.z;if(w.still)w.yaw=Math.atan2(p.fz*w.path.side,-p.fx*w.path.side);return false;}
    if(w.wait>6&&hidden(w,player)||w.wait>20){w.mode='walk';replaceWalker(w,player);}
    return true;
  }

  return {
    ...makeSpacing({cars,walkers,sample,reach,box:boxOf,free:(x,z,r)=>free(x,z,r)}),
    riders,hazards,
    clear(){riders.length=hazards.length=0;pushing.clear();events=[];},
    stepVehicle,stepPerson,forget,walk:walkTo,
    // What drivers have to stop for besides one another; made fresh at the start of a step.
    survey(){
      hazards.length=0;for(const v of cars)if(v.on&&v.knock&&v.knock.stage!=='back')hazards.push(v);
      for(const w of walkers)if(w.on&&(w.fall||w.mode==='return'))hazards.push(w);for(const w of riders)if(!w.clear)hazards.push(w);
    },
    stepRiders(dt){
      for(const w of riders){
        if(w.crew)continue;if(w.fall){if(stepFall(w,dt,free))w.mode='return';continue;}
        const v=cars.find(o=>o.knock?.rider===w);if(!v){w.gone=true;continue;}
        if(w.mode==='return'&&v.knock.stage==='wait')walkTo(w,v.x,v.z,dt);
      }
      for(let i=riders.length-1;i>=0;i--)if(riders[i].gone)riders.splice(i,1);
    },
    // After the driven box has moved: me is {x,z,px,pz,yaw,vx,vz,spin,hw,hl,mass}, changed in
    // place; pass, if any, holds the vehicles a jump clears. px and pz are where it stood before, so that nothing is jumped over at speed.
    impact(me){
      const dx=me.x-me.px,dz=me.z-me.pz,far=Math.hypot(dx,dz),n=far>4?1:Math.max(1,Math.ceil(far/.18)),r=Math.hypot(me.hw,me.hl),felled=new Set();
      const close=(o,q)=>Math.abs(o.x-me.x)+Math.abs(o.z-me.z)<(r+q+far)*1.45;
      const solid=cars.filter(v=>v.on&&!me.pass?.has(v)&&close(v,v.length*.55)),poles=(world?.poles?.(me.x,me.z,r+far+.3)??[]).filter(p=>close(p,.3)),people=[...walkers,...riders].filter(w=>w.on&&close(w,1));
      me.jolt=0;me.hard=false;if(!solid.length&&!poles.length&&!people.length){pushing.clear();return me;}
      let leaning=false;
      for(let i=1;i<=n;i++){
        const at={x:n>1?me.px+dx*i/n:me.x,z:n>1?me.pz+dz*i/n:me.z},box={...at,yaw:me.yaw,hw:me.hw,hl:me.hl};
        const blow=(closing,vx,vz)=>{me.jolt=Math.max(me.jolt,Math.hypot(me.vx-vx,me.vz-vz));return closing;};
        let stop=false;
        for(const p of poles){
          const o={x:p.x,z:p.z,yaw:0,hw:.13,hl:.13},t=touch(box,o);if(!t)continue;const vx=me.vx,vz=me.vz,a=Object.assign(me,{x:at.x,z:at.z}),s=blow(strike(a,o,t,{fixed:true,bounce:Math.min(.1,.7/(1+Math.hypot(vx,vz))),rub:.3}),vx,vz);
          if(s>.8){events.push({type:'pole',pole:p,force:s*Math.min(1.3,me.mass/1200),nx:t.nx,nz:t.nz,x:t.x,z:t.z});}if(s>6)me.hard=true;
          me.x-=t.nx*(t.depth+.01);me.z-=t.nz*(t.depth+.01);stop=true;
        }
        for(const v of solid){
          if(felled.has(v)&&v.kind!=='scooter')continue;if(v.knock?.down&&me.over>.45)continue;const b=bodyOf(v),t=touch(box,b);if(!t)continue;
          const light=v.kind==='scooter',vx=me.vx,vz=me.vz,a=Object.assign({},me,{x:at.x,z:at.z}),jam=v.knock?.wedged>0,s=blow(strike(a,b,t,{fixed:jam,bounce:light?.1:BOUNCE}),vx,vz);
          me.vx=a.vx;me.vz=a.vz;me.spin=a.spin;blow(0,vx,vz);if(!light)leaning=true;
          // Shoving something along with the engine is slow work.
          if(!light&&s<1.5){const k=1-.045*Math.min(1,weight(v)/me.mass);me.vx*=k;me.vz*=k;}
          if(!jam&&s>0&&shove(v,b,t,s)||v.knock)v.knock.since=Math.min(v.knock.since,4);
          if(s>.8&&!felled.has(v))events.push({type:'bump',kind:v.kind,x:t.x,z:t.z,force:s*Math.min(1,weight(v)/600)});if(s>6&&!light)me.hard=true;
          // Both give way, the lighter one more; what cannot leaves it to the player.
          const mine=!v.knock||jam?light&&!v.knock?0:1:weight(v)/(weight(v)+me.mass),d=t.depth+.006;if(!light||jam){me.x=at.x-t.nx*d*mine;me.z=at.z-t.nz*d*mine;stop=true;}
          if(v.knock&&!jam){const ox=v.x,oz=v.z,m=light?1:1-mine;v.x+=t.nx*d*m;v.z+=t.nz*d*m;if(!fits(v)){v.x=ox;v.z=oz;v.knock.wedged=.2;}}
          felled.add(v);
        }
        for(const w of people){
          // Someone lying there can be jumped over.
          if(w.fall&&me.over>.45)continue;const t=reach(box,w.x,w.z,w.fall?.42:.28);if(!t)continue;
          if(w.fall||w.rider){
            // Someone on the ground is never driven over: they are slid along, and if they
            // cannot give way the vehicle stops.
            const into=me.vx*t.nx+me.vz*t.nz,ox=w.x,oz=w.z;w.x+=t.nx*(t.depth+.02);w.z+=t.nz*(t.depth+.02);const o=free(w.x,w.z,.3);
            if(o){w.x=ox;w.z=oz;if(into>0){me.vx-=into*t.nx;me.vz-=into*t.nz;}me.x=at.x-t.nx*(t.depth+.01);me.z=at.z-t.nz*(t.depth+.01);stop=true;}
            else if(w.fall&&into>0){const f=w.fall,has=f.vx*t.nx+f.vz*t.nz;if(has<into){f.vx+=(into-has)*t.nx;f.vz+=(into-has)*t.nz;}const k=into*Math.min(.12,MASS.person/(me.mass+MASS.person));me.vx-=k*t.nx;me.vz-=k*t.nz;}
            continue;
          }
          const closing=me.vx*t.nx+me.vz*t.nz,vx=me.vx,vz=me.vz;
          if(person(w,t,closing*me.mass/(me.mass+MASS.person)*1.1,me.vx,me.vz)){const k=closing*Math.max(.06,1.1*MASS.person/(me.mass+MASS.person));me.vx-=k*t.nx;me.vz-=k*t.nz;blow(0,vx,vz);}
        }
        if(stop)break;
      }
      if(!leaning)pushing.clear();
      return me;
    },
    drain(){const out=events;events=[];return out;}
  };
}
