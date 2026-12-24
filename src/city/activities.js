// Things to do in the city, each one a place you drive up to: timed routes,
// delivery shops, landmarks to visit and charms to find. Pure rules, no drawing.
import {buildCircuit,distance} from '../sanchong/courses.js';
import {pickSpots} from '../street/modes.js';

// Corners of each timed route, in map picture points; streets in between follow the
// shortest way.
export const ROUTES=Object.freeze([
  {id:'city-temple',name:'廟口一圈',via:[[630,245],[645,231],[660,230],[684,264],[645,265]]},
  {id:'city-wuhua',name:'五華溪尾',via:[[717,275],[758,201],[804,225],[788,260]]},
  {id:'city-river',name:'環河快跑',via:[[838,203],[850,206],[882,238],[926,333],[862,353],[842,351],[824,336],[862,290],[865,254]]},
  {id:'city-caiiao',name:'菜寮急轉',via:[[780,455],[838,457],[843,512],[804,484]]},
  {id:'city-zhongxiao',name:'忠孝正義環',via:[[783,357],[848,366],[880,449],[838,457],[788,431],[738,398],[756,378]]},
  {id:'city-grand',name:'三蘆大圈',via:[[576,174],[684,264],[717,275],[842,351],[923,431],[838,457],[788,431],[702,381],[626,353],[616,313],[645,265],[600,203]]}
]);
export const SHOPS=Object.freeze([
  {id:'shop-temple',name:'得勝街便當',at:[650,243]},{id:'shop-hsuhui',name:'徐匯鹽酥雞',at:[742,274]},
  {id:'shop-night',name:'三和夜市小吃',at:[915,408]},{id:'shop-cailiao',name:'菜寮麵店',at:[822,469]},{id:'shop-erchong',name:'二重埔早餐',at:[702,381]}
]);
export const CHARMS=36;
// Straight-line metres between a pickup and its customer.
export const TRIP=Object.freeze([100,330]);

export function buildActivities(network,router){
  const nodes=network.nodes,node=p=>{const q=network.at(p);let best=nodes[0];for(const n of nodes)if(distance(n,q)<distance(best,q))best=n;return best;};
  const routes=ROUTES.map(({id,name,via})=>{
    const stops=via.map(node),points=[];
    stops.forEach((a,i)=>{const leg=router.route(a,stops[(i+1)%stops.length]);for(const p of leg)if(!points.length||distance(points.at(-1),p)>1)points.push(p);});
    if(distance(points[0],points.at(-1))<1)points.pop();
    const circuit=buildCircuit(network.roads,points.map(p=>[p.x,p.z]));
    for(const g of circuit.gates)g.radius+=1.5;
    return {id,name,kind:'race',x:circuit.start.x,z:circuit.start.z,circuit};
  });
  const shops=SHOPS.map(s=>{const p=router.snap(node(s.at)).at;return {...s,kind:'delivery',x:p.x,z:p.z};});
  return {routes,shops,charms:pickSpots(network.roads,CHARMS,1872,{gap:210}),stops:pickSpots(network.roads,260,2026,{gap:62,prefer:r=>r.look==='market'?1:r.wide?.35:.7})};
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

// Game clock: one real second is one minute. Weather changes every three hours.
export const START_AT=Object.freeze({morning:9*60+10,evening:17*60,night:20*60+20});
export const partOfDay=m=>m>=330&&m<990?'morning':m>=990&&m<1110?'evening':'night';
// Read by three-hour period times five: fair morning, a shower after noon, clear evening.
const SKIES=['多雲','晴','晴','多雲','晴','雨','雨'];
export const weatherAt=(minute,seed=0)=>SKIES[(Math.floor(minute/180)*5+seed)%SKIES.length];
export const clockText=m=>`${String(Math.floor(m/60)%24).padStart(2,'0')}:${String(Math.floor(m%60)).padStart(2,'0')}`;
