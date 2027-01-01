// Hands what street/knock.js works out for the driven box on to the physics body: where it
// ends up, how fast it still is, and the nose knocked round a little.
export function makeCollider(car,life){
  const me={jolt:0,hard:false};let kick=0;
  return {
    me,reset(){kick=0;},
    // from: where the box stood before this step. spec: the ride (half sizes and weight).
    step(from,spec,yaw,dt,over=0,pass=null){
      const p=car.position,v=car.velocity,q=car.quaternion,[hw,,hl]=spec.half;
      Object.assign(me,{x:p.x,z:p.z,px:from.x,pz:from.z,yaw,vx:v.x,vz:v.z,spin:0,hw,hl,mass:spec.mass,over,pass});
      const events=life.impact(me);
      p.x=me.x;p.z=me.z;v.x=me.vx;v.z=me.vz;if(me.jolt>1)kick=Math.max(-2.4,Math.min(2.4,kick+me.spin));
      if(Math.abs(kick)>.02){
        const s=Math.sin(kick*dt/2),c=Math.cos(kick*dt/2);q.set(c*q.x+s*q.z,c*q.y+s*q.w,c*q.z-s*q.x,c*q.w-s*q.y);q.normalize();kick*=Math.exp(-7*dt);
      }else kick=0;
      return events;
    }
  };
}
