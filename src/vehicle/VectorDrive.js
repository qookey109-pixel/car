// Deterministic planar kart drive. Positive yaw/steer = left, forward = local -Z.
// Kart-style loop: drifting fills a gauge, a full gauge stores a nitro charge (max 2),
// releasing a drift gives a short turbo, and re-pressing gas just after release adds
// an instant boost.
export const FIXED_DT=1/60;
export const DRIVE_DEFAULTS=Object.freeze({"acceleration":18,"accelFade":0.6,"maxSpeed":60,"brake":20,"drag":0.994,"lateralFriction":0.85,"driftFriction":0.96,"steerSpeed":2.35,"steerRise":0.15,"steerReturn":0.08,"highSpeedSteer":0.36,"driftSteer":1.4,"miniTurbo":1.15,"slipThreshold":3,"minSteerSpeed":1.2,"reverseMax":12,"gaugeRate":0.55,"maxCharges":2,"boostTime":2.2,"boostCap":1.22,"boostAccel":1.8,"exitWindow":0.4,"exitBoost":1.08,"driftDecay":0.12,"cornerKeep":0});
export const driveState=()=>({vx:0,vz:0,yaw:0,steer:0,turbo:0,drifting:false,driftCharge:0,roll:0,slip:0,gauge:0,charges:0,boostT:0,exitT:0,thr:0,nitroHeld:false});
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
  // Nitro fires once per press from a stored charge; braking or reversing cancels it.
  let charges=s.charges||0,boostT=Math.max(0,(s.boostT||0)-dt);
  if(input.nitro&&!s.nitroHeld&&charges>0&&throttle>0&&f>2){charges--;boostT=p.boostTime;}
  if(throttle<0)boostT=0;
  const nitro=boostT>0;
  const cap=p.maxSpeed*(nitro?p.boostCap:1);
  if(input.brakeOnly){
    f=Math.sign(f)*Math.max(0,Math.abs(f)-p.brake*dt);
  }else if(throttle>0){
    if(f<-.05)f=Math.min(0,f+p.brake*dt*throttle);
    else if(f<cap){const compensation=Math.max(0,f)*(1/p.drag-1)/dt,fade=1-p.accelFade*clamp(f/cap,0,1);f=Math.min(cap/p.drag,f+(p.acceleration*fade*(nitro?p.boostAccel:1)+compensation)*dt*throttle);}
  }else if(throttle<0){
    if(f>.05)f=Math.max(0,f-p.brake*dt*-throttle);
    else f=Math.max(-p.reverseMax/p.drag,f-p.acceleration*.7*dt*-throttle);
  }
  const vx=-f*sin+r*cos,vz=-f*cos-r*sin;
  const speed=Math.hypot(vx,vz),ratio=clamp(speed/p.maxSpeed,0,1);
  const yawRate=steer*p.steerSpeed*(1-(1-p.highSpeedSteer)*ratio)*clamp((Math.abs(f)-p.minSteerSpeed)/5,0,1)*(drift?p.driftSteer:1)*Math.sign(f);
  const yaw=s.yaw+yawRate*dt,ns=Math.sin(yaw),nc=Math.cos(yaw);
  f=-vx*ns-vz*nc;r=vx*nc-vz*ns;
  const slip=Math.abs(r),held=Math.hypot(f,r);r*=drift?p.driftFriction:p.lateralFriction;f*=p.drag;r*=p.drag;
  // With cornerKeep the gas holds the speed round a bend, however gentle the pull from rest is.
  if(p.cornerKeep&&!drift&&throttle>0&&f>p.minSteerSpeed)f+=p.cornerKeep*Math.max(0,Math.min(held*p.drag-Math.hypot(f,r),Math.abs(yawRate*r)*dt));
  // A kart drift trades heading for slide, not for speed: hold at most driftDecay/s of loss.
  if(drift&&f>p.minSteerSpeed){const m=Math.hypot(f,r),keep=Math.min(p.maxSpeed,speed0*(1-p.driftDecay*dt));if(m>1e-6&&m<keep){f*=keep/m;r*=keep/m;}}
  const driftCharge=drift?Math.min(.25,(s.driftCharge||0)+(slip>=p.slipThreshold&&f>p.minSteerSpeed?dt:0)):0;
  let turbo=throttle<0?0:Math.max(0,s.turbo-dt),boost=false,exitT=Math.max(0,(s.exitT||0)-dt),gauge=s.gauge||0;
  if(s.drifting&&!drift&&s.driftCharge>=.2&&s.turbo<=0&&throttle>=0&&f>p.minSteerSpeed){f*=p.miniTurbo;r*=p.miniTurbo;turbo=.65;boost=true;exitT=p.exitWindow;}
  // Instant boost: lift and re-press gas inside the window after a drift release.
  else if(exitT>0&&throttle>0&&(s.thr||0)<=0&&f>p.minSteerSpeed){f*=p.exitBoost;turbo=Math.max(turbo,.9);boost=true;exitT=0;}
  if(drift&&slip>=p.slipThreshold*.5&&f>p.minSteerSpeed){gauge+=dt*p.gaugeRate*clamp(slip/6,0,1)*clamp(f/25,0,1);if(gauge>=1){if(charges<p.maxCharges){charges++;gauge=0;}else gauge=1;}}
  if(input.brakeOnly){turbo=0;boostT=0;}
  const mag=Math.hypot(f,r),limit=turbo>0?p.maxSpeed*p.miniTurbo:Math.max(cap,speed0*p.drag);
  if(mag>limit){f*=limit/mag;r*=limit/mag;}
  return {vx:-f*ns+r*nc,vz:-f*nc-r*ns,yaw,steer,yawRate,slip,forward:f,lateral:r,turbo,boost,drifting:drift,driftCharge,nitro:nitro&&!input.brakeOnly,gauge,charges,boostT,exitT,thr:throttle,nitroHeld:!!input.nitro,roll:s.roll+(-steer*ratio*8*Math.PI/180-s.roll)*(1-Math.exp(-9*dt))};
}
