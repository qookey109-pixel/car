// The open 三蘆 map as plain data: one connected network, nothing that leads nowhere,
// the removed block really gone, and every activity on a street the car can reach.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildNetwork,namePosts,pieces} from '../src/city/network.js';
import {buildCityLayout,fillPolygon,insideOutline,makeIndex} from '../src/city/layout.js';
import {readPlaces} from '../src/city/places.js';
import {CHAINS,SHOPS,TRADES,kindOf,roomOf,trades} from '../src/city/shops.js';
import {buildActivities,clockText,makeAreas,makeStamps,partOfDay} from '../src/city/activities.js';
import {makeGuide,makeRouter,smooth} from '../src/street/nav.js';
import {makeTraffic} from '../src/street/traffic.js';
import {buildTown} from '../src/street/town.js';
import {BLADES,BOARDS,bladeUV,boardUV,english} from '../src/city/signs.js';
import {TOWNS,kilometres,routeNamed} from '../src/city/races.js';
import {distance,distanceToSegment} from '../src/sanchong/courses.js';
import {corners,inside,overlaps,solidFootprint} from '../src/sanchong/layout.js';

const map=JSON.parse(fs.readFileSync(new URL('../data/sanlu/open-map.json',import.meta.url)));
const net=buildNetwork(map),{roads}=net,degree=new Map();
assert.equal(pieces(roads),1,'the city must be one connected network');
for(const r of roads)for(const n of [r.a,r.b])degree.set(n,(degree.get(n)??0)+1);
const metres=roads.reduce((s,r)=>s+distance(r.a,r.b),0);assert(metres>235000&&metres<260000,'street length '+metres);
assert(roads.every(r=>distance(r.a,r.b)>4),'no sliver streets');
const lanes=roads.filter(r=>r.look==='lane').reduce((s,r)=>s+distance(r.a,r.b),0),deadEnds=[...degree].filter(([,d])=>d===1).map(([n])=>n);assert(lanes>110000&&deadEnds.length>70,`back lanes ${lanes} dead ends ${deadEnds.length}`);
// The two stations stand as far apart as they really do, about 4 km.
{const at=n=>net.marks.find(m=>m.name===n),d=distance(at('蘆洲站'),at('三重站'));assert(d>4000&&d<4700,'scale '+d);}
const names=new Set(roads.map(r=>r.name).filter(Boolean));for(const n of ['三民路','三和路','重新路','重陽路','集賢路','中正北路','中正路','長榮路','得勝街','環河北路','環堤大道','新北大道','自強路','正義南路','龍門路','正義北路','後竹圍街','永安南路','和平路'])assert(names.has(n),n);
// Q's circled block (先嗇宮) lies west of the flood channel: x<718, y>425 on the picture.
const gone=p=>{const x=p.x/map.metresPerPixel+map.origin[0],y=p.z/map.metresPerPixel+map.origin[1];return ((x-637)/84)**2+((y-535)/112)**2<1;};

const raw=JSON.parse(fs.readFileSync(new URL('../data/sanlu/real-places.json',import.meta.url))),fresh=()=>readPlaces(raw);
const layout=buildCityLayout(net,{places:fresh()}),again=buildCityLayout(buildNetwork(map),{places:fresh()}),parked=[];
{
  // The town is filled in block by block; arriving from two different sides gives the
  // very same houses, and only what is near is worked out.
  let blocks=0;layout.onBlock(b=>{blocks++;parked.push(...b.cars);});const first=performance.now();layout.work(net.at([806,356]),500);const near=layout.buildings.length;assert(near>1200&&near<12000&&blocks<45,`${near} houses in ${blocks} blocks`);
  const slice=[];again.work(net.at([600,200]),500);for(let n=0;n<4000;n++){const t=performance.now(),done=again.work(net.at([700,300]),2000,2);slice.push(performance.now()-t);if(done)break;}
  slice.sort((a,b)=>a-b);assert(slice[Math.floor(slice.length*.95)]<12,'filling stutters '+slice.at(-1));
  layout.all();again.all();const flat=l=>l.buildings.map(b=>[b.id,b.x,b.z,b.w,b.d,b.floors,b.sign,b.wall].join()).sort();assert.deepEqual(flat(layout),flat(again),'same town every time');
}
assert.deepEqual(layout.lost,[]);assert(layout.buildings.length>18000&&layout.buildings.filter(b=>b.real).length>12000&&layout.props.length>6000);assert(layout.poles.length>6000,'street lamps '+layout.poles.length);
// Most dead-end lanes stop at a house; none is a way out of the street plan.
{const index=makeIndex();for(const b of layout.buildings)index.addRect(b);const shut=deadEnds.filter(n=>index.near(n.x,n.z,14).some(b=>distance(b,n)<14)).length;assert(shut>deadEnds.length*.8,`${shut} of ${deadEnds.length} dead ends closed`);}
// The map ends at the flood wall. 更寮, west of 永安南路, belongs to it since 2026-12-26; the
// flood channel beyond 水漾路 does not, and nothing is built or driven beyond the edge.
for(const p of [[540,310],[575,350],[600,370],[620,350]])assert(insideOutline(net.at(p),net.outline),'更寮 is closed at '+p);
for(const p of [[500,300],[525,335],[560,365],[590,385]])assert(!insideOutline(net.at(p),net.outline),'the flood channel is open at '+p);
{
  // It is a real part of town: streets by name, houses, a school, and the canal with its
  // bridges, which no street, house or tree stands in and which has a parapet all along.
  const west=roads.filter(r=>[r.a,r.b].every(n=>{const x=n.x/map.metresPerPixel+map.origin[0],y=n.z/map.metresPerPixel+map.origin[1];return x<626&&y>264&&y-264>(x-515)*.49;}));
  assert(west.reduce((s,r)=>s+distance(r.a,r.b),0)>14000,'更寮 has too few streets');for(const n of ['水漾路','四維路','中興路','更洲路'])assert(names.has(n),n);
  assert(layout.buildings.filter(b=>insideOutline(b,[[508,266],[560,297],[614,317],[626,330],[626,388],[540,333]].map(net.at))).length>250,'更寮 is empty');
  assert(layout.grounds.some(g=>g.name==='更寮國小'));assert(net.pools.length>=3);
  for(const b of [...layout.buildings,...layout.landmarks,...layout.corners,...layout.freeway.columns])assert(![b,...corners(b,-.05)].some(layout.inPool),'something stands in the canal '+[b.look??b.kind,b.x,b.z].join());
  for(const r of roads)for(let k=0;k<=10;k++)assert(!layout.inPool({x:r.a.x+(r.b.x-r.a.x)*k/10,z:r.a.z+(r.b.z-r.a.z)*k/10}),'a street under water '+r.name);
  const rail=layout.fences.filter(f=>f.canal);let bare=0;
  for(const pool of net.pools)pool.forEach((a,i)=>{const b=pool[(i+1)%pool.length],l=distance(a,b);for(let s=1;s<l-1;s+=1){const p={x:a.x+(b.x-a.x)*s/l,z:a.z+(b.z-a.z)*s/l};if(!rail.some(f=>distance(f,p)<f.w/2+1&&overlaps(f,{...p,yaw:f.yaw,w:.5,d:1})))bare++;}});
  assert.equal(bare,0,bare+' metres of canal bank without a parapet');
}
// No blank squares: inside the flood wall every spot is a house, a street, or ground of a known
// kind, or close to one. Made-up houses never stand on ground known to be open.
{
  const built=makeIndex(),open=makeIndex(),kinds=new Set(layout.grounds.map(g=>g.kind));
  for(const b of [...layout.buildings,...layout.props,...layout.landmarks,...layout.corners])built.addRect(b);
  for(const g of layout.grounds)if(g.kind!=='industry'){const [x0,z0,x1,z1]=g.box;open.addRect({x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,yaw:0,g});}
  for(const k of ['park','school','parking','works','lot','lawn','verge','farm','depot','water','ball'])assert(kinds.has(k),'no '+k);
  const [xs,zs]=[net.outline.map(p=>p.x),net.outline.map(p=>p.z)],spots=[];let seen=0;
  const ground=p=>open.near(p.x,p.z,1).some(o=>insideOutline(p,o.g.line));
  for(let x=Math.min(...xs);x<Math.max(...xs);x+=12)for(let z=Math.min(...zs);z<Math.max(...zs);z+=12){
    const p={x,z};if(!insideOutline(p,net.outline))continue;seen++;
    if(ground(p)||layout.inPool(p)||layout.roadNear(p,18)||built.near(x,z,24).some(b=>inside(b,p,18)))continue;
    if(net.outline.some((a,i)=>distanceToSegment(p,a,net.outline[(i+1)%net.outline.length])<30)||layout.freeway.path.some((a,i,l)=>i&&distanceToSegment(p,l[i-1],a)<30))continue;spots.push([Math.round(x),Math.round(z)]);
  }
  console.log(`Open ground · ${spots.length} of ${seen} spots with nothing near`);assert(spots.length<seen*.004,spots.length+' blank spots '+spots.slice(0,12).join(' | '));
  const wrong=[...layout.buildings,...layout.props].filter(b=>(b.guess||!b.real&&!b.kind)&&open.near(b.x,b.z,1).some(o=>!['school','works'].includes(o.g.kind)&&insideOutline(b,o.g.line)));
  assert.equal(wrong.length,0,'made-up houses on open ground '+wrong.slice(0,5).map(b=>[b.kind??b.look,b.x,b.z]));
  // Paths and play things of the parks keep to the park, off the streets, courts and houses.
  let laid=0,seats=0;for(const g of layout.grounds)if(g.plan){laid+=g.plan.paths.length>8;for(const t of g.plan.things){seats+=t.thing==='bench';assert(insideOutline(t,g.line)&&!layout.roadNear(t,.3)&&!built.near(t.x,t.z,1).some(b=>inside(b,t,.2)),`${t.thing} of ${g.name} in the way at ${t.x},${t.z}`);}for(const q of g.plan.paths)assert(!layout.grounds.some(o=>o.kind==='pitch'&&(insideOutline(q.a,o.line)||insideOutline(q.b,o.line))),'path across a court in '+g.name);}
  assert(laid>50&&seats>400,`${laid} parks with paths, ${seats} benches`);
  for(const t of layout.trees)for(const g of open.near(t.x,t.z,1).map(o=>o.g))if(g.plan)assert(!g.plan.paths.some(q=>distanceToSegment(t,q.a,q.b)<q.w/2),'tree on a park path in '+g.name);
  let cars=0;for(const c of parked){assert(ground(c),'a parked car outside its ground '+[c.x,c.z]);cars++;}assert(cars>1000,'parked cars '+cars);
}
{
  const line=net.outline,edge=p=>Math.min(...line.map((a,i)=>distanceToSegment(p,a,line[(i+1)%line.length])));
  for(const n of net.nodes)assert(insideOutline(n,line)||edge(n)<1,'street outside the flood wall '+JSON.stringify(n));
  for(const b of [...layout.buildings,...layout.props,...layout.landmarks])assert(insideOutline(b,line),'building outside the flood wall '+[b.look??b.kind??'fence',b.id,b.x,b.z,b.w,b.d].join());
}
assert(layout.trees.every(t=>!layout.inPool(t)&&!layout.roadNear(t,2)));
const solids=[...layout.fences,...layout.buildings.map(solidFootprint),...layout.landmarks,...layout.props,...layout.corners,...layout.freeway.columns];
for(const b of solids)for(const p of [...corners(b,-.03),b])assert(!layout.streets.near(p.x,p.z,1).some(r=>distanceToSegment(p,r.a,r.b)<r.half),`something stands in a street: ${b.look??b.kind??'fence'} ${b.id} ${b.x},${b.z} ${b.w}x${b.d}`);
for(const w of layout.walls)for(const p of corners(w,-.03))assert(!layout.roadNear(p,-.1),'flood wall on a street');
// Every shop name leads to a trade, and every trade to a room one can look into.
for(let i=0;i<SHOPS.length;i++){const k=kindOf(i),c=roomOf(k,.5);assert(TRADES.includes(k),'no trade for '+SHOPS[i][0]);assert(c>>20<10&&(c>>8&255)>0,'no room for '+k);}
assert.equal(kindOf(SHOPS.findIndex(s=>s[0]==='小五郎')),'drink');assert.equal(kindOf(SHOPS.findIndex(s=>s[0]==='他家')),'conv');assert.equal(kindOf(SHOPS.findIndex(s=>s[0]==='寵物樂園')),'pet');
const index=makeIndex();let clash=0;for(const b of solids){if(index.near(b.x,b.z,(b.w+b.d)/2).some(o=>overlaps(o,b)))clash++;index.addRect(b);}
assert.equal(clash,0,'overlapping buildings');
for(const [what,list] of [['street',net.nodes],['house',solids],['mark',net.marks],['area',net.areas]])assert(!list.some(gone),what+' left in the removed block');
// The airport line keeps to the river side, clear of the wall and of the removed block.
const rail=layout.rail;assert(rail.columns.length>90&&rail.station&&rail.stop>200);
for(const c of rail.columns)assert(!insideOutline(c,layout.outline)&&!gone(c)&&!layout.roadNear(c,2)&&!layout.walls.some(w=>distance(w,c)<w.w/2+4&&overlaps(w,c)),'viaduct column misplaced '+JSON.stringify(c));
{
  // The train stops once at the platform, then leaves; hills stay low over the roofs.
  const scene={add(){}},ctx=new Proxy({},{get:()=>()=>{},set:()=>true});globalThis.document={createElement:()=>({getContext:()=>ctx})};
  const {makeTrain,hillAt}=await import('../src/city/horizon.js'),train=makeTrain(scene,rail);let still=0,seen=0,last=null;
  for(let i=0;i<6000;i++){train.update(.05,rail.station,300);const p=train.at,d=distance(p,rail.station);if(d<12&&last&&distance(p,last)<1e-6)still++;seen=Math.max(seen,train.mesh.count);last=p;}
  assert(still>120,'the train does not stop at the station');assert.equal(seen,4);delete globalThis.document;
  let top=0;for(let b=0;b<360;b++){const h=hillAt(b);assert(h>0&&h<8);if(h>hillAt(top))top=b;}assert(top>300&&top<325,'觀音山 stands to the north-west');
}
// The rim is closed: stepping off any outer street meets the wall or a closed bridge.
let open=0,checked=0;
for(const [r,side] of layout.rim){const len=distance(r.a,r.b),ux=(r.b.x-r.a.x)/len,uz=(r.b.z-r.a.z)/len;
  for(let s=2;s<len-2;s+=4){checked++;const p={x:r.a.x+ux*s-uz*side*(r.half+1.7),z:r.a.z+uz*s+ux*side*(r.half+1.7)};
    if(![...layout.walls].some(w=>distance(w,p)<w.w/2+1.2&&overlaps(w,{...p,yaw:w.yaw,w:.6,d:.6}))&&!net.bridges.some(b=>distanceToSegment(p,b.at,b.out)<9)&&!layout.roadNear(p,.8)){open++;console.log('gap',r.name,p);}}}
// Nor is there a way out round the outside of a bend.
for(const n of new Set([...layout.rim.keys()].flatMap(r=>[r.a,r.b]))){
  const half=Math.max(...[...layout.rim.keys()].filter(r=>r.a===n||r.b===n).map(r=>r.half));
  for(let a=0;a<Math.PI*2;a+=.09){const at=d=>({x:n.x+Math.sin(a)*d,z:n.z+Math.cos(a)*d});
    if(insideOutline(at(half+7),net.outline)||net.bridges.some(b=>distanceToSegment(at(half+3),b.at,b.out)<10))continue;
    checked++;let shut=false;for(let d=0;d<half+7&&!shut;d+=.4)shut=layout.walls.some(w=>distance(w,at(d))<w.w/2+2&&overlaps(w,{...at(d),yaw:w.yaw,w:.9,d:.6}))||(d>half+1&&layout.roadNear(at(d),0));
    if(!shut){open++;console.log('bend',n,a.toFixed(2));}}
}
assert.equal(open,0,`${open} of ${checked} gaps in the flood wall`);
// Even the narrow motorbike finds no way round: flood outward from every street in half
// metre steps; nothing gets past the flood wall or the closed bridgeheads.
{
  const S=.5,half=.36,line=net.outline,x0=Math.min(...line.map(p=>p.x))-60,z0=Math.min(...line.map(p=>p.z))-60,wide=Math.ceil((Math.max(...line.map(p=>p.x))+60-x0)/S),deep=Math.ceil((Math.max(...line.map(p=>p.z))+60-z0)/S);
  const grid=new Uint8Array(wide*deep),cell=(x,z)=>Math.floor((z-z0)/S)*wide+Math.floor((x-x0)/S),middle=k=>({x:x0+(k%wide+.5)*S,z:z0+(Math.floor(k/wide)+.5)*S}),edges=line.map((a,i)=>[a,line[(i+1)%line.length]]);
  for(const [a,b] of edges){const n=Math.ceil(distance(a,b)/8);for(let k=0;k<=n;k++)for(let u=-34;u<=34;u+=S)for(let v=-34;v<=34;v+=S)if(u*u+v*v<1156)grid[cell(a.x+(b.x-a.x)*k/n+u,a.z+(b.z-a.z)*k/n+v)]=1;}
  for(const b of [...layout.walls,...layout.barriers]){
    const s=Math.sin(b.yaw),c=Math.cos(b.yaw),reach=(b.w+b.d)/2+1;
    for(let u=-reach;u<=reach;u+=S)for(let v=-reach;v<=reach;v+=S){const k=cell(b.x+u,b.z+v),q=middle(k),dx=q.x-b.x,dz=q.z-b.z;if(Math.abs(dx*c-dz*s)<b.w/2+half&&Math.abs(dx*s+dz*c)<b.d/2+half)grid[k]=2;}
  }
  const todo=[];for(const n of net.nodes){const k=cell(n.x,n.z);if(grid[k]===1){grid[k]=3;todo.push(k);}}
  const onDeck=p=>layout.barriers.some(b=>{const s=Math.sin(b.yaw),c=Math.cos(b.yaw),dx=p.x-b.at.x,dz=p.z-b.at.z;return Math.abs(dx*c-dz*s)<7.6&&dx*s+dz*c<distance(b,b.at);});
  let reached=0;
  while(todo.length){
    const k=todo.pop(),p=middle(k);reached++;
    if(!insideOutline(p,line)&&edges.every(([a,b])=>distanceToSegment(p,a,b)>11)&&!onDeck(p))assert.fail('a way past the flood wall at '+JSON.stringify(p));
    for(const q of [k+1,k-1,k+wide,k-wide])if(grid[q]===1){grid[q]=3;todo.push(q);}
  }
  assert(reached>1e6,'the flood never left the streets');
}
// Closed bridgeheads stand beside the street at their foot, never on it.
for(const b of layout.barriers)for(const p of corners(b))assert(!layout.roadNear(p,.3),b.name+' is closed in the middle of a street');

const shoelace=l=>Math.abs(l.reduce((s,p,i)=>{const q=l[(i+1)%l.length];return s+p.x*q.z-q.x*p.z;},0))/2;
for(const l of [net.outline,net.river,...net.greens,...net.pools])assert(Math.abs(fillPolygon(l).reduce((s,t)=>s+shoelace(t),0)-shoelace(l))<1,'ground does not fill its outline');

const router=makeRouter(roads),act=buildActivities(net,router);
for(const r of act.routes){
  const {path,length,gates}=r.circuit;assert(gates.every(g=>Number.isFinite(g.yaw)));assert(length>480,r.name+' '+length);
  for(let i=0;i<path.length;i+=2)assert(roads.some(o=>distanceToSegment(path[i],o.a,o.b)<o.half-1),r.name+' leaves the street');
  // No doubling back along a street: headings a few metres apart never reverse.
  for(let i=8;i<path.length-8;i++){const a=path[i-8],b=path[i],c=path[i+8],k=((b.x-a.x)*(c.x-b.x)+(b.z-a.z)*(c.z-b.z))/((distance(a,b)*distance(b,c))||1);assert(k>-.9,r.name+' turns straight back at '+JSON.stringify(b));}
  assert(gates.length>4);
}
for(const p of act.routes){const s=router.snap(p);assert((s.d<.5||s.road.half>5&&s.d<4)&&!gone(p));};
// Anywhere to anywhere: the navigator always finds a street route.
let s=7;const rnd=()=>(s=s*16807%2147483647)/2147483647;
for(let i=0;i<60;i++){const a=net.nodes[Math.floor(rnd()*net.nodes.length)],b=net.nodes[Math.floor(rnd()*net.nodes.length)];if(a===b)continue;const g=makeGuide(smooth(router.route(a,b)));assert(g.total>=distance(a,b)*.95&&g.total<distance(a,b)*3+400);}
// Traffic follows the car across town instead of staying behind.
const life=buildTown(layout,{traffic:makeTraffic,vehicles:44,people:72,reach:165,stream:true}),t0=performance.now();
{const lit=life.graph.signals,known=lit.filter(c=>c.known).length;assert(lit.length>200&&lit.length<330&&known/lit.length>.8,`${known} of ${lit.length} lights on record`);}
let steps=0;
for(const at of [[806,356],[640,245],[520,200],[923,431],[812,537]]){
  const c=router.snap(net.at(at)).at,player={...c,vx:0,vz:0,fx:0,fz:-1};if(!steps)life.restart(player,1);
  for(let i=0;i<360;i++,steps++)life.step(1/60,player);
  const cars=life.cars.filter(v=>v.on),people=life.walkers.filter(w=>w.on);
  assert(cars.length>34&&people.length>45,`${at}: ${cars.length} cars ${people.length} people`);assert(cars.every(v=>distance(v,player)<190));assert(cars.filter(v=>v.v>1).length>10);
}
const each=(performance.now()-t0)/steps;
assert(life.graph.signals.length>90,'signals '+life.graph.signals.length);

{
  // Buses keep to the big streets, keep moving and never stand inside a house or another car.
  const lines=buildTown(layout,{traffic:makeTraffic,vehicles:44,people:30,buses:4,reach:165,stream:true}),c=router.snap(net.at([850,456])).at,player={...c,vx:0,vz:0,fx:0,fz:-1};lines.restart(player,1);
  const houses=makeIndex();for(const b of layout.buildings)houses.addRect(solidFootprint(b));let seen=0,main=0,moved=0,wedged=0,touching=0;
  for(let i=0;i<60*240;i++){
    lines.step(1/60,player);if(i%30)continue;
    for(const v of lines.cars){if(v.kind!=='bus'||!v.on)continue;seen++;if(v.lane.look==='main')main++;if(v.v>1)moved++;
      const box={x:v.x,z:v.z,yaw:Math.atan2(-v.fx,-v.fz),w:v.width,d:v.length};if(houses.near(v.x,v.z,6).some(b=>overlaps(b,box)))wedged++;
      for(const o of lines.cars)if(o!==v&&o.on&&o.solid&&distance(o,v)<8&&overlaps({x:o.x,z:o.z,yaw:Math.atan2(-o.fx,-o.fz),w:o.width-.2,d:o.length-.3},box))touching++;}
  }
  const share=n=>n/seen;console.log(`buses ${seen} looks · ${Math.round(share(main)*100)}% on main streets · ${Math.round(share(moved)*100)}% moving · ${wedged} in a house · ${touching} touching`);
  assert(seen>1200&&share(main)>.85&&share(moved)>.3);assert.equal(wedged,0);assert(share(touching)<.03);
}

// Lanes carry real names where one is known; the rest stay nameless instead of getting an invented one.
{
  const lanes=map.roads.filter(r=>r[0]==='d'),named=lanes.filter(r=>r[1]);assert(named.length>850&&named.length<lanes.length,`${named.length} of ${lanes.length} lanes named`);
  for(const r of named)assert(/(路|街|大道|段|巷|弄)$/.test(map.names[r[1]])&&!/號|高架|匝道/.test(map.names[r[1]]),'not a street name: '+map.names[r[1]]);
  // A lane whose place is also known from the surveyed 三重 loop (sanchong-loop-osm.json).
  const near=(x,z)=>roads.filter(r=>r.minor).reduce((b,r)=>{const d=distanceToSegment(net.at([x,z]),r.a,r.b);return d<b.d?{d,name:r.name}:b;},{d:1e9}).name;
  assert.equal(near(774.2,357.1),'後竹圍街175巷');
  // The first day starts on 忠孝路, and most bigger streets have a name.
  const start=roads.reduce((b,r)=>{const d=distanceToSegment(net.at([806,356]),r.a,r.b);return d<b.d?{d,name:r.name}:b;},{d:1e9}).name;assert.equal(start,'忠孝路');
  assert(map.roads.filter(r=>r[0]!=='d'&&!r[1]).length<20);
  // Name posts stand beside the street, bigger streets included, and show the two names of their corner.
  const arms=new Map();for(const r of roads)for(const [p,q] of [[r.a,r.b],[r.b,r.a]]){if(!arms.has(p))arms.set(p,[]);arms.get(p).push({yaw:Math.atan2(q.x-p.x,q.z-p.z),half:r.half,name:r.name,minor:r.minor});}
  let bigger=0,lane=0,none=0;for(const [p,l] of arms){if(l.length<3||!l.some(a=>a.name))continue;const free=namePosts(p,l).filter(s=>!layout.roadNear(s,.2));if(!free.length)none++;else if(l.every(a=>a.minor))lane++;else bigger++;}
  console.log(`name posts: ${bigger} corners on bigger streets, ${lane} between lanes, ${none} without room`);assert(bigger>500&&lane>300&&none<(bigger+lane)*.1);
}
// Every plate has its English line, every sign points inside the sheet.
for(const n of names)assert(english(n),'no English for '+n);
assert.equal(english('三民路128巷'),'Ln. 128, Sanmin Rd.');assert.equal(english('重新路五段'),'Sec. 5, Chongxin Rd.');assert.equal(english('環河南路'),'Huanhe S. Rd.');
for(const uv of [...Array.from({length:BOARDS},(_,i)=>boardUV(i)),...Array.from({length:BLADES},(_,i)=>bladeUV(i))])assert(uv.flat().every(v=>v>=0&&v<=1));
for(const b of layout.buildings)assert([b.sign,b.sign2??-1,b.up??-1].every(i=>i<BOARDS)&&b.blade<BLADES&&b.blade2<BLADES);
{
  // The real town: every school and larger park at its place, reached from the right street.
  const at=n=>layout.landmarks.find(l=>l.name===n),streetOf=p=>router.snap(p).road.name,schools=layout.landmarks.filter(l=>l.kind==='school');
  assert(schools.length>=30,schools.length+' schools');assert(layout.landmarks.filter(l=>l.kind==='park').length>40);
  // Surveyed spots of both schools, moved to the game's streets by hand from the source.
  for(const [n,x,z] of [['五華國小',1291,-1483],['碧華國小',985,-1189]]){const l=at(n);assert(l,n+' is missing');assert(distance(l.ground,{x,z})<40,n+' stands elsewhere '+JSON.stringify([l.ground.x,l.ground.z]));assert(l.ground.boxes.length>4,n+' has no buildings');}
  assert.equal(streetOf(at('碧華國小').stop),'五華街');assert(router.snap(at('五華國小').stop).d<1&&net.roads.some(r=>r.name==='仁義街'&&distanceToSegment(at('五華國小'),r.a,r.b)<70));
  for(const l of schools)assert(l.ground&&distance(l,l.stop)<34,l.name+' has its gate away from the street '+distance(l,l.stop));
  // Nobody builds a house in a school yard or a park.
  for(const b of layout.buildings)assert(b.real||!layout.groundOf(b),'made-up house on real grounds');
  // Shops: known trades only, chains under made-up names, no company's name in the game or its data.
  assert.equal(raw.kinds.join(),TRADES.join());assert.equal(raw.chains,CHAINS);assert(fresh().shops.length>8400&&fresh().shops.every(q=>q.trade<trades));
  for(const n of ['小五郎','他家','9-12'])assert(SHOPS.some(q=>q[0]===n),n);
  const brands=/全家|7-?11|統一超商|萊爾富|五十嵐|50嵐|清心福全|麥當勞|肯德基|摩斯|必勝客|達美樂|八方雲集|星巴克|路易莎|全聯|家樂福|屈臣氏|康是美|國泰世華|中國信託|永慶|信義房屋|遠傳|中華電信|燦坤/;
  assert(!brands.test(JSON.stringify(SHOPS))&&!brands.test(JSON.stringify([raw.source,...raw.grounds.map(g=>g[1]),...raw.marks.map(m=>m[1])])),'a real company name is in the game');
  const known=layout.buildings.filter(b=>b.shops?.some(q=>!q.guess)).length;assert(known>6200,known+' fronts with a known shop');
  // A back lane is a row of homes: a sign only where a shop is on record, never a made-up one.
  const lane=layout.buildings.filter(b=>b.lane),signed=lane.filter(b=>b.sign>=0);assert(lane.length>15000&&signed.length>300&&signed.length/lane.length<.06,`${signed.length} signs on ${lane.length} lane houses`);assert(signed.every(b=>b.shops.length&&!b.shops.some(q=>q.guess))&&lane.every(b=>b.sign2<0&&b.blade2<0));
  const busy=layout.buildings.filter(b=>b.look==='main');assert(busy.filter(b=>b.sign>=0).length/busy.length>.4,'main streets keep their signs');
}
const stamps=makeStamps(layout.landmarks,['湧蓮寺']);assert.equal(stamps.total,layout.landmarks.length);assert.equal(stamps.count,1);
for(const l of layout.landmarks){stamps.update(l.stop);assert(router.snap(l.stop).d<1);}assert.equal(stamps.count,new Set(layout.landmarks.map(l=>l.name)).size,'every landmark can be visited from the street');
const area=makeAreas(net.areas);assert(area(net.at([640,243])).fresh);assert(!area(net.at([641,243])).fresh);
assert.equal(new Set(act.routes.map(r=>r.id)).size,10);assert(act.routes.every(r=>TOWNS.includes(r.town)));assert.equal(routeNamed(act.routes,'lz-south').name,'中正路大街圈');assert.equal(routeNamed(act.routes,'loop324'),null);assert.deepEqual([kilometres(517),kilometres(1737)],['520 公尺','1.7 公里']);assert(act.routes.every(r=>r.id.startsWith('real-')),'records of the smaller map are never compared');
assert.deepEqual([partOfDay(550),partOfDay(1020),partOfDay(1300),partOfDay(60)],['morning','evening','night','night']);assert.equal(clockText(1445),'00:05');
console.log(`Open city PASS · ${(metres/1000).toFixed(1)} km · ${names.size} street names · ${layout.buildings.length} houses · ${life.graph.signals.length} signals · town step ${each.toFixed(2)} ms · routes ${act.routes.map(r=>r.name+' '+Math.round(r.circuit.length)).join(', ')}`);
