// Deterministic planar arcade drive. Positive yaw/steer = left, forward = local -Z.
export const FIXED_DT=1/60;
export const DRIVE_DEFAULTS=Object.freeze({"acceleration":28,"maxSpeed":60,"brake":55,"drag":0.99,"lateralFriction":0.85,"driftFriction":0.96,"steerSpeed":2.35,"steerRise":0.15,"steerReturn":0.08,"highSpeedSteer":0.36,"driftSteer":1.4,"miniTurbo":1.15,"slipThreshold":3,"minSteerSpeed":1.2,"reverseMax":12});
export const driveState=()=>({vx:0,vz:0,yaw:0,steer:0,turbo:0,drifting:false,driftCharge:0,roll:0,slip:0});
export function driveStep(s,input,p,dt=1/60){
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const target=clamp(input.steer||0,-1,1);
  const delta=dt/Math.max(.001,target===0?p.steerReturn:p.steerRise);
  let steer=s.steer+clamp(target-s.steer,-delta,delta);
  // Countersteer in grip driving: unwind on the return rate, then build opposite lock.
  if(!input.handbrake&&target*s.steer<0){
    const returnTime=Math.max(.001,p.steerReturn),toCenter=Math.abs(s.steer)*returnTime;
    steer=dt<=toCenter?s.steer*(1-dt/toCenter):Math.sign(target)*Math.min(Math.abs(target),(dt-toCenter)/Math.max(.001,p.steerRise));
  }
  const speed0=Math.hypot(s.vx,s.vz),sin=Math.sin(s.yaw),cos=Math.cos(s.yaw);
  let f=-s.vx*sin-s.vz*cos,r=s.vx*cos-s.vz*sin;
  const throttle=input.brakeOnly?-1:clamp(input.throttle||0,-1,1),drift=!!input.handbrake;
  const nitro=!!input.nitro&&throttle>0&&f>6;
  const cap=p.maxSpeed*(nitro?1.15:1);
  if(input.brakeOnly){
    f=Math.sign(f)*Math.max(0,Math.abs(f)-p.brake*dt);
  }else if(throttle>0){
    if(f<-.05)f=Math.min(0,f+p.brake*dt*throttle);
    else if(f<cap){const compensation=Math.max(0,f)*(1/p.drag-1)/dt;f=Math.min(cap/p.drag,f+(p.acceleration*(nitro?1.35:1)+compensation)*dt*throttle);}
  }else if(throttle<0){
    if(f>.05)f=Math.max(0,f-p.brake*dt*-throttle);
    else f=Math.max(-p.reverseMax/p.drag,f-p.acceleration*.7*dt*-throttle);
  }
  const vx=-f*sin+r*cos,vz=-f*cos-r*sin;
  const speed=Math.hypot(vx,vz),ratio=clamp(speed/p.maxSpeed,0,1);
  const yawRate=steer*p.steerSpeed*(1-(1-p.highSpeedSteer)*ratio)*clamp((Math.abs(f)-p.minSteerSpeed)/5,0,1)*(drift?p.driftSteer:1)*Math.sign(f);
  const yaw=s.yaw+yawRate*dt,ns=Math.sin(yaw),nc=Math.cos(yaw);
  f=-vx*ns-vz*nc;r=vx*nc-vz*ns;
  const slip=Math.abs(r);r*=drift?p.driftFriction:p.lateralFriction;f*=p.drag;r*=p.drag;
  const driftCharge=drift?Math.min(.25,(s.driftCharge||0)+(slip>=p.slipThreshold&&f>p.minSteerSpeed?dt:0)):0;
  let turbo=throttle<0?0:Math.max(0,s.turbo-dt),boost=false;
  if(s.drifting&&!drift&&s.driftCharge>=.2&&s.turbo<=0&&throttle>=0&&f>p.minSteerSpeed){f*=p.miniTurbo;r*=p.miniTurbo;turbo=.65;boost=true;}
  const mag=Math.hypot(f,r),limit=turbo>0?p.maxSpeed*p.miniTurbo:Math.max(cap,speed0*p.drag);
  if(mag>limit){f*=limit/mag;r*=limit/mag;}
  return {vx:-f*ns+r*nc,vz:-f*nc-r*ns,yaw,steer,yawRate,slip,forward:f,lateral:r,turbo,boost,drifting:drift,driftCharge,nitro,roll:s.roll+(-steer*ratio*8*Math.PI/180-s.roll)*(1-Math.exp(-9*dt))};
}
