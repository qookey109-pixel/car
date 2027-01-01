// Things that are part of the drawn street yet give way when something runs into them:
// parked scooters tip over, now and then a whole row, and cement poles sway with their
// wires. They are bent in place in the meshes of the street, so they cost no extra draw call
// and nothing at all until they are touched; once out of sight they stand again.
const FLAT=1.3,LEAN=.8,ROOM=26,HIGH=8.4;
export const POLE=Object.freeze({leans:17,most:1.15,reach:.5});

export function makeLoose(size=80){
  const cells=new Map(),poles=new Map(),bent=new Map(),down=new Set();let events=0;
  const key=(x,z)=>Math.floor(x/size)+':'+Math.floor(z/size);
  const dirty=(g,name,from,n)=>{const a=g.attributes[name],b=a.isInterleavedBufferAttribute?a.data:a,k=a.isInterleavedBufferAttribute?a.data.stride:a.itemSize;b.addUpdateRange(from*k,n*k);b.needsUpdate=true;};
  // ---- Poles. Every piece knows how much of the sway each of its points takes.
  function nudge(piece,dx,dz){
    const a=piece.geometry.attributes.position,v=a.array;
    for(let i=0;i<piece.share.length;i++){const k=piece.share[i];if(k){v[(piece.from+i)*3]+=dx*k;v[(piece.from+i)*3+2]+=dz*k;}}
    dirty(piece.geometry,'position',piece.from,piece.share.length);
  }
  // ---- Parked scooters. a is how far one leans over, towards side s.
  function tilt(q,angle){
    const {geometry:g,from,to}=q.mesh,P=g.attributes.position.array,N=g.attributes.normal.data.array,n=to-from;
    if(!q.still)q.still={p:P.slice(from*3,to*3),n:N.slice(from*4,to*4)};
    const c=Math.cos(angle),s=Math.sin(angle),ux=q.rx*q.side,uz=q.rz*q.side,{p,n:m}=q.still,foot=.1;
    for(let i=0;i<n;i++){
      const x=p[i*3]-q.x,y=p[i*3+1],z=p[i*3+2]-q.z,u=x*ux+z*uz-foot,w=foot+u*c+y*s-(u+foot);
      P[(from+i)*3]=p[i*3]+ux*w;P[(from+i)*3+1]=Math.max(.03,y*c-u*s);P[(from+i)*3+2]=p[i*3+2]+uz*w;
      const a=m[i*4],b=m[i*4+1],d=m[i*4+2],k=a*ux+d*uz,h=k*c+b*s-k;N[(from+i)*4]=a+ux*h;N[(from+i)*4+1]=b*c-k*s;N[(from+i)*4+2]=d+uz*h;
    }
    dirty(g,'position',from,n);dirty(g,'normal',from,n);
  }
  function topple(q,side){
    if(q.t!==null||down.size>=ROOM*3)return false;
    q.side=side;q.t=0;q.next=null;
    // The one it falls on holds it up a little, and goes over in turn.
    for(const o of cells.get(q.cell)?.scooters??[]){if(o===q||o.t!==null)continue;const dx=o.x-q.x,dz=o.z-q.z,u=(dx*q.rx+dz*q.rz)*side,v=Math.abs(dx*q.fx+dz*q.fz);if(u>.3&&u<1.3&&v<.5&&Math.abs(o.fx*q.fx+o.fz*q.fz)>.8&&(!q.next||u<q.gap)){q.next=o;q.gap=u;}}
    q.most=q.next?Math.min(FLAT,LEAN*Math.max(1,q.gap/.8)**1.6):FLAT;down.add(q);events++;return true;
  }
  return {
    // parts: what CityScene noted while it drew a cell: {scooters:[{mesh,x,z,fx,fz}], poles:[[pole,piece]]}.
    add(k,{scooters,poles:pieces}){
      for(const q of scooters)Object.assign(q,{cell:k,rx:-q.fz,rz:q.fx,t:null,side:1,still:null});
      cells.set(k,{scooters,pieces});
      for(const [p,piece] of pieces){if(!poles.has(p))poles.set(p,new Set());poles.get(p).add(piece);const b=bent.get(p);if(b)nudge(piece,b.x,b.z);}
    },
    drop(k){
      const c=cells.get(k);if(!c)return;for(const q of c.scooters)down.delete(q);
      for(const [p,piece] of c.pieces){const s=poles.get(p);s?.delete(piece);if(s&&!s.size){poles.delete(p);bent.delete(p);}}cells.delete(k);
    },
    // Tips over the scooters a moving box brushes against. Returns how many went.
    brush(b,vx,vz){
      if(Math.hypot(vx,vz)<1.6)return 0;const s=Math.sin(b.yaw),c=Math.cos(b.yaw),far=Math.hypot(b.hw,b.hl)+1.2;let n=0;
      for(const k of new Set([key(b.x-far,b.z-far),key(b.x+far,b.z-far),key(b.x-far,b.z+far),key(b.x+far,b.z+far)]))for(const q of cells.get(k)?.scooters??[]){
        if(q.t!==null)continue;const dx=q.x-b.x,dz=q.z-b.z;if(Math.abs(dx)>far||Math.abs(dz)>far)continue;
        let hit=false;for(const e of [-.8,0,.8]){const x=dx+q.fx*e,z=dz+q.fz*e;if(Math.abs(x*c-z*s)<b.hw+.34&&Math.abs(x*s+z*c)<b.hl+.34){hit=true;break;}}
        if(!hit)continue;const l=Math.hypot(dx,dz)||1,way=q.rx*(vx*.25+dx/l)+q.rz*(vz*.25+dz/l);if(topple(q,way<0?-1:1))n++;
      }
      return n;
    },
    // A blow against a pole, force in m/s for a car of ordinary weight. Only a very hard one
    // leaves it leaning: along the street or away from it, never over the road.
    bend(p,force,nx,nz){
      const b=bent.get(p)??{x:0,z:0,vx:0,vz:0,tx:0,tz:0};bent.set(p,b);
      const a=p.nx*nx+p.nz*nz,sx=nx-p.nx*a,sz=nz-p.nz*a,k=Math.min(9,force*.42);b.vx+=nx*k;b.vz+=nz*k;
      if(force>=POLE.leans){
        // p.nx, p.nz point from the road to the houses.
        const out=Math.max(0,a)*.35,l=Math.hypot(sx+p.nx*out,sz+p.nz*out)||1,far=Math.min(POLE.most,.5+(force-POLE.leans)*.06);
        b.tx+=(sx+p.nx*out)/l*far;b.tz+=(sz+p.nz*out)/l*far;const m=Math.hypot(b.tx,b.tz);if(m>POLE.most){b.tx*=POLE.most/m;b.tz*=POLE.most/m;}
      }
      return force>=POLE.leans;
    },
    update(dt,p){
      dt=Math.min(dt,.05);
      for(const [pole,b] of bent){
        const dx=pole.x-p.x,dz=pole.z-p.z,d=Math.hypot(dx,dz),gone=d>120||d>45&&dx*p.fx+dz*p.fz<0;
        const ox=b.x,oz=b.z;let still=false;
        if(gone&&(b.tx||b.tz)){b.x=b.z=b.vx=b.vz=b.tx=b.tz=0;still=true;}
        else for(let i=0,n=Math.ceil(dt/.009);i<n;i++){const h=dt/n;b.vx+=((b.tx-b.x)*190-b.vx*3.1)*h;b.vz+=((b.tz-b.z)*190-b.vz*3.1)*h;b.x+=b.vx*h;b.z+=b.vz*h;}
        if(!still&&Math.hypot(b.vx,b.vz)<.02&&Math.hypot(b.tx-b.x,b.tz-b.z)<.002){if(!b.tx&&!b.tz){b.x=b.z=0;still=true;}else{b.x=b.tx;b.z=b.tz;b.vx=b.vz=0;}}
        if(b.x!==ox||b.z!==oz)for(const piece of poles.get(pole)??[])nudge(piece,b.x-ox,b.z-oz);
        if(still)bent.delete(pole);
      }
      for(const q of down){
        const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
        if(d>95||d>38&&dx*p.fx+dz*p.fz<0){tilt(q,0);q.t=null;down.delete(q);continue;}
        if(q.t>=1.4)continue;q.t+=dt;const t=q.t/.5,a=t<1?q.most*t*t:q.most*(1-.07*Math.max(0,Math.sin((t-1)*5))*Math.exp(-(t-1)*3));
        if(q.next&&a>Math.min(.95,.42*q.gap/.8)){topple(q.next,(q.next.rx*q.rx+q.next.rz*q.rz>0?1:-1)*q.side);q.next=null;}
        tilt(q,a);
      }
    },
    // The parked scooters near a place; t is null while one stands.
    parked(p,r){const out=[];for(const c of cells.values())for(const q of c.scooters)if(Math.abs(q.x-p.x)<r&&Math.abs(q.z-p.z)<r)out.push(q);return out;},
    get events(){const n=events;events=0;return n;},get stats(){return {down:down.size,bent:bent.size,scooters:[...cells.values()].reduce((n,c)=>n+c.scooters.length,0)};},cells,bent,high:HIGH
  };
}
