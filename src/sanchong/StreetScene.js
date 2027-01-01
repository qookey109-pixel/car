// Street pieces the open city is dressed with: sign sheet positions, road surface and
// paint, parked scooters and barriers. Textures are runtime canvases.
import * as THREE from 'three';
import {distance,distanceToSegment} from './courses.js';
import {random} from './layout.js';
import {Buffer,SURF,box,flat,frame,wheelFace} from './meshKit.js';

const SHEET_H=1152;
const atlasUV=(x,y,w,h)=>[[x/2048,1-(y+h)/SHEET_H],[(x+w)/2048,1-(y+h)/SHEET_H],[(x+w)/2048,1-y/SHEET_H],[x/2048,1-y/SHEET_H]];
export const boardUV=i=>atlasUV((i%4)*512+2,Math.floor(i/4)*64+2,508,60);
export const bladeUV=i=>atlasUV(i*64+2,578,60,444);
// Street-name plates: eight across, two rows, under the blades.
export const plateUV=i=>atlasUV((i%8)*256+2,1024+Math.floor(i/8)*64+2,252,60);
const FONT='"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
// Road paint atlas: one 128 px column per marking, read from far to near.
export function paintAtlas(words){
  const canvas=document.createElement('canvas');canvas.width=128*words.length;canvas.height=640;
  const g=canvas.getContext('2d');g.textAlign='center';g.textBaseline='middle';
  words.forEach((word,i)=>{
    g.fillStyle=g.strokeStyle=word[0]==='禁'?'#e9bd36':'#f4f1e4';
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

// A finer one for a finer picture (city/leaves.js), put in by finish.js.
let finer=null;export const useScooter=f=>{finer=f;};
export function scooter(buffer,at,x,z,paint,along){
  const from=buffer.position.length/3;
  // Real scooter size (about 1.75 m long), so the streets read at 1:1. Front is +z.
  const p=along?(a,y,c)=>at(x+c,y,z-a):(a,y,c)=>at(x+a,y,z+c);
  if(finer&&buffer.fine&&!buffer.lite)finer(buffer,p,paint,x,z);else{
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
  for(const c of [-.6,.68])for(const side of [-1,1])wheelFace(buffer,(a,b)=>p(side*.07,.255+b,c+a),.27,0x17181a,side>0);}
  // Noted so that this one can be tipped over later (city/loose.js).
  const o=p(0,0,0),f=p(0,0,1);(buffer.scooters??=[]).push({from,to:buffer.position.length/3,x:o[0],z:o[2],fx:f[0]-o[0],fz:f[2]-o[2]});
}
export const SCOOTERS=[0xc23b32,0x2f6fb3,0x2c2f33,0xe8e4da,0x4f9a6a,0x8a8f96];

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
        // Red no-stopping lines along the big streets, now and then a yellow stretch; in the
        // lanes they come and go and elsewhere the edge is white.
        const roll=(Math.round(r.a.x+r.a.z)+side+9)%3;
        if(!inOther(p,r))flat(paint,p.x,p.z,yaw,.12,3.02,.016,r.double||r.cls==='main'?(roll||r.double?0xb23b34:0xd9b545):roll?0xd9dbd3:0xb83a32);
      }
      if(r.double){// 雙黃線 in the middle, a dashed line off the outer strip.
        for(const o of [-.15,.15]){const p=at(s,o);if(!inOther(p,r))flat(paint,p.x,p.z,yaw,.11,3.02,.018,0xe6bb33);}
        if(Math.floor(s/3)%2===0)for(const o of [-3.7,3.7]){const p=at(s,o);if(!inOther(p,r))flat(paint,p.x,p.z,yaw,.12,2.4,.018,0xeef0e8);}
        continue;
      }
      const c=at(s,0);
      // Two yellow lines keep the directions apart; beside a planted strip one runs along each kerb.
      if(r.cls==='main'&&!inOther(c,r))for(const e of [1,-1]){const q=at(s,e*(r.median?r.median+.28:.13));flat(paint,q.x,q.z,yaw,.11,3.02,.018,0xdcae35);}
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
      if(wear()<.55)flat(paint,p.x,p.z,yaw,1+wear()*1.8,1.5+wear()*4,.008,wear()<.5?0x3b4046:0x4e5359);
      else{
        // A round cast-iron lid in its collar.
        for(const [radius,y,hex] of [[.43,.011,0x2a2c2e],[.36,.013,wear()<.5?0x4a443d:0x54575a]]){const c=k=>[p.x+Math.cos(k*Math.PI/4)*radius,y,p.z-Math.sin(k*Math.PI/4)*radius];paint.quad([c(0),c(1),c(2),c(3)],hex);paint.quad([c(0),c(3),c(4),c(7)],hex);paint.quad([c(4),c(5),c(6),c(7)],hex);}
      }
    }
  }
  return {boxes};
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

