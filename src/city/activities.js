// Things to do in the city, each one a place you drive up to: timed routes,
// and landmarks to visit. Pure rules, no drawing.
import {buildCircuit,distance} from '../sanchong/courses.js';
import {laneLine} from './medians.js';

// Corners of each timed route, in map picture points; streets in between follow the
// shortest way. The ids changed with the full-size street network of 2026-12-24, so
// times driven on the smaller map before it stay in storage and are never compared.
// The two real-lz- routes and real-south are the ones of the former street districts that
// run on streets this map has; their old times were set on other roads, hence new ids.
export const ROUTES=Object.freeze([
  {id:'real-temple',name:'廟口一圈',town:'蘆洲',via:[[629.8,244],[657.6,228],[685.6,265.1],[645,265.5]]},
  {id:'real-wuhua',name:'五華溪尾',town:'三重',via:[[716.5,273.2],[759,202.7],[779.2,195],[803.8,225],[788.5,259.8]]},
  {id:'real-river',name:'環河快跑',town:'三重',via:[[848.9,211.1],[878.5,234],[930.2,344],[867.9,352.5],[865.4,254.9],[843.5,221.8]]},
  {id:'real-caiiao',name:'菜寮急轉',town:'三重',via:[[781.6,456.8],[833.1,459.6],[844.6,513.8],[805.8,485.5]]},
  {id:'real-zhongxiao',name:'忠孝正義環',town:'三重',via:[[783.9,355.1],[852.2,367.2],[881.5,449.5],[835.2,455.8],[788.8,432.9],[739.6,397],[756.4,377.9]]},
  {id:'real-lanes',name:'仁義街巷弄',town:'三重',via:[[820.1,239.5],[843.5,221.8],[846,224.5],[822.8,242.2],[824.9,244.8],[848.2,227],[850.5,230.2],[826.8,247.2]]},
  {id:'real-grand',name:'三蘆大圈',town:'三重＋蘆洲',via:[[581.2,177.7],[685.6,265.1],[716.5,273.2],[842.4,350.2],[924,431.5],[835.2,455.8],[788.8,432.9],[702.4,381.8],[660.9,360.8],[628.5,327.5],[615.8,315.8],[645,265.5],[599,202]]},
  {id:'real-lz-south',name:'中正路大街圈',town:'蘆洲',via:[[638,255.8],[645.5,265.8],[653.3,263.5],[645.3,250.4]]},
  {id:'real-lz-north',name:'忠孝路圈',town:'蘆洲',via:[[629.9,244],[638,255.8],[645.3,250.4],[638,241.1]]},
  {id:'real-south',name:'南街廓大道',town:'三重',via:[[784.9,333.2],[793.6,320.5],[806,328.8]]}
]);

export function buildActivities(network,router){
  const nodes=network.nodes,node=p=>{const q=network.at(p);let best=nodes[0];for(const n of nodes)if(distance(n,q)<distance(best,q))best=n;return best;};
  const routes=ROUTES.map(({id,name,town,via})=>{
    const stops=via.map(node),points=[];
    stops.forEach((a,i)=>{const leg=router.route(a,stops[(i+1)%stops.length]);for(const p of leg)if(!points.length||distance(points.at(-1),p)>1)points.push(p);});
    if(distance(points[0],points.at(-1))<1)points.pop();
    const circuit=buildCircuit(network.roads,points.map(p=>[p.x,p.z]),l=>laneLine(l,network.roads,{closed:true}));
    // The streets bend often; checkpoints stay at real turns and every 200 m or so.
    const {points:P,gates}=circuit,kept=[];let run=0;
    gates.forEach((g,i)=>{
      const a=P[i%P.length],b=P[(i+1)%P.length],c=P[(i+2)%P.length];g.radius+=1.5;run+=distance(a,b);g.yaw=Math.atan2(b.x-c.x,b.z-c.z);
      if(i>=gates.length-2||Math.cos(Math.atan2(b.x-a.x,b.z-a.z)-g.yaw-Math.PI)<.82||run>200){kept.push(g);run=0;}
    });
    gates.at(-1).yaw=circuit.yaw;circuit.gates=kept;
    return {id,name,town,kind:'race',x:circuit.start.x,z:circuit.start.z,circuit};
  });
  return {routes};
}

// Marks a landmark as visited when the car comes close.
export function makeStamps(landmarks,done=[]){
  const have=new Set(done);
  return {
    get list(){return [...have];},get count(){return have.size;},total:landmarks.length,has:name=>have.has(name),
    update(p){for(const l of landmarks)if(!have.has(l.name)&&(distance(l.stop,p)<16||distance(l,p)<l.d/2+13)){have.add(l.name);return l;}return null;}
  };
}
// The part of town the car is in; it only changes once the car is clearly inside.
export function makeAreas(areas){
  let now=null;
  return p=>{
    let best=null,d=Infinity;for(const a of areas){const e=distance(a,p);if(e<d){d=e;best=a;}}
    if(best!==now&&(!now||d<distance(now,p)-45)){now=best;return {area:best,fresh:true};}
    return {area:now,fresh:false};
  };
}

// Game clock: one real second is one minute.
export const START_AT=Object.freeze({morning:9*60+10,evening:17*60,night:20*60+20});
export const partOfDay=m=>m>=330&&m<990?'morning':m>=990&&m<1110?'evening':'night';
export const clockText=m=>`${String(Math.floor(m/60)%24).padStart(2,'0')}:${String(Math.floor(m%60)).padStart(2,'0')}`;
