// Landmarks of the open city that people steer by: 湧蓮寺, the neighbourhood temples
// and the entrances of the 蘆洲 line. The temple follows its published plan (gate,
// forecourt, halls on one axis, drum and bell towers, several storeys under
// double-eaved roofs); proportions, heights and ornament are our own estimate.
import {SURF,blob,box,flat,frame,front} from '../sanchong/meshKit.js';
import {boardUV} from '../sanchong/StreetScene.js';
import {sweepRoof} from '../luzhou/scenery.js';

const RED=0xb3261d,DEEP=0x7a1f18,GOLD=0xe0ab35,STONE=0x9ba19b,JADE=0x2f8f86,INK=0x24546b,TILE=0xd9702c;
// Stone column with a dragon wound round it.
function dragonColumn(solid,detail,at,x,z,h,y=0){
  for(let i=0;i<8;i++){const a=i*Math.PI/4,b=a+Math.PI/4,p=(t,v)=>at(x+Math.cos(t)*.31,v,z-Math.sin(t)*.31);solid.quad([p(a,y),p(b,y),p(b,y+h),p(a,y+h)],STONE);}box(solid,at,x,y+.2,z,.95,.4,.95,0x7d837d);box(solid,at,x,y+h-.12,z,.85,.24,.85,INK);
  for(let i=0;i<9;i++){const a=i*1.15,t=.5+i*(h-1)/9;box(detail.solid,at,x+Math.cos(a)*.36,y+t+.1,z+Math.sin(a)*.36,.3,.34,.3,i===8?GOLD:0x7f8b80,{back:false});}
}
// Ridge with two dragons arching toward the pearl; k is their size.
function ridge(solid,at,x,y,z,half,k=1){
  box(solid,at,x,y+.14*k,z,half*2+.3,.34*k,.34*k,JADE);blob(solid,at,x,y+.85*k,z,.24*k,.6*k,0xf2c14a,6);
  for(const s of [-1,1])for(let i=0;i<7;i++){const t=i/6,u=x+s*half*(.98-t*.62),v=y+(.42+Math.sin(t*Math.PI*1.5)*.3+t*.28)*k,l=half*.1+.1*k;box(solid,at,u,v,z,l,(.26-t*.04)*k,.2*k,i%2?0x3f9a6a:0x5fae62,{bottom:true});if(i%2)box(solid,at,u,v+.2*k,z,l*.5,.16*k,.08*k,GOLD,{back:false});}
}
// Painted beam under an eave: blue-green bands, gilt studs.
function beam(solid,at,x0,x1,y,z){front(solid,at,x0,x1,y,y+.75,z,INK);front(solid,at,x0,x1,y+.28,y+.46,z+.015,GOLD);const n=Math.round((x1-x0)/1.5);for(let i=0;i<n;i++){const x=x0+(x1-x0)*(i+.5)/n;front(solid,at,x-.32,x+.32,y+.12,y+.62,z+.03,i%2?0xc8432f:JADE);}}
function rail(solid,at,x0,x1,y,z,hex=0xd9d5c7){box(solid,at,(x0+x1)/2,y+.92,z,x1-x0,.13,.2,hex);const n=Math.max(2,Math.round((x1-x0)/1.1));for(let i=0;i<=n;i++)box(solid,at,x0+(x1-x0)*i/n,y+.45,z,.16,.9,.16,hex,{top:false,back:false});front(solid,at,x0,x1,y+.12,y+.62,z,JADE);}
const lanterns=(cell,at,x0,x1,y,z,n)=>{for(let i=0;i<n;i++)blob(cell.solid,at,x0+(x1-x0)*i/(n-1),y,z,.27,.5,0xd8321f,6);};
function lion(solid,at,x,z){box(solid,at,x,.45,z,.95,.9,1.1,0x8a908a);blob(solid,at,x,1.35,z-.1,.45,1,0xa9afa9,6);blob(solid,at,x,1.95,z+.2,.34,.6,0xb4bab4,6);}

export function yonglian(cell,lot){
  const {solid,signs,lit}=cell,at=frame(lot),w=lot.w,d=lot.d,detail=cell;
  solid.surf=SURF.pave;solid.quad([at(-w/2,.06,d/2),at(w/2,.06,d/2),at(w/2,.06,-d/2),at(-w/2,.06,-d/2)],0xb1a89b);solid.surf=SURF.plain;
  // 山門: five bays, the middle one highest, over the street edge of the forecourt.
  const gz=d/2-2.1;
  for(const x of [-10.4,-6.2,-2.6,2.6,6.2,10.4])Math.abs(x)<7?dragonColumn(solid,detail,at,x,gz,Math.abs(x)<3?6.4:5.2):box(solid,at,x,2.6,gz,.75,5.2,.75,STONE,{top:false});
  beam(solid,at,-2.9,2.9,5.6,gz+.42);for(const s of [-1,1])beam(solid,at,s<0?-10.7:2.9,s<0?-2.9:10.7,4.4,gz+.42);
  for(const s of [-1,1])sweepRoof(solid,at,s*6.9,5.2,gz,7.2,2.6,1.5,.9);
  sweepRoof(solid,at,0,6.5,gz,5.4,2.8,1,1);const crown=sweepRoof(solid,at,0,7.7,gz,4.4,2.4,1.5,.9);ridge(solid,at,0,crown.top,gz,crown.iw,.6);
  front(signs,at,-2.1,2.1,4.35,5.4,gz+.5,0xffffff,boardUV(lot.sign));lanterns(cell,at,-9.5,9.5,3.9,gz+.6,8);
  for(const s of [-1,1]){lion(solid,at,s*4.2,gz+1.1);solid.surf=SURF.brick;box(solid,at,s*(w/2-2.6),1.1,gz,4.4,2.2,.4,STONE);solid.surf=SURF.plain;box(solid,at,s*(w/2-2.6),2.3,gz,4.6,.25,.8,TILE);}
  // Forecourt: the big burner and its canopy.
  for(const [x,z] of [[-.75,8.2],[.75,8.2],[-.75,9.4],[.75,9.4]])box(solid,at,x,1.9,z,.12,3.8,.12,GOLD,{top:false});
  sweepRoof(solid,at,0,3.7,8.8,1.6,1.3,.8,.5);blob(solid,at,0,.95,8.8,.85,1.5,0x8b6a2e,8);box(solid,at,0,.25,8.8,1.3,.5,1.1,0x6f746e);
  // Main building: a concrete hall in storeys, each with its painted gallery.
  const cz=-4.6,zf=cz+7.4;
  for(let i=0;i<4;i++)box(solid,at,0,.14+i*.14,zf+2.9-i*.5,11,.28+i*.28,.7,0xb7b3a8);
  box(solid,at,0,.4,cz,24,.8,15.4,0xa3a49b);
  const levels=[[23,14.4,.8,5.4],[21,13,6.2,4],[18.4,11.4,10.2,4]];
  for(const [i,[tw,td,y,h]] of levels.entries()){
    const f=cz+td/2;box(solid,at,0,y+h/2,cz-1,tw-2.2,h,td-3.4,i?0xc2b9a4:0xaba698);
    const inner=cz-1+(td-3.4)/2+.02,n=i?5:7,step=(tw-3)/n;
    for(let k=0;k<n;k++){
      const x=-(tw-3)/2+step*(k+.5);front(solid,at,x-step*.4,x+step*.4,y+.25,y+h-1.1,inner,k%2?DEEP:0x8f2a20);
      if(k===n>>1||i)front(lit,at,x-step*.3,x+step*.3,y+.4,y+h-1.4,inner+.02,0xffb45e);
      for(const g of [-.2,0,.2])front(solid,at,x+step*g-.04,x+step*g+.04,y+.3,y+h-1.2,inner+.035,GOLD);
    }
    for(let k=0;k<=n;k++){const x=-(tw-1.4)/2+(tw-1.4)*k/n;if(!i&&k>1&&k<n-1)dragonColumn(solid,detail,at,x,f-.7,h-.8,y);else box(solid,at,x,y+h/2,f-.7,.5,h,.5,i?RED:STONE,{top:false});}
    beam(solid,at,-(tw-1.2)/2,(tw-1.2)/2,y+h-.95,f-.4);box(solid,at,0,y+h-.1,cz,tw,.2,td,0xb7ae9a,{bottom:true});
    if(i)rail(solid,at,-(tw-.8)/2,(tw-.8)/2,y,f-.3);lanterns(cell,at,-(tw-4)/2,(tw-4)/2,y+h-1.35,f-.1,i?6:8);
    // A skirt of glazed tile runs round every storey.
    if(i<2){solid.surf=SURF.sheet;const e=1.5;solid.quad([at(-tw/2-e,y+h-.25,f+e),at(tw/2+e,y+h-.25,f+e),at(tw/2-.6,y+h+.75,f-.5),at(-tw/2+.6,y+h+.75,f-.5)],TILE);for(const s of [-1,1]){const q=[at(s*(tw/2+e),y+h-.25,f+e),at(s*(tw/2+e),y+h-.25,cz-td/2-e),at(s*(tw/2-.6),y+h+.75,cz-td/2+.5),at(s*(tw/2-.6),y+h+.75,f-.5)];solid.quad(s>0?q:[q[1],q[0],q[3],q[2]],TILE);}solid.surf=SURF.plain;front(solid,at,-tw/2-e,tw/2+e,y+h-.5,y+h-.25,f+e,JADE);solid.quad([at(-tw/2-e,y+h-.5,f-.4),at(tw/2+e,y+h-.5,f-.4),at(tw/2+e,y+h-.5,f+e),at(-tw/2-e,y+h-.5,f+e)],DEEP);}
  }
  front(signs,at,-3,3,4,5.1,cz+6.95,0xffffff,boardUV(lot.sign));
  // Double-eaved roof over the top hall, the rear hall's roof behind it.
  sweepRoof(solid,at,0,14.2,cz,18.4,11.4,1.7,1.7);box(solid,at,0,16.1,cz,11.5,1.7,6.4,0x8f2a20);beam(solid,at,-5.6,5.6,15.9,cz+3.24);
  const top=sweepRoof(solid,at,0,16.9,cz,11.6,6.8,2.6,1.5);ridge(solid,at,0,top.top,cz,top.iw,1.3);
  box(solid,at,0,8,-d/2+2.6,17,16,4.6,0xb9ae98);const rear=sweepRoof(solid,at,0,15.6,-d/2+2.6,15,4.6,2,1);ridge(solid,at,0,rear.top,-d/2+2.6,rear.iw);
  // Drum tower and bell tower on the front corners of the hall.
  for(const s of [-1,1]){
    const x=s*13.3,z=zf-1.4;box(solid,at,x,5.4,z,3.6,10.8,3.6,0xb9b0a0);solid.surf=SURF.brick;box(solid,at,x,1.2,z,3.9,2.4,3.9,STONE);solid.surf=SURF.plain;
    front(solid,at,x-.8,x+.8,3.4,5.6,z+1.83,DEEP);for(const a of [-.4,0,.4])front(solid,at,x+a-.05,x+a+.05,3.4,5.6,z+1.85,GOLD);
    beam(solid,at,x-1.8,x+1.8,6.3,z+1.84);sweepRoof(solid,at,x,7.2,z,3.6,3.6,1,1.1);
    for(const a of [-1.5,1.5])for(const b of [-1.5,1.5])box(solid,at,x+a,10.4,z+b,.32,4.6,.32,RED,{top:false});rail(solid,at,x-1.6,x+1.6,8.3,z+1.6);
    blob(solid,at,x,10.4,z,.9,1.6,s<0?0xa8452e:0x7c6a38,8);const t=sweepRoof(solid,at,x,12.6,z,3.4,3.4,2,1);blob(solid,at,x,t.top+.5,z,.3,1.1,GOLD,6);
  }
}

// A neighbourhood temple: three bays, raised middle roof, dragon columns, burner.
export function shrine(cell,lot,sign){
  const {solid,signs,lit}=cell,at=frame(lot),w=lot.w,d=lot.d,zf=d/2-1.5,b=w*.19,k=w/12;
  solid.surf=SURF.pave;flat(solid,lot.x,lot.z,lot.yaw,w,d,.05,0xb1a89b);solid.surf=SURF.plain;box(solid,at,0,.2,-.6,w-.6,.4,d-1.6,0xa3a49b);
  box(solid,at,0,2.2,-d*.18,w-1.6,3.6,d*.5,0xb0a58f);const f=-d*.18+d*.25+.02;
  for(const x of [-w*.3,0,w*.3]){front(solid,at,x-.95*k,x+.95*k,.4,2.9,f,x?0x8f2a20:DEEP);front(lit,at,x-.6*k,x+.6*k,.7,2.4,f+.02,0xffb45e);for(const g of [-.3,.3])front(solid,at,x+g-.04,x+g+.04,.5,2.8,f+.035,GOLD);}
  for(const x of [-b,b])dragonColumn(solid,cell,at,x,zf,3.5,.35);for(const s of [-1,1])box(solid,at,s*(w/2-.8),2.1,zf,.5,3.6,.5,STONE,{top:false});
  beam(solid,at,-w/2+.6,w/2-.6,3.15,zf+.3);front(signs,at,-1.6*k,1.6*k,3.2,3.95,zf+.38,0xffffff,boardUV(sign));lanterns(cell,at,-w/2+1.4,w/2-1.4,2.75,zf+.4,6);
  for(const s of [-1,1])sweepRoof(solid,at,s*w*.31,3.9,-.2,w*.34,d*.62,1.5,.7);const mid=sweepRoof(solid,at,0,4.7,-.2,w*.42,d*.62,2.1,.9);ridge(solid,at,0,mid.top,-.2,mid.iw+.5,.7);
  if(d>8){blob(solid,at,0,.9,d/2-.5,.45,1,0x8b6a2e,8);box(solid,at,0,.25,d/2-.5,.6,.5,.6,0x6f746e);}
}

// Underground station entrance: granite kerb, steel-and-glass canopy, stairs that sink
// into the dark, an escalator, a lift tower and the name over the way in.
export function station(cell,lot,board){
  const {solid,lit}=cell,at=frame(lot),w=lot.w,d=lot.d,STEEL=0xaab2b5,x1=w/2-2.1,x0=-w/2+.35,cx=(x0+x1)/2,zf=d/2-1.1,zb=-d/2+.4;
  solid.surf=SURF.pave;flat(solid,lot.x,lot.z,lot.yaw,w,d,.05,0xc9c6bd);solid.surf=SURF.plain;
  front(solid,at,x0,x1,0,3.1,zb+.02,0x3a4145);
  const steps=9;for(let i=0;i<steps;i++){const z=zf-.3-(zf-zb-.4)*i/steps,k=1-i/steps*.86,g=v=>Math.round(v*k),hex=g(200)<<16|g(198)<<8|g(190);solid.quad([at(x0+.2,.07,z),at(cx+.5,.07,z),at(cx+.5,.07,z-(zf-zb-.4)/steps*.72),at(x0+.2,.07,z-(zf-zb-.4)/steps*.72)],hex);solid.quad([at(x0+.2,.065,z-(zf-zb-.4)/steps*.72),at(cx+.5,.065,z-(zf-zb-.4)/steps*.72),at(cx+.5,.065,z-(zf-zb-.4)/steps),at(x0+.2,.065,z-(zf-zb-.4)/steps)],0x23282b);}
  // Escalator: dark treads between two rubber handrails.
  solid.quad([at(cx+.6,.07,zf-.2),at(x1-.2,.07,zf-.2),at(x1-.2,.07,zb+.2),at(cx+.6,.07,zb+.2)],0x2b3033);for(const x of [cx+.62,x1-.25])box(solid,at,x,.55,(zf+zb)/2,.1,.9,zf-zb-.5,0x1f2325);box(solid,at,cx+.55,.55,zf-.05,.08,.9,.08,0xd9882c);
  for(const x of [x0,x1]){box(solid,at,x,.5,(zf+zb)/2,.32,1,zf-zb,0x8b8f8f);solid.surf=SURF.glass;box(solid,at,x,1.95,(zf+zb)/2,.08,1.9,zf-zb-.1,0x7fa9b8);solid.surf=SURF.plain;for(const z of [zf-.08,(zf+zb)/2,zb+.08])box(solid,at,x,1.65,z,.14,3.45,.14,STEEL,{top:false});}
  // Gently arched glass roof on ribs.
  const arc=[[-.12,3.2],[.22,3.62],[.5,3.78],[.78,3.62],[1.12,3.2]].map(([t,y])=>[x0+(x1-x0)*t,y]);
  for(let i=0;i<4;i++){const [a,y0]=arc[i],[b,y1]=arc[i+1];solid.surf=SURF.glass;solid.quad([at(a,y0,zf+.7),at(b,y1,zf+.7),at(b,y1,zb-.1),at(a,y0,zb-.1)],0x86aebb);solid.surf=SURF.plain;solid.quad([at(b,y1-.05,zf+.7),at(a,y0-.05,zf+.7),at(a,y0-.05,zb-.1),at(b,y1-.05,zb-.1)],0x9fb1b6);
    for(const z of [zf+.7,(zf+zb)/2,zb])solid.quad([at(a,y0-.16,z),at(b,y1-.16,z),at(b,y1+.03,z),at(a,y0+.03,z)],STEEL);}
  box(solid,at,cx,2.62,zf+.5,x1-x0+.5,.84,.16,0x2b4a63,{bottom:true});board(x0-.2,x1+.2,2.28,3.03,zf+.59);front(solid,at,x0-.2,x1+.2,2.2,2.28,zf+.59,0xf0962e);
  front(lit,at,x0+.4,x1-.4,2.08,2.17,zf+.5,0xf2fbff);
  // Lift tower, a map stand and the line's totem.
  const lx=w/2-1.05,lz=-d/2+1.5;solid.surf=SURF.glass;box(solid,at,lx,1.7,lz,1.7,3.4,1.9,0x86a4ae);solid.surf=SURF.plain;for(const a of [-.82,.82])for(const b of [-.92,.92])box(solid,at,lx+a,1.7,lz+b,.12,3.4,.12,STEEL,{top:false});box(solid,at,lx,3.5,lz,1.9,.22,2.1,0x8f989b);front(solid,at,lx-.42,lx+.42,.1,2.2,lz+.97,0x59646a);front(lit,at,lx-.2,lx+.2,2.4,2.7,lz+.98,0xdff4ff);
  const tx=w/2-.75,tz=d/2-.55;box(solid,at,tx,1.9,tz,.5,3.8,.22,0x2b4a63);box(solid,at,tx,3.15,tz,.54,.24,.26,0xf0962e);front(lit,at,tx-.17,tx+.17,2.1,2.75,tz+.12,0xf5fbff);front(solid,at,tx-.19,tx+.19,1.05,1.85,tz+.12,0xe9e6da);
  // Yellow guiding strip across the pavement.
  solid.quad([at(cx-.15,.075,d/2),at(cx+.15,.075,d/2),at(cx+.15,.075,zf),at(cx-.15,.075,zf)],0xe2b52e);
  for(let i=0;i<4;i++){const x=w/2-1.8+i*.42,z=d/2-1.55;for(const b of [-.32,.32])box(cell.solid,at,x,.33,z+b,.04,.62,.5,0x25292c,{top:false});box(cell.solid,at,x,.72,z,.05,.08,.75,[0xd8a53a,0xc4442f,0x3f74b4,0xe8e4da][i],{back:false});}
}
