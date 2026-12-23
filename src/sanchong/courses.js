// Pure road, circuit and lap logic for the Sanchong street district (no rendering
// or physics imports, so it runs directly under node).
import {buildClosedRoadLoop} from '../sanlu/ClosedRoadLoop.js';

// Gameplay width estimates in metres. The source data carries no surveyed widths.
export const ROAD_WIDTH=Object.freeze({main:9.6,lane:8});
const LOOP_WIDTH=Object.freeze({tertiary:10,residential:8,service:7});

export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});

export function distanceToSegment(p,a,b){
  const dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz;
  const t=l2?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/l2)):0;
  return Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz);
}

// Waypoints of the three block circuits; every consecutive pair is a source road
// segment except the one junction cut in the long circuit, which stays on asphalt.
const NORTH=[[-95.5,-59.05],[-7.7,-4.8],[0,0],[27.7,-40.3],[41,-59.1],[61,-87.2],[80.1,-113.2],[43.6,-136.2],[13.4,-124.8],[-7.7,-116.9],[-121.16,-74.9]];
const SOUTH=[[-106.9,163.1],[-97.1,135.6],[-95,129.8],[-7.7,100.7],[1.9,97.5],[90.8,65.3],[115,82.6],[135.7,99.5],[35,125.2],[-7.7,136.6]];
const LONG=[[-95.5,-59.05],[-7.7,-4.8],[0,0],[-10.2,5.6],[-52.9,58.9],[-71.9,88.4],[-90,120],[-95,129.8],[-97.1,135.6],[-106.9,163.1],[-7.7,136.6],[35,125.2],[135.7,99.5],[115,82.6],[90.8,65.3],[53.9,42.4],[-7.7,7],[0,0],[27.7,-40.3],[41,-59.1],[61,-87.2],[80.1,-113.2],[43.6,-136.2],[13.4,-124.8],[-7.7,-116.9],[-121.16,-74.9]];

export const COURSES=Object.freeze([
  {id:'big',map:'blocks',name:'三重大街廓',waypoints:LONG},
  {id:'north',map:'blocks',name:'北街廓巷弄',waypoints:NORTH},
  {id:'south',map:'blocks',name:'南街廓大道',waypoints:SOUTH},
  {id:'loop324',map:'loop',name:'自強路實驗路段'}
]);
export const courseById=(id,courses=COURSES)=>courses.find(c=>c.id===id)??courses[0];

export function blockRoads(data){
  if(data.license!=='ODbL-1.0'||!Array.isArray(data.roads))throw Error('Invalid block road data');
  return data.roads.map(([way,x1,z1,x2,z2,cls])=>{
    const width=ROAD_WIDTH[cls];
    if(!width||![x1,z1,x2,z2].every(Number.isFinite))throw Error('Invalid road row '+way);
    return {way,a:{x:x1,z:z1},b:{x:x2,z:z2},half:width/2,cls};
  });
}

export function loopRoads(data){
  const loop=buildClosedRoadLoop(data);
  const roads=loop.segments.map(s=>({way:s.wayId,name:s.name,a:{x:s.start.x,z:s.start.z},b:{x:s.end.x,z:s.end.z},half:(LOOP_WIDTH[s.kind]??7)/2,cls:s.kind==='tertiary'?'main':'lane'}));
  return {roads,waypoints:loop.points.slice(0,-1).map(p=>[p.x,p.z])};
}

// How far inside the asphalt a point is (negative when off the road).
export const clearance=(roads,p)=>roads.reduce((best,r)=>Math.max(best,r.half-distanceToSegment(p,r.a,r.b)),-Infinity);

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

export function loadMap(courseId,{blocks,loop}){
  const course=courseById(courseId);
  if(course.map==='loop'){
    const {roads,waypoints}=loopRoads(loop);
    return {course,roads,circuit:buildCircuit(roads,waypoints)};
  }
  const roads=blockRoads(blocks);
  return {course,roads,circuit:buildCircuit(roads,course.waypoints)};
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
