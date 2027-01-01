// The round minimap and the full map: same streets, same icons.
import {distance,lerp} from '../sanchong/courses.js';

export const ICONS=Object.freeze({
  race:{glyph:'賽',color:'#e8472f',name:'計時賽'},
  mrt:{glyph:'捷',color:'#1d63b0',name:'捷運站'},palace:{glyph:'廟',color:'#a5551f',name:'廟宇'},temple:{glyph:'廟',color:'#a5551f',name:'廟宇'},park:{glyph:'園',color:'#2f8f4a',name:'公園'},
  school:{glyph:'校',color:'#6a5aa8',name:'學校'},hospital:{glyph:'醫',color:'#c94a7c',name:'醫院'},night:{glyph:'夜',color:'#b8377f',name:'夜市'},market:{glyph:'市',color:'#2c7a34',name:'市場'}
});
const FONT='"PingFang TC","Noto Sans TC",system-ui,sans-serif';

export function buildMaps({mini,big,network,layout}){
  const {roads,areas}=network,line=layout.outline,minX=Math.min(...line.map(p=>p.x))-60,maxX=Math.max(...line.map(p=>p.x))+260,minZ=Math.min(...line.map(p=>p.z))-120,maxZ=Math.max(...line.map(p=>p.z))+60;
  const trace=(g,points,at,close=true)=>{g.beginPath();points.forEach((p,i)=>{const [x,y]=at(p);i?g.lineTo(x,y):g.moveTo(x,y);});if(close)g.closePath();};
  const parks=layout.grounds.filter(q=>q.kind==='park').map(q=>q.line),yards=layout.grounds.filter(q=>q.kind==='school').map(q=>q.line),
    green=layout.grounds.filter(q=>['lawn','farm','ball'].includes(q.kind)).map(q=>q.line),bare=layout.grounds.filter(q=>['works','lot','depot','parking','verge'].includes(q.kind)).map(q=>q.line),ponds=layout.grounds.filter(q=>q.kind==='water').map(q=>q.line);
  function streets(g,at,k,{thin=1.4,list=roads}={}){
    for(const [color,shapes] of [['#24485a',[network.river]],['#24333b',[line]],['#29492f',green],['#39413f',bare],['#2c5a3c',[...layout.greens,...parks]],['#4a4f5e',yards],['#24485a',[...layout.pools,...ponds]]]){g.fillStyle=color;for(const s of shapes){trace(g,s,at);g.fill();}}
    for(const l of layout.landmarks)if(l.kind==='park'&&!l.ground){g.fillStyle='#2c5a3c';const [x,y]=at(l);g.beginPath();g.arc(x,y,Math.max(3,26*k),0,7);g.fill();}
    g.lineCap=g.lineJoin='round';
    for(const [test,color,scale] of [[r=>r.look==='lane','#526570',1],[r=>r.look==='street'||r.look==='culvert','#6d818b',1],[r=>r.look==='market','#d98a4a',1],[r=>r.look==='main'&&!r.wide,'#9fb0b6',1],[r=>r.wide,'#ffe1a0',1]]){
      g.strokeStyle=color;const own=list.filter(test);if(!own.length)continue;const r=own[0];
      g.lineWidth=Math.max(thin*(r.wide?1.7:r.look==='main'?1.2:.6),r.half*2*k*scale);g.beginPath();for(const r of own){g.moveTo(...at(r.a));g.lineTo(...at(r.b));}g.stroke();
    }
    g.strokeStyle='rgba(150,165,235,.55)';g.lineWidth=Math.max(2,20*k);trace(g,network.freeway,at,false);g.stroke();
    g.strokeStyle='rgba(120,190,215,.5)';g.lineWidth=Math.max(1.5,9*k);trace(g,network.rail,at,false);g.stroke();
  }
  const badge=(g,x,y,kind,r,dim=false)=>{
    const i=ICONS[kind];g.globalAlpha=dim?.45:1;g.fillStyle=i.color;g.strokeStyle='#fff';g.lineWidth=r*.18;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.stroke();
    g.fillStyle='#fff';g.font=`700 ${r*1.15}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(i.glyph,x,y+r*.06);g.globalAlpha=1;
  };
  const arrow=(g,x,y,angle,r,color='#ff3f4d')=>{g.save();g.translate(x,y);g.rotate(angle);g.fillStyle=color;g.strokeStyle='#fff';g.lineWidth=r*.22;g.beginPath();g.moveTo(0,-r*1.25);g.lineTo(r*.85,r);g.lineTo(0,r*.5);g.lineTo(-r*.85,r);g.closePath();g.fill();g.stroke();g.restore();};

  // Minimap: only the streets around the car, drawn afresh and turned under it.
  const m=mini.getContext('2d'),size=mini.width,half=size/2;
  function drawMini({p,yaw,icons,path,target,rails=null,zoom=.9}){
    m.setTransform(1,0,0,1,0,0);m.clearRect(0,0,size,size);m.save();m.beginPath();m.arc(half,half,half-6,0,7);m.clip();m.fillStyle='#1b2b22';m.fillRect(0,0,size,size);
    const cos=Math.cos(yaw),sin=Math.sin(yaw),at=q=>{const dx=(q.x-p.x)*zoom,dz=(q.z-p.z)*zoom;return [half+dx*cos-dz*sin,half*1.16+dx*sin+dz*cos];};
    streets(m,at,zoom,{thin:3,list:layout.streets.near(p.x,p.z,half*1.2/zoom)});
    if(path){m.strokeStyle='#52f0c8';m.lineWidth=6;m.lineCap=m.lineJoin='round';m.beginPath();path.forEach((q,i)=>{if(i%4&&i<path.length-1)return;const [x,y]=at(q);i?m.lineTo(x,y):m.moveTo(x,y);});m.stroke();}
    if(rails){m.strokeStyle='#ff5fa6';m.lineWidth=7;m.lineCap='round';m.beginPath();for(const r of rails.near(p.x,p.z,half*1.2/zoom)){m.moveTo(...at(r.a));m.lineTo(...at(r.b));}m.stroke();}
    for(const i of icons){const [x,y]=at(i),d=Math.hypot(x-half,y-half);if(d<half-16)badge(m,x,y,i.kind,15,i.done);}
    if(target){let [x,y]=at(target);const d=Math.hypot(x-half,y-half),lim=half-24;if(d>lim){x=half+(x-half)/d*lim;y=half+(y-half)/d*lim;}m.fillStyle='#ffd34d';m.strokeStyle='#3a2500';m.lineWidth=4;m.beginPath();m.arc(x,y,11,0,7);m.fill();m.stroke();}
    arrow(m,half,half*1.16,0,16);m.restore();
    m.strokeStyle='#f3ead2';m.lineWidth=6;m.beginPath();m.arc(half,half,half-6,0,7);m.stroke();
    // North sits on the rim, wherever the car points.
    const nx=half+Math.sin(yaw)*(half-22),ny=half-Math.cos(yaw)*(half-22);m.fillStyle='#a81f1c';m.beginPath();m.arc(nx,ny,15,0,7);m.fill();m.fillStyle='#fff';m.font=`700 18px ${FONT}`;m.textAlign='center';m.textBaseline='middle';m.fillText('北',nx,ny+1);
  }

  // Full map: drag to move, wheel or pinch to zoom, tap to set a destination.
  const g=big.getContext('2d'),view={x:0,z:0,k:.2,fit:.2};let ratio=1,state=null;
  const at=p=>[(p.x-view.x)*view.k*ratio+big.width/2,(p.z-view.z)*view.k*ratio+big.height/2];
  const ground=(x,y)=>{const r=big.getBoundingClientRect();return {x:(x-r.left-r.width/2)/view.k+view.x,z:(y-r.top-r.height/2)/view.k+view.z};};
  // The longest straight of each named street carries its name.
  const labels=new Map();for(const r of roads){if(!r.name)continue;const d=distance(r.a,r.b),o=labels.get(r.name);if(!o||d>o.d)labels.set(r.name,{d,r,rank:r.wide?0:r.look==='main'?1:r.minor?3:2});}
  function open(p){
    ratio=Math.min(2,devicePixelRatio||1);const r=big.getBoundingClientRect();big.width=Math.round(r.width*ratio);big.height=Math.round(r.height*ratio);
    const side=r.width>760?310:0;view.fit=Math.min((r.width-side-20)/(maxX-minX-160),(r.height-(side?70:150))/(maxZ-minZ));view.k=view.fit;
    view.x=(minX+maxX)/2-80-(side/2)/view.k;view.z=(minZ+maxZ)/2+(side?0:40/view.k);if(r.width<=760&&p){view.k=view.fit*1.5;view.x=p.x;view.z=p.z;}
  }
  function draw(next=state){
    state=next;if(!state)return;let {p,yaw,icons,path,target}=state;const k=view.k*ratio;
    g.setTransform(1,0,0,1,0,0);g.fillStyle='#1a2a20';g.fillRect(0,0,big.width,big.height);streets(g,at,k,{thin:1.3*ratio});
    if(path){g.strokeStyle='#52f0c8';g.lineWidth=4*ratio;g.beginPath();path.forEach((q,i)=>i?g.lineTo(...at(q)):g.moveTo(...at(q)));g.stroke();}
    g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
    const used=[],room=(x,y,w,h)=>{if(used.some(u=>Math.abs(u[0]-x)<(u[2]+w)/2&&Math.abs(u[1]-y)<(u[3]+h)/2))return false;used.push([x,y,w,h]);return true;};
    icons=icons.filter(i=>!i.minor||view.k>view.fit*1.9);
    for(const i of icons){const [x,y]=at(i),r=9.5*ratio;used.push([x,y,r*2.4,r*2.4]);badge(g,x,y,i.kind,r,i.done);}
    const write=(text,x,y,px,color,turn=0)=>{const w=text.length*px,c=Math.abs(Math.cos(turn)),s=Math.abs(Math.sin(turn));if(!room(x,y,w*c+px*s+4,w*s+px*c+4))return;g.save();g.translate(x,y);g.rotate(turn);g.font=`600 ${px}px ${FONT}`;g.strokeStyle='rgba(12,22,28,.85)';g.lineWidth=px*.28;g.strokeText(text,0,0);g.fillStyle=color;g.fillText(text,0,0);g.restore();};
    for(const a of areas)write(a.name,...at(a),15*ratio,'#a8ead2');
    for(const [name,{d,r,rank}] of [...labels].sort((a,b)=>a[1].rank-b[1].rank)){
      // A lane shows its name once the map is close enough for the name to sit on the lane.
      if(rank===3&&(view.k<view.fit*2.2||d*view.k<name.length*8)||rank===2&&view.k<view.fit*1.7||rank===1&&view.k<view.fit*1.15)continue;
      let turn=Math.atan2(r.b.z-r.a.z,r.b.x-r.a.x);if(Math.abs(turn)>Math.PI/2)turn-=Math.sign(turn)*Math.PI;
      write(name,...at(lerp(r.a,r.b,.5)),(rank===3?10:rank?11:12.5)*ratio,rank?'#dfe8ea':'#ffe7b0',turn);
    }
    for(const i of icons)if(i.label){const [x,y]=at(i);write(i.name,x,y+17*ratio,11*ratio,'#fff');}
    if(target){const [x,y]=at(target);g.fillStyle='#ffd34d';g.strokeStyle='#3a2500';g.lineWidth=2.5*ratio;g.beginPath();g.arc(x,y,8*ratio,0,7);g.fill();g.stroke();}
    arrow(g,...at(p),-yaw,10*ratio);
  }
  const zoom=(f,x,y)=>{const a=ground(x,y);view.k=Math.max(view.fit*.8,Math.min(view.fit*9,view.k*f));const b=ground(x,y);view.x+=a.x-b.x;view.z+=a.z-b.z;draw();};
  const fingers=new Map();let moved=0,onPick=()=>{};
  big.addEventListener('pointerdown',e=>{big.setPointerCapture?.(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(fingers.size===1)moved=0;});
  big.addEventListener('pointermove',e=>{
    const f=fingers.get(e.pointerId);if(!f)return;
    if(fingers.size===2){
      const [a,b]=[...fingers.values()],before=Math.hypot(a.x-b.x,a.y-b.y);f.x=e.clientX;f.y=e.clientY;const after=Math.hypot(a.x-b.x,a.y-b.y);moved=99;
      if(before>10)zoom(after/before,(a.x+b.x)/2,(a.y+b.y)/2);return;
    }
    const dx=e.clientX-f.x,dy=e.clientY-f.y;moved+=Math.abs(dx)+Math.abs(dy);f.x=e.clientX;f.y=e.clientY;view.x-=dx/view.k;view.z-=dy/view.k;draw();
  });
  const up=e=>{if(!fingers.delete(e.pointerId)||fingers.size||e.type!=='pointerup'||moved>8)return;onPick(ground(e.clientX,e.clientY),14/view.k);};
  big.addEventListener('pointerup',up);big.addEventListener('pointercancel',up);
  big.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015),e.clientX,e.clientY);},{passive:false});
  return {drawMini,open,draw,view,ground,set onPick(fn){onPick=fn;},look(p){view.x=p.x;view.z=p.z;view.k=Math.max(view.k,view.fit*2.2);draw();}};
}
