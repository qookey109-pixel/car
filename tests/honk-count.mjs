import {makeCast} from '../src/street/cast.js';import {buildTown} from '../src/street/town.js';import {makeKnocks} from '../src/street/knock.js';import {makeTraffic} from '../src/street/traffic.js';import {random} from '../src/sanchong/layout.js';import {town,net} from './lib/city.mjs';
for(const [name,a] of [['A',[806,356]],['B',[0,0]],['C',[-400,300]]]){const at=net.at(a),{layout,world}=town([at],260);
 for(const block of [false,true]){const life=buildTown(layout,{traffic:makeTraffic,cast:makeCast({landmarks:layout.landmarks,chance:random(9)}),hits:makeKnocks,world,vehicles:24,people:60,reach:165,stream:true}),p={x:at.x,z:at.z,vx:0,vz:0,fx:0,fz:-1,yaw:0,width:1.86};if(!block){p.x+=9;}life.restart(p,1);
 const h=[];for(let i=0;i<60*180;i++)for(const e of life.step(1/60,p))if(e.type==='honk')h.push([i/60,Math.hypot(e.x-p.x,e.z-p.z),e.long]);
 let two=0;for(let i=1;i<h.length;i++)if(h[i][0]-h[i-1][0]<(h[i-1][2]?.78:.32))two++;
 console.log('HONK',name,block?'in the way':'beside',JSON.stringify({perMin:h.length/3,within10:h.filter(x=>x[1]<10).length/3,within20:h.filter(x=>x[1]<20).length/3,long:h.filter(x=>x[2]).length/3,overlaps:two/3}));}}
