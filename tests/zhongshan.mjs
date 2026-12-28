import assert from 'node:assert/strict';
import map from '../data/sanlu/open-map.json' with {type:'json'};
import data from '../data/sanlu/real-places.json' with {type:'json'};
import {buildNetwork,namePosts} from '../src/city/network.js';
import {readPlaces} from '../src/city/places.js';
import {buildCityLayout,insideOutline} from '../src/city/layout.js';
import {makeCover} from '../src/city/cover.js';
import {overlaps,corners} from '../src/sanchong/layout.js';
import {distance,distanceToSegment} from '../src/sanchong/courses.js';
import {drawForecourt} from '../src/city/forecourt.js';
import pump from '../src/city/forecourt-pump.json' with {type:'json'};
import {Buffer,frame,SURF} from '../src/sanchong/meshKit.js';

const net=buildNetwork(map),city=buildCityLayout(net,{places:readPlaces(data)});
const site=city.junction,{station,p,islands,walls,lots}=site;
const roads=net.roads.filter(r=>distanceToSegment(p,r.a,r.b)<.1);
assert.equal(roads.length,6);
for(const name of ['永安南路','中山一路','中山二路','四維路'])assert(roads.some(r=>r.name===name));
{

 // The owner's reference labels the ditch-side entry as 四維路185巷. Preserve
 // the mapped alignment, connect to 四維路, and leave the fork unnamed.
 const name='四維路185巷',id=map.names.indexOf(name);
 assert(id>0);
 const path=map.roads.filter(r=>r[1]===id);
 assert.equal(path.length,14);
 assert.deepEqual(path[0].slice(2,4),[6150,3177]);
 assert.deepEqual(path.at(-1).slice(-2),[5161,2669]);
 for(let i=1;i<path.length;i++)assert.deepEqual(path[i-1].slice(-2),path[i].slice(2,4));
 assert(path.every(r=>r[0]==='d'));
 assert(map.roads.some(r=>r[1]===0&&r[2]===6112&&r[3]===3170&&r[4]===5956));
 const entry=net.at([615,317.7]),node=net.nodes.find(n=>distance(n,entry)<.1);
 const arms=net.roads.filter(r=>r.a===node||r.b===node).map(r=>{
   const q=r.a===node?r.b:r.a;
   return {yaw:Math.atan2(q.x-node.x,q.z-node.z),half:r.half,name:r.name,minor:r.minor};
 });
 assert(arms.some(a=>a.name===name)&&arms.some(a=>a.name==='四維路'));
 // Match CityScene's post selection to verify the actual name will be rendered.
 const shown=new Set();let count=0;
 for(const post of namePosts(node,arms)){
   if(count>=2)break;
   if((count&&post.plates.every(q=>shown.has(q.name)))||city.roadNear(post,.2))continue;
   count++;for(const q of post.plates)shown.add(q.name);
 }
 assert(shown.has(name),'entry street plate missing');
}
// The source point is between 44–47 m east and 83–92 m north of
// the mapped junction; the placement stays within that bracket.
assert(station.x-p.x>=44&&station.x-p.x<=48);
assert(station.z-p.z<=-83&&station.z-p.z>=-93);
assert.equal(station.w,20);assert.equal(station.d,17);
city.work(p,400);
const nearby=[...city.buildings,...city.props,...city.corners,...city.freeway.columns,...city.fences].filter(b=>lots.some(lot=>distance(b,lot)<55));
for(const lot of lots){
  for(const b of nearby)assert(!overlaps(lot,b),JSON.stringify(b).slice(0,180));
  for(const c of [lot,...corners(lot)])assert(!city.inPool(c)&&!city.roadNear(c,.4),'corner on road');
}
const cover=makeCover(city);
assert.equal(cover.over(station.x,station.z),4.73);
assert.equal(islands.length,3);
for(const x of [-3,3])for(let z=-5;z<=5;z++){
  const [cx,,cz]=frame(station)(x,0,z);
  assert(!walls.some(b=>overlaps(b,{x:cx,z:cz,yaw:station.yaw,w:2,d:4.5})));
}
assert(pump.length>0&&pump.length<=150);
for(const [color,...quad] of pump){
  assert(Number.isInteger(color)&&color>=0&&color<=0xffffff);
  assert.equal(quad.length,4);
  for(const [x,y,z] of quad){
    assert([x,y,z].every(Number.isFinite)&&Math.abs(x)<=.675&&y>=.15&&y<=2.1&&Math.abs(z)<=.7);
  }
}
const mesh=new Buffer();
mesh.surf=SURF.rib;
drawForecourt(mesh,site);
assert(mesh.position.length>0&&mesh.position.every(Number.isFinite));
assert(mesh.position.length/9<=2800,'local geometry budget');
assert.equal(mesh.surf,SURF.rib,'surface state restored');
assert(mesh.color.some((v,i)=>i%4===3&&v===SURF.cement));
assert(mesh.color.some((v,i)=>i%4===3&&v===SURF.sheet));
console.log('Zhongshan six approaches, setbacks, roofs and aisles passed.',mesh.position.length/9,'triangles');
{
  // Both circled stations stand, and no made-up house stands in the open forks between them.
  const {near,open}=site;assert(near.walls.length>6);
  for(const lot of [...near.lots,...near.walls]){for(const c of [lot,...corners(lot)])assert(!city.roadNear(c,.3)&&!city.inPool(c),'near station on a road');for(const b of nearby)assert(!overlaps(lot,b),'house on the near station');}
  const made=city.buildings.filter(b=>!b.real&&open.some(ring=>insideOutline(b,ring)));assert.equal(made.length,0,'made-up houses in the forks');
  // Every station of the data stands within reach of its real spot, clear of streets and houses.
  const {fuel}=readPlaces(data);assert.equal(fuel.length,11);assert(city.stations.length>=10);
  city.all();
  for(const s of city.stations){
    if(s.spot)assert(distance(s.spot,s.station)<45,s.look.name);
    const by=[...city.buildings,...city.fences,...city.freeway.columns].filter(b=>distance(b,s.station)<50);
    for(const w of s.walls){assert(![w,...corners(w)].some(c=>city.roadNear(c,.3)),'pump on a road');for(const b of by)assert(!overlaps(w,b),s.look.name+' overlaps a house');}
    const m=new Buffer();drawForecourt(m,s);assert(m.position.every(Number.isFinite)&&m.position.length/9<2800);
    assert(cover.over(s.station.x,s.station.z)>4.7,'dry under the canopy');
  }
  console.log('Filling stations PASS ·',city.stations.map(s=>s.look.name).join('、'));
}
