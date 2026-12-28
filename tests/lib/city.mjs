// The real town as plain numbers for tests: streets, houses, walls and poles.
import fs from 'node:fs';
import {buildActivities} from '../../src/city/activities.js';
import {buildCityLayout,insideOutline,makeIndex} from '../../src/city/layout.js';
import {buildNetwork} from '../../src/city/network.js';
import {readPlaces} from '../../src/city/places.js';
import {solidFootprint} from '../../src/sanchong/layout.js';
import {makeRouter} from '../../src/street/nav.js';

const read=f=>JSON.parse(fs.readFileSync(new URL('../../data/sanlu/'+f,import.meta.url)));
export const net=buildNetwork(read('open-map.json')),routes=buildActivities(net,makeRouter(net.roads)).routes;
// points: filled within reach metres of each.
export function town(points,reach=200){
  const layout=buildCityLayout(net,{places:readPlaces(read('real-places.json'))});for(const p of points)layout.work(p,reach);
  const walls=makeIndex(48),poles=makeIndex(48);
  for(const b of [...layout.buildings.map(solidFootprint),...layout.landmarks,...layout.props,...layout.corners,...layout.walls,...layout.fences,...layout.barriers,...layout.freeway.columns,...(layout.junction?.walls??[])])walls.addRect(b);
  for(const p of layout.poles)poles.add(p,p.x,p.z,p.x,p.z);
  return {layout,world:{near:(x,z,r)=>walls.near(x,z,r),poles:(x,z,r)=>poles.near(x,z,r),inside:p=>insideOutline(p,layout.outline)}};
}
