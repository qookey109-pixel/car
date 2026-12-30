// The skateboard over a car. The driven box stays on the ground, as tricks.js has it, so this
// says which vehicles the board is high enough to pass, and how high their body stands under it
// just there: bonnet, windscreen, roof, boot. A board that comes down on one kicks off it again
// until it is past. Ordinary cars only: a van's side, a lorry and a bus are too high to get onto.
// Parked cars are walls to the physics, so theirs are opened while the board is over them.
export const GRAB=.5,LEAST=5;   // metres the board may lack at the edge, m/s on past the car
const PAD=.2,ROOM=1.05,CLIMB=1.2,STEP=.2,FALL=14.4;     // FALL as in tricks.js
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// How high a model stands along its length, from front (-z) to back, off the mesh that is drawn:
// position holds triangles. Aerials and mirrors do not count.
export function profileOf(position,length,width){
  const n=Math.ceil(length/STEP),h=Array(n).fill(0),P=position;
  for(let t=0;t<P.length;t+=9){
    const q=[0,3,6].map(k=>[P[t+k],P[t+k+1],P[t+k+2]]),[a,b,c]=q,u=b.map((v,i)=>v-a[i]),v=c.map((w,i)=>w-a[i]);
    if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<.05||Math.min(...q.map(p=>Math.abs(p[0])))>width/2)continue;
    const lift=(z,y)=>{const i=clamp(Math.floor((z+length/2)/STEP),0,n-1);h[i]=Math.max(h[i],y);};
    for(let i=0;i<3;i++){const p=q[i],r=q[(i+1)%3],m=Math.max(1,Math.ceil(Math.abs(r[2]-p[2])/.08));for(let k=0;k<=m;k++)lift(p[2]+(r[2]-p[2])*k/m,p[1]+(r[1]-p[1])*k/m);}
  }
  return h;
}
// A parked car as campus.js draws it: [z, height], bonnet to the back (+z).
const PARKED=[[[-2.15,.93],[-1.5,.93],[-1.08,1.42],[.53,1.42],[.95,.93],[2.15,.93]],[[-2.5,1],[-2.1,1.7],[-2,1.75],[1.5,1.75],[1.6,.93],[2.5,.93]]];
const along=(line,z)=>{let i=1;while(i<line.length-1&&line[i][0]<z)i++;const [a,p]=line[i-1],[b,q]=line[i];return p+(q-p)*clamp((z-a)/(b-a),0,1);};

// cars: the town's list. parked(x,z,r): parked cars near a point, {x,z,yaw,park}. open(car,on)
// takes a parked one out of the physics or puts it back. shapes: the models as drawn.
export function makeLeap({cars,parked=()=>[],open=()=>{},shapes={}}){
  const heights={},pass=new Map();
  const shape=v=>heights[v.model]??=profileOf(shapes[v.model]().position,v.length,v.width);
  // Where the board is in the frame of a car: u to the side, z towards its back.
  function seen(v,b){
    const dx=b.x-v.x,dz=b.z-v.z;
    if(v.park){const s=Math.sin(v.yaw),c=Math.cos(v.yaw);return {u:Math.abs(dx*c-dz*s)-.86,z:dx*s+dz*c,half:v.park>1?2.5:2.15,vx:0,vz:0};}
    const k=v.knock;return {u:Math.abs(dz*v.fx-dx*v.fz)-v.width/2,z:-dx*v.fx-dz*v.fz,half:v.length/2,vx:k?k.vx:v.fx*v.v,vz:k?k.vz:v.fz*v.v};
  }
  const top=(v,o)=>{
    if(v.park)return along(PARKED[v.park-1],clamp(o.z,-o.half,o.half));
    const h=shapes[v.model]?shape(v):[1.45],i=clamp(Math.floor((o.z+o.half)/STEP),0,h.length-1);return Math.max(h[i],h[i-1]??0,h[i+1]??0);
  };
  // Will the board be high enough by the time it is over the edge?
  const makes=(v,o,off,b,h,rise,riding)=>{const t=Math.max(0,off-PAD)/Math.max(1,Math.hypot(b.vx-o.vx,b.vz-o.vz));return h+rise*t-FALL*t*t/2>=top(v,o)-(riding?CLIMB:GRAB);};
  const drop=v=>{pass.delete(v);if(v.park)open(v,false);};
  return {
    pass,
    reset(){for(const v of [...pass.keys()])drop(v);},
    // b: the box, h: how high the board is and rise how fast it goes up, up: whether it is in the air. Returns how high the
    // cars under it stand and how many it has just got past.
    step(b,h,up,dt,rise=0){
      let floor=0,past=0,riding=false;for(const s of pass.values())riding||=s.over;
      for(const [v,s] of pass){
        const o=seen(v,b),off=Math.max(o.u,Math.abs(o.z)-o.half);
        if(!v.park&&!v.on||off>ROOM){drop(v);continue;}
        if(off<PAD){
          const t=top(v,o);
          if(!s.over&&(!up||!makes(v,o,off,b,h,rise,riding))){drop(v);continue;}
          if(!s.over){s.over=true;s.from={x:b.x-v.x,z:b.z-v.z};s.at=null;}s.left=false;floor=Math.max(floor,t);
        }else if(s.over||s.left){if(s.over&&!s.done){s.done=true;past++;}s.over=false;s.left=true;if(!up&&(s.t=(s.t??0)+dt)>.8)drop(v);}
        else if(!up||!makes(v,o,off,b,h,rise,riding))drop(v);
      }
      if(up){
        const add=v=>{if(pass.has(v))return;const o=seen(v,b),off=Math.max(o.u,Math.abs(o.z)-o.half);if(off>ROOM||!makes(v,o,off,b,h,rise,riding))return;pass.set(v,{over:false,left:false});if(v.park)open(v,true);};
        for(const v of cars)if(v.on&&v.kind!=='scooter'&&Math.abs(v.x-b.x)+Math.abs(v.z-b.z)<11)add(v);
        for(const v of parked(b.x,b.z,ROOM+3))add(v);
      }
      return {floor,past};
    },
    // Off a roof there is always enough speed to get past the car: on the way it was going, or
    // back where it came from when something behind the car is in the way.
    kick(b,v){
      for(const [c,s] of pass){
        if(!s.over)continue;const o=seen(c,b),x=b.x-c.x,z=b.z-c.z;let rx=v.x-o.vx,rz=v.z-o.vz,l=Math.hypot(rx,rz);
        if(s.at&&Math.hypot(x-s.at.x,z-s.at.z)<.6){rx=s.from.x-x;rz=s.from.z-z;l=Math.hypot(rx,rz);if(l<.3){rx=-b.fx||0;rz=-b.fz||1;l=1;}rx*=LEAST/l;rz*=LEAST/l;}
        else if(l<LEAST){if(l<.5){rx=x-s.from.x;rz=z-s.from.z;l=Math.hypot(rx,rz);if(l<.3){rx=b.fx||0;rz=b.fz||-1;l=1;}}rx*=LEAST/l;rz*=LEAST/l;}
        else{s.at={x,z};continue;}
        s.at={x,z};v.x=o.vx+rx;v.z=o.vz+rz;
      }
    }
  };
}
