// Storeys come from the house numbers: most buildings have a real count, the coarse map gives the
// houses without an outline the height of their neighbours, and it stays inside the town.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readPlaces} from '../src/city/places.js';
const places=readPlaces(JSON.parse(fs.readFileSync(new URL('../data/sanlu/real-places.json',import.meta.url)))),{boxes,storeys}=places;
assert(boxes.length>13000&&boxes.every(b=>b.floors>=1&&b.floors<=45&&b.w>2&&b.d>2));
let known=0,near=0,high=0;
for(const b of boxes){const n=storeys(b,.5);if(n===null)continue;known++;if(Math.abs(n-b.floors)<=2)near++;if(n>=12)high++;}
assert(known>boxes.length*.8,`${known} boxes have house numbers around`);assert(near>known*.6,`${near} of ${known} fit their neighbours`);assert(high>300);
assert.equal(storeys({x:9e4,z:0}),null);assert.equal(storeys({x:0,z:-9e4}),null);assert.equal(readPlaces({boxes:'',shops:'',grounds:[],marks:[]}).storeys({x:0,z:0}),null);
console.log(`storeys ok, ${near} of ${known} boxes within two storeys of the map`);
