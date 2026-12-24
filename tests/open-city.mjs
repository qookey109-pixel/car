// The open 三蘆 map as plain data: one connected network, nothing that leads nowhere,
// the removed block really gone, and every activity on a street the car can reach.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildNetwork,pieces} from '../src/city/network.js';
import {buildCityLayout,fillPolygon,makeIndex} from '../src/city/layout.js';
import {buildActivities,clockText,makeAreas,makeStamps,partOfDay,weatherAt,CHARMS} from '../src/city/activities.js';
import {makeGuide,makeRouter,smooth} from '../src/street/nav.js';
import {buildTown} from '../src/street/town.js';
import {makeDelivery} from '../src/street/modes.js';
import {distance,distanceToSegment} from '../src/sanchong/courses.js';
import {corners,overlaps,solidFootprint} from '../src/sanchong/layout.js';

const map=JSON.parse(fs.readFileSync(new URL('../data/sanlu/open-map.json',import.meta.url)));
const net=buildNetwork(map),{roads}=net,degree=new Map();
assert.equal(pieces(roads),1,'the city must be one connected network');
for(const r of roads)for(const n of [r.a,r.b])degree.set(n,(degree.get(n)??0)+1);
assert([...degree.values()].every(d=>d>1),'no street may end in nothing');
assert(roads.every(r=>distance(r.a,r.b)>8),'no sliver streets');
const metres=roads.reduce((s,r)=>s+distance(r.a,r.b),0);assert(metres>50000,'street length '+metres);
const names=new Set(roads.map(r=>r.name));for(const n of ['三民路','三和路','重新路','重陽路','集賢路','中正北路','中正路','長榮路','得勝街','環河北路','新北大道','自強路','正義南路','龍門路'])assert(names.has(n),n);
// Q's circled block (先嗇宮) lies west of the flood channel: x<718, y>425 on the picture.
const gone=p=>{const x=p.x/map.metresPerPixel+map.origin[0],y=p.z/map.metresPerPixel+map.origin[1];return ((x-637)/84)**2+((y-535)/112)**2<1;};

const layout=buildCityLayout(net),again=buildCityLayout(buildNetwork(map));
assert.deepEqual(layout.lost,[]);assert.equal(layout.buildings.length,again.buildings.length);assert.deepEqual(layout.buildings[5000],again.buildings[5000],'same town every time');
assert(layout.buildings.length>9000);
const solids=[...layout.buildings.map(solidFootprint),...layout.landmarks,...layout.props,...layout.corners,...layout.freeway.columns];
for(const b of solids)for(const p of [...corners(b,-.03),b])assert(!layout.streets.near(p.x,p.z,1).some(r=>distanceToSegment(p,r.a,r.b)<r.half),'something stands in '+JSON.stringify(b).slice(0,120));
for(const w of layout.walls)for(const p of corners(w,-.03))assert(!layout.roadNear(p,-.1),'flood wall on a street');
const index=makeIndex();let clash=0;for(const b of solids){if(index.near(b.x,b.z,(b.w+b.d)/2).some(o=>overlaps(o,b)))clash++;index.addRect(b);}
assert.equal(clash,0,'overlapping buildings');
for(const [what,list] of [['street',net.nodes],['house',solids],['mark',net.marks],['area',net.areas]])assert(!list.some(gone),what+' left in the removed block');
// The rim is closed: stepping off any outer street meets the wall or a closed bridge.
let open=0,checked=0;
for(const [r,side] of layout.rim){const len=distance(r.a,r.b),ux=(r.b.x-r.a.x)/len,uz=(r.b.z-r.a.z)/len;
  for(let s=2;s<len-2;s+=4){checked++;const p={x:r.a.x+ux*s-uz*side*(r.half+1.7),z:r.a.z+uz*s+ux*side*(r.half+1.7)};
    if(![...layout.walls].some(w=>distance(w,p)<w.w/2+1.2&&overlaps(w,{...p,yaw:w.yaw,w:.6,d:.6}))&&!net.bridges.some(b=>distanceToSegment(p,b.at,b.out)<9)&&!layout.roadNear(p,.8)){open++;console.log('gap',r.name,p);}}}
assert.equal(open,0,`${open} of ${checked} gaps in the flood wall`);

const shoelace=l=>Math.abs(l.reduce((s,p,i)=>{const q=l[(i+1)%l.length];return s+p.x*q.z-q.x*p.z;},0))/2;
for(const l of [net.outline,net.river])assert(Math.abs(fillPolygon(l).reduce((s,t)=>s+shoelace(t),0)-shoelace(l))<1,'ground does not fill its outline');

const router=makeRouter(roads),act=buildActivities(net,router);
for(const r of act.routes){
  const {path,length,gates}=r.circuit;assert(length>700,r.name+' '+length);
  for(let i=0;i<path.length;i+=2)assert(roads.some(o=>distanceToSegment(path[i],o.a,o.b)<o.half-1),r.name+' leaves the street');
  // No doubling back along a street: headings a few metres apart never reverse.
  for(let i=8;i<path.length-8;i++){const a=path[i-8],b=path[i],c=path[i+8],k=((b.x-a.x)*(c.x-b.x)+(b.z-a.z)*(c.z-b.z))/((distance(a,b)*distance(b,c))||1);assert(k>-.9,r.name+' turns straight back at '+JSON.stringify(b));}
  assert(gates.length>4);
}
assert.equal(act.charms.length,CHARMS);
for(const p of [...act.charms,...act.stops,...act.routes,...act.shops])assert(router.snap(p).d<.5&&!gone(p));
// Anywhere to anywhere: the navigator always finds a street route.
let s=7;const rnd=()=>(s=s*16807%2147483647)/2147483647;
for(let i=0;i<60;i++){const a=net.nodes[Math.floor(rnd()*net.nodes.length)],b=net.nodes[Math.floor(rnd()*net.nodes.length)];if(a===b)continue;const g=makeGuide(smooth(router.route(a,b)));assert(g.total>=distance(a,b)*.95&&g.total<distance(a,b)*3+400);}
for(const shop of act.shops){
  const near=act.stops.filter(q=>distance(q,shop)<620);assert(near.length>12,shop.name);
  const d=makeDelivery(near,5,(a,b)=>makeGuide(router.route(a,b)).total);let ms=0,p=shop;d.start(p);
  for(let n=0;n<40&&ms<180000;n++){const leg=makeGuide(router.route(p,d.target)).total;ms+=leg/12*1000;p=d.target;d.update(p,ms,1);}
  assert(d.orders>=3,`${shop.name} ${d.orders} orders`);
}
// Traffic follows the car across town instead of staying behind.
const life=buildTown(layout,{vehicles:44,people:72,reach:165,stream:true}),t0=performance.now();
let steps=0;
for(const at of [[806,356],[640,245],[520,200],[923,431],[812,537]]){
  const c=router.snap(net.at(at)).at,player={...c,vx:0,vz:0,fx:0,fz:-1};if(!steps)life.restart(player,1);
  for(let i=0;i<360;i++,steps++)life.step(1/60,player);
  const cars=life.cars.filter(v=>v.on),people=life.walkers.filter(w=>w.on);
  assert(cars.length>34&&people.length>45,`${at}: ${cars.length} cars ${people.length} people`);assert(cars.every(v=>distance(v,player)<190));assert(cars.filter(v=>v.v>1).length>10);
}
const each=(performance.now()-t0)/steps;
assert(life.graph.signals.length>90,'signals '+life.graph.signals.length);

const stamps=makeStamps(layout.landmarks,['湧蓮寺']);assert.equal(stamps.total,21);assert.equal(stamps.count,1);
for(const l of layout.landmarks){stamps.update(l.stop);assert(router.snap(l.stop).d<1);}assert.equal(stamps.count,21,'every landmark can be visited from the street');
const area=makeAreas(net.areas);assert(area(net.at([640,243])).fresh);assert(!area(net.at([641,243])).fresh);
assert.deepEqual([partOfDay(550),partOfDay(1020),partOfDay(1300),partOfDay(60)],['morning','evening','night','night']);assert.equal(clockText(1445),'00:05');assert.equal(weatherAt(550),'晴');
console.log(`Open city PASS · ${(metres/1000).toFixed(1)} km · ${names.size} street names · ${layout.buildings.length} houses · ${life.graph.signals.length} signals · town step ${each.toFixed(2)} ms · routes ${act.routes.map(r=>r.name+' '+Math.round(r.circuit.length)).join(', ')}`);
