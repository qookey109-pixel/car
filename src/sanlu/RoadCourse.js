// Flat gameplay estimates, not measured road widths or elevations.
export const ESTIMATED_WIDTH=Object.freeze({tertiary:10,residential:8,service:7});
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createRoadCourse(loop){
  const segments=loop.segments.map(s=>({...s,halfWidth:(ESTIMATED_WIDTH[s.kind]??6)/2}));
  const points=loop.points;
  const bounds={minX:Math.min(...points.map(p=>p.x))-16,maxX:Math.max(...points.map(p=>p.x))+16,minZ:Math.min(...points.map(p=>p.z))-16,maxZ:Math.max(...points.map(p=>p.z))+16};
  const distanceToSegment=(p,s)=>{
    const dx=s.end.x-s.start.x,dz=s.end.z-s.start.z;
    const t=clamp(((p.x-s.start.x)*dx+(p.z-s.start.z)*dz)/(dx*dx+dz*dz),0,1);
    return Math.hypot(p.x-s.start.x-t*dx,p.z-s.start.z-t*dz);
  };
  const clearance=p=>Math.max(...segments.map(s=>s.halfWidth-distanceToSegment(p,s)));
  return {segments,points,bounds,clearance,totalMeters:loop.totalMeters};
}
export function makeLapTracker(course){
  let next=1,previous=course.points[0],invalid=false,finished=false,offroad=0;
  return {
    update(p){
      if(finished)return;
      if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||distance(previous,p)>1.6){invalid=true;return;}
      previous={x:p.x,z:p.z};
      if(course.clearance(p)<0.7){invalid=true;offroad++;}
      if(distance(p,course.points[next])<=3){
        next++;
        if(next===course.points.length){finished=true;}
      }
    },
    get result(){return {next,passed:next-1,total:course.points.length-1,offroad,invalid,finished,complete:finished&&!invalid};}
  };
}
// Rounded, sampled path for automated physics verification only. No player auto-driving.
export function sampleVerificationPath(course){
  const pts=course.points,path=[pts[0]];
  const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
  const line=b=>{const a=path.at(-1),n=Math.max(1,Math.ceil(distance(a,b)/.24));for(let i=1;i<=n;i++)path.push(lerp(a,b,i/n));};
  for(let i=1;i<pts.length-1;i++){
    const [a,b,c]=pts.slice(i-1,i+2),r=Math.min(3,distance(a,b)*.36,distance(b,c)*.36);
    const u=lerp(b,a,r/distance(a,b)),v=lerp(b,c,r/distance(b,c));
    line(u);
    for(let k=1;k<=24;k++){const t=k/24;path.push(lerp(lerp(u,b,t),lerp(b,v,t),t));}
  }
  line(pts.at(-1));
  return path;
}
