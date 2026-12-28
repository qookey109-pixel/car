// Filling stations stand where they really are (real-places.json); how a forecourt is laid
// out is estimated, its name and colours are ours. The chains keep the order of the data.
import {distance,distanceToSegment} from '../sanchong/courses.js';
const CHAINS=[
  {name:'中柚加油站',roof:0x244d96,trim:0xfac342,dot:0x69cdba},
  {name:'全果加油站',roof:0x40509a,trim:0xf2a58c,dot:0xf5f3e8},
  {name:'北雞加油站',roof:0xd9a441,trim:0x6b4a2e,dot:0xf5f3e8},
  {name:'台樹加油站',roof:0x5d7f4a,trim:0xefe6c8,dot:0xb98a52},
  {name:'台鴨加油站',roof:0x2f8a86,trim:0xf5ead0,dot:0xe0b04a}
];
const OWN=['順路加油站','好行加油站','阿桐加油站'].map(name=>({name,roof:0xb9573f,trim:0xf1e6d2,dot:0x5f7f8a}));
export const styleOf=(chain,i=0)=>CHAINS[chain]??OWN[i%OWN.length];

// Canopy, the shop behind it, the sign by the street and the islands, seen from the canopy.
export function forecourt(station,look,{wall=3.6}={}){
  const {x,z,yaw,w,d}=station,c=Math.cos(yaw),s=Math.sin(yaw),walls=[];
  const at=(u,v,bw,bd,h)=>({x:x+c*u+s*v,z:z-s*u+c*v,w:bw,d:bd,h,yaw}),fixed=(...a)=>{const b=at(...a);walls.push(b);return b;};
  const n=w>=18?3:w>=12?2:1,step=w/n*.88,islands=Array.from({length:n},(_,i)=>fixed((i-(n-1)/2)*step,0,1.35,Math.min(6,d*.45),4.8));
  const kiosk=fixed(0,-d/2-wall/2-.1,w*.7,wall,3.6),sign=fixed(-w/2+1.2,d/2+.6,1.8,.55,6.8);
  // Now and then a car is filling up beside a pump.
  const cars=islands.filter((b,i)=>(i+Math.round(Math.abs(x)))%2===0&&w>=14).map((b,i)=>{const p={x:b.x+c*2.1,z:b.z-s*2.1,yaw,hex:[0xc9ccca,0x8b2f2a,0x2f4a6d,0xe8e6de][Math.abs(Math.round(z+i))%4]};walls.push({...p,w:1.75,d:4.3,h:1.4});return p;});
  return {station,look,islands,kiosk,sign,walls,cars,lots:[station,kiosk,sign]};
}

// The free place for a whole forecourt nearest its real spot, open towards a street.
const SIZES=[[20,15],[17,12],[14,10],[11,8.5]];
export function planStations(spots,{streets,clear,free,open,reserve}){
  const out=[];
  spots.forEach((spot,i)=>{
    const near=streets.near(spot.x,spot.z,85).map(r=>({r,d:distanceToSegment(spot,r.a,r.b)-r.half})).filter(o=>o.r.look!=='lane'&&o.d<80).sort((a,b)=>a.d-b.d).slice(0,5);
    for(const [w,d] of SIZES){
      let best=null;const deep=d+3.8;
      for(const {r} of near){
        const len=distance(r.a,r.b),ux=(r.b.x-r.a.x)/len,uz=(r.b.z-r.a.z)/len,along=(spot.x-r.a.x)*ux+(spot.z-r.a.z)*uz,side=(spot.x-r.a.x)*-uz+(spot.z-r.a.z)*ux>0?1:-1,ox=-uz*side,oz=ux*side;
        for(let s=-27;s<=27;s+=3)for(const gap of [3.4,6,9,13]){
          const t=along+s;if(t<0||t>len)continue;
          const off=r.half+gap+deep/2,lot={x:r.a.x+ux*t+ox*off,z:r.a.z+uz*t+oz*off,yaw:Math.atan2(-ox,-oz),w:w+.6,d:deep},score=distance(lot,spot)+gap*.8+(r.look==='main'?0:9);
          if(best&&score>=best.score||score>66||!open(lot)||!clear(lot,1)||!free(lot))continue;
          best={score,lot,gap,road:r};
        }
      }
      if(!best)continue;
      const {lot,gap,road}=best,k=1.9,station={x:lot.x+Math.sin(lot.yaw)*k,z:lot.z+Math.cos(lot.yaw)*k,yaw:lot.yaw,w,d},site=forecourt(station,styleOf(spot.chain,i));
      // The way in stays open: nothing is built between the canopy and the street.
      const front=(deep/2+gap/2-.4),apron={x:lot.x+Math.sin(lot.yaw)*front,z:lot.z+Math.cos(lot.yaw)*front,yaw:lot.yaw,w:w*.9,d:Math.max(.5,gap-1)};
      site.lots=[lot];site.apron=apron;site.road=road;site.spot=spot;reserve(lot);reserve(apron);out.push(site);return;
    }
  });
  return out;
}
