// The whole city, drawn in pieces around the car. Close blocks (80 m cells) carry
// full shop fronts, paint and signs and are built a few at a time as the car
// approaches; far tiles hold plain house shapes, streets, the flood wall and the
// freeway, so long roads stay long.
import * as THREE from 'three';
import {TIME_OF_DAY} from '../world/CityDaylight.js';
import {distance,distanceToSegment,lerp} from '../sanchong/courses.js';
import {random} from '../sanchong/layout.js';
import {Buffer,SURF,blob,box,flat,frame,front,streetMaterial} from '../sanchong/meshKit.js';
import {barrier,keepClear,markings,paintAtlas,roadSurface} from '../sanchong/StreetScene.js';
import {LUZHOU_THEME} from '../luzhou/scenery.js';
import {drawSignals} from '../street/agents.js';
import {farTree,tree} from './trees.js';
import {BLOCK,fillPolygon,insideOutline} from './layout.js';
import {namePosts} from './network.js';
import {buildCityLight} from './light.js';
import {DECK,THICK,deckPieces,makeCover} from './cover.js';
import {GROUND,arcadeHouse,avenueHouse,flats,laneHouse,tower} from './houses.js';
import {BOARDS,bladeUV,boardUV,citySigns,english} from './signs.js';
import {shrine,station,yonglian} from './landmarks.js';
import {makeHorizon,makeTrain} from './horizon.js';

// A far tile is one layout block, so it can be drawn the moment the block is filled.
export const CELL=80,TILE=BLOCK;
const THEME={...LUZHOU_THEME,houses:{...LUZHOU_THEME.houses,round:(...a)=>(campus.roundHouse??avenueHouse)(...a),arcade:arcadeHouse,main:avenueHouse,street:laneHouse,tower}};
const FONT='"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
const SHEET=2048,PLATE=256;
// Places every plate on the sheet: bigger streets and places at full size, the many lanes small.
function nameSheet(names,small){
  let x=0,y=0,row=0;const spots=[];
  const size=n=>n.stop?SHEET/20|0:n.lane?small:PLATE;
  for(const wide of new Set([PLATE,small,SHEET/20|0]))names.forEach((n,i)=>{
    const w=size(n);if(w!==wide)return;const h=w/4;if(x+w>SHEET||row&&row!==h){x=0;y+=row;}row=h;spots[i]={x,y,w,h};x+=w;
  });
  return {spots,height:Math.ceil((y+row)/64)*64};
}
// Street plates in green, stations in blue, other places in brown.
function nameAtlas(names,{spots,height}){
  const canvas=document.createElement('canvas');canvas.width=SHEET;canvas.height=height;
  const g=canvas.getContext('2d');g.textAlign='center';g.textBaseline='middle';
  names.forEach(({text,color,sub,bare,ink='#fff'},i)=>{
    const {x,y,w}=spots[i],k=w/PLATE;g.setTransform(k,0,0,k,x,y);
    g.fillStyle=color;g.fillRect(0,0,256,64);if(!bare){g.strokeStyle='#f3f7f2';g.lineWidth=4;g.strokeRect(5,5,246,54);}
    g.fillStyle=ink;
    if(sub){g.font=`bold 34px ${FONT}`;g.fillText(text,128,25,226);g.font=`16px ${FONT}`;g.fillText(sub,128,49,226);}
    else{g.font=`bold 42px ${FONT}`;g.fillText(text,128,35,232);}
  });
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
let sheet=null;
const nameUV=i=>{const s=sheet.spots[i],m=s.w/128,x=s.x+m,y=s.y+m,w=s.w-m*2,h=s.h-m*2,H=sheet.height;return [[x/SHEET,1-(y+h)/H],[(x+w)/SHEET,1-(y+h)/H],[(x+w)/SHEET,1-y/H],[x/SHEET,1-y/H]];};

// A raised bed on a corner too tight for a house: hedge, one tree, now and then a bench.
function corner({solid},c,touch){
  const at=frame(c),w=c.w,d=c.d;box(solid,at,0,.24,0,w,.48,d,0xa9a297);solid.surf=SURF.leaf;box(solid,at,0,.62,0,w-.3,.4,d-.3,0x5b8a49);
  if(w>2.6)tree(solid,at,0,0,Math.min(1,.55+w*.09),{lite:touch,kind:'camphor'});else blob(solid,at,0,1.1,0,.7,.8,0x4c8a4a,6);solid.surf=SURF.plain;
}
const board=(names,at,id,x0,x1,y0,y1,z)=>{
  front(names,at,x0,x1,y0,y1,z,0xffffff,nameUV(id));
  names.quad([at(x1,y0,z-.06),at(x0,y0,z-.06),at(x0,y1,z-.06),at(x1,y1,z-.06)],0xffffff,nameUV(id));
};
const LOTS={
  palace:(c,lot)=>yonglian(c,lot),
  school(c,lot,id){
    const g=lot.ground,to=(x0,x1,y0,y1,z)=>board(c.names,frame(lot),id,x0,x1,y0,y1,z);
    // The front building is the one that faces the gate from close by.
    let best=null;for(const b of g?.boxes??[])for(let k=0;k<4;k++){
      const yaw=b.yaw+k*Math.PI/2,s=Math.sin(yaw),q=Math.cos(yaw),width=k%2?b.d:b.w,depth=k%2?b.w:b.d,x=lot.x-b.x,z=lot.z-b.z,ahead=x*s+z*q-depth/2,off=Math.abs(x*q-z*s);
      if(width<13||b.floors<2||ahead<4||s*Math.sin(lot.yaw)+q*Math.cos(lot.yaw)<.45)continue;const score=ahead+Math.max(0,off-width/2)*2;if(!best||score<best.score)best={score,b,yaw,width,depth,off:x*q-z*s,uv:nameUV};
    }
    campus.schoolGate?.(c,lot,to,best);campus.schoolPaint?.(c.solid,lot);
  },
  temple:(c,lot)=>shrine(c,lot),
  night(c,lot,id){
    const {solid,lit,signs,names}=c,at=frame(lot),rand=random(77);
    flat(solid,lot.x,lot.z,lot.yaw,lot.w,lot.d,.03,0x8f8a82);
    for(const s of [-1,1])box(solid,at,s*(lot.w/2-.4),2.6,lot.d/2-.5,.5,5.2,.5,0xb3261d);
    box(solid,at,0,5,lot.d/2-.5,lot.w,.4,.6,0xe0ab35,{bottom:true});board(names,at,id,-4.4,4.4,5.2,7.2,lot.d/2-.2);
    for(let i=0;i<7;i++)blob(lit,at,-lot.w/2+1.8+(lot.w-3.6)*i/6,4.4,lot.d/2-.5,.34,.6,0xff5a3c,6);
    for(const z of [lot.d/2-4,-lot.d/2+2])for(let x=-lot.w/2+2;x<lot.w/2-1;x+=2.9){
      box(solid,at,x,.55,z,2.3,1.1,1.1,[0xc23428,0xd8b02e,0x2f8a5b,0x3f6fb0][Math.floor(rand()*4)]);
      front(lit,at,x-1,x+1,1.2,1.75,z+.4,0xffc672);front(signs,at,x-1.1,x+1.1,2.1,2.6,z+.66,0xffffff,boardUV(Math.floor(rand()*BOARDS)));
      solid.surf=SURF.canvas;solid.quad([at(x-1.3,2.6,z+.7),at(x+1.3,2.6,z+.7),at(x+1.3,2.95,z-.7),at(x-1.3,2.95,z-.7)],[0xc9503f,0x2f9a76,0x3f74b4][Math.floor(rand()*3)]);solid.surf=SURF.plain;
      for(const s of [-1,1])box(solid,at,x+s*1.2,1.3,z+.6,.05,2.6,.05,0xb7bbbd);
    }
  },
  mrt(c,lot,id){const at=frame(lot);station(c,lot,(x0,x1,y0,y1,z)=>board(c.names,at,id,x0,x1,y0,y1,z));},
  hospital(c,lot,id){
    const {solid,lit,names}=c,at=frame(lot),w=lot.w,d=lot.d;
    flat(solid,lot.x,lot.z,lot.yaw,w,d,.03,0xb7b3a8);
    solid.surf=SURF.windows;box(solid,at,0,13.5,-3,w-6,27,d-9,0xe9ece8);solid.surf=SURF.plain;box(solid,at,0,27.6,-3,w-5,1.2,d-8,0xcfd5d2);
    box(solid,at,0,3.4,d/2-5,14,.4,6,0xd5dad8,{bottom:true});for(const s of [-1,1])box(solid,at,s*6,1.7,d/2-2.6,.5,3.4,.5,0xb9c0bd);
    front(lit,at,-6,6,.3,3,d/2-7.4,0xeaf6ff);board(names,at,id,-5,5,3.7,6.1,d/2-2);
    front(lit,at,-w/2+5,-w/2+6,20,25,d/2-7.42,0xff4a3a);front(lit,at,-w/2+3.5,-w/2+7.5,22,23,d/2-7.4,0xff4a3a);
  },
  park(c,lot,id){
    if(lot.ground)return campus.parkGate?.(c,lot,(x0,x1,y0,y1,z)=>board(c.names,frame(lot),id,x0,x1,y0,y1,z));
    const {solid,names}=c,at=frame(lot),w=lot.w,d=lot.d,rand=random(Math.round(lot.x)+9000);
    flat(solid,lot.x,lot.z,lot.yaw,w,d,.03,0x6f9b57);
    solid.surf=SURF.pave;const path=(x,z,a,b)=>{const p=at(x,0,z);flat(solid,p[0],p[2],lot.yaw,a,b,.045,0xc7b9a2);};path(0,0,3,d);path(0,-d*.1,w*.8,2.6);solid.surf=SURF.plain;
    for(let i=0;i<26;i++){const x=(rand()-.5)*(w-4),z=(rand()-.5)*(d-4);if(Math.abs(x)<2.6||Math.abs(z+d*.1)<2.4)continue;tree(solid,at,x,z,.8+rand()*.6);}
    for(const s of [-1,1])box(solid,at,s*(w/4+1),.45,d/2-.3,w/2-3,.9,.4,0x9a958a);
    board(names,at,id,3,9,1.1,2.7,d/2-.05);
    // Pavilion with a tiled roof.
    const x=w*.28,z=d*.18;for(const a of [-1,1])for(const b of [-1,1])box(solid,at,x+a*2,1.4,z+b*2,.25,2.8,.25,0xb3261d);
    const peak=at(x,4.6,z);for(const [a,b] of [[[-2.8,2.8],[2.8,2.8]],[[2.8,2.8],[2.8,-2.8]],[[2.8,-2.8],[-2.8,-2.8]],[[-2.8,-2.8],[-2.8,2.8]]])solid.quad([at(x+a[0],2.8,z+a[1]),at(x+b[0],2.8,z+b[1]),peak,peak],0xd9702c);
  }
};

// Market houses were drawn for an older sign sheet: only the shape of their board tells
// what hangs there, the picture is the shop's own.
const older=(c,b)=>({...c,signs:{quad(p,hex,uv){const tall=Math.abs(uv[0][1]-uv[2][1])*1152>Math.abs(uv[0][0]-uv[1][0])*2048,id=tall?Math.max(b.blade,b.sign):b.sign;if(id>=0)c.signs.quad(p,hex,tall?bladeUV(id):boardUV(id));}}});
// What the board at the gate says, in full.
const FULL={聯合醫院:'新北市立聯合醫院',徐匯中學:'徐匯高級中學',東海高中:'東海高級中學',格致高中:'格致高級中學',新北高中:'新北高級中學',三重高中:'三重高級中學',三民高中:'三民高級中學',三重商工:'三重高級商工',穀保家商:'穀保高級家商',空中大學:'國立空中大學'},full=name=>FULL[name]??name.replace(/國小$/,'國民小學').replace(/國中$/,'國民中學');
const STATIONS={蘆洲站:'Luzhou',三民高中站:'Sanmin Senior High School',徐匯中學站:'St. Ignatius High School',三和國中站:'Sanhe Junior High School',三重國小站:'Sanchong Elementary School',台北橋站:'Taipei Bridge',菜寮站:'Cailiao',三重站:'Sanchong'};
const key=(i,j)=>i+':'+j;
const cellOf=(p,size)=>key(Math.floor(p.x/size),Math.floor(p.z/size));

// Schools, parks and open land are drawn by campus.js, a file of its own like their data.
let campus={};
export function buildCityScene(scene,network,layout,{touch=false,grounds=null,loose}={}){
  campus=grounds??{};
  const nearRange=touch?98:150,farRange=touch?270:430;
  // How finely things are modelled: 0 as light as a phone needs, 1 and 2 finer (quality.js).
  let finely=0;const tune={hemi:1,sun:1,lit:1},plain=()=>touch&&finely<1;
  const cover=makeCover(layout),light=buildCityLight(layout,{size:touch?768:1024,cover});
  const bigger=new Set(network.roads.filter(r=>!r.minor).map(r=>r.name)),names=[...new Set(network.roads.map(r=>r.name).filter(Boolean))].map(text=>({text,color:'#0d6b43',sub:english(text),lane:!bigger.has(text)}));
  const streetNames=names.length;
  for(const l of layout.landmarks){l.nameId=names.length;names.push(l.kind==='mrt'?{text:'捷運'+l.name,color:'#2b4a63',sub:STATIONS[l.name]}:{text:full(l.name),lane:l.kind==='park',color:l.kind==='park'?'#3d5a3a':l.kind==='school'?'#6b1f1c':l.kind==='hospital'?'#0f6a5b':l.kind==='night'?'#b3140f':'#7a4a26'});}
  // Raised letters on the front of a school, in the colours of the building.
  for(const l of layout.landmarks)if(l.kind==='school'){const s=campus.styleOf?.(l.ground??{id:0})??{wall:0xe2dccd};l.wallId=names.length;names.push({text:full(l.name),bare:true,color:'#'+(s.panel??s.wall).toString(16).padStart(6,'0'),ink:s.panel?'#7d5f14':'#6b3a22'});}
  for(const m of layout.marks){m.nameId=names.length;names.push({text:m.name,lane:true,color:{temple:'#8f1512',church:'#4a4f78',market:'#a5551f'}[m.kind]??'#1f4f7a'});}
  for(const s of layout.stations){s.nameId=names.length;names.push({text:s.look.name,lane:true,color:'#'+s.look.roof.toString(16).padStart(6,'0')});}
  {const seen=new Map();for(const s of layout.stops)if(s.name){if(!seen.has(s.name)){seen.set(s.name,names.length);names.push({text:s.name,stop:true,color:'#1f6f78'});}s.nameId=seen.get(s.name);}}
  for(const b of layout.barriers){b.nameId=names.length;names.push({text:b.name+' 封閉',color:'#8a1c18'});}
  const own=text=>names.push(text)-1,high=own({text:'2.8公尺',bare:true,lane:true,color:'#f4f3ee',ink:'#15181a'}),gengliao=own({text:'更寮',bare:true,lane:true,color:'#a29e92',ink:'#2f6a52'});
  // As big as fits: the more names a map has, the smaller the plates of its lanes.
  for(const row of touch?[16,18]:[14,15,16,18]){sheet=nameSheet(names,SHEET/row|0);if(sheet.height<=4096)break;}
  if(sheet.height>4096)throw new Error('Name plates do not fit');
  const plateOf=new Map(names.slice(0,streetNames).map((n,i)=>[n.text,i]));
  const {bank,siwei}=layout,tube={name:plateOf.get('永安涵洞'),high};
  const words=['慢','scooter','減速慢行','當心兒童','禁行機車'];
  const materials={
    solid:streetMaterial({light,detail:'near'}),rooms:streetMaterial({light,detail:'room'}),far:streetMaterial({light,detail:'far'}),
    signs:new THREE.MeshBasicMaterial({map:citySigns(),vertexColors:true}),names:new THREE.MeshBasicMaterial({map:nameAtlas(names,sheet),vertexColors:true}),
    lit:new THREE.MeshBasicMaterial({vertexColors:true}),glow:new THREE.MeshBasicMaterial({vertexColors:true}),
    letters:new THREE.MeshBasicMaterial({map:paintAtlas(words),transparent:true,depthWrite:false}),
    wires:new THREE.LineBasicMaterial({color:0x23272b}),road:streetMaterial({color:0x43484f,light})
  };

  // What stands in each cell, sorted once; nothing is drawn yet.
  const stock=new Map(),take=(p,kind,item)=>{const k=cellOf(p,CELL);if(!stock.has(k))stock.set(k,{buildings:[],props:[],corners:[],landmarks:[],fuel:[],stops:[],sets:[],poles:[],trees:[],cars:[],things:[],medians:[],barriers:[],signals:[],nodes:[],roads:new Set(),surfaces:new Set()});stock.get(k)[kind].push(item);};
  for(const kind of ['landmarks','barriers'])for(const x of layout[kind])take(x,kind,x);
  for(const s of layout.stations)take(s.station,'fuel',s);
  for(const m of layout.medians)take(m,'medians',m);
  for(const s of layout.stops)take(s,'stops',s);
  for(const q of siwei?.sets??[])take(q,'sets',q.thing==='ramp'?{...q,nameId:gengliao}:q);
  if(bank)take(bank.culvert,'sets',{thing:'culvert',bank,plates:tube});
  for(const g of layout.grounds)for(const t of g.plan?.things??[])take(t,'things',t);
  for(const g of layout.grounds)if(g.kind==='pitch')take(g,'things',{...g,thing:'hoops'});
  const along=(r,set)=>{const n=Math.ceil(distance(r.a,r.b)/20);for(let i=0;i<=n;i++){const p=lerp(r.a,r.b,i/n);for(const dx of [-9,9])for(const dz of [-9,9])stock.get(cellOf({x:p.x+dx,z:p.z+dz},CELL))?.[set].add(r);}};
  // Every cell a street touches needs an entry, houses or not.
  for(const r of network.roads){const n=Math.ceil(distance(r.a,r.b)/20);for(let i=0;i<=n;i++){const p=lerp(r.a,r.b,i/n);if(!stock.has(cellOf(p,CELL)))take(p,'nodes',null);}}
  for(const s of stock.values())s.nodes.length=0;
  for(const r of network.roads)along(r,'roads');
  for(const s of layout.surfaces)along(s,'surfaces');
  const arms=new Map();
  for(const r of network.roads)for(const [p,q] of [[r.a,r.b],[r.b,r.a]]){if(!arms.has(p))arms.set(p,[]);arms.get(p).push({yaw:Math.atan2(q.x-p.x,q.z-p.z),half:r.half,name:r.name,minor:r.minor});}
  for(const [p,list] of arms)take(p,'nodes',{p,arms:list});

  // Paint is worked out per street the first time one of its cells is needed.
  const paint=new Map(),painted=new Set(),stamps=new Map();
  const bucket={surf:0,quad(p,hex){const k=cellOf({x:p[0][0],z:p[0][2]},CELL);if(!paint.has(k))paint.set(k,[]);paint.get(k).push(p,hex,this.surf);}};
  // Drain slabs beside the smaller streets, arrows before a junction, words on the ground.
  const yards=layout.grounds.filter(g=>g.kind==='school');
  function wayfinding(r,len,around){
    const ux=(r.b.x-r.a.x)/len,uz=(r.b.z-r.a.z)/len,yaw=Math.atan2(ux,uz),at=(s,off)=>({x:r.a.x+ux*s-uz*off,z:r.a.z+uz*s+ux*off}),rand=random(Math.round(r.a.x*3+r.b.z*5)+700);
    const clear=(p,room)=>!around.some(o=>distanceToSegment(p,o.a,o.b)<o.half+room),write=(p,turn,word,w,l)=>{const k=cellOf(p,CELL);if(!stamps.has(k))stamps.set(k,[]);stamps.get(k).push({...p,yaw:turn,word,w,l});};
    if(r.look==='street'||r.look==='lane'){
      bucket.surf=SURF.gutter;
      for(const side of [1,-1])for(let s=0;s<len;s+=6){const l=Math.min(6,len-s),p=at(s+l/2,side*(r.half+.24));if(clear(p,.3)&&clear(at(s,side*(r.half+.24)),.1)&&clear(at(s+l,side*(r.half+.24)),.1))flat(bucket,p.x,p.z,yaw+Math.PI/2,l,.44,.013,0x9b988e);}
      bucket.surf=SURF.plain;
      if(len>26&&rand()<.4){const dir=rand()<.5?1:-1,p=at(len*(.35+rand()*.3),dir*r.half*(r.half>2.6?.5:0));if(clear(p,2))write(p,yaw+(dir>0?Math.PI:0),0,1.1,2.4);}
    }
    if(len>34&&yards.some(g=>Math.hypot(g.x-r.a.x,g.z-r.a.z)<Math.sqrt(g.area)*.75+25)&&rand()<.7)for(const dir of [1,-1]){const p=at(len/2-dir*6,dir*r.half*.5);if(clear(p,2))write(p,yaw+(dir>0?Math.PI:0),3,1.2,6);}
    if(r.look!=='main'||len<38)return;
    for(const [end,dir] of [[r.a,1],[r.b,-1]]){
      const cross=around.filter(o=>distanceToSegment(end,o.a,o.b)<1&&Math.abs((o.b.x-o.a.x)*uz-(o.b.z-o.a.z)*ux)>.4*distance(o.a,o.b));if(!cross.length)continue;
      const s=Math.max(...cross.map(o=>o.half))+13,lanes=r.wide?r.median?[2.4,5.7]:[1.9,5.5]:[r.half/2+r.median/2];
      lanes.forEach((off,i)=>{
        const p=at(dir>0?s:len-s,-dir*off);if(!clear(p,1))return;
        // Local frame of the arrow: +z is the way the traffic goes.
        const go=yaw+(dir>0?Math.PI:0),put=frame({...p,yaw:go}),tri=(a,b,c)=>bucket.quad([put(a[0],.019,a[1]),put(b[0],.019,b[1]),put(c[0],.019,c[1]),put(c[0],.019,c[1])],0xeceee6),bar=(x0,x1,z0,z1)=>bucket.quad([put(x0,.019,z1),put(x1,.019,z1),put(x1,.019,z0),put(x0,.019,z0)],0xeceee6);
        if(i===0&&(r.wide||rand()<.3)){bar(-.09,.09,-1.7,.55);bar(0,.62,.37,.55);tri([.62,.9],[1.25,.46],[.62,.02]);}
        else{bar(-.09,.09,-1.7,.7);tri([-.34,.7],[0,1.8],[.34,.7]);if(i===lanes.length-1&&rand()<.6){bar(-.55,0,-.55,-.37);tri([-.55,-.86],[-1.1,-.46],[-.55,-.06]);}}
      });
    }
  }
  for(const w of siwei?.words??[]){const k=cellOf(w,CELL);if(!stamps.has(k))stamps.set(k,[]);stamps.get(k).push({...w,word:4,w:1.5,l:8});}
  function paintRoad(r){
    if(painted.has(r))return;painted.add(r);
    const len=distance(r.a,r.b),mid=lerp(r.a,r.b,.5);
    const around=layout.streets.near(mid.x,mid.z,len/2+16).filter(o=>o!==r);
    bucket.surf=SURF.plain;
    for(const b of markings({roads:[r,...around]},bucket,1).boxes){const k=cellOf(b,CELL);if(!stamps.has(k))stamps.set(k,[]);stamps.get(k).push(b);}
    wayfinding(r,len,around);
    if(!r.wide)return;
    // Dashed line between the two lanes of an avenue.
    const ux=(r.b.x-r.a.x)/len,uz=(r.b.z-r.a.z)/len,yaw=Math.atan2(ux,uz);
    for(let s=16;s<len-16;s+=9)for(const off of r.median?[-4.1,4.1]:[-3.75,3.75])flat(bucket,r.a.x+ux*s-uz*off,r.a.z+uz*s+ux*off,yaw,.12,3.2,.018,0xe8eae2);
  }

  const cells=new Map(),tiles=new Map();
  const empty={solid:new Buffer(),signs:new Buffer(true),lit:new Buffer(),names:new Buffer(true)};
  // Builds one cell in small steps so no single frame carries the whole cost.
  function* build(k){
    const s=stock.get(k),cell={group:new THREE.Group()},buffers=[];
    const fresh=()=>{const b={solid:new Buffer(),rooms:new Buffer(),signs:new Buffer(true),lit:new Buffer(false,{linear:true}),glow:new Buffer(false,{linear:true}),names:new Buffer(true)};for(const q of Object.values(b))q.fine=finely>0;b.plate=(at,item,x0,x1,y0,y1,z)=>front(b.names,at,x0,x1,y0,y1,z,0xffffff,nameUV(item.nameId));buffers.push(b);return b;};
    const main=fresh(),detail=fresh(),lite=plain();detail.solid.lite=lite;cell.finely=finely;
    cell.x=(Number(k.split(':')[0])+.5)*CELL;cell.z=(Number(k.split(':')[1])+.5)*CELL;
    let n=0;
    for(const b of s.buildings){// In the densest cells of a phone the last houses keep only their plain front.
      const fine=lite&&detail.solid.position.length>180000?{...detail,solid:new Buffer()}:detail;
      THEME.houses[b.look](b.look==='market'?older(main,b):main,b.look==='market'?older(fine,b):fine,b,b.id);if(++n%(touch?2:4)===0)yield;}
    for(const p of s.props)if(p.kind==='flats')flats(main,p);else if(p.kind==='shrine')shrine(main,{...p,nameId:p.mark?.nameId});
    for(const c of s.corners)corner(main,c,lite);for(const c of s.cars)campus.parkedCar?.(detail.solid,c);for(const t of s.things)campus.parkThing?.(main,detail,t);
    for(const t of s.trees)tree(main.solid,frame({...t,yaw:0}),0,0,t.size,{lite,school:t.fir});
    for(const m of s.medians)m.trees.forEach((z,i)=>tree(main.solid,frame(m),0,z,.92+(Math.abs(Math.round(m.x*3+m.z*7))+i*5)%9*.03,{lite,kind:'almond'}));
    for(const l of s.landmarks){LOTS[l.kind](main,l,l.nameId);yield;}
    for(const f of s.fuel)campus.fuelStop?.(main,detail,f);
    for(const b of s.stops)campus.drawStop?.(main,detail,b,main.plate);
    for(const q of s.sets)campus.drawSet?.(main,detail,q);
    for(const b of s.barriers){
      // A gantry over the closed bridge names it.
      const at=frame({...b,yaw:b.yaw+Math.PI});barrier(main,b);
      for(const e of [-1,1])box(main.solid,at,e*b.half,3.1,.6,.3,6.2,.3,0x6f767a);box(main.solid,at,0,6.1,.6,b.half*2,.2,.2,0x6f767a,{bottom:true});
      board(main.names,at,b.nameId,-3.6,3.6,4.3,6,.75);yield;
    }
    for(const r of s.roads){paintRoad(r);yield;}
    if(s.surfaces.size)THEME.paveStrips({surf:0,quad(p,hex){if(cellOf({x:p[0][0],z:p[0][2]},CELL)!==k)return;const {solid}=main;solid.surf=this.surf;solid.quad(p,hex);solid.surf=0;}},[...s.surfaces],(p,room)=>insideOutline(p,layout.outline)&&!layout.roadNear(p,room-.05));
    yield;
    const list=paint.get(k)??[];for(let i=0;i<list.length;i+=3){main.solid.surf=list[i+2];main.solid.quad(list[i],list[i+1]);}main.solid.surf=0;
    for(const x of s.signals){
      keepClear(main.solid,x);drawSignals([x],()=>main);
      // The name of the street being crossed hangs from the signal arm.
      for(const h of x.heads){
        const cross=x.cluster.arms.find(a=>plateOf.has(a.run.name)&&Math.abs(Math.sin(Math.atan2(a.q.x-a.p.x,a.q.z-a.p.z)-h.yaw))>.6)?.run;if(!cross||h.reach<2.6)continue;
        const at=frame({x:h.pole.x,z:h.pole.z,yaw:h.yaw}),m=-h.reach/2+.5,w=Math.min(1.1,h.reach/2-.9);
        board(main.names,at,plateOf.get(cross.name),m-w,m+w,5.05,5.05+w*.5,.09);
      }
    }
    plates(s.nodes,main);
    const wires=[],swaying=[],tipping=[];poles(s.poles,main,wires,swaying);
    yield;
    for(const [b,kind] of [[main,'main'],[detail,'detail']])for(const name of ['solid','rooms','signs','lit','glow','names']){
      const mesh=b[name].mesh(materials[name]);if(!mesh)continue;
      for(const q of b[name].scooters??[])tipping.push({mesh:{geometry:mesh.geometry,from:q.from,to:q.to},x:q.x,z:q.z,fx:q.fx,fz:q.fz});for(const e of swaying)if(e[1].buffer===b[name])e[1].geometry=mesh.geometry;
      mesh.name=kind==='detail'?'detail':name;mesh.matrixAutoUpdate=false;cell.group.add(mesh);b[name]=null;yield;
    }
    const letters=new Buffer(true);for(const b of stamps.get(k)??[]){const u=(b.word??1)/words.length,v=u+1/words.length;flat(letters,b.x,b.z,b.yaw,b.w??1,b.l??2,.026,0xffffff,[[u,0],[v,0],[v,1],[u,1]]);}
    const paper=letters.mesh(materials.letters);if(paper){paper.geometry.deleteAttribute('color');cell.group.add(paper);}
    if(wires.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(wires,3));cell.group.add(new THREE.LineSegments(g,materials.wires));for(const e of swaying)if(e[1].buffer===wires)e[1].geometry=g;}
    if(cells.has(k)){loose.drop(k);drop(cells.get(k));}scene.add(cell.group);cells.set(k,cell);loose.add(k,{scooters:tipping,poles:swaying.filter(e=>e[1].geometry)});
  }
  function plates(nodes,main){
    for(const {p,arms} of nodes){
      if(arms.length<3)continue;
      // Two posts with different names at most; a corner of lanes only gets one.
      const shown=new Set(),most=arms.every(a=>a.minor)?1:2;let n=0;
      for(const post of namePosts(p,arms)){
        if(n>=most)break;if(n&&post.plates.every(q=>shown.has(q.name))||layout.roadNear(post,.2))continue;n++;
        box(main.solid,frame(post),0,1.9,0,.12,3.8,.12,0x6f767a);
        // Each plate points along its own street, away from the junction.
        post.plates.forEach(({name,yaw},i)=>{shown.add(name);board(main.names,frame({...post,yaw:yaw-Math.PI/2}),plateOf.get(name),.12,2.1,3.05-i*.62,3.55-i*.62,.03);});
      }
    }
  }
  // swaying collects what moves along when a pole is struck: [pole, points and their share].
  function poles(list,main,wires,swaying){
    const moves=(p,buffer,from,share)=>swaying.push([p,{buffer,from,share}]),shares=(b,from)=>{const v=b.position,out=[];for(let i=from;i<v.length/3;i++)out.push(v[i*3+1]/loose.high);return out;};
    list.forEach((p,i)=>{
      const s0=main.solid.position.length/3,l0=main.lit.position.length/3;
      if(p.mast){campus.drawMast?.(main.solid,main.lit,p);moves(p,main.solid,s0,shares(main.solid,s0));moves(p,main.lit,l0,shares(main.lit,l0));return;}
      const at=frame({x:p.x,z:p.z,yaw:0}),{solid,lit}=main,arm=frame({x:p.x,z:p.z,yaw:Math.atan2(-p.nx,-p.nz)});
      if(p.steel){// A steel lamp post: no wires along this street.
        for(const [y,w] of [[2.2,.2],[6.3,.14]])box(solid,at,0,y,0,w,4.4,w,0x7fa593);box(solid,arm,0,8.5,1.05,.1,.1,2.2,0x7fa593,{bottom:true});box(solid,arm,0,8.5,2.3,.3,.14,.8,0xb9c3bd,{bottom:true});
        lit.quad([arm(-.13,8.42,1.95),arm(.13,8.42,1.95),arm(.13,8.42,2.65),arm(-.13,8.42,2.65)].reverse(),0xffe9c0);moves(p,solid,s0,shares(solid,s0));moves(p,lit,l0,shares(lit,l0));return;
      }
      if(p.lamp){
        box(solid,arm,0,6.45,.95,.08,.08,1.9,0x7d8386,{bottom:true});box(solid,arm,0,6.5,1.95,.3,.12,.75,0x8b9296);
        lit.quad([arm(-.13,6.43,1.62),arm(.13,6.43,1.62),arm(.13,6.43,2.3),arm(-.13,6.43,2.3)].reverse(),0xffe9c0);
      }
      box(solid,at,0,4.2,0,.22,8.4,.22,0x9a9b96);box(solid,at,0,7.9,0,1.5,.1,.1,0x55585a,{bottom:true});box(solid,at,0,6.9,.28,.5,.7,.4,0x8b9296,{bottom:true});
      moves(p,solid,s0,shares(solid,s0));if(p.lamp)moves(p,lit,l0,shares(lit,l0));
      const q=p.next;if(!q)return;
      const sag=random(Math.round(p.x*3+p.z*7)+5000);
      for(const [off,h] of [[-.6,7.95],[-.2,7.9],[.6,7.95],[.4,7.3],[0,6.6],[.1,6.1]]){
        const a={x:p.x+off*p.nx,z:p.z+off*p.nz},b={x:q.x+off*q.nx,z:q.z+off*q.nz},drop=.25+sag()*.5;let last=[a.x,h,a.z];const w0=wires.length/3,H=h/loose.high;
        moves(p,wires,w0,[1,.75,.75,.5,.5,.25,.25,0].map(v=>v*H));moves(q,wires,w0,[0,.25,.25,.5,.5,.75,.75,1].map(v=>v*H));
        for(let k=1;k<=4;k++){const t=k/4,m=lerp(a,b,t),next=[m.x,h-Math.sin(Math.PI*t)*drop,m.z];wires.push(...last,...next);last=next;}
      }
      if(p.road.wide)return;
      for(let k=0;k<2;k++){const s=(sag()-.5)*12,h=6.4+sag()*1.5,to=[p.x-p.nx*p.span+p.nz*s,5.6+sag()*1.6,p.z-p.nz*p.span-p.nx*s];moves(p,wires,wires.length/3,[1,.5,.5,0].map(v=>v*h/loose.high));wires.push(p.x,h,p.z,(p.x+to[0])/2,(h+to[1])/2-.3,(p.z+to[2])/2,(p.x+to[0])/2,(h+to[1])/2-.3,(p.z+to[2])/2,...to);}
    });
  }

  // ---- Far tiles.
  const far=new Map(),put=(p,kind,item)=>{const k=cellOf(p,TILE);if(!far.has(k))far.set(k,{houses:[],trees:[],roads:[],walls:[],medians:[],deck:[],grounds:[],fences:[],stations:[]});far.get(k)[kind].push(item);};
  const tileFor=k=>{if(!far.has(k))far.set(k,{houses:[],trees:[],roads:[],walls:[],medians:[],deck:[],grounds:[],fences:[],stations:[]});return far.get(k);};
  function addBlock(block,lights=[]){
    for(const kind of ['buildings','props','corners','poles','trees','cars'])for(const x of block[kind])take(x,kind,x);
    for(const s of lights)take(s.p,'signals',s);
    const f=tileFor(block.key);f.houses.push(...block.buildings,...block.props);f.trees.push(...block.trees);
    cover.addBlock(block);light.addBlock(block);
  }
  // A cell can be dressed once every block its houses may come from is filled.
  const settled=k=>{const [i,j]=k.split(':').map(v=>Math.floor((Number(v)+.5)*CELL/BLOCK));for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)if(!layout.filled(a,b))return false;return true;};
  for(const w of layout.walls)put(w,'walls',w);
  for(const m of [...layout.medians,...layout.junction.lattice?[layout.junction.lattice]:[]])put(m,'medians',m);
  for(const g of layout.grounds)put(g,'grounds',g);for(const p of layout.shade.beds)put(p,'grounds',{kind:'shade',bed:p,x:p.x,z:p.z});for(const p of layout.shade.bays)put(p,'grounds',{kind:'shade',bay:p,x:p.x,z:p.z});for(const l of layout.tracks??[])put(l[l.length>>1],'grounds',{kind:'tracks',line:l});for(const f of layout.fences)put(f,'fences',f);
  // Streets are cut into pieces no longer than a third of a tile, for culling.
  for(const r of network.roads){const n=Math.ceil(distance(r.a,r.b)/90);for(let i=0;i<n;i++){const piece={half:r.half,a:i?lerp(r.a,r.b,i/n):r.a,b:i<n-1?lerp(r.a,r.b,(i+1)/n):r.b};put(lerp(piece.a,piece.b,.5),'roads',piece);}}
  for(const b of layout.barriers){const u={x:Math.sin(b.yaw),z:Math.cos(b.yaw)};put(b,'roads',{half:b.half,a:b.at,b:{x:b.at.x+u.x*24,z:b.at.z+u.z*24}});}
  for(const {at,piece} of deckPieces(layout))put(at,'deck',piece);
  for(const s of layout.stations)put(s.station,'stations',s);
  for(const c of layout.freeway.columns)put(c,'deck',{column:c});
  if(bank)for(const p of campus.bankParts?.(bank)??[])put(p,'deck',{bank:p.s,a:p});
  const rail=layout.rail;
  for(const c of rail.columns)put(c,'deck',{column:c,high:rail.y-1.7});
  const BACK={main:2.3,market:1.6,arcade:2.7,street:.15};
  function drawTile(k){
    // Four quarters of a tile are four meshes, so the ones off screen cost nothing.
    const f=far.get(k),group=new THREE.Group(),[bi,bj]=k.split(':').map(Number),quarters=Array.from({length:4},()=>{const q=new Buffer();q.lite=touch;return q;});
    let solid=quarters[0];const at4=q=>solid=quarters[(q.x>(bi+.5)*TILE?1:0)+(q.z>(bj+.5)*TILE?2:0)];
    for(const s of f.stations)campus.drawForecourt?.(at4(s.station),s);
    for(const b of f.houses){
      at4(b);if(b.kind==='school'){campus.classrooms?.(solid,b);continue;}if(b.kind==='shrine')continue;
      solid.surf=b.use==='works'?SURF.sheet:b.modern?SURF.modern:SURF.facade;
      const round=b.look==='round',back=round?2.3:BACK[b.look]??.1,inset=round?1.6:.12,h=(b.look==='market'?3.6:GROUND)+(b.floors-1)*3-.05,at=frame(b);
      box(solid,at,0,h/2,-back/2,b.w-inset*2,h,b.d-back-inset,b.wall);
    }
    for(const q of quarters)q.surf=SURF.plain;
    for(const g of f.grounds){at4(g.kind==='tracks'?g.line[0]:g);if(g.kind==='tracks')campus.drawTracks?.(solid,g.line);else if(g.kind==='shade')campus.drawShade?.(solid,g);else{if(['park','lawn','ball','lot'].includes(g.kind))solid.surf=SURF.grass;campus.drawGround?.(solid,g);solid.surf=SURF.plain;}}for(const x of f.fences){const q=at4(x);if(x.low)q.surf=SURF.leaf;campus.drawFence?.(q,x);q.surf=SURF.plain;}
    for(const t of f.trees)farTree(at4(t),frame({...t,yaw:0}),t.size,{lite:touch,school:t.fir});
    for(const m of f.medians)(m.lattice?campus.drawLattice:campus.drawStrip)?.(at4(m),m);
    for(const w of f.walls){at4(w);if(w.turf&&campus.drawLevee){campus.drawLevee(solid,w);continue;}
      const at=frame(w);solid.surf=SURF.rib;box(solid,at,0,2.1,0,w.w,4.2,w.d,0xb9b7ae);solid.surf=SURF.plain;box(solid,at,0,4.3,0,w.w,.25,w.d+.3,0xd6d3c8);
      front(solid,at,-w.w/2,w.w/2,.35,.75,w.d/2+.02,0xd9b23a);
      // Grass bank on the river side.
      if(w.bank!==false)solid.quad([at(w.w/2,3.4,-w.d/2),at(-w.w/2,3.4,-w.d/2),at(-w.w/2,-.05,-w.d/2-9),at(w.w/2,-.05,-w.d/2-9)],0x5f8a4b);
    }
    for(const d of f.deck){at4(d.column??d.station??d.a);
      if(d.bank){campus.drawBank(solid,bank,d.bank);continue;}
      if(d.column){
        const c=d.column,at=frame(c),h=d.high??(c.deck?c.deck-THICK-.9:DECK-THICK);box(solid,at,0,h/2,0,c.w,h,c.d,0xb4b2aa,{top:false});
        if(c.deck){box(solid,at,0,h+.2,0,8.6,1.4,2.1,0xaaa89f,{bottom:true});box(solid,at,0,h-.9,0,5,.9,2.1,0xa3a198,{bottom:true});}
        if(!d.high&&!c.deck&&distance(c,layout.junction.p)<80){
          box(solid,at,0,7.25,0,2.7,1,9,0x969690,{bottom:true});
          box(solid,at,0,.4,0,2.1,.8,2.7,0x858680);
        }
        if(d.high)box(solid,at,0,h+.3,0,8.4,1.6,2.4,0xa9a79f,{bottom:true});
        continue;
      }
      if(d.station){
        // Two platforms, glass sides and a curved roof over both tracks.
        const at=frame(d.station),y=rail.y,l=88;
        for(const s of [-1,1]){
          box(solid,at,s*6.6,y+.45,0,3.6,1.1,l,0xc9c6bd,{bottom:true});box(solid,at,s*8.3,y+2.6,0,.2,3.2,l,0x9fc0cc);solid.surf=SURF.plain;
          for(let z=-l/2+4;z<l/2;z+=16){box(solid,at,s*8.4,(y+5)/2,z,.7,y+5,.7,0xaeb4b6,{top:false});}
          const roof=(x0,y0,x1,y1)=>{solid.quad([at(s*x0,y+y0,l/2+2),at(s*x1,y+y1,l/2+2),at(s*x1,y+y1,-l/2-2),at(s*x0,y+y0,-l/2-2)],0xe3e8ea);solid.quad([at(s*x1,y+y1,l/2+2),at(s*x0,y+y0,l/2+2),at(s*x0,y+y0,-l/2-2),at(s*x1,y+y1,-l/2-2)],0xc3cacd);};
          roof(0,7.4,4.6,6.9);roof(4.6,6.9,9.3,5);
        }
        continue;
      }
      const len=distance(d.a,d.b),yaw=Math.atan2(d.b.x-d.a.x,d.b.z-d.a.z),half=d.half??layout.freeway.half,y0=d.y0??DECK,y1=d.y1??DECK,at=frame({x:(d.a.x+d.b.x)/2,z:(d.a.z+d.b.z)/2,yaw}),l=len/2+.3;
      const slab=(x0,x1,lo,hi,hex)=>{
        const v=(x,y,z)=>at(x,(z<0?y0:y1)+y,z*l);
        solid.quad([v(x0,hi,1),v(x1,hi,1),v(x1,hi,-1),v(x0,hi,-1)],hex);solid.quad([v(x0,lo,-1),v(x1,lo,-1),v(x1,lo,1),v(x0,lo,1)],hex);
        solid.quad([v(x1,lo,1),v(x1,lo,-1),v(x1,hi,-1),v(x1,hi,1)],hex);solid.quad([v(x0,lo,-1),v(x0,lo,1),v(x0,hi,1),v(x0,hi,-1)],hex);
      };
      slab(-half,half,-THICK,0,d.high?0xa5a39a:d.half?0x4a5057:0x9fa09a);for(const s of [-1,1])slab(s*half-.25,s*half+.25,0,1.1,d.half?0xd9d6cc:0xc4c2ba);
      if(d.high||!d.half&&!d.rail)for(const s of [-1,1])campus.drawNoiseWall?.(solid,(x,y,z)=>at(x,(z<0?y0:y1)+y,z*l),s*half,l*2,d.high?0x9db3a2:0x4f7f5d);
      if(d.high){slab(-2.6,2.6,-1.9,-.9,0x98968d);if(Math.round(d.a.x)%2===0){box(solid,at,half-.3,y0+5,0,.14,8,.14,0x9aa1a4,{top:false});box(solid,at,half-1.3,y0+9,0,2.2,.12,.2,0xc3c8ca);}continue;}
      if(d.rail){for(const x of [-2.8,-1.4,1.4,2.8])slab(x-.08,x+.08,0,.2,0x8d8f90);slab(-1.6,1.6,-2,-.9,0xb4b2aa);continue;}
      if(!d.half&&Math.round(d.a.x)%2===0&&!bank?.fenced(d.a))slab(-half+1,half-1,-1.9,-.9,0xb4b2aa);
      // Girders under the deck.
      if(!d.half)for(const x of [-13,-7.8,-2.6,2.6,7.8,13])slab(x-.4,x+.4,-1.75,-.9,0x9b998f);
      if(d.half&&y0>3)for(const s of [-1,1])box(solid,at,s*(half-1),y0/2-.5,0,1.4,y0-1,1.6,0xb4b2aa,{top:false});
      if(d.tower){for(const s of [-1,1])box(solid,at,s*(half+.8),20,0,1.2,40,1.6,0xc9402f);for(const y of [15,37])box(solid,at,0,y,0,half*2+2,1.6,1.4,0xc9402f,{bottom:true});}
    }
    // Paving in small squares: one floor drawn as a few kilometre-long triangles
    // shows seams of grass close to the car. The rim keeps the big floor underneath.
    const STEP=TILE/6;for(const q of quarters)q.surf=SURF.cement;
    for(let u=0;u<6;u++)for(let v=0;v<6;v++){
      const x0=bi*TILE+u*STEP,z0=bj*TILE+v*STEP,c=[[x0,z0+STEP],[x0+STEP,z0+STEP],[x0+STEP,z0],[x0,z0]];
      if(c.every(([x,z])=>insideOutline({x,z},layout.outline))&&!layout.outline.some(q=>q.x>x0&&q.x<x0+STEP&&q.z>z0&&q.z<z0+STEP))at4({x:x0+1,z:z0+1}).quad(c.map(([x,z])=>[x,-.05,z]),0x908e86);
    }
    for(const q of quarters){const mesh=q.mesh(materials.far);if(mesh)group.add(mesh);}
    if(f.roads.length)group.add(roadSurface(f.roads).mesh(materials.road));
    scene.add(group);
    return {group,x:(bi+.5)*TILE,z:(bj+.5)*TILE};
  }

  // ---- Ground: town floor, grass beyond the wall and the river to the north and east.
  const shape=(points,hex,y)=>{
    const v=[],n=[];for(const t of fillPolygon(points))for(const p of [...t].reverse()){v.push(p.x,y,p.z);n.push(0,1,0);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
    const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:hex}));m.matrixAutoUpdate=false;scene.add(m);return m;
  };
  const line=layout.outline,cx=line.reduce((s,p)=>s+p.x,0)/line.length,cz=line.reduce((s,p)=>s+p.z,0)/line.length;
  // In squares of a few hundred metres: two kilometre-long triangles are so imprecise that, seen
  // from low down, the grass came up through the streets.
  const grass=new THREE.Mesh(new THREE.PlaneGeometry(9000,9000,24,24),new THREE.MeshLambertMaterial({color:0x6d8f57}));grass.rotation.x=-Math.PI/2;grass.position.set(cx,-.2,cz);scene.add(grass);
  // Paved ground between the houses, lit and shaded like the streets.
  const floor=new Buffer();floor.surf=SURF.cement;for(const [a,b,c] of fillPolygon(line)){const p=[c,b,a].map(q=>[q.x,-.09,q.z]);floor.quad([...p,p[2]],0x908e86);}
  const town=floor.mesh(materials.far);town.matrixAutoUpdate=false;scene.add(town);
  // Grass and water of the old flood channel, inside the wall.
  for(const g of layout.greens)shape(g,0x6d8f57,-.03);
  const water=[shape(network.river,0x5f8ea3,-.13),...layout.pools.map(l=>shape(l,0x5f8ea3,-.01))];

  scene.background=new THREE.Color();scene.fog=new THREE.Fog(0xffffff,farRange*.3,farRange);
  const hemi=new THREE.HemisphereLight(0xffffff,0x777777,2),sun=new THREE.DirectionalLight(0xffffff,2);
  light.sky.scale.setScalar(farRange*1.25/190);
  // The sky goes last, so its clouds are only worked out where nothing stands in front.
  light.sky.renderOrder=9;
  const horizon=makeHorizon(farRange*1.15),train=makeTrain(scene,layout.rail);horizon.mesh.renderOrder=10;scene.add(hemi,sun,light.sky,horizon.mesh);

  let redo=false,job=null,jobKey='',mode='morning',dark=0,lift=0,hemiAt=1,sight=farRange;const base=new THREE.Color(),FLASH=new THREE.Color(0xb9c3ea);
  let at=null;const sunAt=new THREE.Vector3(),seenCell=(p,range,use)=>{const r=Math.ceil(range/CELL),ci=Math.floor(p.x/CELL),cj=Math.floor(p.z/CELL);for(let i=ci-r;i<=ci+r;i++)for(let j=cj-r;j<=cj+r;j++){const d=Math.hypot((i+.5)*CELL-p.x,(j+.5)*CELL-p.z);if(d<range)use(key(i,j),d);}};
  const drop=c=>{scene.remove(c.group);c.group.traverse(o=>o.geometry?.dispose());};
  function work(p,budget){
    const until=performance.now()+budget;
    do{
      if(!job){
        let best=null;seenCell(p,nearRange+38,(k,d)=>{if(stock.has(k)&&!cells.has(k)&&(!best||d<best.d)&&settled(k))best={k,d};});
        // Nothing missing: cells modelled for another level are made again, one by one.
        if(!best&&redo)seenCell(p,nearRange+38,(k,d)=>{const c=cells.get(k);if(c&&c.finely!==finely&&(!best||d<best.d))best={k,d};});
        if(!best){redo&&=[...cells.values()].some(c=>c.finely!==finely);return true;}
        jobKey=best.k;job=build(jobKey);
      }
      if(job.next().done)job=null;
    }while(performance.now()<until);
    return false;
  }
  // Whether the streets around p are filled in and the cell under it is dressed; if not,
  // the picture may wait a little longer rather than show bare ground.
  const ready=p=>{
    const i=Math.floor(p.x/BLOCK),j=Math.floor(p.z/BLOCK);for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)if(!layout.filled(a,b))return false;
    let done=true;seenCell(p,CELL*.75,k=>{if(stock.has(k)&&!cells.has(k))done=false;});return done;
  };
  return {
    // Another level: what is there is made again, all at once behind a loading screen. tune: how
    // finish.js shares the light between sky and sun.
    shape(next,now){if(next===finely)return;finely=next;redo=true;if(now&&at)this.settle(at);},tune,cells,tiles,hemi,sun,sunAt,
    ready,group:scene,materials,light,cover,loose,train,horizon,addBlock,reach:farRange+TILE*.75,
    stats:()=>({cells:cells.size,tiles:tiles.size,buildings:layout.buildings.length,stock:stock.size}),
    // Finish everything around a point, for arrivals behind a loading screen.
    settle(p){for(let n=0;n<4000&&!work(p,50);n++);this.update(p,null,0);},
    // What a market nearby draws comes off the allowance of the fronts and the small things.
    market:0,update(p,facing,budget=touch?3:4){
      at=p;if(budget)work(p,budget);
      light.move(p,mode);
      light.sky.position.set(p.x,0,p.z);horizon.mesh.position.set(p.x,0,p.z);if(facing)light.uniforms.uCar.value.set(p.x,p.z,facing.fx,facing.fz);
      for(const [k,c] of cells){
        const d=Math.hypot(c.x-p.x,c.z-p.z);
        if(d>nearRange+130){loose.drop(k);drop(c);cells.delete(k);continue;}
        c.group.visible=d<nearRange+30;
        for(const m of c.group.children)if(m.name==='detail')m.visible=d<[touch?30:88,touch?60:120,touch?88:150][finely]+CELL*.6;else if(m.name==='lit')m.visible=dark>.1;
      }
      // The fronts near the car share one allowance, and the small things on them another: where
      // the streets are densest, the cells farthest ahead show the plain town behind them.
      {
        const [least,most,things]=touch?[[20000,58000,25000],[40000,90000,60000],[60000,160000,160000]][finely]:[[80000,132000,70000],[120000,260000,220000],[200000,600000,600000]][finely];let room=most-this.market;const ahead=[],size=m=>m.geometry.index?m.geometry.index.count/3:m.geometry.attributes.position.count/3;
        for(const c of cells.values()){
          if(!c.group.visible)continue;
          // Wholly behind the camera, but still inside its generous bounds: no small things there.
          const x=c.x-p.x,z=c.z-p.z,back=facing&&x*facing.fx+z*facing.fz+CELL/2*(Math.abs(facing.fx)+Math.abs(facing.fz))<-12;
          if(back){for(const m of c.group.children)if(m.name==='detail'||m.name==='rooms')m.visible=false;}else{for(const m of c.group.children)if(m.name==='rooms')m.visible=true;ahead.push([Math.hypot(x,z),c]);}
        }
        ahead.sort((a,b)=>a[0]-b[0]);
        for(const [d,c] of ahead)for(const m of c.group.children)if(m.name==='solid'){room-=size(m);if(room<least&&d>CELL*1.3){c.group.visible=false;room+=size(m);}}
        room=Math.min(things-this.market*(touch?1.2:.5),room);
        for(const [d,c] of ahead)for(const m of c.group.children)if(m.name==='detail'&&m.visible){room-=size(m);if(room<0&&d>CELL*.45)m.visible=false;}
      }
      const r=Math.ceil(farRange/TILE),ci=Math.floor(p.x/TILE),cj=Math.floor(p.z/TILE);let made=0;
      for(let i=ci-r;i<=ci+r;i++)for(let j=cj-r;j<=cj+r;j++){
        const k=key(i,j);if(!far.has(k)||tiles.has(k)||Math.hypot((i+.5)*TILE-p.x,(j+.5)*TILE-p.z)>farRange+TILE*.7)continue;
        if(!layout.filled(i,j))continue;
        if(made++&&budget)break;
        tiles.set(k,drawTile(k));
      }
      for(const [k,t] of tiles){const d=Math.hypot(t.x-p.x,t.z-p.z);if(d>farRange+TILE*1.4){drop(t);tiles.delete(k);}else t.group.visible=d<sight+TILE*.7;}
    },
    // w: one of the weathers in weather.js.
    setTimeOfDay(next,w){
      mode=next;lift=0;const night=mode==='night',p=TIME_OF_DAY[mode],tone=new THREE.Color(night?w.veil===1?0x262d36:0x10151f:w.tone),grey=(hex,shade=1)=>new THREE.Color(hex).lerp(tone.clone().multiplyScalar(shade),w.grey).getHex();
      dark=night?1:Math.max(mode==='evening'?.55:0,w.lamps);
      const back=grey(night?0x141b2e:p.background),top=grey(night?0x050a16:p.skyTop,w.veil===1?1:1-w.storm*.35);
      base.setHex(back);scene.background.copy(base);light.set(mode,p.sunPosition,top,back,w,dark);horizon.set(back,mode,dark*(1-w.grey*.55),Math.min(1,w.grey*.35+w.veil));horizon.mesh.visible=w.veil<1;train.light(dark);
      sight=Math.min(farRange*w.sight,w.cap);scene.fog.color.copy(base);scene.fog.near=w.veil===1?2:sight*(w.grey?.15:.3);scene.fog.far=sight;
      hemi.color.setHex(night?0x9fc4ea:p.hemi);hemi.groundColor.setHex(night?0x1a2735:p.ground);hemi.intensity=hemiAt=(night?1.15:p.intensity[0])*(1-w.dim)*tune.hemi;
      sun.color.setHex(night?0x9bb8ff:p.sun);sun.intensity=(night?.5:p.intensity[2])*(1-w.sun)*tune.sun;sun.position.set(...(night?[-90,140,60]:p.sunPosition)).add(sun.target.position);sunAt.copy(sun.position).sub(sun.target.position);
      materials.road.color.setHex(night?0x2b323d:p.road).multiplyScalar(1-w.damp*.35);materials.road.userData.street.uDry.value=1/(1-w.damp*.35);
      for(const m of [materials.solid,materials.rooms,materials.far,materials.road]){m.userData.street.uSky.value.copy(base);m.userData.street.uNight.value=dark;}
      materials.signs.color.setHex(night?0xffffff:0xeeeeee);materials.names.color.setHex(night?0xc8c8c8:0xffffff);materials.lit.color.setHex(night?0xffffff:0x9a9a9a).multiplyScalar(night?tune.lit:1);
      for(const m of water)m.material.color.setHex(night?0x1b2c40:mode==='evening'?0xa58b86:0x5f8ea3).lerp(tone,w.grey*.5);
    },
    // Lightning: k 0..1 lights the clouds near the stroke, and with full also lifts the
    // streets a little. A tint of what is there, never a white screen.
    flash(k,full,dir){
      if(!k&&!lift)return;lift=k;const u=light.sky.material.uniforms,own=full?k*.3:0;
      u.uFlash.value=k*(full?1:.45);if(dir)u.uBolt.value.copy(dir);
      scene.background.copy(base).lerp(FLASH,own);scene.fog.color.copy(scene.background);u.uLow.value.copy(scene.background);hemi.intensity=hemiAt*(1+own*2.4);
    },
    get view(){return {sight,dark,hemi:hemi.intensity};},
    dispose(){light.dispose();for(const m of Object.values(materials)){m.map?.dispose();m.dispose();}}
  };
}
