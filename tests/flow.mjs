// 車流 on 自動: how many are out goes with the hour, the day and the rain, and thins out and fills up
// again without anybody being put down or taken away in front of the player.
import assert from 'node:assert/strict';
import {town} from './lib/city.mjs';
import {CLOCK,flowOf} from '../src/city/clock.js';
import {makeCast} from '../src/street/cast.js';
import {makeKnocks} from '../src/street/knock.js';
import {makeTraffic} from '../src/street/traffic.js';
import {buildTown} from '../src/street/town.js';
import {random} from '../src/sanchong/layout.js';

assert.equal(flowOf('雷雨'),1,'nobody keeps a clock here');
const at={x:931,z:815},{layout,world}=town([at],230),cast=makeCast({landmarks:layout.landmarks,chance:random(9)}),life=buildTown(layout,{cast,traffic:makeTraffic,hits:makeKnocks,world,vehicles:54,buses:4,people:130,reach:165,stream:true});
const p={...at,vx:0,vz:0,fx:0,fz:-1,yaw:0,width:1.8},out=()=>({walkers:life.walkers.filter(w=>w.on).length,cars:life.cars.filter(v=>v.on).length});
const at_=(day,minute,weather)=>{CLOCK.first=day;CLOCK.minute=minute;life.flow=flowOf(weather);life.restart(p,1);return out();};
const rush=at_(1,450,'晴'),night=at_(1,180,'晴'),rain=at_(1,450,'雷雨'),holiday=at_(6,450,'晴');
assert(night.walkers<rush.walkers*.5&&night.cars<rush.cars*.6,'the small hours');
assert(rain.walkers<rush.walkers*.7&&rain.cars<rush.cars*.7,'rain');
assert(holiday.walkers<rush.walkers*.8,'no rush on a day off');
// Rain comes while driving round: they thin out as they are left behind, and come back after.
const roam=weather=>{life.flow=flowOf(weather);for(let k=0;k<6;k++){p.x=at.x+(k%2?300:0);for(let i=0;i<240;i++)life.step(1/60,p);}p.x=at.x;for(let i=0;i<360;i++)life.step(1/60,p);return out();};
at_(1,450,'晴');const wet=roam('雷雨'),dry=roam('晴');
assert(wet.walkers<rush.walkers*.7&&dry.walkers>rush.walkers*.9,JSON.stringify({wet,dry,rush}));
CLOCK.minute=null;
console.log(`Flow PASS · out at rush hour ${rush.walkers} people and ${rush.cars} vehicles, at 3 a.m. ${night.walkers} and ${night.cars}, in a storm ${rain.walkers} and ${rain.cars}`);
