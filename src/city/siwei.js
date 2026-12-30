// 四維路 from 水漾路 to the freeway, row by row as the pictures of May 2026 show it (Panoramax,
// LisbethW1130, CC BY-SA 4.0): how many storeys, what colour, where the street opens up. The
// pictures were only looked at. Widths, depths and what is behind the fronts are estimated,
// names on the signs are ours. Places along the street are the game's own z, which falls going
// north. Drawn by siweiScene.js.
import {distance,distanceToSegment} from '../sanchong/courses.js';
import {TRADES,signOf} from './shops.js';

export const NAME='四維路';
const HALF=5.6,GAP=2.7,APRON=2.35,CONV=TRADES.length+1,trade=t=>TRADES.indexOf(t),MOTO=trade('moto'),CAR=trade('car');
// side: 1 east, -1 west. from, to: z. w: width of a front. round: which end has the rounded corner.
const ROWS=[
  [-1,394,342,{w:5.4,floors:[4,3,4],walls:[0x8f9a9c,0xa3a8a4,0x98a0a6],plain:.6}],
  [-1,239,150,{w:6.4,floors:[5],walls:[0xb9b5aa,0xc9c5ba,0xaeaca3,0xd2cec2,0x9d6455,0xbdb8ab],caged:true}],
  [-1,141,121,{w:7,floors:[5],walls:[0xbab6ab,0xcac6ba],caged:true}],
  [-1,121,106.5,{w:14,d:12,floors:[5],walls:[0xd3d0c6],round:'to'}],
  [-1,82.5,67,{w:16,d:13,floors:[5],walls:[0xcabfa8],round:'from',shed:true}],
  [-1,67,35.5,{w:6.6,floors:[4],walls:[0x8f5f55,0x9a6a5f,0x87564c],surf:12}],
  [-1,26,-1,{w:6.6,floors:[4,4,5],walls:[0xb3afa5,0xa3726a,0xc4c0b4]}],
  [-1,-10.5,-22,{w:11.4,d:12,floors:[11],walls:[0xbf9c95],round:'from',surf:12}],
  [-1,-22,-62,{w:9.8,d:12,floors:[11],walls:[0xbf9c95],surf:12,caged:true}],
  [-1,-62,-73,{w:5.6,floors:[4,3,4],walls:[0xd3c79f,0x9fae98,0xcdbf9d]}],
  [-1,-73,-83,{w:10,d:9.5,floors:[4],walls:[0xa98a6c],round:'to'}],
  [-1,-104.5,-135.5,{w:6.2,floors:[4,3,3,4],walls:[0x8a6b53,0xa09d93,0xa8a59b,0x949086]}],
  [-1,-147,-162,{w:5,floors:[4,3],walls:[0x98968d,0xb5b2a8]}],
  [1,235,226,{w:8.6,d:8,floors:[2],walls:[0x9aa09c],trade:CAR,plain:1}],
  [1,226,176,{w:6.6,floors:[5,5,4],walls:[0x7c423a,0x86493f,0x73403a],surf:12,trade:MOTO}],
  [1,176,150,{w:6.4,floors:[4],walls:[0xb7ad98,0xa59d8d,0xc2b8a2]}],
  [1,150,119,{w:7.6,floors:[5],walls:[0xa9a79f,0x9b9a94]}],
  [1,119,107,{w:11.6,d:11,floors:[5],walls:[0x7d5648],surf:3}],
  [1,90.5,75,{w:15,d:13,floors:[5],walls:[0xc48d5c],round:'from',trade:CONV,boards:true}],
  [1,75,26,{w:6.4,floors:[4,5,4],walls:[0x8f8d86,0xc9bb9f,0xa9a59b,0xbfae92]}],
  [1,14,-11,{w:6.2,floors:[4,5],walls:[0xc7baa2,0xaaa79e]}],
  [1,-12,-36,{w:11.8,floors:[3],walls:[0xcbb6a4],plain:.9}],
  [1,-38,-91,{w:13,d:8,floors:[3],walls:[0x545b5e],surf:14}],
  [1,-104,-117,{w:12.4,d:11,floors:[4],walls:[0xc7955e],round:'from',trade:CONV-1}],
  [1,-117,-136,{w:6.2,floors:[4,4,5],walls:[0xe0dccf,0x7a3437,0xb9b4a8]}],
  [1,-136,-157,{w:6.6,floors:[4,5,4],walls:[0xc07f88,0x9c4f49,0xb5b1a6]}]
];
// The street opens up here: big trees behind a low wall, or the ramp of the footbridge.
const OPEN=[[-1,326,245,'grove'],[1,388,343,'ramp'],[1,293,264,'cars'],[1,262,247,'grove']];
// Big trees at the kerb: side, z, size.
const TREES=[[1,384,1.5],[1,371,1.35],[1,357,1.6],[1,326,1.7],[1,258,1.6],[1,250,1.4],[1,213,1.55],[1,171,1.3],[-1,131,1.05],[1,60,1.5],[1,49,1.7],[1,38,1.4],[-1,54,1],[1,-34,1.45],[1,-46,1.6],[1,-59,1.5],[1,-72,1.65],[1,-85,1.6],[1,-122,.9],...[320,308,294,281,268,255].map((z,i)=>[-1,z,1.35+i%3*.2])];
// 黃網線 where a lane comes in, and the words on the inner lane below the freeway.
const GRIDS=[331,145,22,-4,-141.5],WORDS=[[-209,1],[-234,-1]];
// Green boxes of the power company on a post, a head above the lorries.
const POSTS=[[1,240],[1,110]];
// Low walls and rows of posts beside the road below the bridges.
const UNDER=[-195,-261];

export function planSiwei(network,{clear,free,take,roadNear,bank}){
  const list=network.roads.filter(r=>r.name===NAME).map(r=>r.a.z>r.b.z?r:{...r,a:r.b,b:r.a}).sort((p,q)=>q.a.z-p.a.z);if(!list.length)return null;
  // A point beside the street, off metres from its middle; u runs north along it.
  const spot=(z,off=0)=>{const r=list.find(q=>z<=q.a.z&&z>=q.b.z)??(z>list[0].a.z?list[0]:list.at(-1)),l=distance(r.a,r.b),ux=(r.b.x-r.a.x)/l,uz=(r.b.z-r.a.z)/l,t=(z-r.a.z)/uz;return {x:r.a.x+ux*t-uz*off,z:r.a.z+uz*t+ux*off,ux,uz};};
  const facing=(z,side)=>{const {ux,uz}=spot(z);return Math.atan2(uz*side,-ux*side);};
  // Where the freeway crosses, and the far side of 水漾路 seen from a point.
  const cross=bank?.line.point(bank.street),decks=p=>cross&&Math.abs((p.x-cross.x)*-cross.uz+(p.z-cross.z)*cross.ux)<16.5;
  const over=p=>{const r=network.roads.filter(q=>q.name==='水漾路').sort((a,b)=>distanceToSegment(p,a.a,a.b)-distanceToSegment(p,b.a,b.b))[0],l=distance(r.a,r.b),ux=(r.b.x-r.a.x)/l,uz=(r.b.z-r.a.z)/l,d=(p.x-r.a.x)*-uz+(p.z-r.a.z)*ux,far=d+Math.sign(d)*(r.half+1.7);return {x:p.x+uz*far,z:p.z-ux*far};};
  const houses=[],solids=[],sets=[],solid=(p,yaw,w,d,h)=>{const b={x:p.x,z:p.z,yaw,w,d,h};solids.push(b);return b;};
  const set=(kind,z,off,more={})=>{const p=spot(z,off),q={thing:kind,x:p.x,z:p.z,yaw:facing(z,Math.sign(off)||1),...more};sets.push(q);return q;};
  // The footbridge by 30巷 and the ramp of the one at 水漾路 need their places first.
  for(const e of [-1,1]){const b=set('stair',e>0?296:312,e*(HALF+1.5),{});take(solid(b,b.yaw,16,1.7,2.4));}
  set('span',304,0,{half:HALF+2.4});
  {const top=spot(389,HALF+2.2),foot=spot(345,HALF+2.2);sets.push({thing:'ramp',x:top.x,z:top.z,to:foot,over:over(top)});for(let z=387;z>348;z-=6)take(solid(spot(z-2.9,HALF+2.2),facing(z,1),5.9,2,3));}
  for(const [side,z] of POSTS){const q=set('post',z,side*(HALF+1));take(solid(q,q.yaw,.5,.5,3));}
  ROWS.forEach(([side,from,to,row],n)=>{
    const long=from-to,count=Math.max(1,Math.round(long/row.w)),step=long/count;
    for(let i=0;i<count;i++){
      const z=from-step*(i+.5),yaw=facing(z,side),floors=row.floors[i%row.floors.length],wall=row.walls[(i+n)%row.walls.length];
      for(const [w,d] of [[step,row.d??10.5],[step-.5,row.d??9.5],[step-1.6,7.5]]){
        const p=spot(z,side*(HALF+GAP+d/2)),h={x:p.x,z:p.z,yaw,w:w-.12,d,row,floors,wall,side,n:n*16+i};
        if(!clear(h,.5)||!free(h))continue;
        if(row.round)h.round=(row.round==='from'?1:-1)*side;
        take(h);houses.push(h);break;
      }
    }
  });
  // The cream tower that rises behind the dark shop front.
  const tall=[];for(const z of [-51,-77]){const p=spot(z,HALF+GAP+8+7.4),h={x:p.x,z:p.z,yaw:facing(z,1),w:23,d:14,floors:13,wall:0xd6ccb8};if(clear(h,1)&&free(h)){take(h);tall.push(h);}}
  for(const [side,from,to,kind] of OPEN){
    if(kind==='ramp')continue;
    for(let z=from;z>to+2;z-=6){const deep=kind==='cars'?15:9,p=spot(z-3,side*(HALF+GAP+deep/2)),lot={x:p.x,z:p.z,yaw:facing(z-3,side),w:6.1,d:deep};if(clear(lot,.3)&&free(lot))take(lot);}
    if(kind==='cars'){const m=(from+to)/2,b=set('cars',m,side*(HALF+GAP+7),{w:from-to-1,d:12,sign:signOf(CAR,.9)});solid(spot(m,side*(HALF+GAP+11.5)),b.yaw,b.w,1.2,3);for(const e of [-1,0,1])solid(spot(m+e*(b.w/2-.4),side*(HALF+GAP+1.4)),b.yaw,.3,.3,3);}
    else for(let z=from;z>to+1;z-=5.4){const q=set('wall',z-2.7,side*(HALF+GAP+.4),{w:5.36});solid(q,q.yaw,5.4,.4,1.6);}
  }
  for(const [side,from,to] of [[-1,325,247],[1,340,332.5],[1,293,246]])for(let z=from-1;z>to;z-=2.3){const p=spot(z,side*(HALF+.45));if(!roadNear(p,.35)&&!solids.some(b=>distance(b,p)<1))set('guard',z,side*(HALF+.45));}
  for(const z of GRIDS)set('grid',z,0);
  const trees=TREES.map(([side,z,size])=>({...spot(z,side*(HALF+1.7)),size})).filter(t=>!roadNear(t,.6)&&!solids.some(b=>b.h>2&&distance(b,t)<1.6));
  // Below the freeway: light blue walls with the posts of the bridge standing in them.
  for(const side of [-1,1])for(let z=UNDER[0],i=0;z-2.7>UNDER[1];z-=5.4,i++){
    const q=spot(z-2.7,side*(HALF+.75));if(roadNear(q,.3)||network.roads.some(r=>r.name!==NAME&&distanceToSegment(q,r.a,r.b)<r.half+1.4))continue;
    const s=set('pier',z-2.7,side*(HALF+.75),{id:i,first:sets.some(q=>q.thing==='pier'&&q.first===side)?0:side});take(solid(s,s.yaw,5.42,.9,3));
    s.under=decks(s);s.scooters=side<0&&s.under;
  }
  if(cross)sets.push({thing:'soffit',x:cross.x,z:cross.z,yaw:Math.atan2(cross.ux,cross.uz),long:24});
  return {spot,facing,houses,tall,solids,sets,trees,words:WORDS.map(([z,way])=>{const p=spot(z,way*1.9);return {x:p.x,z:p.z,yaw:Math.atan2(p.ux,p.uz)+(way>0?Math.PI:0)};}),
    near:p=>list.some(r=>distanceToSegment(p,r.a,r.b)<34),apron:APRON,under:UNDER,half:HALF,
    // A real outline that reaches into a row gives way there and keeps the rest of itself.
    trim(b){
      const r=list.reduce((m,q)=>{const d=distanceToSegment(b,q.a,q.b);return !m||d<m.d?{d,q}:m;},null);if(r.d>60)return null;
      const at=spot(b.z),dx=b.x-at.x,dz=b.z-at.z,s=Math.sin(b.yaw),c=Math.cos(b.yaw),v=dx*s+dz*c,u=dx*c-dz*s,deep=Math.abs(v)>Math.abs(u);
      for(let cut=1;cut<(deep?b.d:b.w)-6&&cut<18;cut+=1){const k=Math.sign(deep?v:u)*cut/2,q=deep?{...b,x:b.x+s*k,z:b.z+c*k,d:b.d-cut}:{...b,x:b.x+c*k,z:b.z-s*k,w:b.w-cut};if(free(q)&&clear(q,.3))return q;}
      return null;
    }};
}
// What the front of such a house is like, on top of the dressing every house gets.
export function likeThePicture(b,h){
  const r=h.row,k=(h.n*7919%97)/97;
  return Object.assign(b,{siwei:true,floors:h.floors,wall:h.wall,surf:r.surf??[12,1,12,14][h.n%4],shed:r.shed??(h.floors<7&&k<.55),tank:true},
    r.caged&&{grille:true,balcony:k<.5},r.round&&{look:'round',round:h.round,boards:r.boards},
    k<(r.plain??0)&&{sign:-1,sign2:-1,blade:-1,blade2:-1,up:-1});
}
