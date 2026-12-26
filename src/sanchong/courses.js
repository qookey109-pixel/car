// Pure road, circuit and lap logic for the Sanchong street district (no rendering
// or physics imports, so it runs directly under node).


export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});

export function distanceToSegment(p,a,b){
  const dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz;
  const t=l2?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/l2)):0;
  return Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz);
}



// Rotate the circuit so it starts on its longest straight, then describe the
// start pose, the ordered gates and a rounded driving line.
export function buildCircuit(roads,waypoints){
  let points=waypoints.map(([x,z])=>({x,z}));
  const n=points.length;
  let longest=0;
  for(let i=1;i<n;i++)if(distance(points[i],points[(i+1)%n])>distance(points[longest],points[(longest+1)%n]))longest=i;
  points=[...points.slice(longest),...points.slice(0,longest)];
  const start=lerp(points[0],points[1],.4);
  const halfAt=p=>Math.max(...roads.filter(r=>distanceToSegment(p,r.a,r.b)<1.5).map(r=>r.half),3.5);
  const gates=[...points.slice(1),points[0],start].map(p=>({x:p.x,z:p.z,radius:Math.max(6,halfAt(p)+1.8)}));
  const loop=[start,...points.slice(1),points[0],start];
  const path=[{...start}];
  const line=b=>{const a=path.at(-1),steps=Math.max(1,Math.ceil(distance(a,b)/1.5));for(let i=1;i<=steps;i++)path.push(lerp(a,b,i/steps));};
  for(let i=1;i<loop.length-1;i++){
    const a=loop[i-1],b=loop[i],c=loop[i+1],r=Math.min(6,distance(a,b)*.42,distance(b,c)*.42);
    const u=lerp(b,a,r/distance(a,b)),v=lerp(b,c,r/distance(b,c));
    line(u);
    for(let k=1;k<=8;k++){const t=k/8;path.push(lerp(lerp(u,b,t),lerp(b,v,t),t));}
  }
  line(start);
  let length=0;
  for(let i=1;i<loop.length;i++)length+=distance(loop[i-1],loop[i]);
  // Forward of the car is local -Z, matching VehicleController.
  const yaw=Math.atan2(start.x-points[1].x,start.z-points[1].z);
  return {points,start,yaw,gates,path,length};
}

export function makeLapTracker(gates){
  let next=0;
  return {
    // Returns true on the step that completes a lap.
    update(p){
      let lapped=false;
      for(let guard=0;guard<gates.length&&distance(p,gates[next])<=gates[next].radius;guard++){
        next++;
        if(next===gates.length){next=0;lapped=true;break;}
      }
      return lapped;
    },
    reset(){next=0;},
    get next(){return next;},
    get total(){return gates.length;}
  };
}

export const formatTime=ms=>{
  if(!Number.isFinite(ms))return '--:--.--';
  const cs=Math.floor(ms/10);
  return `${Math.floor(cs/6000)}:${String(Math.floor(cs/100)%60).padStart(2,'0')}.${String(cs%100).padStart(2,'0')}`;
};

// Best laps live under their own key; existing game records are never touched.
export const RECORD_KEY='sanlu-district-records-v1';
export function readRecords(storage){
  try{const v=JSON.parse(storage.getItem(RECORD_KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch{return {};}
}
export function saveBest(storage,courseId,ms){
  const records=readRecords(storage);
  if(Number.isFinite(records[courseId])&&records[courseId]<=ms)return false;
  records[courseId]=Math.round(ms);
  try{storage.setItem(RECORD_KEY,JSON.stringify(records));}catch{}
  return true;
}
