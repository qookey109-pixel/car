// Houses of the open city: old walk-up flats and arcaded shop houses as they stand in
// 三重 and 蘆洲. Window cages, glazed-in balconies, sheet-metal rooms on the roof,
// steel water tanks and air conditioners are all our own low-poly shapes; heights and
// fittings are typical, not surveyed. Every storey above the shop starts at 3.4 m.
// Sign density + facade clutter raised for higher-fidelity Taiwanese street feel.
import {SURF,blob,box,front} from '../sanchong/meshKit.js';
import {frame} from '../sanchong/meshKit.js';
import {scooter,SCOOTERS} from '../sanchong/StreetScene.js';
import {tree} from './trees.js';
import {BLADES,bladeUV,boardUV} from './signs.js';
import {random} from '../sanchong/layout.js';
import {kindOf,roomOf} from './shops.js';
import {CEILING,arcadeDepth} from './cover.js';
import {sweepRoof} from '../luzhou/scenery.js';

export const GROUND=CEILING;
const HOODS=[0x2f7a5c,0x3b6d9a,0x9aa19d,0x8f4a3e,0xb9bcb4],SHUTTERS=[0x9aa3a8,0x7d8b93,0x6f8078,0x8f8a7c,0x4f6b86,0xb7b2a2],DOORS=[0x7a2f26,0x2f5a4c,0x8a8f92,0x5b4a3b],CLOTHES=[0xd9628a,0x3f6fb0,0xe8e2d5,0x2f3238,0xd8a53a,0x5b9a8b,0xb0463b];
const pick=(list,rand)=>list[Math.floor(rand()*list.length)];
const shade=(hex,k)=>[16,8,0].reduce((s,b)=>s|Math.min(255,Math.round((hex>>b&255)*k))<<b,0);

// Real thickness for all that hangs on a wall, brought by finish.js (fineHouses.js) for 中 and 高.
let finer=null;export const useHouse=f=>{finer=f;};const fine=buffer=>buffer.fine&&!buffer.lite?finer:null;
function tank(solid,at,x,y,z){
  if(fine(solid))return finer.tank(solid,at,x,y,z);
  box(solid,at,x,y+.4,z,.8,.8,.8,0x777d7e,{top:false,back:false});blob(solid,at,x,y+1.42,z,.68,1.55,0xcdd5d9,6,false);
}
function unit(buffer,at,x,y,z){if(fine(buffer))return finer.unit(buffer,at,x,y,z);box(buffer,at,x,y,z,.78,.54,.3,0xdedfd9,{bottom:true,back:false});front(buffer,at,x-.28,x+.08,y-.18,y+.18,z+.16,0x3d4347);}
function cage(buffer,at,x0,x1,y0,y1,z,deep,iron,hood){
  const f=z+deep,n=Math.max(4,Math.round((x1-x0)/(buffer.lite?.6:.36)));
  for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n;front(buffer,at,x-.018,x+.018,y0,y1,f,iron);}
  for(const y of [y0,(y0+y1)/2,y1-.05])front(buffer,at,x0,x1,y,y+.05,f+.004,iron);
  if(!buffer.lite)for(const [x,s] of [[x0,-1],[x1,1]])for(const t of [.55]){const a=at(x,y0,z+deep*t-.018),b=at(x,y0,z+deep*t+.018),c=at(x,y1,z+deep*t+.018),d=at(x,y1,z+deep*t-.018);buffer.quad(s>0?[b,a,d,c]:[a,b,c,d],iron);}
  buffer.quad([at(x0,y0+.03,f),at(x1,y0+.03,f),at(x1,y0+.03,z),at(x0,y0+.03,z)],shade(iron,.8));buffer.quad([at(x0,y0,z),at(x1,y0,z),at(x1,y0,f),at(x0,y0,f)],shade(iron,.6));
  buffer.surf=SURF.sheet;buffer.quad([at(x0-.1,y1+.02,f+.16),at(x1+.1,y1+.02,f+.16),at(x1+.1,y1+.24,z),at(x0-.1,y1+.24,z)],hood);buffer.quad([at(x0-.1,y1+.23,z),at(x1+.1,y1+.23,z),at(x1+.1,y1+.01,f+.16),at(x0-.1,y1+.01,f+.16)],shade(hood,.6));buffer.surf=SURF.plain;
}

function bay(main,detail,at,b,s){
  const {solid}=main,{cx,w,y,face,kind,rand,iron,frameHex,last,low}=s,d=detail.solid;
  const window_=(x0,x1,y0,y1,z,caged,n)=>{solid.surf=caged?SURF.caged:SURF.window;solid.columns=n;front(solid,at,x0,x1,y0,y1,z,caged?iron:frameHex);solid.columns=1;solid.surf=SURF.plain;};
  if(kind==='stair'){
    solid.surf=SURF.glass;front(solid,at,cx-.4,cx+.4,y+2.45,y+(last?2.9:3.35),face+.025,0x3b4a50);solid.surf=SURF.plain;
    front(solid,at,cx-.52,cx+.52,y+2.36,y+2.45,face+.05,0xa09a8c);return;
  }
  if(kind==='balcony'){
    const x0=cx-w/2+.08,x1=cx+w/2-.08,out=.85,z=face+out,wall=shade(b.wall,1.04);
    solid.surf=b.surf;box(solid,at,cx,y+.47,face+out/2,x1-x0,.98,out,wall,{back:false,top:false});solid.surf=SURF.plain;
    solid.quad([at(x0,y-.02,face),at(x1,y-.02,face),at(x1,y-.02,z),at(x0,y-.02,z)],0x8c867b);front(solid,at,x0,x1,y+.9,y+.97,z+.01,0xb5afa2);solid.quad([at(x0,y+.96,z),at(x1,y+.96,z),at(x1,y+.96,z-.14),at(x0,y+.96,z-.14)],0xb5afa2);
    const roll=rand();fine(d)?.balcony(d,at,x0,x1,y,face,z,wall,roll<.55);
    if(roll<.55){
      window_(x0+.04,x1-.04,y+.95,y+2.62,z-.08,roll<.35,Math.max(1,Math.round((x1-x0)/1.7)));
      for(const e of [x0,x1]){solid.surf=SURF.glass;const s1=e<cx?[at(e,y+.95,face),at(e,y+.95,z-.08),at(e,y+2.62,z-.08),at(e,y+2.62,face)]:[at(e,y+.95,z-.08),at(e,y+.95,face),at(e,y+2.62,face),at(e,y+2.62,z-.08)];solid.quad(s1,0x4a565b);solid.surf=SURF.plain;}
      solid.surf=SURF.sheet;solid.quad([at(x0-.08,y+2.62,z+.12),at(x1+.08,y+2.62,z+.12),at(x1+.08,y+2.86,face),at(x0-.08,y+2.86,face)],pick(HOODS,rand));solid.surf=SURF.plain;
      if(rand()<.65)unit(d,at,x0+.6,y+.5,z+.17);
      if(rand()<.4)unit(d,at,x1-.55,y+.5,z+.17);
    }else{
      front(solid,at,x0,x1,y+.16,y+2.6,face+.02,0x353a3c);window_(cx-w*.3,cx+w*.3,y+.55,y+2.35,face+.04,false,1);
      box(d,at,cx,y+1.06,z-.06,x1-x0,.05,.05,iron,{back:false});
      // Higher chance of hanging laundry for street realism
      if(roll<.92){
        box(d,at,cx,y+2.2,z-.3,x1-x0,.03,.03,0xc7cacb,{back:false});
        for(let i=0,x=x0+.3;x<x1-.25;i++,x+=.38+rand()*.18){const h=.4+rand()*.45;front(d,at,x-.14,x+.14,y+2.2-h,y+2.2,z-.29,pick(CLOTHES,rand));}
      }else if(!d.lite)for(let x=x0+.4;x<x1-.2;x+=.55)blob(d,at,x,y+1.12,z-.12,.22,.4,0x4c8a4a,5,false);
      if(rand()<.7)unit(d,at,x1-.55,y+1.9,face+.2);
    }
    return;
  }
  const half=Math.min(w/2-.28,.82+rand()*.45),caged=kind==='cage'&&rand()<.9,x0=cx-half,x1=cx+half;
  window_(x0,x1,y+.9,y+2.3,face+.03,caged,half>1.05&&rand()<.55?2:1);
  front(solid,at,x0-.08,x1+.08,y+.8,y+.9,face+.06,0xa49e92);fine(d)?.window(d,at,x0,x1,y+.9,y+2.3,face,frameHex);
  if(caged){cage(d,at,x0-.14,x1+.14,y+.68,y+2.42,face,.46,iron,pick(HOODS,rand));fine(d)?.cage(d,at,x0-.14,x1+.14,y+.68,y+2.42,face,.46,iron,b.id+y);}
  else if(rand()<.6){d.surf=SURF.sheet;d.quad([at(x0-.12,y+2.4,face+.5),at(x1+.12,y+2.4,face+.5),at(x1+.12,y+2.62,face),at(x0-.12,y+2.62,face)],pick(HOODS,rand));d.surf=SURF.plain;}
  if(!low&&rand()<.62)unit(d,at,cx+(rand()<.5?-1:1)*Math.max(0,half-.3),y+.38,face+(caged?.62:.2));
}

const FRUIT=[0xd8452e,0xe8a13a,0x9cc04a,0xe6cf4a,0xc23b5a];
// Denser shop-front goods for higher street fidelity.
function goodsOut(d,at,kind,{x0,x1,z,rand,room}){
  const w=x1-x0,mid=(x0+x1)/2,side=rand()<.5?-1:1,steel=0xb9c0c2;
  if(kind==='breakfast'||kind==='food'||kind==='hotpot'){
    const l=Math.min(2.1,w*.55),x=mid+side*(w-l)*.4,y=.92;
    box(d,at,x,y/2,z+.38,l,y,.62,steel,{back:false});
    box(d,at,x,1.62,z+.52,l,.05,.52,[0xb8402f,0x2f6f52,0xd9a03a][Math.floor(rand()*3)],{back:false,bottom:true});
    for(const e of [-1,1])box(d,at,x+e*(l/2-.03),1.27,z+.64,.04,.7,.04,0x8d9698,{back:false,top:false});
    for(let i=0;i<(d.lite?2:4);i++)blob(d,at,x-l*.32+i*l*.22,y+.14,z+.36,.16,.28,i%2?0x6f777a:0xd8dcdc,6,false);
    // more stools
    if(room>1.4&&!d.lite){
      const t=mid-side*w*.24;
      box(d,at,t,.71,z+.88,.72,.05,.58,0xdfe2e0,{back:false});
      box(d,at,t,.35,z+.88,.07,.7,.07,0x777d7e,{top:false,back:false});
      for(const e of [-1,1])box(d,at,t+e*.55,.2,z+.88,.26,.4,.26,0xb8322a,{back:false});
      if(rand()<.55)box(d,at,t+side*.9,.2,z+.7,.24,.38,.24,0xb8322a,{back:false});
    }
    return;
  }
  if(kind==='drink'){
    box(d,at,mid+side*w*.3,.62,z+.28,.58,1.24,.06,0x2b3438,{back:false});
    front(d,at,mid+side*w*.3-.22,mid+side*w*.3+.22,.2,1.15,z+.32,0xe9e2cf);
    if(!d.lite&&rand()<.6)box(d,at,mid-side*w*.28,.35,z+.45,.4,.7,.35,0xc9c4b8,{back:false});
    return;
  }
  if(kind==='grocer'||kind==='flower'){
    const n=Math.max(3,Math.min(d.lite?4:7,Math.floor(w/.55)));
    for(let i=0;i<n;i++){
      const x=x0+w*(i+.5)/n,hex=kind==='flower'?[0xd9628a,0xe8c04a,0xf0e6ea][i%3]:FRUIT[(i+Math.floor(x0*3)&7)%5];
      box(d,at,x,.25,z+.45,.5,.48,.48,0x7c6a4c,{back:false,top:false});
      d.quad([at(x-.25,.48,z+.68),at(x+.25,.48,z+.68),at(x+.25,.66,z+.18),at(x-.25,.66,z+.18)],hex);
      if(!d.lite)for(let k=0;k<3;k++)blob(d,at,x-.15+k*.15,kind==='flower'?.76:.62,z+.48,kind==='flower'?.12:.08,kind==='flower'?.38:.15,k%2?shade(hex,.85):hex,5,false);
    }
    return;
  }
  if(kind==='moto'||kind==='car'){
    const x=mid+side*(w/2-.38);
    for(let i=0;i<(d.lite?3:5);i++)blob(d,at,x,.12+i*.18,z+.4,.3,.22,i%2?0x1b1d1f:0x26282a,7,false);
    if(!d.lite){
      box(d,at,mid-side*(w/2-.48),.32,z+.35,.68,.4,.34,0xc2452f,{back:false});
      box(d,at,mid-side*(w/2-.48),.62,z+.35,.28,.22,.26,0x33383b,{back:false});
      if(rand()<.5)blob(d,at,mid,.15,z+.55,.28,.2,0x1b1d1f,6,false);
    }
    return;
  }
  if(kind==='hair'){
    const x=mid+side*(w/2-.12),y=1.55;
    for(let i=0;i<6;i++)box(d,at,x,y+i*.13,z+.16,.16,.13,.16,[0xe9ece8,0xc4342b,0xe9ece8,0x2f5fa8][i%4],{back:false,top:i===5});
    return;
  }
  if(kind==='hardware'||kind==='store'){
    for(let i=0,x=x0+.3;x<x1-.25&&i<(d.lite?3:6);i++,x+=.5)if(rand()<.8)box(d,at,x,.28,z+.34,.4,.38+rand()*.35,.38,[0x2f62b0,0xc23b32,0xb9a27a,0x2f8a5b,0xe0ddd2][Math.floor(rand()*5)],{back:false});
    if(!d.lite)for(let i=0;i<5;i++)box(d,at,x0+.22+i*.15,1.45,z+.16,.05,1.05,.05,[0xb98a52,0x8a9a5b,0xc7cacb][i%3],{back:false});
    return;
  }
  if(kind==='altar'){
    box(d,at,mid,.42,z+.55,.62,.84,.44,0x8a5a2a,{back:false});blob(d,at,mid,1,z+.55,.24,.34,0xc99a3a,6);
    for(const e of [-1,1])blob(d,at,mid+e*(w/2-.35),2.25,z+.2,.24,.5,0xd8322a,7);
    return;
  }
  if(kind==='clinic'||kind==='dentist'||kind==='pharmacy'||kind==='bank'||kind==='estate'||kind==='coffee'||kind==='hotel'){
    for(const e of rand()<.7?[side]:[-1,1]){
      const x=mid+e*(w/2-.28);
      box(d,at,x,.2,z+.3,.34,.4,.32,0xe6e2d8,{back:false});
      blob(d,at,x,.75,z+.3,.27,.75,0x4c8a4a,5,false);
    }
  }
}

export function shopFront(main,detail,at,b,{x0,x1,z,rand,open,sign=-1,room=.9}){
  const {solid}=main;
  if(!open){
    const roll=b.sign>=0?0:rand();
    if(roll>.52){
      const m=(x0+x1)/2,frame_=pick([0xc3c8c8,0x8f9694,0x6d5a48],rand);
      if(roll<.76){
        solid.surf=SURF.glass;front(solid,at,x0,x1,.1,2.2,z,0x55666a);solid.surf=SURF.plain;front(solid,at,x0,x1,2.2,3,z,0xbfc4bf);
        for(const x of [x0+.04,m-(x1-x0)/4,m,m+(x1-x0)/4,x1-.04])front(solid,at,x-.035,x+.035,.1,2.95,z+.012,frame_);for(const y of [.1,1.02,2.17])front(solid,at,x0,x1,y,y+.08,z+.014,frame_);
      }else if(roll<.88){
        solid.surf=SURF.barred;front(solid,at,x0,x1,.05,2.35,z,pick([0x5f2621,0x2c4a40,0x8d9492],rand));solid.surf=SURF.plain;front(solid,at,x0,x1,2.35,3,z,shade(b.wall,.9));front(solid,at,m-.03,m+.03,.05,2.35,z+.014,0x3a3d3f);front(solid,at,m+.1,m+.2,1,1.16,z+.02,0xd6b25a);
      }else{
        main.rooms.surf=SURF.room;front(main.rooms,at,x0,x1,.04,2.2,z,10*16+8<<16|(rand()*254|0)<<8);solid.surf=SURF.shutter;front(solid,at,x0,x1,2.2,2.95,z+.012,pick(SHUTTERS,rand));solid.surf=SURF.plain;
      }
      return;
    }
    solid.surf=SURF.shutter;front(solid,at,x0,x1,0,2.75,z,pick(SHUTTERS,rand));solid.surf=SURF.plain;
    front(solid,at,x0,x1,2.75,3,z+.012,0x6d6a62);return;
  }
  const kind=kindOf(sign);
  main.rooms.surf=SURF.room;front(main.rooms,at,x0,x1,.04,2.62,z,roomOf(kind,rand()));
  front(solid,at,x0,x1,2.62,3,z+.012,0xb4b6b0);if(!detail.solid.lite)front(detail.solid,at,x0,x1,2.62,2.7,z+.03,0x5b605f);
  goodsOut(detail.solid,at,kind,{x0,x1,z,rand,room});
}

export function roof(main,detail,at,b,{w,d,top,rand}){
  const {solid}=main,face=d/2;
  solid.quad([at(-w/2,top+.9,face),at(w/2,top+.9,face),at(w/2,top+.9,face-.18),at(-w/2,top+.9,face-.18)],0xb5afa2);solid.quad([at(w/2,top,face-.18),at(-w/2,top,face-.18),at(-w/2,top+.9,face-.18),at(w/2,top+.9,face-.18)],shade(b.wall,.8));
  if(b.shed){
    const back=-d*.06,deep=d*(.66+rand()*.16),zf=back+deep/2,zb=back-deep/2,h=2.5,hue=[0x4b8068,0x5f7fa6,0x9a4f45,0xa7ada8,0x3f6d86][Math.floor(rand()*5)],half=w*.46;
    solid.surf=SURF.sheet;box(solid,at,0,top+h/2,back,half*2,h,deep,[0xc3c6bf,0xb7bfc4,0xcdbfa6][Math.floor(rand()*3)],{top:false});
    solid.quad([at(-half-.3,top+h-.05,zf+.5),at(half+.3,top+h-.05,zf+.5),at(half+.3,top+h+.65,zb-.2),at(-half-.3,top+h+.65,zb-.2)],hue);solid.surf=SURF.plain;
    solid.quad([at(-half-.3,top+h+.62,zb-.2),at(half+.3,top+h+.62,zb-.2),at(half+.3,top+h-.09,zf+.5),at(-half-.3,top+h-.09,zf+.5)],shade(hue,.5));
    for(const s of [-1,1]){const q=[at(s*half,top+h,zf),at(s*half,top+h,zb),at(s*half,top+h+.62,zb),at(s*half,top+h,zf)];solid.quad(s>0?q:[q[1],q[0],q[3],q[2]],0xb4b8b0);}
    solid.surf=SURF.window;solid.columns=Math.max(1,Math.round(half));front(solid,at,-half+.3,half-.3,top+.95,top+2.15,zf+.02,0xb9c0c1);solid.columns=1;solid.surf=SURF.plain;
    if(b.tank&&d*.5+zb>1.6)tank(solid,at,half*.5,top,-d/2+.95);
  }else{
    const x=(b.id%2?1:-1)*(w/2-1.35);
    solid.surf=SURF.cement;box(solid,at,x,top+1.25,-d*.16,2.3,2.5,2.9,shade(b.wall,.9));solid.surf=SURF.plain;
    if(b.tank){tank(solid,at,x,top+2.62,-d*.16);if(w>7)tank(solid,at,-x,top,-d*.22);}else tank(solid,at,-x*.6,top,-d*.2);
    if(detail.solid.lite)return;
    if(w>4.6)for(let i=0;i<3;i++)blob(detail.solid,at,-x*.9+i*.6*Math.sign(x),top+1.05,face-.35,.26,.5,0x4c8a4a,5,false);
    const m=-x*.8;box(detail.solid,at,m,top+1.9,-d*.05,.04,3.8,.04,0x9ea4a6);for(const y of [3.1,3.4,3.7])box(detail.solid,at,m,top+y,-d*.05,.9-(y-3)*.5,.03,.03,0x9ea4a6);
  }
}

export function signage(main,detail,at,b,{w,face,top}){
  const {solid,signs}=main;
  if(b.mark)main.plate(at,b.mark,-w/2+.1,w/2-.1,2.85,Math.min(3.9,2.85+(w-.2)/4),face+.28);
  else if(b.sign>=0){
    if(b.sign2>=0)for(const [x0,x1,id] of [[-w/2+.15,-.08,b.sign],[.08,w/2-.15,b.sign2]]){front(signs,at,x0,x1,2.95,3.95,face+.28,0xffffff,boardUV(id));fine(detail.solid)?.board(detail.solid,at,x0,x1,2.95,3.95,face+.28,b.id+id);}
    else{front(signs,at,-w/2+.1,w/2-.1,2.95,3.9,face+.28,0xffffff,boardUV(b.sign));fine(detail.solid)?.board(detail.solid,at,-w/2+.1,w/2-.1,2.95,3.9,face+.28,b.id);}
  }

  let blade = b.blade;
  let blade2 = b.blade2;
  // Busy streets hang a sign on every shop; a lane keeps to the few that are really there.
  if((blade==null || blade<0) && b.sign>=0 && !b.lane) blade = b.sign;
  if((blade2==null || blade2<0) && b.sign2>=0) blade2 = b.sign2;
  if((blade2==null || blade2<0) && !b.lane && b.sign>=0 && w>6.2 && (b.id%4===0)) blade2 = (b.sign+17)%BLADES;

  for(const [id,x,lift,tall] of [[blade,-w/2+.4,.12,blade%3!==1],[blade2,w/2-.4,.9,blade2%4===0]]){
    if(id==null || id<0)continue;
    const h=tall?5.4:3.5,wide=tall?1.1:.78,y0=GROUND+.7+lift,y1=Math.min(top+1.1,y0+h),z0=face+.38,z1=z0+wide*Math.min(1,(y1-y0)/h+.18),uv=bladeUV(id),t=.09,gilt=id%9===0;
    if(y1-y0<1.9)continue;
    box(solid,at,x,(y0+y1)/2,(z0+z1)/2,t*2-.01,y1-y0+(gilt?.24:.08),z1-z0+(gilt?.2:.06),gilt?0xe3b23c:0xc9ccc8,{bottom:true});
    for(const y of [y0+.4,y1-.4])box(detail.solid,at,x,y,face+.18,.06,.06,.38,0x55585a,{back:false});
    signs.quad([at(x+t,y0,z1),at(x+t,y0,z0),at(x+t,y1,z0),at(x+t,y1,z1)],0xffffff,uv);signs.quad([at(x-t,y0,z0),at(x-t,y0,z1),at(x-t,y1,z1),at(x-t,y1,z0)],0xffffff,uv);
  }
  if(b.up>=0){const y=GROUND+3+(b.id%2)*3,l=Math.min(w-.8,6.4);front(signs,at,-l/2,l/2,y+2.3,y+2.3+l/8,face+.24,0xffffff,boardUV(b.up));fine(detail.solid)?.board(detail.solid,at,-l/2,l/2,y+2.3,y+2.3+l/8,face+.24,b.id+.5);}
  else if(b.sign>=0 && !b.lane && w>6.8 && (b.id%6===2)){
    const y=GROUND+3+(b.id%2)*3,l=Math.min(w-.8,5.8);
    front(signs,at,-l/2,l/2,y+2.25,y+2.25+l/8,face+.22,0xffffff,boardUV(b.sign));fine(detail.solid)?.board(detail.solid,at,-l/2,l/2,y+2.25,y+2.25+l/8,face+.22,b.id+.5);
  }
}

// A temple on the ground floor of a town house: red pillars with gilt couplets, the altar
// lit up behind them, lanterns, a tiled eave over the name and a burner out in front.
function templeFront(main,detail,at,{w,face,inner,deep}){
  const {solid,lit}=main,d=detail.solid,x1=w/2-.12,z=inner+.02,RED=0xa3271d,GILT=0xe0b040,bay=w*.26;
  front(solid,at,-x1,x1,0,3,z,0x7d1f18);front(solid,at,-x1,x1,2.55,2.95,z+.015,0x1f5a5a);front(solid,at,-x1,x1,2.68,2.8,z+.03,GILT);
  front(lit,at,-bay,bay,.1,2.5,z+.02,0xffc069);
  // The altar itself: table with its cloth, the god's niche, two candles.
  box(d,at,0,.55,z+.24,bay*1.5,.9,.4,0xb02a20,{back:false});front(d,at,-bay*.7,bay*.7,.72,.84,z+.45,GILT);box(d,at,0,1.5,z+.16,bay*.95,1,.24,GILT,{back:false});front(d,at,-bay*.34,bay*.34,1.1,1.86,z+.29,0x5b1712);blob(d,at,0,1.38,z+.32,.17,.5,0x2d2a2a,6);
  for(const s of [-1,1])box(d,at,s*bay*.6,1.2,z+.3,.07,.4,.07,0xf0d9a0,{back:false});
  for(const s of [-1,1]){
    const x=s*(x1-(x1-bay)/2),h=(x1-bay)/2-.1;front(solid,at,x-h,x+h,.45,2.4,z+.02,0x2f6a5c);front(solid,at,x-h*.72,x+h*.72,.75,2.1,z+.03,0xc8c2ae);blob(d,at,x,1.45,z+.06,h*.5,.7,0x8f9a90,6,false);
    // Pillars at the kerb side of the arcade, or against a plain wall.
    const px=s*(x1-.2),pz=deep?face+.02:face+.14;box(solid,at,px,1.5,pz,.34,3,.3,RED,{top:false});front(solid,at,px-.11,px+.11,.7,2.6,pz+.16,0x1d1b1b);front(solid,at,px-.06,px+.06,.8,2.5,pz+.17,GILT);
  }
  const n=w>7?6:4;for(let i=0;i<n;i++)blob(i%2?d:solid,at,(i/(n-1)-.5)*(w-1.5),2.45,face+.34,.21,.4,0xd8321f,6);
  const {surf}=solid;sweepRoof(solid,at,0,4,face+.3,w-1.1,1.2,.5,.4);solid.surf=surf;
  const bz=deep?inner+deep*.62:face+.75;box(d,at,0,.3,bz,.5,.6,.4,0x6f746e);blob(d,at,0,.86,bz,.34,.6,0x9a7430,8);for(const s of [-.08,0,.08])box(d,at,s,1.25,bz,.02,.34,.02,0xc4442f,{back:false});
}
// A public office in a row house: stone front, glass doors and a notice board; a red lamp for
// the police, red roller doors for the fire brigade.
function officeFront(main,detail,at,{w,inner},name){
  const {solid,lit}=main,d=detail.solid,x1=w/2-.12,z=inner+.02,police=/派出所|分局/.test(name),fire=!police&&/消防|分隊|救護/.test(name);
  front(solid,at,-x1,x1,0,3,z,police?0xd5dade:0xcac6bb);front(solid,at,-x1,x1,2.62,2.9,z+.015,fire?0xb3261e:police?0x24527f:0x4b6b62);
  if(fire){
    const n=Math.max(1,Math.round(w/4)),step=(x1*2-.4)/n;for(let i=0;i<n;i++){const x=-x1+.2+step*(i+.5);solid.surf=SURF.shutter;front(solid,at,x-step/2+.15,x+step/2-.15,0,2.55,z+.02,0xb3261e);solid.surf=SURF.plain;}return;
  }
  const m=Math.min(1.5,w*.28);front(lit,at,-m,m,.08,2.3,z+.02,0xe9f2ee);for(const x of [-m,0,m])front(solid,at,x-.05,x+.05,.05,2.4,z+.035,0x8b9396);front(solid,at,-m,m,2.3,2.4,z+.035,0x8b9396);
  for(const s of [-1,1]){const x=s*(x1+m)/2,h=(x1-m)/2-.15;if(h<.2)continue;if(s<0){front(solid,at,x-h,x+h,.9,2.2,z+.02,0x5f7480);front(solid,at,x-.03,x+.03,.9,2.2,z+.03,0x8b9396);}else{front(d,at,x-h,x+h,.95,2,z+.02,0x3f5f52);for(let i=0;i<3;i++)front(d,at,x-h*.75+i*h*.52,x-h*.75+i*h*.52+h*.42,1.2,1.75,z+.03,[0xf1ead6,0xe5d58a,0xdfe6ea][i]);}}
  if(police){box(d,at,x1-.35,2.35,z+.22,.06,.06,.4,0x55585a,{back:false});blob(lit,at,x1-.35,2.12,z+.42,.17,.34,0xff4a36,8);}
}
// The other street front of a corner house: windows on every storey, cages and sills, shutters and
// now and then the shop's board on the ground floor.
function flank(main,detail,at,b,{e,w,d,deep,floors,top,rim,rand,iron,frameHex}){
  const {solid}=main,q=e>0?(x,y,z)=>at(z,y,-x):(x,y,z)=>at(-z,y,x),z=w/2,n=Math.max(1,Math.round(d/3.2)),span=d/n;
  solid.surf=b.surf;front(solid,q,-d/2,d/2,GROUND,rim,z,b.wall);solid.surf=SURF.plain;
  for(let f=0;f<floors;f++){
    const y=GROUND+f*3;if(f)front(solid,q,-d/2,d/2,y-.09,y+.06,z+.012,shade(b.wall,.78));
    for(let c=0;c<n;c++){
      const roll=rand(),x=-d/2+span*(c+.5),half=Math.min(span/2-.3,.7+roll*.55),caged=b.grille&&roll>.45;
      solid.surf=caged?SURF.caged:SURF.window;solid.columns=half>1.05?2:1;front(solid,q,x-half,x+half,y+.9,y+2.3,z+.03,caged?iron:frameHex);solid.columns=1;solid.surf=SURF.plain;fine(detail.solid)?.window(detail.solid,q,x-half,x+half,y+.9,y+2.3,z,frameHex);
      if(roll>.3){solid.surf=SURF.sheet;solid.quad([q(x-half-.12,y+2.4,z+.5),q(x+half+.12,y+2.4,z+.5),q(x+half+.12,y+2.62,z),q(x-half-.12,y+2.62,z)],HOODS[Math.floor(roll*50)%HOODS.length]);solid.surf=SURF.plain;}
      if(roll<.5)unit(detail.solid,q,x+half*.5,y+.42,z+.2);
    }
  }
  // Ground floor, behind the arcade of the front.
  const x0=e>0?-(d/2-deep)+.25:-d/2+.25,x1=e>0?d/2-.25:d/2-deep-.25,m=Math.max(1,Math.round((x1-x0)/3.4)),step=(x1-x0)/m;
  for(let i=0;i<m;i++){const a=x0+step*i+.12,c=a+step-.24;if(rand()<.62){solid.surf=SURF.shutter;front(solid,q,a,c,0,2.7,z+.02,pick(SHUTTERS,rand));}else{solid.surf=SURF.glass;front(solid,q,a,c,.5,2.5,z+.02,0x55666a);}solid.surf=SURF.plain;front(solid,q,a,c,2.72,2.86,z+.03,0x6d6a62);}
  if(b.sign>=0&&!b.lane){const l=Math.min(x1-x0,6.6),x=(x0+x1)/2;front(main.signs,q,x-l/2,x+l/2,2.95,2.95+l/7,z+.1,0xffffff,boardUV(b.sign));}
}
function house(main,detail,b,index,{deep}){
  const {solid,lit}=main,at=frame(b),rand=random(index*89+b.floors*7+3),w=b.w-.05,d=b.d,face=d/2,floors=b.floors-1,top=GROUND+floors*3,temple=b.mark?.kind==='temple'||!b.mark&&b.sign>=0&&!b.shutter&&kindOf(b.sign)==='altar'&&w>3.4,office=b.mark?.kind==='public',rim=top+.9,inner=face-deep,back=shade(b.wall,.86);
  const iron=pick([0x8d9492,0x8d9492,0xc9cbc4,0x2f5a48,0x4a4f50],rand),frameHex=pick([0xb4b9b7,0xb4b9b7,0x8a7a62,0x5f6a6c],rand);
  if(floors){
    solid.surf=b.surf;front(solid,at,-w/2,w/2,GROUND,rim,face,b.wall);solid.surf=SURF.side;
    if(!(b.flank&1))solid.quad([at(w/2,GROUND,face),at(w/2,GROUND,-face),at(w/2,rim,-face),at(w/2,rim,face)],back);if(!(b.flank&2))solid.quad([at(-w/2,GROUND,-face),at(-w/2,GROUND,face),at(-w/2,rim,face),at(-w/2,rim,-face)],back);
    solid.quad([at(w/2,GROUND,-face),at(-w/2,GROUND,-face),at(-w/2,rim,-face),at(w/2,rim,-face)],back);
  }
  solid.surf=SURF.cement;solid.quad([at(-w/2,top,face),at(w/2,top,face),at(w/2,top,-face),at(-w/2,top,-face)],0x9c978b);box(solid,at,0,GROUND/2,-deep/2,w,GROUND,d-deep,back,{top:false});solid.surf=SURF.plain;
  if(deep){
    const piers=w>8&&!temple?3:2;solid.surf=b.surf;for(let i=0;i<piers;i++)box(solid,at,-w/2+.24+(w-.48)*i/(piers-1),GROUND/2,face-.26,.48,GROUND,.52,b.wall,{top:false,back:false});
    front(solid,at,-w/2,w/2,2.9,GROUND,face+.004,b.wall);
    solid.surf=SURF.pave;solid.quad([at(-w/2,.05,face),at(w/2,.05,face),at(w/2,.05,inner),at(-w/2,.05,inner)],pick([0xb9a08e,0xb58a86,0x9fa39a,0xc3b49c],rand));solid.surf=SURF.plain;
    solid.quad([at(-w/2,GROUND-.02,inner),at(w/2,GROUND-.02,inner),at(w/2,GROUND-.02,face),at(-w/2,GROUND-.02,face)],0x8f8a80);
    box(detail.lit,at,0,GROUND-.12,face-deep*.55,Math.min(1.3,w*.3),.06,.1,0xf2f6ea,{bottom:true,top:false});
  }
  if(temple)templeFront(main,detail,at,{w,face,inner,deep});else if(office)officeFront(main,detail,at,{w,inner},b.mark.name);
  const gate=!temple&&!office&&(!b.sign||b.sign<0||w>7.4),shops=Math.max(1,Math.round((w-(gate?1.2:0))/4.4)),left=-w/2+(deep?.12:.22),right=w/2-(deep?.12:.22)-(gate?1.15:0),step=(right-left)/shops;
  if(!temple&&!office)for(let i=0;i<shops;i++)shopFront(main,detail,at,b,{x0:left+step*i+.1,x1:left+step*(i+1)-.1,z:inner+.02,rand,room:deep,sign:i&&b.sign2>=0?b.sign2:b.sign,open:b.sign>=0&&!(b.shutter&&i%2===0)&&(rand()<.88||b.busy==='supper')});
  if(gate){
    const x=w/2-(deep?.12:.22)-.55;front(solid,at,x-.46,x+.46,0,2.15,inner+.02,pick(DOORS,rand));front(solid,at,x-.52,x+.52,2.15,2.7,inner+.025,0x55605f);
    for(let i=0;i<3;i++)front(detail.solid,at,x-.42+i*.29,x-.18+i*.29,2.25,2.55,inner+.035,0xb4b9b7);
  }
  if(!deep&&!temple&&!office){
    const hood=pick(HOODS,rand);solid.surf=SURF.sheet;solid.quad([at(-w/2+.08,2.62,face+.85),at(w/2-.08,2.62,face+.85),at(w/2-.08,2.95,face),at(-w/2+.08,2.95,face)],hood);solid.quad([at(-w/2+.08,2.93,face),at(w/2-.08,2.93,face),at(w/2-.08,2.6,face+.85),at(-w/2+.08,2.6,face+.85)],shade(hood,.55));solid.surf=SURF.plain;
    for(let i=0;i<(detail.solid.lite?1:4);i++)if(rand()<.7){const x=-w/2+.5+rand()*(w-1);box(detail.solid,at,x,.16,face+.24,.3,.32,.3,pick([0xa85a3a,0x5f6a6c,0xb7b2a2],rand),{back:false});blob(detail.solid,at,x,.6,face+.24,.27,.55,0x4c8a4a,5,false);}
  }
  const n=Math.max(1,Math.round(w/3.1)),span=w/n,tower=b.floors>6,kinds=[];
  for(let c=0;c<n;c++)kinds.push(rand()<(b.balcony?.78:.42)?'balcony':b.grille&&rand()<.85?'cage':'plain');
  if(n>2&&!tower)kinds[Math.floor(n/2)]='stair';
  const drawn=tower?3:floors;
  for(let f=0;f<drawn;f++){
    const y=GROUND+f*3;if(f)front(solid,at,-w/2,w/2,y-.09,y+.06,face+.012,shade(b.wall,.78));
    for(let c=0;c<n;c++)bay(main,detail,at,b,{cx:-w/2+span*(c+.5),w:span,y,face,kind:!f&&(temple||office)?'plain':!f&&b.sign>=0&&kinds[c]==='balcony'?'plain':kinds[c],low:!f&&(b.sign>=0||temple||office),rand,iron,frameHex,floor:f,last:f===floors-1});
  }
  if(tower)for(let f=3;f<floors;f++){
    const y=GROUND+f*3;solid.surf=f%3===1?SURF.caged:SURF.window;solid.columns=n*2;front(solid,at,-w/2+.35,w/2-.35,y+.9,y+2.3,face+.02,f%3===1?iron:frameHex);solid.columns=1;solid.surf=SURF.plain;
    if(f%2)for(let c=0;c<n;c++)box(solid,at,-w/2+span*(c+.5),y+.5,face+.3,span-.5,.95,.6,shade(b.wall,1.05),{bottom:true,back:false});
  }
  if(floors){const x=(index%2?-1:1)*(w/2-.1);box(detail.solid,at,x,top/2,face+.06,.09,top,.09,0x9aa09c,{back:false,top:false});front(detail.solid,at,-w/2,w/2,GROUND-.02,GROUND+.05,face+.05,0x33383b);}
  if(b.flank)for(const e of [1,-1])if(b.flank&(e>0?1:2))flank(main,detail,at,b,{e,w,d,deep,floors,top,rim,rand,iron,frameHex});
  fine(detail.solid)?.house(detail.solid,at,b,{w,d,face,inner,deep,floors,top,rim,index});
  roof(main,detail,at,b,{w,d,top,rand});signage(main,detail,at,b,{w,face,top});
  return {at,w,d,face,inner,rand};
}

// What people leave in the arcade in front of their door: pots, cartons, gas bottles, a chair to
// sit on, a laundry rack. Against the piers, so one still gets by; its own dice, so no house changes.
function clutter(d,at,b,index,{w,face,deep}){
  if(!deep||b.busy||b.mark||w<4)return;let v=index*7919+13;const roll=()=>{v=Math.imul(v^v>>>15,0x2c1b3c6d)+0x9e3779b9|0;return ((v^v>>>13)>>>0)/4294967296;};
  {
    const e=index%2?1:-1;if(roll()>(d.lite?.25:.36))return;const x=e*(w/2-.62),z=face-.34-deep*.28,k=Math.floor(roll()*6);
    if(k===0)for(let i=0;i<(d.lite?2:4);i++){const px=x-e*(i%2)*.38,pz=z+.2-Math.floor(i/2)*.4;box(d,at,px,.19,pz,.28,.3,.28,[0xa85a3a,0xe8e2d5,0x3f6fb0][i%3],{back:false});blob(d,at,px,.58+roll()*.1,pz,.22,.5,[0x4c8a4a,0x6a9a48][i%2],5,false);}
    else if(k===1){let y=.05;for(let i=0;i<(d.lite?2:4);i++){const h=.28+roll()*.14;box(d,at,x-e*roll()*.1,y+h/2,z,.5-i*.03,h,.42,[0xb98a5a,0xc79a68,0xa87a4c][i%3]);y+=h;}box(d,at,x-e*.55,.22,z+.1,.46,.34,.4,0xb08050);}
    else if(k===2)for(let i=0;i<2;i++){blob(d,at,x-e*i*.38,.5,z,.17,.82,[0x8f9a9e,0x5f8a9a][i],7,false);box(d,at,x-e*i*.38,1.04,z,.12,.12,.12,0x55585a);}
    else if(k===3)for(let i=0;i<2;i++){const px=x-e*i*.62,hex=[0xb8322a,0x3f6fb0,0xe8e2d5][Math.floor(roll()*3)];box(d,at,px,.42,z,.42,.05,.42,hex,{bottom:true});box(d,at,px,.68,z-.2,.42,.46,.04,hex);for(const s of [-1,1])box(d,at,px+s*.18,.21,z,.04,.4,.36,hex,{top:false,back:false});}
    else if(k===4&&!d.lite){const y=1.42;for(const s of [-.5,.5])box(d,at,x-e*.35+s,.72,z,.03,1.42,.36,0xb9c0c2);box(d,at,x-e*.35,y,z,1.05,.03,.03,0xb9c0c2);for(let i=0;i<4;i++)box(d,at,x-e*.35-.38+i*.25,y-.3,z,.2,.52+roll()*.16,.03,CLOTHES[Math.floor(roll()*CLOTHES.length)]);}
    else{box(d,at,x-e*.1,.34,z,.66,.62,.4,0x8a6a4a);box(d,at,x-e*.1,.78,z-.02,.4,.24,.3,[0xe8e2d5,0x3a6a4a][Math.floor(roll()*2)]);box(d,at,x-e*.55,.3,z+.05,.3,.5,.3,0x2f62b0,{top:false});}
  }
}
const AWNINGS=[0x3f7d68,0x4c6f9e,0xa8473c,0xb7bbb4];
export function arcadeHouse(main,detail,b,index){
  const deep=arcadeDepth(b),{at,w,face}=house(main,detail,b,index,{deep});
  if(b.awning>=0){const s=main.solid,z=face+.8,hex=AWNINGS[b.awning];s.quad([at(-w/2,2.5,z),at(w/2,2.5,z),at(w/2,2.88,face),at(-w/2,2.88,face)],hex);s.quad([at(-w/2,2.88,face),at(w/2,2.88,face),at(w/2,2.5,z),at(-w/2,2.5,z)],0x5f584f);front(s,at,-w/2,w/2,2.34,2.5,z,hex);}
  for(let i=0;i<b.curb;i++)scooter(detail.solid,at,-b.w/2+1.05+i*1.9,face+.45,SCOOTERS[(index+i*5)%6],true);
  for(let i=0,x=-w/2+.95;i<b.scooters&&!b.busy&&x<w/2-.6;i++,x+=.85)scooter(detail.solid,at,x,face-deep*.5,SCOOTERS[(index+i)%6],false);
  if(!b.scooters)clutter(detail.solid,at,b,index,{w,face,deep});
}
export function avenueHouse(main,detail,b,index){
  const deep=arcadeDepth(b),{at,w,face,rand}=house(main,detail,b,index,{deep}),z=face+1.35,buffer=detail.solid;clutter(buffer,at,b,index,{w,face,deep});
  // The kerb strip: angled scooter bays, a street tree, or nothing.
  if(b.strip==='scooters'){for(let i=0,x=-w/2+.6;x<w/2-.3;i++,x+=.8)if(rand()>=.12)scooter(buffer,at,x,z+.1,SCOOTERS[(index*3+i*5)%6],false);return;}
  // No railing along the kerb: none of the street photographs shows one.
  if(b.strip==='none')return;
  if(b.strip==='tree'){
    tree(main.solid,at,0,z+.25,.82,{lite:detail.solid.lite,kind:'camphor'});box(buffer,at,0,.18,z,1.1,.36,1.1,0x9a958a);
  }else if(rand()<.35&&!b.busy){box(buffer,at,-w/4,.6,z,.8,1.2,.5,0x7f9a86);box(buffer,at,w/4,.35,z+.3,.2,.7,.2,0xc4342b);blob(buffer,at,w/4,.78,z+.3,.15,.2,0xc4342b,6);}
}
export function laneHouse(main,detail,b,index){house(main,detail,{...b,blade2:-1},index,{deep:0});}

// Taller flats in the middle of a block, seen over the roofs.
export function flats(main,b){
  const {solid}=main,at=frame(b),h=GROUND+(b.floors-1)*3,x=b.w*.2;
  // The walls themselves belong to the far view, which always stands behind.
  solid.surf=SURF.cement;solid.quad([at(-b.w/2,h,b.d/2),at(b.w/2,h,b.d/2),at(b.w/2,h,-b.d/2),at(-b.w/2,h,-b.d/2)],0x9c978b);
  box(solid,at,x,h+1.4,0,3.6,2.8,3.4,shade(b.wall,.9));solid.surf=SURF.plain;tank(solid,at,x,h+2.8,0);tank(solid,at,-b.w*.25,h,-b.d*.2);
  for(const s of [-1,1]){box(solid,at,0,h+.45,s*(b.d/2-.1),b.w,.9,.2,shade(b.wall,.92));box(solid,at,s*(b.w/2-.1),h+.45,0,.2,.9,b.d,shade(b.wall,.92));}
}

// Apartment and office towers, markets and works halls: the shaded walls belong to the far
// view, close by they get shop fronts, ribs, balconies and what stands on the roof.
export function tower(main,detail,b,index){
  const {solid,signs}=main,at=frame(b),rand=random(index*61+5),w=b.w,d=b.d,h=GROUND+(b.floors-1)*3,face=d/2;
  flats(main,b);
  if(b.use==='works'){solid.surf=SURF.shutter;for(let i=0,n=Math.max(1,Math.round(w/9));i<n;i++){const x=-w/2+w*(i+.5)/n;front(solid,at,x-2,x+2,0,Math.min(4,h-.3),face+.03,pick(SHUTTERS,rand));}solid.surf=SURF.plain;}
  else{
    const n=Math.max(1,Math.round(w/4.8)),step=w/n;
    for(let i=0;i<n;i++){
      const x0=-w/2+step*i+.2,x1=x0+step-.4,mine=b.side.findIndex(q=>q.u>=x0-.2&&q.u<x1+.2);
      shopFront(main,detail,at,b,{x0,x1,z:face+.05,rand,sign:b.signs[Math.max(0,mine)]??b.sign,open:mine>=0||rand()<.35});
      if(mine>=0)front(signs,at,x0+.05,x1-.05,3,3+Math.min(.9,(x1-x0)/6),face+.42,0xffffff,boardUV(b.signs[mine]));
      box(solid,at,-w/2+step*i,1.7,face+.16,.36,3.4,.36,shade(b.wall,.9),{back:false,top:false});
    }
    box(solid,at,0,2.88,face+.35,w,.14,.75,shade(b.wall,.8),{bottom:true});
  }
  if(b.mark)main.plate(at,b.mark,-Math.min(w*.42,5),Math.min(w*.42,5),GROUND+.5,GROUND+.5+Math.min(w*.21,2.5),face+.3);
  if(b.floors<6)return;
  const ribs=Math.max(2,Math.round(w/6.5)),gap=w/ribs;
  for(const e of [1,-1]){
    const q=e>0?at:(x,y,z)=>at(-x,y,-z);if(e<0&&detail.solid.lite)break;
    for(let i=0;i<=ribs;i++)box(solid,q,Math.max(-w/2+.3,Math.min(w/2-.3,-w/2+gap*i)),(h+GROUND)/2+.3,face+.12,.6,h-GROUND+.6,.5,shade(b.wall,i%2?1.1:.82),{back:false});
    for(let f=1;f<b.floors;f+=detail.solid.lite?2:1){const y=GROUND+(f-1)*3;for(let i=0;i<ribs;i++)if((i+index)%2===0)box(detail.solid,q,-w/2+gap*(i+.5),y+.5,face+.5,gap-1.1,1,1,shade(b.wall,1.12),{bottom:true,back:false});}
  }
}
