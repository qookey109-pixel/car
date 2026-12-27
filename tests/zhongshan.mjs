import assert from 'node:assert/strict';
import map from '../data/sanlu/open-map.json' with {type:'json'};
import data from '../data/sanlu/real-places.json' with {type:'json'};
import {buildNetwork} from '../src/city/network.js';
import {readPlaces} from '../src/city/places.js';
import {buildCityLayout} from '../src/city/layout.js';
import {makeCover} from '../src/city/cover.js';
import {overlaps,corners} from '../src/sanchong/layout.js';
import {distance,distanceToSegment} from '../src/sanchong/courses.js';
import {drawForecourt} from '../src/city/forecourt.js';
import {Buffer,frame} from '../src/sanchong/meshKit.js';

const net=buildNetwork(map),city=buildCityLayout(net,{places:readPlaces(data)});
const site=city.junction,{station,p,islands,walls,lots}=site;
const roads=net.roads.filter(r=>distanceToSegment(p,r.a,r.b)<.1);
assert.equal(roads.length,6);
for(const name of ['永安南路','中山一路','中山二路','四維路'])assert(roads.some(r=>r.name===name));
city.work(p,400);
const nearby=[...city.buildings,...city.props,...city.corners,...city.freeway.columns,...city.fences].filter(b=>distance(b,p)<95);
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
const mesh=new Buffer();
drawForecourt(mesh,site);
assert(mesh.position.length>0&&mesh.position.every(Number.isFinite));
console.log('Zhongshan six approaches, setbacks, roofs and aisles passed.',mesh.position.length/9,'triangles');
