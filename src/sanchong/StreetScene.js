// Procedural Sanchong street scenery. Geometry is merged per 80 m cell so only
// nearby blocks are drawn; textures are canvases painted at runtime.
import * as THREE from 'three';
import {TIME_OF_DAY} from '../world/CityDaylight.js';
import {distance,distanceToSegment,lerp} from './courses.js';
import {SHOPS,corners,random} from './layout.js';

export const CELL=80;
const VIEW=150;
const color=new THREE.Color();

class Buffer{
  constructor(uv=false){this.position=[];this.normal=[];this.color=[];this.uv=uv?[]:null;}
  // Four world points, counter-clockwise seen from the visible side.
  quad(p,hex,uv){
    const ax=p[1][0]-p[0][0],ay=p[1][1]-p[0][1],az=p[1][2]-p[0][2],bx=p[3][0]-p[0][0],by=p[3][1]-p[0][1],bz=p[3][2]-p[0][2];
    let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
    color.setHex(hex);
    for(const i of [0,1,2,0,2,3]){
      this.position.push(...p[i]);this.normal.push(nx,ny,nz);this.color.push(color.r,color.g,color.b);
      if(this.uv)this.uv.push(...uv[i]);
    }
  }
  mesh(material){
    if(!this.position.length)return null;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.position,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(this.normal,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.color,3));
    if(this.uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    g.computeBoundingSphere();
    return new THREE.Mesh(g,material);
  }
}

// Local frame of a lot: +x along the street, +z toward the road.
function frame(lot){
  const s=Math.sin(lot.yaw),c=Math.cos(lot.yaw);
  return (x,y,z)=>[lot.x+x*c+z*s,y,lot.z-x*s+z*c];
}
function box(buffer,at,cx,cy,cz,sx,sy,sz,hex,{bottom=false,back=true}={}){
  const x0=cx-sx/2,x1=cx+sx/2,y0=cy-sy/2,y1=cy+sy/2,z0=cz-sz/2,z1=cz+sz/2;
  buffer.quad([at(x0,y0,z1),at(x1,y0,z1),at(x1,y1,z1),at(x0,y1,z1)],hex);
  buffer.quad([at(x1,y0,z1),at(x1,y0,z0),at(x1,y1,z0),at(x1,y1,z1)],hex);
  buffer.quad([at(x0,y0,z0),at(x0,y0,z1),at(x0,y1,z1),at(x0,y1,z0)],hex);
  if(back)buffer.quad([at(x1,y0,z0),at(x0,y0,z0),at(x0,y1,z0),at(x1,y1,z0)],hex);
  buffer.quad([at(x0,y1,z1),at(x1,y1,z1),at(x1,y1,z0),at(x0,y1,z0)],hex);
  if(bottom)buffer.quad([at(x0,y0,z0),at(x1,y0,z0),at(x1,y0,z1),at(x0,y0,z1)],hex);
}
const front=(buffer,at,x0,x1,y0,y1,z,hex,uv)=>buffer.quad([at(x0,y0,z),at(x1,y0,z),at(x1,y1,z),at(x0,y1,z)],hex,uv);

// Sign atlas: 18 horizontal boards on top, 16 vertical blades underneath.
const BOARD_COLORS=['#c8342c','#1f6b45','#1d4f91','#d9791f','#7a2e6e','#0f7c80','#b12a5b','#3a3f45'];
const atlasUV=(x,y,w,h)=>[[x/1024,1-(y+h)/1024],[(x+w)/1024,1-(y+h)/1024],[(x+w)/1024,1-y/1024],[x/1024,1-y/1024]];
const boardUV=i=>atlasUV((i%2)*512+2,Math.floor(i/2)*64+2,508,60);
const bladeUV=i=>atlasUV(i*64+2,578,60,444);
const FONT='"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
function signAtlas(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
  const g=canvas.getContext('2d');g.textAlign='center';g.textBaseline='middle';
  const boards=[...SHOPS,'福德宮','三重街廓'];
  boards.forEach((text,i)=>{
    const x=(i%2)*512,y=Math.floor(i/2)*64,light=i%3===1;
    g.fillStyle=i===16?'#a81f1c':light?'#fff4d8':BOARD_COLORS[i%BOARD_COLORS.length];g.fillRect(x,y,512,64);
    g.fillStyle=i===16?'#ffd76a':light?'#b3261e':'#fffaf0';g.font=`bold 46px ${FONT}`;g.fillText(text,x+256,y+34,490);
  });
  SHOPS.forEach((text,i)=>{
    const x=i*64,light=i%3===0;
    g.fillStyle=light?'#ffe9a8':BOARD_COLORS[(i+3)%BOARD_COLORS.length];g.fillRect(x,576,64,448);
    g.fillStyle=light?'#a3231c':'#ffffff';g.font=`bold 50px ${FONT}`;
    const chars=[...text].slice(0,6),step=430/chars.length;
    chars.forEach((ch,j)=>g.fillText(ch,x+32,586+step*(j+.5),56));
  });
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}
function paintTexture(text){
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;
  const g=canvas.getContext('2d');g.textAlign='center';g.textBaseline='middle';g.fillStyle='#f4f1e4';
  g.save();g.translate(64,128);g.scale(1,2);g.font=`bold 110px ${FONT}`;g.fillText(text,0,0);g.restore();
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

function shopHouse(cell,b,index){
  const {solid,signs,lit}=cell,at=frame(b),rand=random(index*97+13);
  const w=b.w-.06,d=b.d,arcade=Math.min(2.6,d*.4),ground=3.2,upper=(b.floors-1)*3,top=ground+upper,face=d/2;
  const trim=0x8f877c,shade=0x6f675e;
  box(solid,at,0,ground/2,-arcade/2,w,ground,d-arcade,shade);
  for(const x of [-w/2+.17,w/2-.17])box(solid,at,x,ground/2,face-.17,.34,ground,.34,b.wall);
  solid.quad([at(-w/2,.03,face),at(w/2,.03,face),at(w/2,.03,face-arcade),at(-w/2,.03,face-arcade)],0xc3a18a);
  const inner=face-arcade+.02;
  if(b.shutter){
    front(solid,at,-w/2+.4,w/2-.4,0,2.6,inner,0x9aa3a8);
    for(let y=.3;y<2.6;y+=.36)front(solid,at,-w/2+.4,w/2-.4,y,y+.05,inner+.01,0x70787d);
  }else{
    front(solid,at,-w/2+.35,w/2-.35,0,2.45,inner,0x2f4a52);
    front(solid,at,-.04,.04,0,2.45,inner+.01,0xb9c2c4);
    front(lit,at,-w/2+.5,w/2-.5,.9,2.25,inner+.02,0xffd9a0);
  }
  if(upper>0)box(solid,at,0,ground+upper/2,0,w,upper,d,b.wall,{bottom:true});
  const columns=w>5.2?2:1,span=(w-.5)/columns,wide=Math.min(2.1,span-.45);
  for(let floor=0;floor<b.floors-1;floor++){
    const y=ground+floor*3;
    for(let c=0;c<columns;c++){
      const x=-w/2+.25+span*(c+.5),x0=x-wide/2,x1=x+wide/2;
      front(solid,at,x0-.1,x1+.1,y+.82,y+2.38,face+.015,trim);
      front(solid,at,x0,x1,y+.92,y+2.28,face+.03,0x33475c);
      if(rand()<.5)front(lit,at,x0,x1,y+.92,y+2.28,face+.045,rand()<.5?0xffdc9e:0xcfe4ff);
      if(b.grille){
        for(let k=1;k<4;k++){const gx=x0+(wide*k)/4;front(solid,at,gx-.025,gx+.025,y+.82,y+2.38,face+.16,0xd6d9d6);}
        for(const gy of [y+.82,y+2.34])front(solid,at,x0-.1,x1+.1,gy,gy+.06,face+.16,0xd6d9d6);
      }
    }
    if(b.balcony&&floor===b.floors-2){
      box(solid,at,0,y+.12,face+.3,w-.2,.14,.6,trim,{bottom:true,back:false});
      front(solid,at,-w/2+.12,w/2-.12,y+.95,y+1.03,face+.58,0x5d6266);
    }else if(rand()<.3)box(solid,at,w/2-.55,y+.45,face+.18,.7,.45,.34,0xe3e6e4,{bottom:true,back:false});
  }
  box(solid,at,0,top+.22,face-.12,w,.44,.22,trim);
  if(b.shed)box(solid,at,0,top+.85,-d*.12,w*.82,1.7,d*.6,rand()<.5?0x5f8f7a:0x6d86a8);
  else if(b.tank){
    box(solid,at,w*.2,top+.25,-d*.2,1.3,.5,1.3,shade);
    box(solid,at,w*.2,top+1.15,-d*.2,1.05,1.3,1.05,0xd4dade);
    box(solid,at,w*.2,top+1.88,-d*.2,.55,.18,.55,0xb8c0c5);
  }
  if(b.sign>=0)front(signs,at,-w/2+.2,w/2-.2,ground+.02,ground+.74,face+.19,0xffffff,boardUV(b.sign));
  if(b.blade>=0&&upper>0){
    const x=-w/2+.3,y0=ground+.95,y1=Math.min(top,y0+2.6),z0=face+.12,z1=face+.62,uv=bladeUV(b.blade);
    signs.quad([at(x+.05,y0,z1),at(x+.05,y0,z0),at(x+.05,y1,z0),at(x+.05,y1,z1)],0xffffff,uv);
    signs.quad([at(x-.05,y0,z0),at(x-.05,y0,z1),at(x-.05,y1,z1),at(x-.05,y1,z0)],0xffffff,uv);
  }
  for(let i=0;i<b.scooters;i++){
    const x=-w/2+.9+i*.85,z=face-arcade*.5,paint=[0xc23b32,0x2f6fb3,0x2c2f33,0xe8e4da,0x4f9a6a][(index+i)%5];
    if(x>w/2-.6)break;
    // Real scooter size (about 1.75 m long), so the streets read at 1:1.
    box(solid,at,x,.6,z,.42,.46,1.34,paint);
    box(solid,at,x,.9,z-.22,.32,.14,.74,0x222428);
    box(solid,at,x,1.05,z+.62,.56,.46,.18,paint);
    for(const dz of [-.66,.66])box(solid,at,x,.26,z+dz,.14,.52,.42,0x17181a);
  }
}

// A small neighbourhood Tudigong temple: the block's landmark.
function temple(cell,lot){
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
  front(signs,at,-1.5,1.5,3.05,3.62,lot.d/2-.55,0xffffff,boardUV(16));
  for(const x of [-2.2,2.2])box(solid,at,x,3,lot.d/2-.5,.45,.55,.45,0xd8321f,{bottom:true});
}

function barrier(cell,b){
  const at=frame(b),n=Math.max(3,Math.round(b.w/1.1)),w=b.w/n;
  for(let i=0;i<n;i++)box(cell.solid,at,-b.w/2+w*(i+.5),.55,0,w-.04,1.1,b.d,i%2?0xf4f1e6:0xe8762c);
}

const flat=(buffer,cx,cz,yaw,width,length,y,hex,uv)=>{
  const at=frame({x:cx,z:cz,yaw});
  buffer.quad([at(-width/2,y,length/2),at(width/2,y,length/2),at(width/2,y,-length/2),at(-width/2,y,-length/2)],hex,uv);
};

function roadSurface(roads){
  const surface=new Buffer();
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
function markings(layout){
  const paint=new Buffer(),roads=layout.roads;
  const inOther=(p,self,margin=0)=>roads.some(o=>o!==self&&distanceToSegment(p,o.a,o.b)<o.half-margin&&!parallel(o,self));
  const parallel=(o,r)=>{
    const d=(o.b.x-o.a.x)*(r.b.z-r.a.z)-(o.b.z-o.a.z)*(r.b.x-r.a.x);
    return Math.abs(d)/(distance(o.a,o.b)*distance(r.a,r.b)||1)<.2;
  };
  for(const r of roads){
    const len=distance(r.a,r.b);if(len<2)continue;
    const ux=(r.b.x-r.a.x)/len,uz=(r.b.z-r.a.z)/len,yaw=Math.atan2(ux,uz);
    const at=(s,off)=>({x:r.a.x+ux*s-uz*off,z:r.a.z+uz*s+ux*off});
    for(let s=1.5;s<len-1;s+=3){
      for(const side of [1,-1]){
        const p=at(s,side*(r.half-.35));
        if(!inOther(p,r))flat(paint,p.x,p.z,yaw,.14,3.02,.016,r.cls==='main'?0xe6c34a:0xb83a32);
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
    }
  }
  return paint;
}

function slowPaint(circuit){
  const buffer=new Buffer(true),uv=[[0,0],[1,0],[1,1],[0,1]],p=circuit.path;
  let last=-60,travelled=0;
  for(let i=1;i<p.length-12;i++){
    travelled+=distance(p[i-1],p[i]);
    const a=Math.atan2(p[i+1].x-p[i].x,p[i+1].z-p[i].z),b=Math.atan2(p[i+11].x-p[i+10].x,p[i+11].z-p[i+10].z);
    const turn=Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)));
    if(turn>1.1&&travelled-last>40&&travelled>20){
      // Readable while driving toward the corner: top of the glyph points ahead.
      let j=i,back=0;
      while(j>1&&back<10){back+=distance(p[j],p[j-1]);j--;}
      const yaw=Math.atan2(p[j].x-p[j+1].x,p[j].z-p[j+1].z);
      flat(buffer,p[j].x,p[j].z,yaw,2.2,4.6,.024,0xffffff,uv);
      last=travelled;
    }
  }
  return buffer;
}

export function buildStreetScene(scene,layout,area,circuit){
  const atlas=signAtlas();
  const materials={
    solid:new THREE.MeshLambertMaterial({vertexColors:true}),
    signs:new THREE.MeshBasicMaterial({map:atlas,vertexColors:true}),
    lit:new THREE.MeshBasicMaterial({vertexColors:true})
  };
  const cells=new Map();
  const cellAt=p=>{
    const i=Math.floor(p.x/CELL),j=Math.floor(p.z/CELL),k=i+':'+j;
    if(!cells.has(k))cells.set(k,{x:(i+.5)*CELL,z:(j+.5)*CELL,solid:new Buffer(),signs:new Buffer(true),lit:new Buffer(),group:new THREE.Group()});
    return cells.get(k);
  };
  layout.buildings.forEach((b,i)=>shopHouse(cellAt(b),b,i));
  if(layout.landmark)temple(cellAt(layout.landmark),layout.landmark);
  layout.barriers.forEach(b=>barrier(cellAt(b),b));
  for(const p of layout.poles){
    const cell=cellAt(p),at=frame({x:p.x,z:p.z,yaw:0});
    box(cell.solid,at,0,4.2,0,.22,8.4,.22,0x9a9b96);
    box(cell.solid,at,0,7.9,0,1.5,.1,.1,0x55585a,{bottom:true});
    box(cell.solid,at,0,6.9,.28,.5,.7,.4,0x8b9296,{bottom:true});
  }

  const {minX,maxX,minZ,maxZ}=area;
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(maxX-minX+120,maxZ-minZ+120),new THREE.MeshLambertMaterial({color:0xa9aaa0}));
  ground.rotation.x=-Math.PI/2;ground.position.set((minX+maxX)/2,-.01,(minZ+maxZ)/2);scene.add(ground);
  const roadMaterial=new THREE.MeshLambertMaterial({color:0x43484f});
  scene.add(roadSurface(layout.roads).mesh(roadMaterial));
  const paint=markings(layout).mesh(new THREE.MeshLambertMaterial({vertexColors:true}));
  if(paint)scene.add(paint);
  const slow=slowPaint(circuit).mesh(new THREE.MeshBasicMaterial({map:paintTexture('慢'),transparent:true,depthWrite:false}));
  if(slow){slow.geometry.deleteAttribute('color');scene.add(slow);}

  // Overhead wires between neighbouring poles.
  const wires=[];
  for(let i=1;i<layout.poles.length;i++){
    const a=layout.poles[i-1],b=layout.poles[i];
    if(distance(a,b)>30)continue;
    for(const [off,h] of [[-.6,7.95],[.6,7.95],[0,7.3]]){
      let last=[a.x+off,h,a.z];
      for(let k=1;k<=4;k++){const t=k/4,p=lerp(a,b,t),next=[p.x+off,h-Math.sin(Math.PI*t)*.45,p.z];wires.push(...last,...next);last=next;}
    }
  }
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

  scene.background=new THREE.Color();scene.fog=new THREE.Fog(0xffffff,70,185);
  const hemi=new THREE.HemisphereLight(0xffffff,0x777777,2),sun=new THREE.DirectionalLight(0xffffff,2);
  scene.add(hemi,sun);
  let night=false,dusk=false;
  return {
    stats:{cells:cells.size,buildings:layout.buildings.length,triangles},
    update(p){
      for(const cell of cells.values()){
        cell.group.visible=Math.hypot(cell.x-p.x,cell.z-p.z)<VIEW;
        const glow=cell.group.getObjectByName('lit');
        if(glow)glow.visible=night||dusk;
      }
    },
    setTimeOfDay(mode){
      night=mode==='night';dusk=mode==='evening';
      const p=TIME_OF_DAY[mode];
      scene.background.setHex(night?0x07131f:p.background);scene.fog.color.copy(scene.background);
      hemi.color.setHex(night?0x9fc4ea:p.hemi);hemi.groundColor.setHex(night?0x1a2735:p.ground);hemi.intensity=night?1.15:p.intensity[0];
      sun.color.setHex(night?0x9bb8ff:p.sun);sun.intensity=night?.5:p.intensity[2];
      sun.position.set(...(night?[-90,140,60]:p.sunPosition));
      roadMaterial.color.setHex(night?0x2b323d:p.road);
      materials.signs.color.setHex(night?0xffffff:0xeeeeee);
      materials.lit.color.setHex(night?0xffffff:0x9a9a9a);
    },
    // Test hook: world-space footprint of a building.
    footprint:i=>corners(layout.buildings[i])
  };
}
