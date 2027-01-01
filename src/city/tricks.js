// Skateboard tricks as plain numbers: jumps, board flips, half turns and rail slides, linked
// into one score. No drawing and no physics here, and that is the point: the box that drives
// through town never leaves the ground, only the picture of the board goes up. Whatever the
// board does, it can go nowhere a bicycle could not: not over the flood wall, not through a
// closed bridge head, not into a house or on top of a bus. Only cars can be crossed (leap.js).
export const JUMP=Object.freeze({speed:6.5,fall:14.4});            // m/s up, m/s² down: one height, .9 s in the air
export const FLIP=.42,SPIN=.42,HOLD=.22,TURN=8.8,LINK=1.8,BAIL=1;  // seconds a flip and a spin take, a press this long is a held one, radians a second, seconds to add a trick, seconds on the ground
export const RAIL=Object.freeze({height:.42,reach:1,slow:2.5,least:5,most:19,hop:3});
export const POINTS=Object.freeze({跳:50,翻板:200,轉板:200,轉身:150,滑欄杆:100,驚險閃過:100,跳車:250});
const KICK=3.4;                                                    // m/s up off the roof of a car
const MOST=10,PI=Math.PI,clean=()=>({mode:'roll',h:0,vy:0,flip:null,spin:null,press:null,turn:0,goal:0,base:0,air:0,bail:0,rail:null,speed:0,stuck:0,kept:0,land:0,hop:false,done:false,steady:0});

// The points of a chain: every trick counts, doing the same one again counts half as much
// each time, and the sum is multiplied by how many were linked.
export function worth(chain){
  const seen={};let sum=0;
  for(const t of chain){const n=seen[t.name]=(seen[t.name]??0)+1;sum+=t.points/Math.min(8,2**(n-1));}
  return {sum:Math.round(sum),times:Math.min(MOST,chain.length),total:Math.round(sum)*Math.min(MOST,chain.length)};
}
// Seconds until a board at height h with upward speed vy is back on the ground.
export const timeLeft=(h,vy)=>(vy+Math.sqrt(Math.max(0,vy*vy+2*JUMP.fall*h)))/JUMP.fall;

// rails: near(x,z,r) gives {a,b,length} close to a point. best: the best chain so far.
export function makeTricks({rails=null,best=0}={}){
  let s=clean(),chain=[],window=0,total=0,events=[],want=0,wasOn=null;
  const say=(type,more={})=>events.push({type,...more});
  const add=(name,points,live)=>{const t={name,points,live};chain.push(t);window=LINK;say('trick',{name});return t;};
  const finish=k=>{const name=k==='flip'?'翻板':'轉板';s[k]=null;s.done=true;add(name,POINTS[name]);};
  // Half turns made in this jump go into the chain and into the way the board now points.
  const halves=()=>{const n=Math.round(Math.abs(s.goal)/PI);s.base=(s.base+n)%2;s.turn-=s.goal;s.goal=0;if(n)add('轉身',POINTS.轉身*n*(n+1)/2);return n;};
  function bank(){
    if(!chain.length)return 0;
    const w=worth(chain),count=chain.length,fresh=w.total>best;chain=[];window=0;total+=w.total;if(fresh)best=w.total;
    say('bank',{points:w.total,count,fresh});return w.total;
  }
  function fall(){if(s.mode==='bail')return;const lost=chain.length>0;chain=[];window=0;Object.assign(s,{mode:'bail',bail:BAIL,flip:null,spin:null,press:null,rail:null,goal:0,turn:0,base:0});s.vy=Math.min(s.vy,0);want=0;say('bail',{lost});}
  // A jump is asked for by a press, and that press may turn out to be a long one.
  function leave(vy,hop){if(!hop)want=0;Object.assign(s,{mode:'air',vy,air:0,hop,done:false,steady:0,rail:null,press:hop?null:0});say(hop?'hop':'jump');}
  // Down on a car: up its glass if need be, and off again with a kick.
  function onto(floor,dt){if(!floor||s.h>=floor)return;s.h+=(floor-s.h)*(1-Math.exp(-40*dt));if(s.vy<KICK*.6){s.vy=KICK;say('roof');}}
  // The rail this board would come down on, if any.
  function catchRail(b){
    const speed=Math.hypot(b.vx,b.vz);if(!rails||speed<RAIL.slow||s.flip!==null||s.spin!==null||s.vy>1.2||s.h<RAIL.height-.12)return null;
    let found=null;
    for(const r of rails.near(b.x,b.z,RAIL.reach+.5)){
      if(r===wasOn)continue;const dx=(r.b.x-r.a.x)/r.length,dz=(r.b.z-r.a.z)/r.length,along=(b.x-r.a.x)*dx+(b.z-r.a.z)*dz,off=Math.abs((b.x-r.a.x)*dz-(b.z-r.a.z)*dx),way=(b.vx*dx+b.vz*dz)/speed;
      if(off>RAIL.reach||Math.abs(way)<.72||along<-.2||along>r.length+.2)continue;const side=way>0?1:-1;if((side>0?r.length-along:along)<1.2)continue;
      if(!found||off<found.off)found={r,off,side,dx:dx*side,dz:dz*side,speed};
    }
    return found;
  }
  return {
    // b: {x,z,vx,vz} of the driven box. One key does it all: jump is a fresh press of it, held
    // is it kept down. A press jumps at once, a second one in the air flips the board, and
    // keeping the first one down spins it flat. Neither starts when there is no time left to
    // finish, so the key alone never makes anyone fall. steer −1..1, left positive.
    // floor: how high the car under the board stands here, past: cars it has just got over.
    // Returns what happened.
    update(dt,b,{jump=false,held=false,steer=0,floor=0,past=0}={}){
      events=[];if(jump)want=.2;s.land=Math.max(0,s.land-dt);
      if(past&&s.mode==='air'){for(let i=0;i<past;i++)add('跳車',POINTS.跳車);s.done=true;}
      if(s.mode==='roll'){
        if(want>0){wasOn=null;leave(JUMP.speed,false);}
        else if(chain.length&&(window-=dt)<=0)bank();
      }else if(s.mode==='grind'){
        const r=s.rail,along=(b.x-r.r.a.x)*r.dx*r.side+(b.z-r.r.a.z)*r.dz*r.side,left=r.side>0?r.r.length-along:along;
        r.trick.points+=dt*100;window=LINK;s.h+=(RAIL.height-s.h)*(1-Math.exp(-22*dt));
        // Something in the way: step off rather than push against it.
        s.stuck=b.vx*r.dx+b.vz*r.dz<s.speed*.4?s.stuck+dt:0;
        if(want>0){wasOn=r.r;leave(JUMP.speed*.92,false);s.done=true;}
        else if(left<=.1||s.stuck>.3){wasOn=r.r;leave(RAIL.hop,true);s.done=true;}
      }else if(s.mode==='air'){
        s.air+=dt;s.vy-=JUMP.fall*dt;s.h+=s.vy*dt;onto(floor,dt);const time=timeLeft(s.h,s.vy);
        if(want>0&&s.flip===null&&time>=FLIP){s.flip=0;want=0;say('flip');}
        s.press=s.press!==null&&held?s.press+dt:null;
        if(s.press>=HOLD){s.press=null;if(time>=SPIN){s.spin=0;say('spin');}}
        if(s.flip!==null&&(s.flip+=dt/FLIP)>=1)finish('flip');
        if(s.spin!==null&&(s.spin+=dt/SPIN)>=1)finish('spin');
        // Leaning in the air turns body and board by halves; a half is only begun when there is
        // time to finish it, so a jump out of a bend never ends sideways.
        s.steady=Math.abs(steer)>.5?s.steady+dt:0;
        if(s.steady>.1){const way=steer>0?1:-1,next=s.goal+way*PI;if((!s.goal||Math.sign(s.goal)===way)&&Math.abs(s.turn-s.goal)<.25&&Math.abs(next-s.turn)/TURN<timeLeft(s.h,s.vy)-.05)s.goal=next;}
        const on=catchRail(b);
        if(on){halves();on.trick=add('滑欄杆',POINTS.滑欄杆,true);s.done=true;Object.assign(s,{mode:'grind',rail:on,speed:Math.max(RAIL.least,Math.min(RAIL.most,on.speed)),vy:0,stuck:0});say('grind');}
        else if(s.h<=0){
          s.h=0;
          // The last hundredths of a flip or a spin are given.
          for(const k of ['flip','spin'])if(s[k]!==null)finish(k);
          if(!halves()&&!s.done&&!s.hop)add('跳',POINTS.跳);
          Object.assign(s,{mode:'roll',vy:0,land:.3});say('land');
        }
      }else if(s.mode==='bail'){
        s.vy-=JUMP.fall*dt;s.h=Math.max(0,s.h+s.vy*dt);onto(floor,dt);if((s.bail-=dt)<=0&&!floor){Object.assign(s,{mode:'roll',vy:0,h:0,land:.2});say('up');}
      }
      const step=TURN*dt,gap=s.goal-s.turn;s.turn+=Math.max(-step,Math.min(step,gap));
      want=Math.max(0,want-dt);
      return events;
    },
    // What the driven box has to do meanwhile: null for ordinary riding, otherwise free of
    // the wheels, and on a rail pulled along it.
    steerBox(b){
      if(s.mode!=='grind')return null;const r=s.rail,ax=b.x-r.r.a.x,az=b.z-r.r.a.z,off=ax*r.dz-az*r.dx,pull=Math.max(-3.5,Math.min(3.5,off*9));
      return {vx:r.dx*s.speed-r.dz*pull,vz:r.dz*s.speed+r.dx*pull,yaw:Math.atan2(-r.dx,-r.dz)};
    },
    // A hard knock ends the chain and puts the rider on the ground.
    knock(){events=[];fall();return events;},
    // Something daring done while a chain is alive joins it.
    bonus(name){if(chain.length&&s.mode!=='bail')add(name,POINTS[name]);},
    bank(){events=[];bank();return events;},
    reset(){s=clean();chain=[];window=0;want=0;wasOn=null;},
    get mode(){return s.mode;},get free(){return s.mode!=='roll';},get height(){return s.h;},get rise(){return s.vy;},get total(){return total;},get best(){return best;},
    get chain(){return chain;},get score(){return worth(chain);},get left(){return chain.length?s.mode==='roll'?Math.max(0,window/LINK):1:0;},
    // For the picture: heading of the board against the way it rolls, how far a flip is, and so on.
    get pose(){return {mode:s.mode,h:s.h,vy:s.vy,flip:s.flip,spin:s.spin,turn:s.turn+s.base*PI,air:s.air,bail:s.mode==='bail'?Math.min(1,1-s.bail/BAIL):0,land:s.land/.3};}
  };
}

// The trick key is the brake key of the other rides, so on the board that brake is left out and
// stop, the brake button of the screen or the pad, brakes in a straight line without drifting.
export const boardKeys=i=>({...i,handbrake:false,...(i.stop?{throttle:-1,brakeOnly:Boolean(i.brakeOnly)||i.throttle>0}:{})});
// Passes the tricks on to the box that drives: car is the VehicleController, grip() puts back
// the numbers of ordinary riding. Returns what happened and what the wheels are told instead.
export function rideTricks(tricks,car,intent,dt,grip,ready=true,leap=null){
  const was=tricks.free,b={x:car.position.x,z:car.position.z,vx:car.velocity.x,vz:car.velocity.z},cars=leap?.step(b,tricks.height,tricks.mode==='air'||tricks.mode==='bail',dt,tricks.rise),events=tricks.update(dt,b,{...(ready?intent:{}),...cars});
  if(leap&&events.some(e=>e.type==='roof')){const q=car.quaternion;leap.kick({...b,fx:-2*(q.x*q.z+q.w*q.y),fz:-(1-2*(q.x*q.x+q.y*q.y))},car.velocity);}
  if(tricks.free!==was)grip();if(!tricks.free)return {events,intent};
  // Off the wheels nothing pushes, steers or slows the box; on a rail it is led along it.
  const lead=tricks.steerBox(b);if(lead){car.velocity.x=lead.vx;car.velocity.z=lead.vz;car.quaternion.setFromEuler(0,lead.yaw,0);}
  return {events,intent:{...intent,throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:tricks.mode==='bail'}};
}
// In the air and on a rail the box glides on without losing speed.
export const GLIDE=Object.freeze({drag:1,lateralFriction:1});
// Whether the last step ran squarely into something.
export const ranInto=car=>{const hit=car._wallHit;return Boolean(hit&&hit.ratio>.55&&hit.sp>6);};
