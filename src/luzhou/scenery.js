// Luzhou street scenery: canopied market houses, avenue shop fronts, the temple
// palace, the school and background flats. Everything is generated in code; no
// photographs, map imagery or real business names are used.
import {SURF,blob,box,flat,front} from '../sanchong/meshKit.js';
import {bladeUV,boardUV,plateUV,scooter,SCOOTERS} from '../sanchong/StreetScene.js';
import {frame} from '../sanchong/meshKit.js';
import {random} from '../sanchong/layout.js';

const SHOPS=Object.freeze(['阿水伯切仔麵','廟前紅糟肉','金滿堂銀樓','得意布莊','阿桃草仔粿','勝發青果行','土雞阿順','大觀香燭','蓮心素食','和昌中藥','美玉服飾','小春雞捲','阿德鹽水雞','好彩頭蘿蔔糕','三姐鹹粥','金源米店','永豐佛具','鷺江茶行','阿嬤古早味冰','溪墘海產','水湳豆漿','保佑金紙','五福童鞋','新蘆眼鏡','巧手改衣','廟口豬血湯','順成五金','老街餅舖','阿雪檳榔','大吉鎖印','河堤單車','福安藥局']);
export const PLATES=Object.freeze(['得勝街','成功路','中正路','忠孝路','中央路','中山二路','中央路105巷','中央路71巷','正和街','中正路146巷','中央路37巷']);
const CANOPY=[0x2f9a76,0x2f9a76,0x3fae57,0x2b8f9a,0x3f74b4,0x8d5fa8,0xc9503f];
const TRIM=0x918a7e,DARK=0x2a2722;
const PRODUCE=[0xd9482f,0xe8932c,0xe9c53a,0x6fae3c,0x3f8f4e,0xb63f6a,0x8b5a34,0xf0ead8];
const CLOTHES=[0xd9628a,0x3f6fb0,0xe8e2d5,0x2f3238,0xd8a53a,0x5b9a8b,0xb0463b,0x8f7fb6];

function windows(cell,detail,at,b,{face,ground,floors,w,rand}){
  const {solid,lit}=cell,columns=Math.max(1,Math.round(w/3.1)),span=(w-.4)/columns,wide=Math.min(2.2,span-.4),iron=rand()<.5?0xcfd2ce:0x5f676b;
  for(let floor=0;floor<floors;floor++){
    const y=ground+floor*3;
    front(solid,at,-w/2,w/2,y+2.86,y+3,face+.012,TRIM);
    for(let c=0;c<columns;c++){
      const x=-w/2+.2+span*(c+.5),x0=x-wide/2,x1=x+wide/2;
      front(solid,at,x0-.09,x1+.09,y+.83,y+2.37,face+.02,0xc9c6bd);
      const barred=b.grille&&rand()<.7;
      solid.surf=barred?SURF.barred:SURF.glass;front(solid,at,x0,x1,y+.92,y+2.28,face+.035,0x27343f);solid.surf=SURF.plain;
      front(solid,at,x-.03,x+.03,y+.92,y+2.28,face+.045,0xb8b9b4);
      if(!barred&&rand()<.5)front(lit,at,x0,x1,y+.92,y+2.28,face+.05,rand()<.6?0xffd08a:0xcfe4ff);
      if(barred){
        const z=face+.4,d=detail.solid;
        for(const gx of [x0,x-.02,x1-.04])front(d,at,gx,gx+.04,y+.74,y+2.42,z,iron);
        for(const gy of [y+.74,y+2.36])front(d,at,x0,x1,gy,gy+.06,z+.004,iron);
        d.surf=SURF.sheet;d.quad([at(x0-.1,y+2.46,z+.14),at(x1+.1,y+2.46,z+.14),at(x1+.1,y+2.66,face),at(x0-.1,y+2.66,face)],pickOf([0x4b8f74,0x9aa19d,0x5f86a8],rand));d.surf=SURF.plain;
        d.quad([at(x0,y+.74,face),at(x0,y+.74,z),at(x1,y+.74,z),at(x1,y+.74,face)].reverse(),iron);
      }else if(floor&&rand()<.45){
        box(detail.solid,at,x,y+.5,face+.5,.78,.5,.36,0xe2e4e0,{bottom:true,back:false});
        front(detail.solid,at,x-.24,x+.14,y+.3,y+.7,face+.69,0x4b5155);
      }
    }
  }
}
const pickOf=(list,rand)=>list[Math.floor(rand()*list.length)];

function roofline(cell,at,b,{w,d,top,face,rand}){
  const {solid}=cell;
  box(solid,at,0,top+.22,face-.12,w,.44,.22,TRIM);
  if(b.shed){
    solid.surf=SURF.sheet;
    const roof=pickOf([0x5f8f7a,0x5f7fa6,0x9a4f45,0xaab0aa],rand);
    box(solid,at,0,top+.8,-d*.08,w*.88,1.6,d*.66,0xb6b9b0);
    solid.quad([at(-w*.48,top+1.6,d*.3),at(w*.48,top+1.6,d*.3),at(w*.48,top+2.3,-d*.46),at(-w*.48,top+2.3,-d*.46)],roof);
    solid.surf=SURF.plain;
  }
  if(b.tank){
    box(solid,at,w*.22,top+.3,-d*.22,1.2,.6,1.2,0x7d776d);
    blob(solid,at,w*.22,top+1.5,-d*.22,.62,1.5,0xcfd6da,8);
  }
}

// Vertical signs: plain blades and the gilded, notched frames of old goldsmiths.
function blades(cell,at,b,{w,face,low,top}){
  const {solid,signs}=cell;
  for(const [id,x,lift,style] of [[b.blade,-w/2+.35,0,b.blade%3],[b.blade2,w/2-.35,1.3,1]]){
    if(id<0)continue;
    const y0=low+lift,y1=Math.min(top+1.2,y0+2.9),z0=face+.2,z1=face+.98,uv=bladeUV(id);
    if(y1-y0<1.7)continue;
    if(style===0){
      box(solid,at,x,(y0+y1)/2,(z0+z1)/2,.1,y1-y0+.34,z1-z0+.26,0xe3b23c,{bottom:true});
      box(solid,at,x,y1+.26,(z0+z1)/2,.12,.24,.5,0xe3b23c);
    }else box(solid,at,x,(y0+y1)/2,(z0+z1)/2,.09,y1-y0+.1,z1-z0+.08,0xdad8d0,{bottom:true});
    const t=.075;
    signs.quad([at(x+t,y0,z1),at(x+t,y0,z0),at(x+t,y1,z0),at(x+t,y1,z1)],0xffffff,uv);
    signs.quad([at(x-t,y0,z0),at(x-t,y0,z1),at(x-t,y1,z1),at(x-t,y1,z0)],0xffffff,uv);
  }
}

// What a stall sells: food cart, produce, clothes rail, snack counter, crates.
function stall(detail,at,b,{w,face,rand}){
  const {solid,signs,lit}=detail,z=face+1.15,x0=-w/2+.35,x1=w/2-.35,span=x1-x0;
  if(b.stall===0||b.stall===3){
    const red=b.stall?0xd8b02e:0xc23428;
    box(solid,at,0,.55,z,span*.8,1.1,1,red);
    box(solid,at,0,1.16,z,span*.8+.1,.1,1.1,0xc8ccca);
    front(signs,at,-span*.38,span*.38,.28,.92,z+.51,0xffffff,boardUV((b.sign+5+32)%32));
    solid.surf=SURF.glass;box(solid,at,0,1.5,z-.18,span*.7,.6,.5,0x4d5c60);solid.surf=SURF.plain;
    front(lit,at,-span*.33,span*.33,1.26,1.72,z+.09,0xffc672);
    front(signs,at,-span*.42,span*.42,2.02,2.5,z+.55,0xffffff,boardUV((b.sign+32)%32));
    for(const x of [-span*.42,span*.42])box(solid,at,x,1.3,z+.5,.05,2.4,.05,0xb7bbbd);
  }else if(b.stall===1||b.stall===4){
    // Sloping trays of fruit and vegetables, or stacked crates.
    const n=Math.max(2,Math.floor(span/.75));
    for(let i=0;i<n;i++)for(let j=0;j<2;j++){
      const x=x0+span*(i+.5)/n,hex=PRODUCE[Math.floor(rand()*8)],y=j?.92:.6,dz=j?-.3:.35;
      box(solid,at,x,y/2,z+dz,span/n-.06,y,.6,b.stall===1?0x7d5a3a:pickOf([0x2f62b0,0xc23b32,0x2f8a5b,0xb9a27a],rand));
      blob(solid,at,x,y+.05,z+dz,span/n*.4,.34,hex,5,false);
    }
  }else{
    // Clothes rail: hanging garments under a top bar.
    box(solid,at,0,1.75,z+.2,span,.05,.05,0xc7cacb);
    for(const x of [x0,x1])box(solid,at,x,.88,z+.2,.05,1.76,.05,0xc7cacb);
    const n=Math.floor(span/.26);
    // Garments hang edge-on to the street, so only their two broad sides show.
    for(let i=0;i<n;i++){
      const x=x0+.16+i*.26,h=.75+rand()*.3,y=1.7-h,hex=CLOTHES[Math.floor(rand()*8)],a=z-.02,c=z+.42;
      solid.quad([at(x+.05,y,c),at(x+.05,y,a),at(x+.05,1.7,a),at(x+.05,1.7,c)],hex);
      solid.quad([at(x-.05,y,a),at(x-.05,y,c),at(x-.05,1.7,c),at(x-.05,1.7,a)],hex);
      front(solid,at,x-.05,x+.05,y,1.7,c,hex);
    }
    for(const x of [x0+.5,x1-.5]){box(solid,at,x,.5,z-.55,.34,1,.24,0xe8d9c4);box(solid,at,x,1.25,z-.55,.42,.62,.26,CLOTHES[Math.floor(rand()*8)]);blob(solid,at,x,1.75,z-.55,.12,.3,0xe8d9c4,5);}
  }
}

function marketHouse(cell,detail,b,index){
  const {solid,signs,lit}=cell,at=frame(b),rand=random(index*101+7),w=b.w-.05,d=b.d,face=d/2,ground=3.6,floors=b.floors-1,top=ground+floors*3;
  const canopy=CANOPY[b.canopy],inner=face-1.5;
  // Ground floor: an open shop with a lit back wall, or a roller shutter.
  if(b.shutter){
    solid.surf=SURF.rib;front(solid,at,-w/2+.2,w/2-.2,0,2.9,face+.01,pickOf([0x8b959b,0x4f6b86,0x6f7f78],rand));solid.surf=SURF.plain;
    front(solid,at,-w/2,w/2,2.9,ground,face+.005,b.wall);
    for(const s of [-1,1])front(solid,at,s<0?-w/2:w/2-.2,s<0?-w/2+.2:w/2,0,2.9,face+.012,TRIM);
    solid.surf=b.surf;box(solid,at,0,ground/2,0,w,ground,d-.02,b.wall,{top:false});solid.surf=SURF.plain;
  }else{
    front(solid,at,-w/2,w/2,0,ground,inner,0x5c5145);
    front(lit,at,-w/2+.2,w/2-.2,1.1,2.9,inner+.02,0xffd79a);
    for(let i=0;i<3;i++)box(solid,at,-w/2+w*(i+.5)/3,.55+rand()*.3,inner+.35,w/3-.15,1.1+rand()*.6,.5,pickOf(PRODUCE,rand));
    solid.surf=b.surf;
    box(solid,at,0,ground/2,-.75,w,ground,d-1.5,b.wall,{top:false});
    for(const s of [-1,1])box(solid,at,s*(w/2-.11),ground/2,face-.75,.22,ground,1.5,b.wall,{top:false,back:false});
    solid.surf=SURF.plain;
    solid.quad([at(-w/2,.03,face),at(w/2,.03,face),at(w/2,.03,inner),at(-w/2,.03,inner)],0x8f7f74);
    solid.quad([at(-w/2,ground,inner),at(w/2,ground,inner),at(w/2,ground,face),at(-w/2,ground,face)],0x4a443d);
    front(solid,at,-w/2,w/2,3,ground,face+.005,TRIM);
  }
  if(b.gable){
    // One of the old brick sheds with a red-edged gable.
    const peak=ground+Math.min(3.2,w*.55);
    solid.surf=SURF.brick;
    front(solid,at,-w/2,w/2,ground-.02,ground+.6,face,0x9a5a42);
    solid.quad([at(-w/2,ground+.6,face),at(w/2,ground+.6,face),at(0,peak,face),at(0,peak,face)],0x9a5a42);
    solid.surf=SURF.sheet;
    for(const s of [-1,1]){
      const q=[at(s*(w/2+.12),ground+.5,face+.2),at(0,peak+.1,face+.2),at(0,peak+.1,-d/2),at(s*(w/2+.12),ground+.5,-d/2)];
      solid.quad(s>0?[q[0],q[3],q[2],q[1]]:q,0xa3473a);
      solid.quad(s>0?q:[q[0],q[3],q[2],q[1]],0x6d3a31);
    }
    solid.surf=SURF.plain;
  }else{
    solid.surf=b.surf;box(solid,at,0,ground+floors*1.5,0,w,floors*3,d,b.wall,{bottom:true});solid.surf=SURF.plain;
    windows(cell,detail,at,b,{face,ground,floors,w,rand});
    roofline(cell,at,b,{w,d,top,face,rand});
  }
  // The market's canvas canopy, reaching out over the edge of the road.
  const y0=2.72+rand()*.1,y1=3.5,z1=face+2.55,edge=b.canopy===2?0xe88a2c:0xe9e4d6;
  solid.surf=SURF.canvas;
  solid.quad([at(-w/2-.02,y0,z1),at(w/2+.02,y0,z1),at(w/2+.02,y1,face),at(-w/2-.02,y1,face)],canopy);
  solid.quad([at(-w/2,y1-.02,face),at(w/2,y1-.02,face),at(w/2,y0-.02,z1),at(-w/2,y0-.02,z1)],canopy);
  solid.surf=SURF.plain;
  const teeth=Math.max(4,Math.round(w/.62));
  for(let i=0;i<teeth;i++){
    const a=-w/2+w*i/teeth,c=-w/2+w*(i+1)/teeth;
    detail.solid.quad([at(a,y0-.3+(i%2)*.1,z1),at(c,y0-.3+(i%2)*.1,z1),at(c,y0,z1),at(a,y0,z1)],i%2?edge:canopy);
  }
  for(const s of [-1,1])box(detail.solid,at,s*(w/2-.1),y0/2,z1-.35,.06,y0,.06,0xa9adad);
  // Bare bulbs strung under the canvas.
  for(let i=0;i<2;i++)blob(detail.lit,at,-w/4+i*w/2,2.45,face+1.6,.09,.2,0xffe7b0,5);
  if(b.sign>=0&&!b.gable)front(signs,at,-w/2+.12,w/2-.12,ground+.02,ground+.86,face+.3,0xffffff,boardUV(b.sign));
  if(!b.gable)blades(cell,at,b,{w,face,low:ground+1.05,top});
  if(b.shutter&&b.stall!==1)for(let i=0,x=-w/2+.8;x<w/2-.4;i++,x+=.78)scooter(detail.solid,at,x,face+1.15,SCOOTERS[(index+i*5)%6],false);
  else stall(detail,at,b,{w,face,rand});
}

function avenueHouse(cell,detail,b,index){
  const {solid,signs,lit}=cell,at=frame(b),rand=random(index*89+3),w=b.w-.05,d=b.d,face=d/2,ground=3.6,floors=b.floors-1,top=ground+floors*3,arcade=2.2,inner=face-arcade;
  solid.surf=b.surf;
  box(solid,at,0,ground/2,-arcade/2,w,ground,d-arcade,b.wall,{top:false});
  const posts=w>8?4:2;
  for(let i=0;i<posts;i++)box(solid,at,-w/2+.2+(w-.4)*i/(posts-1),ground/2,face-.2,.4,ground,.4,b.wall,{top:false});
  box(solid,at,0,ground+floors*1.5,0,w,floors*3,d,b.wall,{bottom:true});
  solid.surf=SURF.pave;solid.quad([at(-w/2,.05,face),at(w/2,.05,face),at(w/2,.05,inner),at(-w/2,.05,inner)],0xb9a08e);solid.surf=SURF.plain;
  const bays=Math.max(1,Math.round(w/4.5)),bay=w/bays;
  for(let i=0;i<bays;i++){
    const x0=-w/2+bay*i+.3,x1=x0+bay-.6,z=inner+.02;
    if((b.shutter&&i%2===0)||rand()<.2){solid.surf=SURF.rib;front(solid,at,x0,x1,0,2.9,z,pickOf([0x9aa3a8,0x7f8d86,0x8a8073],rand));solid.surf=SURF.plain;}
    else{
      solid.surf=SURF.glass;front(solid,at,x0,x1,.35,2.75,z,0x2c3f47);solid.surf=SURF.plain;
      front(solid,at,x0,x1,0,.35,z+.01,0x6f655b);front(lit,at,x0+.1,x1-.1,.9,2.6,z+.02,rand()<.6?0xffdca6:0xdff0ff);
      front(solid,at,(x0+x1)/2-.04,(x0+x1)/2+.04,.35,2.75,z+.03,0xc3c8c8);
    }
  }
  if(b.floors>6){solid.surf=SURF.windows;front(solid,at,-w/2+.05,w/2-.05,ground+6,top,face+.02,b.wall);solid.surf=SURF.plain;windows(cell,detail,at,b,{face,ground,floors:2,w,rand});}
  else windows(cell,detail,at,b,{face,ground,floors,w,rand});
  roofline(cell,at,b,{w,d,top,face,rand});
  if(b.sign>=0){
    if(w>8){front(signs,at,-w/2+.2,-.1,ground-.1,ground+1,face+.26,0xffffff,boardUV(b.sign));front(signs,at,.1,w/2-.2,ground-.1,ground+1,face+.26,0xffffff,boardUV((b.sign+11)%32));}
    else front(signs,at,-w/2+.1,w/2-.1,ground-.1,ground+.95,face+.26,0xffffff,boardUV(b.sign));
  }
  blades(cell,at,b,{w,face,low:ground+1.2,top});
  // The kerb strip: angled scooter bays, a railing, or a street tree.
  const z=face+1.35,buffer=detail.solid;
  if(b.strip==='scooters')for(let i=0,x=-w/2+.6;x<w/2-.3;i++,x+=.8){
    if(rand()<.12)continue;
    scooter(buffer,at,x,z+.1,SCOOTERS[(index*3+i*5)%6],false);
  }else{
    const n=Math.max(2,Math.round(w/1.6));
    for(let i=0;i<=n;i++)box(buffer,at,-w/2+w*i/n,.5,face+2.2,.07,1,.07,0x5f8f86);
    for(const y of [.42,.94])box(buffer,at,0,y,face+2.2,w,.07,.05,0x5f8f86);
    if(b.strip==='tree'){
      box(cell.solid,at,0,1.5,z,.2,3,.2,0x6b5540);
      blob(cell.solid,at,.1,3.6,z+.1,1.35,2.1,0x4c8a4a,7);blob(cell.solid,at,-.5,4.4,z-.2,.95,1.5,0x5f9c52,6);
      box(buffer,at,0,.18,z,1.1,.36,1.1,0x9a958a);
    }else if(rand()<.35){box(buffer,at,-w/4,.6,z,.8,1.2,.5,0x7f9a86);box(buffer,at,w/4,.35,z+.3,.2,.7,.2,0xc4342b);blob(buffer,at,w/4,.78,z+.3,.15,.2,0xc4342b,6);}
  }
}

function streetHouse(cell,detail,b,index){
  const {solid,signs,lit}=cell,at=frame(b),rand=random(index*83+11),w=b.w-.05,d=b.d,face=d/2,ground=3.3,floors=b.floors-1,top=ground+floors*3;
  solid.surf=b.surf;box(solid,at,0,top/2,0,w,top,d,b.wall);solid.surf=SURF.plain;
  const door=pickOf([0x7a3b2e,0x3f6a5c,0x8a8f92,0x5b4a3b],rand);
  if(b.sign>=0&&!b.shutter){
    solid.surf=SURF.glass;front(solid,at,-w/2+.35,w/2-.35,.3,2.5,face+.02,0x2c3f47);solid.surf=SURF.plain;front(lit,at,-w/2+.5,w/2-.5,.8,2.3,face+.03,0xffd9a0);
    front(signs,at,-w/2+.15,w/2-.15,2.65,3.4,face+.16,0xffffff,boardUV(b.sign));
  }else{
    solid.surf=SURF.rib;front(solid,at,-w/2+.3,w*.12,0,2.6,face+.02,0x8f989c);solid.surf=SURF.plain;
    front(solid,at,w*.2,w*.2+.95,0,2.2,face+.02,door);front(solid,at,w*.2+.08,w*.2+.87,2.25,2.6,face+.02,0x35454d);
    // Potted plants by the door, as in every Taiwanese lane.
    for(let i=0;i<2;i++){const x=w*.2+1.25+i*.4;if(x<w/2-.15){box(detail.solid,at,x,.16,face+.25,.28,.32,.28,0xa85a3a);blob(detail.solid,at,x,.55,face+.25,.24,.5,0x4c8a4a,5);}}
  }
  detail.solid.surf=SURF.sheet;detail.solid.quad([at(-w/2+.1,2.7,face+.7),at(w/2-.1,2.7,face+.7),at(w/2-.1,3,face),at(-w/2+.1,3,face)],pickOf([0x4b8f74,0x8c9793,0x4f78a0],rand));detail.solid.surf=SURF.plain;
  windows(cell,detail,at,b,{face,ground,floors,w,rand});
  roofline(cell,at,b,{w,d,top,face,rand});
  if(b.blade>=0)blades(cell,at,{...b,blade2:-1},{w,face,low:ground+1,top});
}

function flats(cell,b){
  const {solid}=cell,at=frame(b),h=b.floors*3+2;
  solid.surf=SURF.windows;box(solid,at,0,h/2,0,b.w,h,b.d,b.wall);solid.surf=SURF.plain;
  box(solid,at,b.w*.2,h+1.2,0,3.4,2.4,3,0xb3aea2);
  for(const s of [-1,1]){box(solid,at,0,h+.35,s*(b.d/2-.1),b.w,.7,.2,0xa7a297);box(solid,at,s*(b.w/2-.1),h+.35,0,.2,.7,b.d,0xa7a297);}
}

// Tiers of sweeping orange-tiled roofs over red columns: our own low-poly take on
// a southern-style temple, placed where 湧蓮寺 stands.
const TILE=0xd9702c,TILE_EDGE=0x2f8f86,RED=0xb3261d,GOLD=0xe0ab35,STONE=0x7f8580;
export function sweepRoof(solid,at,cx,y,cz,w,d,rise,overhang=1.1){
  const n=8,hw=w/2+overhang,hd=d/2+overhang,iw=w*.36,id=d*.12;
  // Eaves curl upward toward the corners.
  const lift=t=>Math.pow(Math.abs(t*2-1),3)*.95;
  const ring=[];
  for(let i=0;i<n;i++){const t=i/n;ring.push([cx-hw+2*hw*t,y+lift(t),cz+hd,cx-iw+2*iw*t,cz+id]);}
  for(let i=0;i<n;i++){const t=i/n;ring.push([cx+hw,y+lift(t),cz+hd-2*hd*t,cx+iw,cz+id-2*id*t]);}
  for(let i=0;i<n;i++){const t=i/n;ring.push([cx+hw-2*hw*t,y+lift(t),cz-hd,cx+iw-2*iw*t,cz-id]);}
  for(let i=0;i<n;i++){const t=i/n;ring.push([cx-hw,y+lift(t),cz-hd+2*hd*t,cx-iw,cz-id+2*id*t]);}
  solid.surf=SURF.sheet;
  const mid=p=>[p[3]+(p[0]-p[3])*.5,y+rise*.36+(p[1]-y)*.25,p[4]+(p[2]-p[4])*.5];
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],ma=mid(a),mb=mid(b);
    solid.quad([at(a[0],a[1],a[2]),at(b[0],b[1],b[2]),at(...mb),at(...ma)],TILE);
    solid.quad([at(...ma),at(...mb),at(b[3],y+rise,b[4]),at(a[3],y+rise,a[4])],TILE);
  }
  solid.surf=SURF.plain;
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length];
    solid.quad([at(a[0],a[1]-.28,a[2]),at(b[0],b[1]-.28,b[2]),at(b[0],b[1],b[2]),at(a[0],a[1],a[2])],i%2?TILE_EDGE:GOLD);
    solid.quad([at(b[0],b[1]-.28,b[2]),at(a[0],a[1]-.28,a[2]),at(cx,y-.1,cz),at(cx,y-.1,cz)],0x7a2a1f);
  }
  return {iw,top:y+rise};
}
export function ridge(solid,at,cx,y,cz,half){
  box(solid,at,cx,y+.2,cz,half*2+.3,.45,.4,TILE_EDGE);
  // Coiled dragons along the ridge, facing the pearl.
  for(const s of [-1,1])for(let i=0;i<5;i++){
    const t=i/4,x=cx+s*(half*(1-t*.75)),h=.55+Math.sin(t*Math.PI)*.75;
    box(solid,at,x,y+.42+h/2,cz,.34,h,.3,i%2?0x3f9a6a:GOLD);
  }
  blob(solid,at,cx,y+1.35,cz,.34,.9,0xf2c14a,6);
}
function palace(cell,lot,detail){
  const {solid,signs,lit}=cell,at=frame(lot),w=lot.w,d=lot.d,rand=random(1872);
  solid.surf=SURF.pave;solid.quad([at(-w/2,.06,d/2),at(w/2,.06,d/2),at(w/2,.06,-d/2),at(-w/2,.06,-d/2)],0xa89f92);solid.surf=SURF.plain;
  // Grey stone wall with tiled coping, open at the gate and low enough to see over.
  const gate=4.2;
  const wall=(cx,cz,len,along)=>{
    solid.surf=SURF.brick;along?box(solid,at,cx,1.1,cz,len,2.2,.4,STONE):box(solid,at,cx,1.1,cz,.4,2.2,len,STONE);
    solid.surf=SURF.sheet;along?box(solid,at,cx,2.34,cz,len+.2,.3,.9,TILE):box(solid,at,cx,2.34,cz,.9,.3,len+.2,TILE);solid.surf=SURF.plain;
    along?box(solid,at,cx,2.56,cz,len,.16,.3,TILE_EDGE):box(solid,at,cx,2.56,cz,.3,.16,len,TILE_EDGE);
  };
  const side=(w-gate*2)/2;
  for(const s of [-1,1]){
    wall(s*(gate+side/2),d/2-.35,side,true);wall(s*(w/2-.35),0,d-.8,false);
    // Carved round windows in the wall.
    for(let i=0;i<3;i++){const x=s*(gate+side*(i+.5)/3);blob(solid,at,x,1.15,d/2-.2,.62,.02,0x8a4a34,10);front(solid,at,x-.42,x+.42,.72,1.58,d/2-.13,0xa9623f);}
    // Gate posts, stone lions and lanterns.
    box(solid,at,s*gate,1.7,d/2-.35,.8,3.4,.8,0x5f6662);box(solid,at,s*gate,3.52,d/2-.35,1.1,.24,1.1,TILE_EDGE);
    box(solid,at,s*(gate-1.1),.45,d/2-1.4,.8,.9,.9,0x9aa09b);blob(solid,at,s*(gate-1.1),1.35,d/2-1.3,.5,1.1,0xa9afa9,6);
  }
  // Courtyard: incense burner, trees and strings of lanterns.
  box(solid,at,0,.7,5.5,1.7,1.1,1.3,0x8b6a2e);box(solid,at,0,1.35,5.5,2,.22,1.5,GOLD);
  for(const s of [-1,1]){for(const z of [9.5,3]){box(solid,at,s*11.5,1.3,z,.26,2.6,.26,0x6b5540);blob(solid,at,s*11.5,3.3,z,1.6,2.3,0x3f7f43,7);}}
  // Steps, stone base and three storeys that shrink toward the top.
  const cz=-6;
  for(let i=0;i<5;i++)box(solid,at,0,.15+i*.15,cz+9.6-i*.55,9,.3+i*.3,1.1,0xb7b3a8);
  solid.surf=SURF.brick;box(solid,at,0,.75,cz,22,1.5,16,0x9c9d95);solid.surf=SURF.plain;
  for(let x=-10.5;x<=10.6;x+=2.1)if(Math.abs(x)>4.4)box(solid,at,x,1.95,cz+7.8,.22,.9,.22,0xc9c5b8);
  for(const s of [-1,1])box(solid,at,s*7.6,2.3,cz+7.8,6.2,.16,.2,0xc9c5b8);
  const tiers=[[17,11,1.5,4.6],[13,8.4,8.1,3],[9,6,12.9,2.6]];
  for(const [i,[tw,td,y,h]] of tiers.entries()){
    box(solid,at,0,y+h/2,cz-.6,tw-3,h,td-2.4,i?0x8f2a20:0x6f1f19);
    const n=i?4:6;
    for(let k=0;k<n;k++)for(const z of [cz+td/2-1.3,cz-td/2+.1]){
      const x=-(tw-2.2)/2+(tw-2.2)*k/(n-1);box(solid,at,x,y+h/2,z,.42,h,.42,k%2?RED:0x7a7d76,{top:false});
    }
    front(lit,at,-(tw-4)/2,(tw-4)/2,y+.4,y+h-.9,cz+td/2-1.75,0xffb45e);
    front(solid,at,-(tw-2)/2,(tw-2)/2,y+h-.75,y+h,cz+td/2-1.05,TILE_EDGE);
    front(solid,at,-(tw-2)/2,(tw-2)/2,y+h-.5,y+h-.25,cz+td/2-1.03,GOLD);
    if(i)for(const s of [-1,1])box(solid,at,0,y+.5,cz+s*(td/2-.6),tw-1.4,.9,.16,0x2f7f78);
    const roof=sweepRoof(solid,at,0,y+h,cz,tw,td,i===2?2.7:1.9,i===2?1.4:1.6);
    if(i===2)ridge(solid,at,0,roof.top,cz,roof.iw);
    // Door plaques and lantern rows.
    if(i===0)front(signs,at,-3.4,3.4,y+h-1.95,y+h-.95,cz+td/2-.9,0xffffff,boardUV(lot.sign));
    for(let k=0;k<(i?4:6);k++){const x=-(tw-4)/2+(tw-4)*k/((i?4:6)-1);if(!i&&Math.abs(x)<3.4)continue;blob(i?solid:detail.solid,at,x,y+h-1.35,cz+td/2-.5,.3,.55,0xd8321f,6);}
  }
  // Drum and bell towers either side.
  for(const s of [-1,1]){
    const x=s*11.4,z=cz+3.6;
    box(solid,at,x,3.6,z,3.4,5.2,3.4,0x8f2a20);
    for(const a of [-1,1])for(const b of [-1,1])box(solid,at,x+a*1.75,4.4,z+b*1.75,.34,5.8,.34,RED,{top:false});
    front(lit,at,x-.9,x+.9,3,5.4,z+1.72,0xffb45e);
    sweepRoof(solid,at,x,7.1,z,3.8,3.8,1.2,1);
    box(solid,at,x,8.9,z,2.2,1.4,2.2,0x8f2a20);
    const roof=sweepRoof(solid,at,x,9.6,z,2.8,2.8,1.7,.9);blob(solid,at,x,roof.top+.4,z,.3,1.1,GOLD,6);
  }
  // Festival pennants on the wall.
  for(let i=0;i<8;i++){
    const x=-w/2+1.5+(w-3)*i/7;if(Math.abs(x)<gate+.6)continue;
    box(detail.solid,at,x,3.3,d/2-.35,.05,1.7,.05,0xd0c9b8);
    const hex=[0xe05aa0,0xe8b63a,0xd8432f,0x4aa36a][Math.floor(rand()*4)];
    for(const s of [1,-1])detail.solid.quad([at(x,3.1,d/2-.34),at(x+.7*s,3.35,d/2-.34),at(x+.7*s,3.75,d/2-.34),at(x,4.1,d/2-.34)],hex);
  }
}

function school(cell,lot,detail){
  const {solid,signs}=cell,at=frame(lot),w=lot.w,d=lot.d;
  flat(solid,lot.x,lot.z,lot.yaw,w,d,.03,0x8fae7a);
  solid.surf=SURF.brick;box(solid,at,0,.5,d/2-.3,w,1,.35,0xb57a5c);solid.surf=SURF.plain;
  for(let x=-w/2+.3;x<w/2;x+=.9)box(detail.solid,at,x,1.5,d/2-.3,.06,1,.06,0x4f8f86);
  box(solid,at,0,2,d/2-.3,w,.07,.07,0x4f8f86);
  // Classroom block with open corridors.
  const z=-d/2+4.5;
  solid.surf=SURF.windows;box(solid,at,0,6.2,z-1,w-6,12.4,6,0xe2cfa9);solid.surf=SURF.plain;
  for(let f=0;f<4;f++){box(solid,at,0,.15+f*3.1,z+2.9,w-6,.3,2,0xcfa27c,{bottom:true});box(solid,at,0,.85+f*3.1,z+3.8,w-6,1,.14,0xf0e2c4);}
  for(let x=-(w-6)/2+.3;x<=(w-6)/2;x+=5.2)box(solid,at,x,6.2,z+3.8,.4,12.4,.4,0xd9b98d);
  front(signs,at,-5,5,12.5,13.9,z+2.2,0xffffff,boardUV(34));
  for(let x=-w/2+3;x<w/2;x+=6.4){box(solid,at,x,1.7,d/2-3,.28,3.4,.28,0x6b5540);blob(solid,at,x,4.6,d/2-3,2.1,3,0x3f8246,7);blob(solid,at,x+.8,5.7,d/2-3.3,1.3,1.9,0x57994f,6);}
}

// Pavement strip with a light kerb line.
export function paveStrips(buffer,surfaces,clear){
  for(const s of surfaces){
    const len=Math.hypot(s.b.x-s.a.x,s.b.z-s.a.z),ux=(s.b.x-s.a.x)/len,uz=(s.b.z-s.a.z)/len,yaw=Math.atan2(ux,uz);
    for(const side of [1,-1])for(let k=0;k<len;k+=3){
      const m=Math.min(k+1.5,len),off=side*(s.inner+s.outer)/2,p={x:s.a.x+ux*m-uz*off,z:s.a.z+uz*m+ux*off};
      if(!clear(p,(s.outer-s.inner)/2-.1))continue;
      buffer.surf=SURF.pave;flat(buffer,p.x,p.z,yaw,s.outer-s.inner,3.02,.012,s.look==='main'?0xb58a78:0xa79c90);
      buffer.surf=SURF.plain;const e=side*(s.inner+.08);flat(buffer,s.a.x+ux*m-uz*e,s.a.z+uz*m+ux*e,yaw,.16,3.02,.022,0xc9c7bd);
    }
  }
}

export const LUZHOU_THEME=Object.freeze({
  shops:SHOPS,temples:['湧蓮寺','保和宮','蘆洲國小'],plates:PLATES,
  houses:{market:marketHouse,main:avenueHouse,street:streetHouse},
  landmarks:{palace,school},props:{flats},plateUV,paveStrips
});
