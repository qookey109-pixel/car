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
import pump from '../src/city/forecourt-pump.json' with {type:'json'};
import {Buffer,frame,SURF} from '../src/sanchong/meshKit.js';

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
