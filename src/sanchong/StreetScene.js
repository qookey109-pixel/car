// Procedural Sanchong street scenery. Geometry is merged per 80 m cell so only
// nearby blocks are drawn; small clutter (window cages, scooters, parked cars)
// sits in 48 m cells drawn only close to the car. Textures are runtime canvases.
import {buildAmbientLight} from '../street/ambientLight.js';
import * as THREE from 'three';
import {TIME_OF_DAY} from '../world/CityDaylight.js';
import {distance,distanceToSegment,lerp} from './courses.js';
import {SHOPS,corners,random} from './layout.js';
import {Buffer,SURF,box,flat,frame,front,streetMaterial,extrude,wheelFace} from './meshKit.js';
import {drawSignals} from '../street/agents.js';

export const CELL=80;
export const DETAIL_CELL=48;
const VIEW=150;
// Sign atlas: 36 horizontal boards on top, 32 vertical blades underneath, then
// 16 street-name plates.
const BOARD_COLORS=['#c8342c','#1f6b45','#1d4f91','#d9791f','#7a2e6e','#0f7c80','#b12a5b','#3a3f45'];
const SHEET_H=1152;
const atlasUV=(x,y,w,h)=>[[x/2048,1-(y+h)/SHEET_H],[(x+w)/2048,1-(y+h)/SHEET_H],[(x+w)/2048,1-y/SHEET_H],[x/2048,1-y/SHEET_H]];
export const boardUV=i=>atlasUV((i%4)*512+2,Math.floor(i/4)*64+2,508,60);
export const bladeUV=i=>atlasUV(i*64+2,578,60,444);
// Street-name plates: eight across, two rows, under the blades.
export const plateUV=i=>atlasUV((i%8)*256+2,1024+Math.floor(i/8)*64+2,252,60);
export const TEMPLE_SIGN=32;
const FONT='"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
export function signAtlas({shops,temples,plates}){
  const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=SHEET_H;
  const g=canvas.getContext('2d');g.textAlign='center';g.textBaseline='middle';
  [...shops,...temples].forEach((text,i)=>{
    const x=(i%4)*512,y=Math.floor(i/4)*64,style=i%4;
    const temple=i>=TEMPLE_SIGN,base=BOARD_COLORS[(i*3)%BOARD_COLORS.length];
    g.fillStyle=temple?'#a81f1c':style===1?'#fff4d8':style===3?'#f7f7f2':base;g.fillRect(x,y,512,64);
    // Trim stripes, like the lit boxes over real shopfronts.
    if(style===2){g.fillStyle='#ffd34d';g.fillRect(x,y+52,512,8);}
    if(style===3){g.fillStyle=base;g.fillRect(x,y,512,10);g.fillRect(x,y+54,512,10);g.fillRect(x+8,y+14,56,36);}
    g.fillStyle=temple?'#ffd76a':style===1?'#b3261e':style===3?'#1c2733':'#fffaf0';
    g.font=`bold ${style===2?40:44}px ${FONT}`;g.fillText(text,x+(style===3?292:256),y+(style===2?28:34),style===3?420:490);
  });
  shops.forEach((text,i)=>{
    const x=i*64,light=i%3===0;
    g.fillStyle=light?'#ffe9a8':BOARD_COLORS[(i+3)%BOARD_COLORS.length];g.fillRect(x,576,64,448);
    g.fillStyle=light?'#a3231c':'#ffffff';g.font=`bold 50px ${FONT}`;
    const chars=[...text].slice(0,7),step=430/chars.length;
    chars.forEach((ch,j)=>g.fillText(ch,x+32,586+step*(j+.5),56));
  });
  plates.forEach((text,i)=>{
    const x=(i%8)*256,y=1024+Math.floor(i/8)*64;
    g.fillStyle='#0d6b43';g.fillRect(x,y,256,64);
    g.strokeStyle='#f3f7f2';g.lineWidth=4;g.strokeRect(x+5,y+5,246,54);
    g.fillStyle='#ffffff';g.font=`bold 42px ${FONT}`;g.fillText(text,x+128,y+35,232);
  });
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}
// Road paint atlas: one 128 px column per marking, read from far to near.
export function paintAtlas(words){
  const canvas=document.createElement('canvas');canvas.width=128*words.length;canvas.height=640;
  const g=canvas.getContext('2d');g.textAlign='center';g.textBaseline='middle';g.fillStyle=g.strokeStyle='#f4f1e4';
  words.forEach((word,i)=>{
    const x=i*128+64;
    if(word==='scooter'){
      g.lineWidth=14;
      for(const y of [170,470]){g.beginPath();g.arc(x,y,38,0,Math.PI*2);g.stroke();}
      g.fillRect(x-22,190,44,250);g.fillRect(x-52,215,104,18);
      return;
    }
    const chars=[...word],step=620/chars.length;
    chars.forEach((ch,j)=>{g.save();g.translate(x,10+step*(j+.5));g.scale(1,Math.min(1.7,step/104));g.font=`bold 104px ${FONT}`;g.fillText(ch,0,0);g.restore();});
  });
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

export function scooter(buffer,at,x,z,paint,along){
  // Real scooter size (about 1.75 m long), so the streets read at 1:1. Front is +z.
  const p=along?(a,y,c)=>at(x+c,y,z-a):(a,y,c)=>at(x+a,y,z+c);
  // A closed side profile (z, y; counter-clockwise from +x) with a width at each point.
  const shell=(points,hex)=>{
    const n=points.length;
    for(let i=0;i<n;i++){const [z0,y0,w0]=points[i],[z1,y1,w1]=points[(i+1)%n];if(y0+y1>.75)buffer.quad([p(w0,y0,z0),p(w1,y1,z1),p(-w1,y1,z1),p(-w0,y0,z0)],hex);}
    for(let i=1;i<n-1;i+=2){const c=points[Math.min(i+2,n-1)],q=[points[0],points[i],points[i+1],c];buffer.quad(q.map(([a,b,w])=>p(-w,b,a)),hex);buffer.quad(q.reverse().map(([a,b,w])=>p(w,b,a)),hex);}
  };
  shell([[-.86,.72,.13],[-.05,.74,.17],[0,.34,.17],[-.7,.42,.14]],paint);
  shell([[-.84,.86,.12],[.04,.88,.15],[-.02,.74,.15],[-.86,.72,.12]],0x1b1c1f);
  shell([[.42,1.02,.16],[.6,1,.17],[.86,.44,.11],[.5,.32,.17]],paint);
  buffer.quad([p(-.16,.34,-.02),p(-.16,.34,.54),p(.16,.34,.54),p(.16,.34,-.02)],0x33363a);
  for(const [z0,z1,y0,y1] of [[.4,.5,1,1.1]]){buffer.quad([p(-.33,y0,z0),p(-.33,y1,z0),p(.33,y1,z0),p(.33,y0,z0)],0x22252a);buffer.quad([p(.33,y0,z1),p(.33,y1,z1),p(-.33,y1,z1),p(-.33,y0,z1)],0x22252a);buffer.quad([p(-.33,y1,z0),p(-.33,y1,z1),p(.33,y1,z1),p(.33,y1,z0)],0x3a3e44);}
  buffer.quad([p(.1,.76,.79),p(.1,.9,.72),p(-.1,.9,.72),p(-.1,.76,.79)],0xf1ead2);
  buffer.quad([p(-.1,.6,-.86),p(-.1,.7,-.88),p(.1,.7,-.88),p(.1,.6,-.86)],0xb8261f);
  for(const c of [-.6,.68])for(const side of [-1,1])wheelFace(buffer,(a,b)=>p(side*.07,.255+b,c+a),.27,0x17181a,side>0);
}
export const SCOOTERS=[0xc23b32,0x2f6fb3,0x2c2f33,0xe8e4da,0x4f9a6a,0x8a8f96];
const CARS=[0xd9dcdf,0x2b2f36,0x9aa1a8,0x7d1f24,0x26466d,0xeeeae0];
const AWNINGS=[0x3f7d68,0x4c6f9e,0xa8473c,0xb7bbb4];

export function parkedCar(buffer,c){
  // Same body as the moving cars, turned so its length runs along the kerb.
  const lot=frame(c),at=(x,y,z)=>lot(z*.95,y,-x),paint=CARS[c.paint];
  extrude(buffer,at,[[-2.05,.34],[-2.1,.66],[-1.15,.86],[1.35,.9],[2.02,.84],[2.08,.4]],.86,paint,.8);
  extrude(buffer,at,[[-1.12,.86],[-.42,1.37],[1.2,1.36],[1.72,.88]],.78,0x26333d,.66);
  extrude(buffer,at,[[-.42,1.36],[-.2,1.44],[.95,1.42],[1.2,1.34]],.66,paint,.62);
  for(const x of [-.6,.6]){box(buffer,at,x,.64,-2.06,.36,.14,.08,0xe8e2cc);box(buffer,at,x,.7,2.06,.34,.16,.07,0xa8231c);}
  for(const z of [-1.3,1.28])for(const s of [-1,1])wheelFace(buffer,(a,b)=>at(s*.875,.32+b,z+a),.32,0x191b1e,s>0);
}

export function shopHouse(cell,detail,b,index){
  const {solid,signs,lit}=cell,at=frame(b),rand=random(index*97+13);
  const w=b.w-.06,d=b.d,arcade=Math.min(2.6,d*.4),ground=3.2,upper=(b.floors-1)*3,top=ground+upper,face=d/2;
  const trim=0x8f877c,shade=0x6f675e,iron=rand()<.5?0xd3d6d2:0x6c7174;
  const skin=index%4?SURF.tile:SURF.stain;
  solid.surf=skin;
  box(solid,at,0,ground/2,-arcade/2,w,ground,d-arcade,shade);
  for(const x of [-w/2+.17,w/2-.17])box(solid,at,x,ground/2,face-.17,.34,ground,.34,b.wall);
  solid.surf=SURF.pave;
  solid.quad([at(-w/2,.03,face),at(w/2,.03,face),at(w/2,.03,face-arcade),at(-w/2,.03,face-arcade)],index%3?0xc3a18a:0xb58a86);
  solid.surf=SURF.plain;
  const inner=face-arcade+.02;
  if(b.shutter){
    front(solid,at,-w/2+.4,w/2-.4,0,2.6,inner,0x9aa3a8);
    for(let y=.3;y<2.6;y+=.45)front(solid,at,-w/2+.4,w/2-.4,y,y+.05,inner+.01,0x70787d);
  }else{
    solid.surf=SURF.glass;front(solid,at,-w/2+.35,w/2-.35,0,2.45,inner,0x2f4a52);solid.surf=SURF.plain;
    front(solid,at,-.04,.04,0,2.45,inner+.01,0xb9c2c4);
    front(lit,at,-w/2+.5,w/2-.5,.9,2.25,inner+.02,0xffd9a0);
  }
  solid.surf=skin;if(upper>0)box(solid,at,0,ground+upper/2,0,w,upper,d,b.wall,{bottom:true});solid.surf=SURF.plain;
  const columns=w>5.2?2:1,span=(w-.5)/columns,wide=Math.min(2.1,span-.45);
  for(let floor=0;floor<b.floors-1;floor++){
    const y=ground+floor*3;
    // Tile band between storeys.
    front(solid,at,-w/2,w/2,y+2.86,y+3,face+.012,trim);
    for(let c=0;c<columns;c++){
      const x=-w/2+.25+span*(c+.5),x0=x-wide/2,x1=x+wide/2;
      front(solid,at,x0-.1,x1+.1,y+.82,y+2.38,face+.015,trim);
      solid.surf=SURF.glass;front(solid,at,x0,x1,y+.92,y+2.28,face+.03,0x33475c);solid.surf=SURF.plain;
      if(rand()<.5)front(lit,at,x0,x1,y+.92,y+2.28,face+.045,rand()<.5?0xffdc9e:0xcfe4ff);
    }
    // 鐵窗: a barred cage that sticks out from the wall.
    if(b.grille&&floor>0||b.grille&&b.sign<0){
      const x0=-w/2+.3,x1=w/2-.3,z=face+.42,buffer=detail.solid;
      for(let x=x0;x<=x1+.01;x+=(x1-x0)/7)front(buffer,at,x-.022,x+.022,y+.72,y+2.42,z,iron);
      for(const gy of [y+.72,y+2.36])front(buffer,at,x0,x1,gy,gy+.07,z+.005,iron);
      buffer.quad([at(x0,y+2.5,z),at(x1,y+2.5,z),at(x1,y+2.6,face),at(x0,y+2.6,face)],0xaab0ad);
      buffer.quad([at(x0,y+.72,face),at(x1,y+.72,face),at(x1,y+.72,z),at(x0,y+.72,z)],iron);
      buffer.quad([at(x1,y+.72,z),at(x1,y+.72,face),at(x1,y+2.5,face),at(x1,y+2.5,z)],iron);
      buffer.quad([at(x0,y+.72,face),at(x0,y+.72,z),at(x0,y+2.5,z),at(x0,y+2.5,face)],iron);
    }
    if(b.balcony&&floor===b.floors-2){
      box(solid,at,0,y+.12,face+.3,w-.2,.14,.6,trim,{bottom:true,back:false});
      front(solid,at,-w/2+.12,w/2-.12,y+.95,y+1.03,face+.58,0x5d6266);
    }
    if(rand()<.55){
      const x=(rand()<.5?-1:1)*(w/2-.6);
      box(detail.solid,at,x,y+.45,face+.55,.72,.46,.34,0xe3e6e4,{bottom:true});
      front(detail.solid,at,x-.2,x+.2,y+.27,y+.63,face+.73,0x555b60);
    }
  }
  box(solid,at,0,top+.22,face-.12,w,.44,.22,trim);
  // Rooftop additions in painted sheet metal.
  if(b.shed){
    const roof=[0x5f8f7a,0x6d86a8,0x9a4f45,0xb4b8b2][index%4];
    box(solid,at,0,top+.75,-d*.1,w*.86,1.5,d*.66,0xbfc0ba);
    solid.quad([at(-w*.47,top+1.5,d*.28),at(w*.47,top+1.5,d*.28),at(w*.47,top+2.1,-d*.45),at(-w*.47,top+2.1,-d*.45)],roof);
  }else if(b.tank){
    box(solid,at,w*.2,top+.25,-d*.2,1.3,.5,1.3,shade);
    box(solid,at,w*.2,top+1.15,-d*.2,1.05,1.3,1.05,0xd4dade);
    box(solid,at,w*.2,top+1.88,-d*.2,.55,.18,.55,0xb8c0c5);
  }
  if(b.awning>=0){
    const hex=AWNINGS[b.awning],x0=-w/2,x1=w/2,z=face+.8;
    solid.quad([at(x0,2.72,z),at(x1,2.72,z),at(x1,3.08,face),at(x0,3.08,face)],hex);
    solid.quad([at(x0,3.08,face),at(x1,3.08,face),at(x1,2.72,z),at(x0,2.72,z)],shade);
    front(solid,at,x0,x1,2.56,2.72,z,hex);
  }
  if(b.sign>=0)front(signs,at,-w/2+.08,w/2-.08,ground-.08,ground+.9,face+.22,0xffffff,boardUV(b.sign));
  if(upper>0)for(const [id,x,low] of [[b.blade,-w/2+.25,ground+1],[b.blade2,w/2-.25,ground+2.2]]){
    if(id<0)continue;
    const y0=low,y1=Math.min(top+.4,y0+3),z0=face+.14,z1=face+.82,uv=bladeUV(id);
    if(y1-y0<1.6)continue;
    signs.quad([at(x+.05,y0,z1),at(x+.05,y0,z0),at(x+.05,y1,z0),at(x+.05,y1,z1)],0xffffff,uv);
    signs.quad([at(x-.05,y0,z0),at(x-.05,y0,z1),at(x-.05,y1,z1),at(x-.05,y1,z0)],0xffffff,uv);
  }
  // Cloth banner on a pole at the curb.
  if(b.banner>=0){
    const x=w/2-.9,z=face+.45,uv=bladeUV(b.banner);
    box(detail.solid,at,x,1.2,z,.05,2.4,.05,0xb9bec0);
    front(detail.signs,at,x+.04,x+.5,.55,2.35,z,0xffffff,uv);
    detail.signs.quad([at(x+.5,.55,z-.005),at(x+.04,.55,z-.005),at(x+.04,2.35,z-.005),at(x+.5,2.35,z-.005)],0xffffff,uv);
  }
  // Scooters parked along the road edge, nose to tail.
  for(let i=0;i<b.curb;i++){
    const x=-b.w/2+1.05+i*1.9;
    scooter(detail.solid,at,x,face+.45,SCOOTERS[(index+i*5)%6],true);
  }
  for(let i=0;i<b.scooters;i++){
    const x=-w/2+.9+i*.85;
    if(x>w/2-.6)break;
    scooter(detail.solid,at,x,face-arcade*.5,SCOOTERS[(index+i)%6],false);
  }
}

// A small neighbourhood Tudigong temple: the block's landmark.
export function temple(cell,lot){
  const {solid,signs,lit}=cell,at=frame(lot),red=0xa8261f,gold=0xd9a93a,tile=0x1f6a58;
  box(solid,at,0,.2,0,lot.w,.4,lot.d,0xb9b2a4);
  box(solid,at,0,2,-lot.d*.2,lot.w-1.2,3.2,lot.d*.55,0xc4432f);
  for(const x of [-lot.w/2+.7,-1.3,1.3,lot.w/2-.7])box(solid,at,x,2,lot.d/2-.8,.32,3.2,.32,red);
  front(solid,at,-.9,.9,.4,2.7,-lot.d*.2+lot.d*.275+.02,0x3a0f0c);
  front(lit,at,-.7,.7,.6,2.1,-lot.d*.2+lot.d*.275+.04,0xffb866);
  const half=lot.w/2+.35,eave=3.8,ridge=5.5,zf=lot.d/2+.1,zb=-lot.d/2-.1;
  solid.quad([at(-half,eave,zf),at(half,eave,zf),at(half*.82,ridge,0),at(-half*.82,ridge,0)],tile);
  solid.quad([at(half,eave,zb),at(-half,eave,zb),at(-half*.82,ridge,0),at(half*.82,ridge,0)],tile);
  solid.quad([at(half,eave,zf),at(half,eave,zb),at(half*.82,ridge,0),at(half*.82,ridge,0)],red);
  solid.quad([at(-half,eave,zb),at(-half,eave,zf),at(-half*.82,ridge,0),at(-half*.82,ridge,0)],red);
  solid.quad([at(-half,eave,zb),at(half,eave,zb),at(half,eave,zf),at(-half,eave,zf)],red);
  box(solid,at,0,ridge+.12,0,half*1.66,.24,.3,gold);
  for(const x of [-half*.82,half*.82]){box(solid,at,x,ridge+.42,0,.3,.5,.3,gold);box(solid,at,x*1.14,ridge+.72,0,.5,.18,.2,gold,{bottom:true});}
  front(signs,at,-1.5,1.5,3.05,3.62,lot.d/2-.55,0xffffff,boardUV(lot.sign??TEMPLE_SIGN));
  for(const x of [-2.2,2.2])box(solid,at,x,3,lot.d/2-.5,.45,.55,.45,0xd8321f,{bottom:true});
}

export function barrier(cell,b){
  const at=frame(b),n=Math.max(3,Math.round(b.w/1.1)),w=b.w/n;
  for(let i=0;i<n;i++)box(cell.solid,at,-b.w/2+w*(i+.5),.55,0,w-.04,1.1,b.d,i%2?0xf4f1e6:0xe8762c);
}

export function roadSurface(roads){
  const surface=new Buffer();surface.surf=SURF.asphalt;
  const joints=new Map();
  for(const r of roads){
    const len=distance(r.a,r.b),yaw=Math.atan2(r.b.x-r.a.x,r.b.z-r.a.z);
    flat(surface,(r.a.x+r.b.x)/2,(r.a.z+r.b.z)/2,yaw,r.half*2,len,.006,0xffffff);
    for(const p of [r.a,r.b]){
      const k=p.x.toFixed(1)+':'+p.z.toFixed(1),old=joints.get(k);
      if(!old||old.half<r.half)joints.set(k,{p,half:r.half});
    }
  }
  for(const {p,half} of joints.values())for(let i=0;i<20;i++){
    const a=i/20*Math.PI*2,b=(i+1)/20*Math.PI*2;
    const v=t=>[p.x+Math.sin(t)*half,.006,p.z+Math.cos(t)*half];
    surface.quad([[p.x,.006,p.z],v(a),v(b),v(b)],0xffffff);
  }
  return surface;
}

// Lane paint that stops at junctions, zebra crossings and 紅線 along the lanes.
// count: only the first so many roads are painted; the rest are neighbours to stop at.
export function markings(layout,paint,count=Infinity){
  const roads=layout.roads,boxes=[];
  const inOther=(p,self,margin=0)=>roads.some(o=>o!==self&&distanceToSegment(p,o.a,o.b)<o.half-margin&&!parallel(o,self));
  const parallel=(o,r)=>{
    const d=(o.b.x-o.a.x)*(r.b.z-r.a.z)-(o.b.z-o.a.z)*(r.b.x-r.a.x);
    return Math.abs(d)/(distance(o.a,o.b)*distance(r.a,r.b)||1)<.2;
  };
  for(const r of roads.slice(0,count)){
    const len=distance(r.a,r.b);if(len<2)continue;
    const ux=(r.b.x-r.a.x)/len,uz=(r.b.z-r.a.z)/len,yaw=Math.atan2(ux,uz);
    const at=(s,off)=>({x:r.a.x+ux*s-uz*off,z:r.a.z+uz*s+ux*off});
    for(let s=1.5;s<len-1;s+=3){
      for(const side of [1,-1]){
        const p=at(s,side*(r.half-.35));
        // Red no-stopping lines come and go; elsewhere the edge is white.
        const red=(Math.round(r.a.x+r.a.z)+side+9)%3===0;
        if(!inOther(p,r))flat(paint,p.x,p.z,yaw,.14,3.02,.016,r.cls==='main'?0xe6c34a:red?0xb83a32:0xd9dbd3);
      }
      const c=at(s,0);
      if(r.cls==='main'&&Math.floor(s/3)%2===0&&!inOther(c,r))flat(paint,c.x,c.z,yaw,.14,2.4,.018,0xeef0e8);
    }
    // Zebra crossing where this street meets a crossing street.
    for(const [end,dir] of [[r.a,1],[r.b,-1]]){
      const cross=roads.filter(o=>o!==r&&!parallel(o,r)&&distanceToSegment(end,o.a,o.b)<1);
      if(!cross.length||len<14)continue;
      const back=Math.max(...cross.map(o=>o.half))+2.2,s=dir>0?back:len-back;
      if(inOther(at(s,0),r))continue;
      for(let off=-r.half+.9;off<r.half-.6;off+=1.15){const p=at(s,off);flat(paint,p.x,p.z,yaw,.55,2.6,.02,0xe9ebe2);}
      // Stop line and scooter waiting box on the side driving toward the junction.
      const side=-dir,near=s+dir*2,far=s+dir*4.6,mid=side*r.half/2;
      if(len<22||inOther(at(far,mid),r))continue;
      for(const q of [near,far]){const p=at(q,mid);flat(paint,p.x,p.z,yaw,r.half-.5,q===far?.35:.14,.02,0xf0f1ea);}
      for(const off of [side*.3,side*(r.half-.35)]){const p=at((near+far)/2,off);flat(paint,p.x,p.z,yaw,.14,2.6,.02,0xf0f1ea);}
      boxes.push({...at((near+far)/2,mid),yaw:yaw+(dir>0?0:Math.PI)});
    }
    // Patched asphalt and manhole covers.
    const wear=random(Math.round(r.a.x*7+r.b.z*13)+9000);
    for(let s=4+wear()*9;s<len-4;s+=8+wear()*12){
      const p=at(s,(wear()-.5)*r.half);
      if(wear()<.55)flat(paint,p.x,p.z,yaw,1+wear()*1.8,1.5+wear()*4,.008,wear()<.5?0x34383e:0x52575d);
      else for(const turn of [0,Math.PI/4])flat(paint,p.x,p.z,yaw+turn,.62,.62,.012+turn*.002,0x24272b);
    }
  }
  return {boxes};
}

function roadPaint(layout,circuit,boxes){
  const names=[...new Set(layout.course.map(r=>r.name).filter(Boolean))];
  const words=['慢','scooter',...names],buffer=new Buffer(true);
  const uvFor=i=>{const a=i/words.length,b=(i+1)/words.length;return [[a,0],[b,0],[b,1],[a,1]];};
  const stamp=(p,yaw,width,length,i)=>flat(buffer,p.x,p.z,yaw,width,length,.026,0xffffff,uvFor(i));
  const p=circuit.path;
  let last=-60,travelled=0;
  for(let i=1;i<p.length-12;i++){
    travelled+=distance(p[i-1],p[i]);
    const a=Math.atan2(p[i+1].x-p[i].x,p[i+1].z-p[i].z),b=Math.atan2(p[i+11].x-p[i+10].x,p[i+11].z-p[i+10].z);
    const turn=Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)));
    if(turn>1.1&&travelled-last>40&&travelled>20){
      // Readable while driving toward the corner: top of the glyph points ahead.
      let j=i,back=0;
      while(j>1&&back<10){back+=distance(p[j],p[j-1]);j--;}
      stamp(p[j],Math.atan2(p[j].x-p[j+1].x,p[j].z-p[j+1].z),2.2,4.6,0);
      last=travelled;
    }
  }
  for(const b of boxes)stamp(b,b.yaw,1,2,1);
  names.forEach((name,n)=>{
    const road=layout.course.filter(r=>r.name===name).sort((x,y)=>distance(y.a,y.b)-distance(x.a,x.b))[0];
    const len=distance(road.a,road.b),length=Math.min(len-8,[...name].length*2.6);
    if(length<6)return;
    const ux=(road.b.x-road.a.x)/len,uz=(road.b.z-road.a.z)/len,off=road.half*.45;
    stamp({x:road.a.x+ux*len*.55-uz*off,z:road.a.z+uz*len*.55+ux*off},Math.atan2(-ux,-uz),2,length,n+2);
  });
  return {buffer,words};
}

// Green street-name plates on corner poles, one plate per street.
function namePlates(layout,cellAt,plates){
  const nodes=new Map();
  for(const r of layout.roads)for(const [p,q] of [[r.a,r.b],[r.b,r.a]]){
    const k=p.x.toFixed(1)+':'+p.z.toFixed(1),n=nodes.get(k)??{p,arms:[]};
    n.arms.push({yaw:Math.atan2(q.x-p.x,q.z-p.z),half:r.half,name:r.name});nodes.set(k,n);
  }
  for(const {p,arms} of nodes.values()){
    const names=[...new Set(arms.map(a=>a.name).filter(n=>plates.includes(n)))];
    if(arms.length<3||names.length<2)continue;
    const arm=arms[0],half=Math.max(...arms.map(a=>a.half));
    for(const angle of [.75,-.75]){
      const yaw=arm.yaw+angle,spot={x:p.x+Math.sin(yaw)*(half+2.2),z:p.z+Math.cos(yaw)*(half+2.2)};
      if(layout.roads.some(r=>distanceToSegment(spot,r.a,r.b)<r.half+.2))continue;
      const {solid,signs}=cellAt(spot);
      box(solid,frame({x:spot.x,z:spot.z,yaw:arm.yaw}),0,1.9,0,.12,3.8,.12,0x6f767a);
      names.forEach((name,i)=>{
        const road=arms.find(a=>a.name===name),plate=frame({x:spot.x,z:spot.z,yaw:road.yaw+Math.PI/2}),y=3.3-i*.62,uv=plateUV(plates.indexOf(name)),x0=.12,x1=2.1;
        front(signs,plate,x0,x1,y-.25,y+.25,.03,0xffffff,uv);
        signs.quad([plate(x1,y-.25,-.03),plate(x0,y-.25,-.03),plate(x0,y+.25,-.03),plate(x1,y+.25,-.03)],0xffffff,uv);
      });
    }
  }
}

// 黃網線: the yellow keep-clear grid in a signalled junction.
export function keepClear(paint,s){
  const arm=s.cluster.arms.reduce((a,b)=>b.road.half>a.road.half?b:a),yaw=Math.atan2(arm.q.x-arm.p.x,arm.q.z-arm.p.z),half=Math.min(...s.cluster.arms.map(a=>a.road.half))*.9;
  if(arm.road.half<5)return;
  const at=frame({x:s.p.x,z:s.p.z,yaw}),wide=arm.road.half*.92,line=(x0,z0,x1,z1,w)=>{
    const l=Math.hypot(x1-x0,z1-z0),nx=-(z1-z0)/l*w/2,nz=(x1-x0)/l*w/2,p=[at(x0+nx,.021,z0+nz),at(x1+nx,.021,z1+nz),at(x1-nx,.021,z1-nz),at(x0-nx,.021,z0-nz)];
    paint.quad(p,0xe6bb33);
  };
  for(const [x0,z0,x1,z1] of [[-wide,-half,wide,-half],[wide,-half,wide,half],[wide,half,-wide,half],[-wide,half,-wide,-half]])line(x0,z0,x1,z1,.18);
  for(let c=-(wide+half)+1.6;c<wide+half;c+=2.1)for(const m of [1,-1]){
    // Clip x*m + z = c to the box.
    const pts=[];
    for(const x of [-wide,wide]){const z=c-m*x;if(z>=-half&&z<=half)pts.push([x,z]);}
    for(const z of [-half,half]){const x=(c-z)*m;if(x>-wide&&x<wide)pts.push([x,z]);}
    if(pts.length>1)line(...pts[0],...pts[1],.12);
  }
}

export const SANCHONG_THEME=Object.freeze({shops:SHOPS,temples:['福德宮'],plates:[],houses:{},landmarks:{}});

export function buildStreetScene(scene,layout,area,circuit,{detailRange=90,viewRange=VIEW,theme=SANCHONG_THEME,signals=[]}={}){
  const atlas=signAtlas(theme),light=buildAmbientLight(layout,area);
  const materials={
    solid:streetMaterial({light}),
    signs:new THREE.MeshBasicMaterial({map:atlas,vertexColors:true}),
    lit:new THREE.MeshBasicMaterial({vertexColors:true})
  };
  const cells=new Map();
  const cellAt=p=>{
    const i=Math.floor(p.x/CELL),j=Math.floor(p.z/CELL),k=i+':'+j;
    if(!cells.has(k))cells.set(k,{x:(i+.5)*CELL,z:(j+.5)*CELL,solid:new Buffer(),signs:new Buffer(true),lit:new Buffer(false,{linear:true}),group:new THREE.Group()});
    return cells.get(k);
  };
  const details=new Map();
  const detailAt=p=>{
    const i=Math.floor(p.x/DETAIL_CELL),j=Math.floor(p.z/DETAIL_CELL),k=i+':'+j;
    if(!details.has(k))details.set(k,{x:(i+.5)*DETAIL_CELL,z:(j+.5)*DETAIL_CELL,solid:new Buffer(),signs:new Buffer(true),lit:new Buffer(false,{linear:true}),group:new THREE.Group()});
    return details.get(k);
  };
  layout.buildings.forEach((b,i)=>(theme.houses[b.look]??shopHouse)(cellAt(b),detailAt(b),b,i));
  layout.parked.forEach(c=>parkedCar(detailAt(c).solid,c));
  if(theme.plates.length)namePlates(layout,cellAt,theme.plates);
  drawSignals(signals,cellAt);
  if(layout.landmark)temple(cellAt(layout.landmark),layout.landmark);
  for(const lot of layout.landmarks??[])(theme.landmarks[lot.kind]??temple)(cellAt(lot),lot,detailAt(lot));
  for(const prop of layout.props??[])theme.props[prop.kind](cellAt(prop),prop,detailAt(prop));
  layout.barriers.forEach(b=>barrier(cellAt(b),b));
  // Paint and pavement go into the block they lie on, so far streets cost nothing.
  const ground={surf:SURF.plain,quad(p,hex,uv){const {solid}=cellAt({x:p[0][0],z:p[0][2]}),kind=solid.surf;solid.surf=this.surf;solid.quad(p,hex,uv);solid.surf=kind;}};
  if(layout.surfaces)theme.paveStrips(ground,layout.surfaces,(p,room)=>!layout.roads.some(r=>distanceToSegment(p,r.a,r.b)<r.half+room-.05));
  const marks=markings(layout,ground);
  for(const s of signals)keepClear(ground,s);
  layout.poles.forEach((p,i)=>{
    const cell=cellAt(p),at=frame({x:p.x,z:p.z,yaw:0});
    // Every other pole carries a street lamp reaching over the road.
    if(i%2===0){
      const arm=frame({x:p.x,z:p.z,yaw:Math.atan2(-p.nx,-p.nz)});
      box(cell.solid,arm,0,6.45,.95,.08,.08,1.9,0x7d8386,{bottom:true});
      box(cell.solid,arm,0,6.5,1.95,.3,.12,.75,0x8b9296);
      cell.lit.quad([arm(-.13,6.43,1.62),arm(.13,6.43,1.62),arm(.13,6.43,2.3),arm(-.13,6.43,2.3)].reverse(),0xffe9c0);
    }
    box(cell.solid,at,0,4.2,0,.22,8.4,.22,0x9a9b96);
    box(cell.solid,at,0,7.9,0,1.5,.1,.1,0x55585a,{bottom:true});
    box(cell.solid,at,0,6.9,.28,.5,.7,.4,0x8b9296,{bottom:true});
    box(cell.solid,at,0,7.35,0,1,.08,.08,0x55585a,{bottom:true});
  });

  const {minX,maxX,minZ,maxZ}=area;
  const land=new THREE.Mesh(new THREE.PlaneGeometry(maxX-minX+120,maxZ-minZ+120),new THREE.MeshLambertMaterial({color:0x9c9d95}));
  land.rotation.x=-Math.PI/2;land.position.set((minX+maxX)/2,-.01,(minZ+maxZ)/2);scene.add(land);
  const roadMaterial=streetMaterial({color:0x43484f,light});
  scene.add(roadSurface(layout.roads).mesh(roadMaterial));
    const lettering=roadPaint(layout,circuit,marks.boxes);
  const letters=lettering.buffer.mesh(new THREE.MeshBasicMaterial({map:paintAtlas(lettering.words),transparent:true,depthWrite:false}));
  if(letters){letters.geometry.deleteAttribute('color');scene.add(letters);}

  // The tangle of overhead cables: along the street and across it.
  const wires=[],tangle=random(2026);
  const span=(a,ah,b,bh,sag)=>{
    let last=[a.x,ah,a.z];
    for(let k=1;k<=5;k++){const t=k/5,p=lerp(a,b,t),next=[p.x,ah+(bh-ah)*t-Math.sin(Math.PI*t)*sag,p.z];wires.push(...last,...next);last=next;}
  };
  layout.poles.forEach((a,i)=>{
    const b=layout.poles[i-1];
    if(b&&distance(a,b)<30)for(const [off,h] of [[-.6,7.95],[-.2,7.9],[.6,7.95],[-.4,7.35],[.4,7.3],[0,6.6],[.1,6.2],[-.15,5.9]])
      span({x:a.x+off*a.nx,z:a.z+off*a.nz},h,{x:b.x+off*b.nx,z:b.z+off*b.nz},h-tangle()*.3,.25+tangle()*.5);
    // Drops across the road to the houses opposite, above car height.
    for(let k=0;k<3;k++){
      const along=(tangle()-.5)*12,far={x:a.x-a.nx*a.span+a.nz*along,z:a.z-a.nz*a.span-a.nx*along};
      span(a,6.4+tangle()*1.5,far,5.6+tangle()*1.6,.2+tangle()*.4);
    }
  });
  if(wires.length){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(wires,3));
    scene.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x23272b})));
  }

  let triangles=0;
  for(const cell of cells.values()){
    for(const name of ['solid','signs','lit']){
      const mesh=cell[name].mesh(materials[name]);
      if(!mesh)continue;
      mesh.name=name;triangles+=mesh.geometry.attributes.position.count/3;
      cell.group.add(mesh);
    }
    scene.add(cell.group);
    cell.solid=cell.signs=cell.lit=null;
  }
  let detailTriangles=0;
  for(const cell of details.values()){
    for(const name of ['solid','signs','lit']){
      const mesh=cell[name].mesh(materials[name]);
      if(!mesh)continue;
      mesh.name=name;detailTriangles+=mesh.geometry.attributes.position.count/3;
      cell.group.add(mesh);
    }
    scene.add(cell.group);
    cell.solid=cell.signs=cell.lit=null;
  }

  scene.background=new THREE.Color();scene.fog=new THREE.Fog(0xffffff,viewRange*.47,viewRange*1.235);
  const hemi=new THREE.HemisphereLight(0xffffff,0x777777,2),sun=new THREE.DirectionalLight(0xffffff,2);
  scene.add(hemi,sun,light.sky);
  let night=false,dusk=false;
  return {
    stats:{cells:cells.size,buildings:layout.buildings.length,triangles,detailTriangles},
    // facing: unit vector the player's headlights point along.
    update(p,facing){
      light.sky.position.set(p.x,0,p.z);
      if(facing)light.uniforms.uCar.value.set(p.x,p.z,facing.fx,facing.fz);
      for(const cell of details.values())cell.group.visible=Math.hypot(cell.x-p.x,cell.z-p.z)<detailRange+DETAIL_CELL*.7;
      for(const cell of cells.values()){
        cell.group.visible=Math.hypot(cell.x-p.x,cell.z-p.z)<viewRange;
        const glow=cell.group.getObjectByName('lit');
        if(glow)glow.visible=night||dusk;
      }
    },
    setTimeOfDay(mode){
      night=mode==='night';dusk=mode==='evening';
      const p=TIME_OF_DAY[mode];
      scene.background.setHex(night?0x141b2e:p.background);
      light.set(mode,p.sunPosition,night?0x050a16:p.skyTop,night?0x141b2e:p.background);
      scene.fog.color.copy(scene.background);
      hemi.color.setHex(night?0x9fc4ea:p.hemi);hemi.groundColor.setHex(night?0x1a2735:p.ground);hemi.intensity=night?1.15:p.intensity[0];
      sun.color.setHex(night?0x9bb8ff:p.sun);sun.intensity=night?.5:p.intensity[2];
      sun.position.set(...(night?[-90,140,60]:p.sunPosition));
      roadMaterial.color.setHex(night?0x2b323d:p.road);
      for(const m of [materials.solid,roadMaterial]){
        m.userData.street.uSky.value.copy(scene.background);
        m.userData.street.uNight.value=night?1:dusk?.55:0;
      }
      materials.signs.color.setHex(night?0xffffff:0xeeeeee);
      materials.lit.color.setHex(night?0xffffff:0x9a9a9a);
    },
    dispose:()=>light.dispose(),
    // Test hook: world-space footprint of a building.
    footprint:i=>corners(layout.buildings[i])
  };
}
