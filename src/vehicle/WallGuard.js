import * as CANNON from 'cannon-es';
// Kart-style wall handling, loaded with the drive model (not part of first load).
// 1) predict(): before a step, ray-probe the leading edge of the chassis along its
//    velocity and trim only the inward speed so the box arrives at a static wall
//    instead of sinking into it (fast impacts and thin rails).
// 2) respond(): after contact, keep sliding along the wall: drop inward speed, lose
//    speed in proportion to how square the hit was, swing the nose toward the wall
//    direction on glancing hits and push off on head-on hits.
const ray=new CANNON.RaycastResult(),from=new CANNON.Vec3(),to=new CANNON.Vec3(),turn=new CANNON.Quaternion(),Y=new CANNON.Vec3(0,1,0);
const PROBES=[[-.9,-1.86],[.9,-1.86],[0,-1.9],[-.92,-.9],[.92,-.9],[-.92,.9],[.92,.9],[-.9,1.86],[.9,1.86],[0,1.9]];
const OPTS={skipBackfaces:true};
export const WALL={loss:.3,push:.25,maxPush:6};
const isWall=(b,self,n)=>b&&b!==self&&b.mass===0&&Math.abs(n.y)<.6;

export function predict(car,dt){
  const body=car.chassisBody,v=body.velocity,sp=Math.hypot(v.x,v.z);
  if(sp<2)return;
  const dx=v.x/sp,dz=v.z/sp,len=sp*dt+.08;let best=null;
  for(const [lx,lz] of car.probes??PROBES){
    from.set(lx,.12,lz);body.quaternion.vmult(from,from);
    if(from.x*dx+from.z*dz<-.2)continue; // trailing side cannot hit this step
    from.vadd(body.position,from);to.set(from.x+dx*len,from.y,from.z+dz*len);
    ray.reset();car.world.raycastClosest(from,to,OPTS,ray);
    if(!ray.hasHit||!isWall(ray.body,body,ray.hitNormalWorld))continue;
    const n=ray.hitNormalWorld,into=-(dx*n.x+dz*n.z);if(into<=0)continue;
    const gap=Math.max(0,ray.distance-.02)*into;
    if(!best||gap<best.gap)best={gap,nx:n.x,nz:n.z};
  }
  if(!best)return;
  const vin=-(v.x*best.nx+v.z*best.nz),allow=best.gap/dt;
  if(vin>allow){v.x+=best.nx*(vin-allow);v.z+=best.nz*(vin-allow);}
  car._wallHit={nx:best.nx,nz:best.nz,ratio:Math.min(1,vin/sp),sp};
}

export function respond(car){
  const body=car.chassisBody,v=body.velocity;let hit=car._wallHit;car._wallHit=null;
  for(const c of car.world.contacts){
    const other=c.bi===body?c.bj:c.bj===body?c.bi:null;if(!other)continue;
    const s=c.bi===body?-1:1,nx=c.ni.x*s,nz=c.ni.z*s,ny=c.ni.y;
    if(!isWall(other,body,{y:ny}))continue;
    const sp=Math.hypot(v.x,v.z),ratio=sp>.1?Math.max(0,-(v.x*nx+v.z*nz))/sp:0;
    if(!hit||ratio>hit.ratio)hit={nx,nz,ratio,sp};
  }
  if(!hit)return false;
  const l=Math.hypot(hit.nx,hit.nz)||1,nx=hit.nx/l,nz=hit.nz/l,sp=Math.max(hit.sp,Math.hypot(v.x,v.z));
  const vn=v.x*nx+v.z*nz,keep=1-WALL.loss*hit.ratio;
  // Keep the pre-impact speed along the wall, minus the loss for how square the hit was.
  let tx=v.x-vn*nx,tz=v.z-vn*nz;const tl=Math.hypot(tx,tz);if(tl>1e-6){const k=sp*Math.sqrt(Math.max(0,1-hit.ratio*hit.ratio))*keep/tl;tx*=k;tz*=k;}
  const push=hit.ratio>.6?Math.min(WALL.maxPush,sp*hit.ratio*WALL.push):Math.max(0,vn)+.4;
  v.x=tx+nx*push;v.z=tz+nz*push;
  const ts=Math.hypot(tx,tz),q=body.quaternion;
  if(ts>2&&hit.ratio<.8){
    const yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z));
    // Forward is -Z: heading along (tx,tz) has yaw atan2(-tx,-tz).
    let d=Math.atan2(-tx,-tz)-yaw;d=Math.atan2(Math.sin(d),Math.cos(d));
    // Glancing hits snap the nose along the wall (no scrub); steeper hits swing half way.
    if(Math.abs(d)<1.4){turn.setFromAxisAngle(Y,Math.abs(d)<.8?d:d*.5);turn.mult(q,q);q.normalize();}
  }
  body.angularVelocity.y=0;
  return true;
}
