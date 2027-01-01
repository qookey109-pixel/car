// Nobody stands in anybody else: people who wait at a corner each have a spot of their own, those
// who walk make room for one another and for whatever drives by, and nobody is pushed into a wall
// for it. Plain numbers only, so it runs under node.
export const BODY=.46;
const CELL=1.5;
// Where people wait for the light, from the corner back: [along the pavement, away from the road].
const SPOTS=[];for(const a of [0,.65,1.3,1.95,2.6,3.25,3.9])for(const b of [0,-.65,.65,1.3])SPOTS.push([a,b,a+Math.abs(b-.1)]);SPOTS.sort((p,q)=>p[2]-q[2]);

// box(v): the ground a vehicle covers. reach: the way from a box to a round thing. free(x,z,r):
// what moves a round thing clear of the walls, true when nothing does.
export function makeSpacing({cars,walkers,sample,reach,box,free}){
  const at=(path,s,push)=>{const p=sample(path.line,Math.max(0,Math.min(path.length,s)),{});return {x:p.x-p.fz*path.side*push,z:p.z+p.fx*path.side*push};};
  const fixed=w=>Boolean(w.play)||w.seat!==undefined||w.still||w.mind?.chat;
  const extra=[],grid=new Map(),key=(x,z)=>Math.floor(x/CELL)*73856093^Math.floor(z/CELL)*19349663;
  // Moves somebody over by so much; the offset fades again (stepAside in town.js) once there is room.
  function shift(w,x,z){
    if(w.mode!=='return'){w.hx=(w.hx??0)+x;w.hz=(w.hz??0)+z;}w.x+=x;w.z+=z;
  }
  // Never in a vehicle: out at its side, and along it to the nearer end.
  function touchVehicle(w,v,dt){
    const t=reach(box(v),w.x,w.z,.25);if(!t)return;const d=Math.min(t.depth,4*dt),a=(w.x-v.x)*v.fx+(w.z-v.z)*v.fz<0?-1:1,k=v.v<.3?1.7*dt*a:0;shift(w,t.nx*d+v.fx*k,t.nz*d+v.fz*k);
  }
  return {
    // Lists of others who are not to be walked into: the animals (pets.js).
    extra,
    // A spot to wait on at this end of a footpath, and the one across the street that goes with it;
    // null when the corner is full.
    corner(w,path,end){
      const inward=end?-1:1,s0=end?path.length:0;
      for(const [a,b] of SPOTS){
        if(a>path.length*.45)continue;const p=at(path,s0+inward*a,b),f=free(p.x,p.z,.24);if(f===true||f&&Math.hypot(f.x,f.z)>.5)continue;if(f){p.x+=f.x;p.z+=f.z;}
        if(walkers.some(o=>o!==w&&o.on&&(Math.hypot(o.x-p.x,o.z-p.z)<.56||(o.mode==='wait'||o.mode==='cross')&&o.spot&&(Math.hypot(o.spot.x-p.x,o.spot.z-p.z)<.56||o.mode==='cross'&&Math.hypot(o.spot.to.x-p.x,o.spot.to.z-p.z)<.56))))continue;
        const s=(end?path.twin.length:0)+inward*a,to=at(path.twin,s,b),o=free(to.x,to.z,.24);if(o===true)continue;if(o){to.x+=o.x;to.z+=o.z;}
        return {...p,s,push:b,to};
      }
      return null;
    },
    // Once a step, after everybody has moved, as far as one can see it.
    apart(dt,player){
      grid.clear();const on=[];
      for(const w of walkers){if(!w.on||w.fall||w.y>.5||Math.abs(w.x-player.x)+Math.abs(w.z-player.z)>84)continue;on.push(w);const k=key(w.x,w.z),l=grid.get(k);if(l)l.push(w);else grid.set(k,[w]);}
      for(const q of extra)for(const a of q)if(!a.high&&a.y<.3&&a.state!=='ride'){const k=key(a.x,a.z),l=grid.get(k);if(l)l.push(a);else grid.set(k,[a]);}
      const most=1.5*dt;
      for(const w of on){
        if(fixed(w)){if(w.play&&!w.play.spot)for(const v of cars)if(v.on&&Math.abs(w.x-v.x)+Math.abs(w.z-v.z)<v.length+1)touchVehicle(w,v,dt);continue;}let x=0,z=0;
        for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const o of grid.get(key(w.x+i*CELL,w.z+j*CELL))??[]){
          if(o===w)continue;let dx=w.x-o.x,dz=w.z-o.z,d=Math.hypot(dx,dz);const far=BODY+.24;if(d>=far)continue;
          if(d<.02){dx=Math.sin(w.id*2.4);dz=Math.cos(w.id*2.4);d=1;}dx/=d;dz/=d;
          // Coming towards one another, both keep to their right.
          const fx=-Math.sin(w.yaw),fz=-Math.cos(w.yaw),front=-(dx*fx+dz*fz),k=Math.min(1,(far-Math.min(d,far))/.3);
          if(front>.5&&w.mode!=='wait'){x+=(-fz)*k;z+=fx*k;}
          if(d<BODY+.06){x+=dx*k;z+=dz*k;}
        }
        // Out of the way of what drives past, and never in it.
        for(const v of cars){
          if(!v.on)continue;const ex=w.x-v.x,ez=w.z-v.z;if(Math.abs(ex)+Math.abs(ez)>v.length+11)continue;
          const along=ex*v.fx+ez*v.fz,across=-ex*v.fz+ez*v.fx,clear=v.width/2+.36;
          if(!v.knock&&v.v>.4&&along>0&&along<v.length/2+1.5+v.v*1.1&&Math.abs(across)<clear&&w.mode!=='cross'){const k=across<0?-1:1;x+=-v.fz*k*1.3;z+=v.fx*k*1.3;}
          touchVehicle(w,v,dt);
        }
        const l=Math.hypot(x,z);if(l>.05){const s=most*Math.min(1,l)/l;shift(w,x*s,z*s);}
        if(l>.05||Math.abs(w.hx??0)+Math.abs(w.hz??0)>.03){const o=free(w.x,w.z,.2);if(o===true){w.x-=w.hx??0;w.z-=w.hz??0;w.hx=w.hz=0;}else if(o)shift(w,o.x,o.z);}
      }
    }
  };
}
