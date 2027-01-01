// Schools and parks of the open city. Yards, sports grounds and the outlines of the school
// buildings are real; fronts are our own drawing, after the look of the place where we
// know it (五華國小 follows a street picture the owner sent) and typical elsewhere.
export * from './streetside.js';
import {SURF,blob,box,flat,frame,front} from '../sanchong/meshKit.js';
// The gas station goes in this file too: its pump is drawn point by point and need not hold up the start.
export {drawForecourt} from './forecourt.js';
import {baysOf,fillPolygon,insideOutline as inside,longest,strips} from './layout.js';
import {distance} from '../sanchong/courses.js';
import {dressForecourt} from './forecourt.js';
export {drawStop} from './stops.js';
import {drawSet as sets} from './siweiScene.js';
export {bankParts,drawBank,roundHouse} from './siweiScene.js';
export const drawSet=(main,detail,q)=>sets(main,detail,q,parkedCar);
export const fuelStop=(main,detail,site)=>dressForecourt(main,detail,site,parkedCar);

const shade=(hex,k)=>[16,8,0].reduce((s,b)=>s|Math.min(255,Math.round((hex>>b&255)*k))<<b,0);
// wall, band under the windows, upright strips, gate posts, low wall.
const STYLES=[
  {wall:0xe2dccd,band:0xc98f78,strip:0xb5604a,post:0xa8674e,fence:0xcfc6b4},
  {wall:0xe6e3da,band:0xa9c3cf,strip:0x5f88a6,post:0xc9ccc8,fence:0xd6d3c8},
  {wall:0xe0d6c0,band:0xd9b98a,strip:0xc78a4a,post:0xb98a6a,fence:0xc9bda8},
  {wall:0xdfe2da,band:0xa8c79c,strip:0x6f9a72,post:0xd2cfc4,fence:0xd9d6cc},
  {wall:0xd9cfc4,band:0xb98078,strip:0x8f4a44,post:0x9c5a4c,fence:0xbfb3a4}
];
const KNOWN={
  五華國小:{wall:0xcdc8b8,band:0xa6cc9e,strip:0xe4c766,post:0xe9e8e2,fence:0xe4e2da,panel:0x9cc79a,mural:true},
  碧華國小:{wall:0xe4dfd2,band:0xd9a48f,strip:0xc9705a,post:0xb9634f,fence:0xd9cdbb,mural:true}
};
export const styleOf=g=>KNOWN[g.name]??STYLES[g.id%STYLES.length];

const fill=(buffer,line,y,hex)=>{for(const [a,b,c] of fillPolygon(line)){const p=[c,b,a].map(q=>[q.x,y,q.z]);buffer.quad([...p,p[2]],hex);}};
// Yards, lawns, running tracks and courts, drawn once with the distant town.
const OPEN={lawn:0x7a9a5a,verge:0x8f8d86,farm:0x85714f,works:0x9c8d70,lot:0x97957a,depot:0x8b8780,parking:0x6e7072,ball:0x6f9b57,water:0x5f8ea3};
function openLand(solid,g){
  if(g.kind==='works'||g.kind==='depot'||g.kind==='parking'||g.kind==='verge')solid.surf=SURF.cement;fill(solid,g.line,.01,OPEN[g.kind]);solid.surf=SURF.plain;
  const strip=(at,a,b,w,y,hex)=>{const m=at((a+b)/2);flat(solid,m.x,m.z,g.yaw,w,b-a,y,hex);};
  g.yaw??=longest(g.line);
  if(g.kind==='farm')strips(g.line,g.yaw,solid.lite?4.6:2.6,(at,a,b,n)=>b-a>3&&strip(at,a+1,b-1,1.3,.02,[0x5f8f45,0x7fa552,0x4f7f3f,0xa3a45c][(n>>3)%4]));
  if(g.kind==='lot')strips(g.line,g.yaw,9,(at,a,b,n)=>{for(let u=a+3+n%3*3;u<b-4;u+=11+n%4*3){const p=at(u,n%5-2);blob(solid,frame({...p,yaw:0}),0,.02,0,1.1+n%3*.5,.5+n%2*.4,[0x7d9455,0x8d9a5c][n%2],5,false);}});
  // Bays on both sides of every aisle, white lines between them.
  if(g.kind==='parking')for(const p of baysOf(g))if(!solid.lite||p.n%2===0)flat(solid,p.x+Math.sin(g.yaw)*1.25,p.z+Math.cos(g.yaw)*1.25,g.yaw+Math.PI/2,.1,4.8,.03,0xe6e6de);
  if(g.kind==='ball'&&g.field){
    // Red earth round the bases, grass inside them, lines, bases, the mound (play.js plays on it).
    const f=g.field,cu=Math.sin(f.yaw),cv=Math.cos(f.yaw),P=(a,q,y)=>[f.x+cu*a-cv*q,y,f.z+cv*a+cu*q],up=(p,hex)=>{const k=(p[1][2]-p[0][2])*(p[3][0]-p[0][0])-(p[1][0]-p[0][0])*(p[3][2]-p[0][2]);solid.quad(k>0?p:p.slice().reverse(),hex);};
    const disc=(a,q,r,y,hex,n=12)=>{for(let i=0;i<n;i+=2){const v=k=>P(a+Math.cos(k/n*Math.PI*2)*r,q+Math.sin(k/n*Math.PI*2)*r,y);up([P(a,q,y),v(i),v(i+1),v(i+2)],hex);}},line=(a,q,b,p,w,y,hex)=>{const l=Math.hypot(b-a,p-q),n=(p-q)/l*w/2,m=-(b-a)/l*w/2;up([P(a+n,q+m,y),P(b+n,p+m,y),P(b-n,p-m,y),P(a-n,q-m,y)],hex);};
    const B=19.4,EARTH=0xa9683f,GRASS=0x6a9a52,WHITE=0xf4f3ec;for(let i=0;i<10;i+=2){const v=k=>{const t=(k/10-.5)*3.1;return P(18+Math.cos(t)*27.4,Math.sin(t)*28.5,.02);};up([P(-1,0,.02),v(i),v(i+1),v(i+2)],EARTH);}
    up([P(2.4,0,.028),P(B,B-2.4,.028),P(B*2-2.4,0,.028),P(B,2.4-B,.028)],GRASS);disc(0,0,4,.03,EARTH);disc(18.4,0,2.7,.036,EARTH);line(18.2,-.3,18.2,.3,.15,.05,WHITE);
    for(const [e,far] of [[1,f.right],[-1,f.left]]){line(1.2,1.2*e,far*.7,far*.7*e,.14,.04,WHITE);line(-.9,.5*e,.9,.5*e,.07,.042,WHITE);line(-.9,1.6*e,.9,1.6*e,.07,.042,WHITE);line(.9,.5*e,.9,1.6*e,.07,.042,WHITE);line(-.9,.5*e,-.9,1.6*e,.07,.042,WHITE);}
    up([P(.22,-.22,.045),P(.22,.22,.045),P(-.2,.22,.045),P(-.2,-.22,.045)],WHITE);for(const [a,q] of [[B,B],[B*2,0],[B,-B]])up([P(a-.35,q,.06),P(a,q+.35,.06),P(a+.35,q,.06),P(a,q-.35,.06)],WHITE);
  }
  if(g.site)frameOf(solid,g.site,g.id);
}
// A building going up: slabs on columns, green netting on the finished floors, a tower crane.
function frameOf(solid,b,id){
  const at=frame(b),n=b.floors,nx=Math.max(2,Math.round(b.w/6)),nz=Math.max(1,Math.round(b.d/6)),H=3.2;
  for(let f=1;f<=n;f++)box(solid,at,0,f*H,0,b.w,.3,b.d,0xb4b1a8,{bottom:true});
  for(let i=0;i<=nx;i++)for(let k=0;k<=nz;k++)if(i%nx===0||k%nz===0)box(solid,at,(i/nx-.5)*(b.w-.8),n*H/2+.4,(k/nz-.5)*(b.d-.8),.55,n*H+.8,.55,0xa9a69c,{top:false});
  solid.surf=SURF.sheet;const top=(n-1-id%2)*H;for(let e=0;e<4;e++){const q=[at,(x,y,z)=>at(z,y,-x),(x,y,z)=>at(-x,y,-z),(x,y,z)=>at(-z,y,x)][e],w=e%2?b.d:b.w,z=(e%2?b.w:b.d)/2+.35;front(solid,q,-w/2,w/2,0,top,z,id%3?0x4f8f6c:0x5b84ad);}solid.surf=SURF.plain;
  if(n>4){const x=b.w/2+1.4,h=n*H+13;box(solid,at,x,h/2,0,.9,h,.9,0xd9b13a);box(solid,at,x-7,h-1,0,30,.8,.8,0xd9b13a,{bottom:true});box(solid,at,x+7,h-2,0,2.6,2,1.4,0x9a9a94,{bottom:true});}
}
// A parked car, seen over a hedge.
export function parkedCar(solid,c){
  const at=frame(c),l=c.long?5:4.3;box(solid,at,0,.62,0,1.72,.62,l,c.hex);
  const w=.74,y0=.93,y1=c.long?1.75:1.42,a=c.long?-2.1:-1.5,b=c.long?1.6:.95,glass=0x39464e,g=c.long?.1:.42;
  solid.quad([at(-w,y0,b),at(w,y0,b),at(w*.88,y1,b-g),at(-w*.88,y1,b-g)],glass);solid.quad([at(w,y0,a),at(-w,y0,a),at(-w*.88,y1,a+g),at(w*.88,y1,a+g)],glass);
  solid.quad([at(w,y0,b),at(w,y0,a),at(w*.88,y1,a+g),at(w*.88,y1,b-g)],c.long?c.hex:glass);solid.quad([at(-w,y0,a),at(-w,y0,b),at(-w*.88,y1,b-g),at(-w*.88,y1,a+g)],c.long?c.hex:glass);
  solid.quad([at(-w*.88,y1,b-g),at(w*.88,y1,b-g),at(w*.88,y1,a+g),at(-w*.88,y1,a+g)],c.hex);
  if(!solid.lite)for(const e of [1,-1])for(const z of [-l*.31,l*.31]){const x=e*.875;solid.quad(e>0?[at(x,0,z+.32),at(x,0,z-.32),at(x,.62,z-.32),at(x,.62,z+.32)]:[at(x,0,z-.32),at(x,0,z+.32),at(x,.62,z+.32),at(x,.62,z-.32)],0x17191b);}
}
export function drawTracks(solid,l){
  for(let i=1;i<l.length;i++){const p=l[i-1],q=l[i],m={x:(p.x+q.x)/2,z:(p.z+q.z)/2},yaw=Math.atan2(q.x-p.x,q.z-p.z),d=distance(p,q),c=Math.cos(yaw),s=Math.sin(yaw);
    flat(solid,m.x,m.z,yaw,2.4,d,.022,0x716a60);for(const e of [-.72,.72])flat(solid,m.x+c*e,m.z-s*e,yaw,.14,d,.045,0xb9bcbd);}
}
// Under the freeway: white lines between the bays, and beds of shrubs behind a kerb.
export function drawShade(solid,{bed,bay}){
  if(bed){const at=frame(bed);box(solid,at,0,.1,0,bed.w,.2,bed.d,0xb9b6ab);flat(solid,bed.x,bed.z,bed.yaw,bed.w-.4,bed.d-.4,.22,0x6d8f57);
    const n=Math.floor(bed.d/(solid.lite?5:2.6));for(let i=0;i<n;i++)blob(solid,at,(i*7%5-2)*.5,.2,-bed.d/2+(i+.5)*bed.d/n,.75+i%3*.2,.7+i%2*.25,[0x4c8a4a,0x5a8f45,0x457d4c][i%3],5,false);return;}
  const c=Math.cos(bay.yaw),s=Math.sin(bay.yaw);flat(solid,bay.x+c*1.3,bay.z-s*1.3,bay.yaw,.1,4.8,.034,0xdcdcd4);
}
export function drawGround(solid,g){
  if(g.kind==='industry')return;if(OPEN[g.kind])return openLand(solid,g);
  if(g.kind==='school'||g.kind==='yard'){solid.surf=SURF.pave;fill(solid,g.line,.012,0xb8b0a0);solid.surf=SURF.plain;}
  else if(g.kind==='park'){
    fill(solid,g.line,.014,0x6f9b57);const {paths=[],plaza,things=[]}=g.plan??{},tone=[0xb9a08a,0xa9a49a,0xb58f7c][g.id%3];solid.surf=SURF.pave;
    // Paving, a disc at every bend so the pieces meet; soft ground under the play things.
    const disc=(x,z,r,y,hex,n=10)=>{for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2;solid.quad([[x,y,z],[x+Math.sin(a)*r,y,z+Math.cos(a)*r],[x+Math.sin(b)*r,y,z+Math.cos(b)*r],[x+Math.sin(b)*r,y,z+Math.cos(b)*r]],hex);}};
    for(const p of paths){flat(solid,(p.a.x+p.b.x)/2,(p.a.z+p.b.z)/2,Math.atan2(p.b.x-p.a.x,p.b.z-p.a.z),p.w,distance(p.a,p.b),.022,tone);if(!solid.lite)disc(p.b.x,p.b.z,p.w/2,.0225,tone,8);}
    if(plaza){disc(plaza.x,plaza.z,plaza.r,.03,shade(tone,1.08),16);disc(plaza.x,plaza.z,plaza.r*.55,.034,shade(tone,.82),16);}
    solid.surf=SURF.plain;for(const t of things)if(t.thing==='slide'||t.thing==='swing')disc(t.x,t.z,t.room,.03,t.thing==='slide'?0x4f86a8:0xb5654a,12);
  }
  else if(g.kind==='track'){
    fill(solid,g.line,.024,0xb5573f);const inner=g.line.map(p=>({x:g.x+(p.x-g.x)*.8,z:g.z+(p.z-g.z)*.72}));fill(solid,inner,.034,0x6f9b57);
  }else{
    const hex=[0x3f7f6a,0x4a78a8,0xb0654a][g.id%3];fill(solid,g.line,.044,hex);
    g.line.forEach((p,i)=>{const q=g.line[(i+1)%g.line.length],l=distance(p,q);if(l>2)flat(solid,(p.x+q.x)/2*.96+g.x*.04,(p.z+q.z)/2*.96+g.z*.04,Math.atan2(q.x-p.x,q.z-p.z),.1,l*.93,.054,0xf0efe6);});
  }
}
export function drawFence(solid,f){
  const at=frame(f);
  if(f.canal){box(solid,at,0,.5,0,f.w,1,f.d,0xb9b7ae);box(solid,at,0,1.03,0,f.w,.1,f.d+.12,0xd6d3c8);return;}
  if(f.low){box(solid,at,0,.42,0,f.w,.84,f.d,0x54813f,{back:!solid.lite});return;}
  if(f.net){// Low padded wall, posts and wire: one can watch the game from the street.
    const z=f.d/2,x0=-f.w/2,x1=f.w/2,wall=0x2f6f4a,both=(a,b,y0,y1,hex)=>{front(solid,at,a,b,y0,y1,.02,hex);solid.quad([at(b,y0,-.02),at(a,y0,-.02),at(a,y1,-.02),at(b,y1,-.02)],hex);};box(solid,at,0,.4,0,f.w,.8,f.d*1.6,wall);box(solid,at,0,.83,0,f.w,.06,f.d*2,0xe8c23a);
    for(const x of [x0+.05,0,x1-.05])box(solid,at,x,1.7,0,.06,1.8,.06,0x8d9499,{top:false});for(const y of solid.lite?[2.5]:[1.25,1.65,2.05,2.5])both(x0,x1,y,y+.025,0xb9c0c0);if(!solid.lite)for(let i=1;i<14;i++)both(x0+f.w*i/14-.008,x0+f.w*i/14+.008,.86,2.5,0xb9c0c0);return;
  }
  if(f.plain){// Hoarding of a building site or an empty plot; the depot has a plain wall.
    const k=f.ground.kind==='depot',hex=k?0xc3c0b6:[0x5f9a80,0xdfe3e0,0x8fb3c4,0xdfe3e0][f.ground.id%4],z=f.d/2,x0=-f.w/2,x1=f.w/2;solid.surf=k?SURF.cement:SURF.sheet;
    front(solid,at,x0,x1,0,f.h,z,hex);solid.quad([at(x1,0,-z),at(x0,0,-z),at(x0,f.h,-z),at(x1,f.h,-z)],shade(hex,.9));solid.surf=SURF.plain;
    front(solid,at,x0,x1,f.h-.14,f.h,z+.02,shade(hex,.72));if(!k)front(solid,at,x0,x1,.02,.4,z+.02,0xd8b13c);solid.quad([at(x0,f.h,z),at(x1,f.h,z),at(x1,f.h,-z),at(x0,f.h,-z)],shade(hex,.8));return;
  }
  // Tiled wall with a coping, a pale railing on top; both faces of the railing are one sheet.
  const s=styleOf(f.ground),x0=-f.w/2,x1=f.w/2,z=f.d/2;solid.surf=SURF.slim;front(solid,at,x0,x1,0,1.1,z,s.fence);solid.quad([at(x1,0,-z),at(x0,0,-z),at(x0,1.1,-z),at(x1,1.1,-z)],s.fence);solid.surf=SURF.plain;
  solid.quad([at(x0,1.12,z+.04),at(x1,1.12,z+.04),at(x1,1.12,-z-.04),at(x0,1.12,-z-.04)],shade(s.fence,.85));front(solid,at,x0,x1,1.02,1.12,z+.04,shade(s.fence,.8));
  const pale=0xd9dcd8,both=(a,b,y0,y1)=>{front(solid,at,a,b,y0,y1,.01,pale);solid.quad([at(b,y0,-.01),at(a,y0,-.01),at(a,y1,-.01),at(b,y1,-.01)],pale);};
  both(x0,x1,1.78,1.86);for(let i=0,n=Math.max(1,Math.round(f.w/(solid.lite?2.3:.9)));i<n;i++){const x=x0+f.w*(i+.5)/n;both(x-.03,x+.03,1.12,1.8);}
}

// A block of classrooms: open corridors along the yard, rows of windows, coloured bands.
export function classrooms(solid,b){
  const at=frame(b),g=b.ground,s=g?styleOf(g):STYLES[1],floors=Math.max(1,Math.min(7,b.floors)),H=3.5,h=floors*H+.2,w=b.w,d=b.d,hall=Math.min(w,d)>19||w*d<70;
  solid.surf=SURF.slim;box(solid,at,0,h/2,0,w,h,d,s.wall);solid.surf=SURF.plain;
  box(solid,at,0,h+.45,0,w+.3,.9,d+.3,shade(s.wall,.94));solid.quad([at(-w/2,h+.92,d/2),at(w/2,h+.92,d/2),at(w/2,h+.92,-d/2),at(-w/2,h+.92,-d/2)],0x9c978b);
  if(w*d<70){for(const e of [1,-1]){const q=e>0?at:(x,y,z)=>at(-x,y,-z);for(let f=0;f<Math.min(floors,2);f++)front(solid,q,-w*.3,w*.3,f*H+1.2,f*H+2.6,d/2+.03,0x5f7379);}return at;}
  if(hall){// Assembly hall or gym: tall panes and a curved metal roof.
    for(let k=0;k<4;k++){
      const q=[at,(x,y,z)=>at(z,y,-x),(x,y,z)=>at(-x,y,-z),(x,y,z)=>at(-z,y,x)][k],W=k%2?d:w,z=(k%2?w:d)/2,n=Math.max(2,Math.round(W/5)),t=W/n;
      for(let i=0;i<n;i++){const x=-W/2+t*(i+.5);front(solid,q,x-t*.3,x+t*.3,h*.42,h*.8,z+.03,0x55686e);front(solid,q,x-.05,x+.05,h*.42,h*.8,z+.04,0xc9ccc6);front(solid,q,x-t*.5,x-t*.42,0,h,z+.05,s.strip);if(i%2===0)front(solid,q,x-t*.22,x+t*.22,.2,2.6,z+.045,0x4a5558);}
      front(solid,q,-W/2,W/2,.2,1.4,z+.04,s.band);front(solid,q,-W/2,W/2,h*.88,h*.96,z+.04,s.band);
    }
    solid.surf=SURF.sheet;const rise=[0,.62,.92,1,.92,.62,0],k=Math.min(3.4,d*.16);for(let i=0;i<6;i++){const z0=d/2-d*i/6,z1=d/2-d*(i+1)/6;solid.quad([at(-w/2,h+.9+rise[i]*k,z0),at(w/2,h+.9+rise[i]*k,z0),at(w/2,h+.9+rise[i+1]*k,z1),at(-w/2,h+.9+rise[i+1]*k,z1)],0x8fa9a6);}solid.surf=SURF.plain;
    return at;
  }
  const cx=g?.x??b.x,cz=g?.z??b.z,long=w>=d,L=long?w:d,D=long?d:w,turn=long?at:(x,y,z)=>at(z,y,-x);
  for(const e of [1,-1]){
    const q=e>0?turn:(x,y,z)=>turn(-x,y,-z),p=q(0,0,D/2+4),o=q(0,0,D/2),open=(p[0]-o[0])*(cx-o[0])+(p[2]-o[2])*(cz-o[2])>0,bays=Math.max(1,Math.round(L/4.4)),step=L/bays,z=D/2;
    for(let f=0;f<floors;f++){
      const y=f*H+.2;
      front(solid,q,-L/2,L/2,y+1.12,y+(open?3:2.75),z+.03,open?0x4a5254:0x5f7379);
      front(solid,q,-L/2,L/2,y,y+1.12,z+(open?.32:.05),f%2?s.band:shade(s.wall,1.03));if(open)solid.quad([q(-L/2,y+1.12,z+.32),q(L/2,y+1.12,z+.32),q(L/2,y+1.12,z),q(-L/2,y+1.12,z)],0xbdb7a9);
      if(open)for(let i=0;i<bays;i++){const x=-L/2+step*(i+.5);if(!solid.lite)front(solid,q,x-step*.36,x+step*.02,y+1.3,y+2.7,z+.04,0x7f979c);front(solid,q,x+step*.12,x+step*.32,y+.2,y+2.5,z+.045,shade(s.strip,.8));}
      else for(let i=0;i<bays;i++)for(const u of solid.lite?[0]:[-.25,0,.25]){const x=-L/2+step*(i+.5+u);front(solid,q,x-.035,x+.035,y+1.12,y+2.75,z+.05,0xc9ccc6);}
    }
    for(let i=0;i<=bays;i++){const x=Math.max(-L/2+.2,Math.min(L/2-.2,-L/2+step*i)),wide=i===1||i===bays-1;box(solid,q,x,h/2,z+.18,wide?.95:.34,h,.44,wide?s.strip:s.wall,{back:false,top:false});}
  }
  // Short ends: windows on every floor beside a coloured strip.
  for(const e of [1,-1]){
    const q=e>0?(x,y,z)=>turn(z,y,-x):(x,y,z)=>turn(-z,y,x),z=L/2;front(solid,q,-D*.07,D*.07,.2,h,z+.05,s.strip);
    if(D>6)for(let f=0;f<floors;f++){const y=f*H+.2;front(solid,q,-D/2,D/2,y,y+1.12,z+.03,f%2?s.band:shade(s.wall,1.03));for(const u of [-1,1]){front(solid,q,u*D*.29-D*.17,u*D*.29+D*.17,y+1.12,y+2.75,z+.035,0x5f7379);if(!solid.lite)for(const v of [-.08,.08])front(solid,q,u*D*.29+D*v-.03,u*D*.29+D*v+.03,y+1.12,y+2.75,z+.045,0xc9ccc6);}}
  }
  return at;
}

// The way in: posts, a low sliding gate, a guard's room, the name on the wall and,
// on the front of the building behind it, the name once more.
export function schoolGate(c,l,board,facade){
  const {solid,names}=c,at=frame(l),s=styleOf(l.ground),w=l.w,open=Math.min(8.4,w*.6),z=l.d/2,side=(w-open)/2;
  solid.surf=SURF.slim;
  for(const e of [-1,1]){box(solid,at,e*(open/2+.45),1.7,0,.9,3.4,.9,s.post);box(solid,at,e*(open/2+side/2+.4),1.05,0,Math.max(.4,side-.9),2.1,.5,s.fence);}
  solid.surf=SURF.plain;for(const e of [-1,1]){box(solid,at,e*(open/2+.45),3.5,0,1.1,.2,1.1,shade(s.post,.8));blob(solid,at,e*(open/2+.45),3.85,0,.26,.5,0xf2efe2,6);}
  // Sliding gate of pale steel.
  for(let i=0,n=Math.round(open/.34);i<=n;i++){const x=-open/2+open*i/n;box(solid,at,x,.72,.05,.05,1.4,.05,0xdfe3e2,{top:false});}for(const y of [.2,.8,1.42])box(solid,at,0,y,.05,open,.07,.08,0xdfe3e2);
  if(side>1.9){board(-open/2-side+.5,-open/2-1,.95,.95+Math.min(.85,(side-1.5)/4+.25),z-.34);}
  board(-1.9,1.9,2.55,3.35,z-.1);for(const e of [-1,1])box(solid,at,e*2.1,3,z-.2,.1,1.1,.1,0x8b9296);box(solid,at,0,3.45,z-.2,open+.6,.12,.16,0x8b9296,{bottom:true});
  if(s.mural&&side>2.4){// Glazed picture of a garden: sky, hills, trees, children as dots.
    const x0=open/2+1.1,x1=open/2+side-.1,f=z-.33;front(solid,at,x0,x1,.5,1.95,f,0xbfe0ea);front(solid,at,x0,x1,.5,1.1,f+.01,0x7fb35a);
    for(let i=0;i<6;i++){const x=x0+(x1-x0)*(i+.5)/6;front(solid,at,x-.14,x+.14,1.1+(i%2)*.15,1.55+(i%2)*.15,f+.015,[0x4f8f45,0xd96a4a,0x4f8f45,0xe2b84a,0x3f7fb0,0x4f8f45][i]);front(solid,at,x-.1+.2*(i%2),x+.02+.2*(i%2),.68,.92,f+.02,[0xe8d23f,0xd9628a,0xffffff,0xc23b32,0xe8d23f,0x3f6fb0][i]);}
  }
  // Guard's room just inside.
  const r=at(-open/2-2.4,0,-3.1),g=frame({x:r[0],z:r[2],yaw:l.yaw});box(solid,g,0,1.35,0,2.6,2.7,2.4,shade(s.wall,1.02));box(solid,g,0,2.8,0,3.1,.2,2.9,shade(s.band,.9));front(solid,g,-.9,.9,1,2.1,1.21,0x4f6268);
  if(facade){// Raised letters on a panel under the eaves of the front building.
    const {b,yaw,width,depth,off}=facade,h=Math.min(7,b.floors)*3.5+.2,wide=Math.min(width*.6,17),tall=wide/6.2,room=Math.max(0,width/2-wide/2-1.5),u=Math.max(-room,Math.min(room,off)),q=frame({x:b.x+Math.cos(yaw)*u,z:b.z-Math.sin(yaw)*u,yaw});if(s.panel)front(solid,q,-wide/2-.6,wide/2+.6,h-tall-.5,h+.7,depth/2+.44,s.panel);
    const id=l.wallId;names.quad([q(-wide/2,h-tall-.1,depth/2+.47),q(wide/2,h-tall-.1,depth/2+.47),q(wide/2,h-.1,depth/2+.47),q(-wide/2,h-.1,depth/2+.47)],0xffffff,facade.uv(id));
  }
}
// Name stone and a shelter at the way into a park.
export function parkGate(c,l,board){
  const {solid}=c,at=frame(l);box(solid,at,0,.85,0,l.w,1.7,l.d,0x9a958a);box(solid,at,0,.12,.2,l.w+.8,.24,l.d+.9,0xb7b1a4);board(-l.w*.4,l.w*.4,.45,.45+Math.min(1.1,l.w*.2),l.d/2+.02);
  const p=at(l.w*.2+4,0,-9),q=frame({x:p[0],z:p[2],yaw:l.yaw});if(!l.ground||l.ground.area<2600)return;
  for(const a of [-1,1])for(const b of [-1,1])box(solid,q,a*2,1.4,b*2,.25,2.8,.25,0x8a4a3a);
  const peak=q(0,4.4,0);for(const [a,b] of [[[-2.8,2.8],[2.8,2.8]],[[2.8,2.8],[2.8,-2.8]],[[2.8,-2.8],[-2.8,-2.8]],[[-2.8,-2.8],[-2.8,2.8]]])solid.quad([q(a[0],2.8,a[1]),q(b[0],2.8,b[1]),peak,peak],0xb5693a);
}
// A street sign painted at a school gate: yellow box, green and white crossing.
export function schoolPaint(solid,l){
  const s=l.stop,dx=s.x-l.x,dz=s.z-l.z,far=Math.hypot(dx,dz);if(far<4)return;const yaw=Math.atan2(dx,dz),w=Math.min(9,l.w*.7),n=Math.min(7,Math.round(far/2)),at=frame({x:l.x,z:l.z,yaw}),z0=1.4,z1=far+1;
  solid.surf=SURF.asphalt;solid.quad([at(-w/2-.4,.03,z1),at(w/2+.4,.03,z1),at(w/2+.4,.03,z0),at(-w/2-.4,.03,z0)],0x4a4f55);solid.surf=SURF.plain;
  const line=(a,b,t=.13)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l*t/2,nz=(b[0]-a[0])/l*t/2,q=[at(a[0]+nx,.036,a[1]+nz),at(b[0]+nx,.036,b[1]+nz),at(b[0]-nx,.036,b[1]-nz),at(a[0]-nx,.036,a[1]-nz)];const up=(q[1][0]-q[0][0])*(q[3][2]-q[0][2])-(q[1][2]-q[0][2])*(q[3][0]-q[0][0])<0;solid.quad(up?q:q.reverse(),0xe2b62f);};
  for(const x of [-w/2,w/2])line([x,z0],[x,z1],.2);for(const z of [z0,z1])line([-w/2,z],[w/2,z],.2);
  const step=1.9;for(let k=-w;k<z1-z0+w;k+=step)for(const e of [1,-1]){let a=[-w/2,z0+k],b=[w/2,z0+k+w];if(e<0){a=[w/2,z0+k];b=[-w/2,z0+k+w];}const cut=(p,q,v)=>{const t=(v-p[1])/(q[1]-p[1]);return [p[0]+(q[0]-p[0])*t,v];};if(b[1]<=z0||a[1]>=z1)continue;if(a[1]<z0)a=cut(a,b,z0);if(b[1]>z1)b=cut(a,b,z1);line(a,b);}
}

// Benches, lamps and play things of a park; the hoops at the ends of a court.
const PAINT=[[0xd8452e,0xe8b83a,0x2f7fb8],[0x3f9a5b,0xe07a3a,0xe8c84a],[0x7a56a8,0x58b0c8,0xe8a03a]];
export function parkThing(main,detail,t){
  const {solid}=main,d=detail.solid,at=frame(t),[a,b,c]=PAINT[t.id%3],post=(x,z,h,hex,w=.09)=>box(solid,at,x,h/2,z,w,h,w,hex,{top:false});
  if(t.thing==='bench'){for(const [y,z] of [[.43,0],[.43,.17],[.7,-.16],[.86,-.18]])box(d,at,0,y,z,1.6,.05,y>.5?.05:.14,0x8a5f3c);for(const x of [-.65,.65])box(d,at,x,.21,.05,.07,.42,.4,0x4a4f52,{top:false});return;}
  if(t.thing==='lamp'){post(0,0,3.6,0x3f4a48,.1);box(solid,at,0,3.72,0,.42,.28,.42,0xf0ead2);box(solid,at,0,3.9,0,.54,.08,.54,0x3f4a48);return;}
  if(t.thing==='slide'){
    // A tower with a roof, steps up one side, a slide down the other.
    for(const x of [-.75,.75])for(const z of [-.75,.75])post(x,z,2.9,a,.12);box(solid,at,0,1.35,0,1.6,.12,1.6,b,{bottom:true});
    const peak=at(0,3.7,0);for(const [p,q] of [[[-1.05,1.05],[1.05,1.05]],[[1.05,1.05],[1.05,-1.05]],[[1.05,-1.05],[-1.05,-1.05]],[[-1.05,-1.05],[-1.05,1.05]]])solid.quad([at(p[0],2.9,p[1]),at(q[0],2.9,q[1]),peak,peak],a);
    const chute=(x0,x1,y,hex)=>{const q=[at(x0,.18,3.4),at(x1,.18,3.4),at(x1,1.4+y,.8),at(x0,1.4+y,.8)];solid.quad(q,hex);solid.quad([q[1],q[0],q[3],q[2]],hex);};chute(-.35,.35,0,c);
    for(const x of [-.38,.38]){const q=[at(x,.18,3.4),at(x,.42,3.4),at(x,1.68,.8),at(x,1.4,.8)];solid.quad(q,b);solid.quad([q[1],q[0],q[3],q[2]],b);}
    for(let i=0;i<4;i++)box(d,at,0,.17+i*.33,-2+i*.32,.9,.08,.3,c);for(const x of [-.8,.8])box(solid,at,x,1.75,0,.06,.7,1.4,c);
    // A spring rider next to it.
    box(d,at,2.2,.55,.4,.26,.4,.8,b);box(d,at,2.2,.85,.7,.2,.3,.24,a);box(d,at,2.2,.17,.4,.12,.34,.12,0x55595c);return;
  }
  if(t.thing==='swing'){
    for(const x of [-1.9,1.9])for(const z of [-.7,.7]){const q=[at(x-.05,0,z),at(x+.05,0,z),at(x+.05,2.3,0),at(x-.05,2.3,0)];solid.quad(q,c);solid.quad([q[1],q[0],q[3],q[2]],c);}
    box(solid,at,0,2.3,0,3.9,.09,.09,c);for(const x of [-.9,.9])box(d,at,x,2.27,0,.52,.05,.05,0x7d8385,{bottom:true});return;// The seats move: play.js.

  }
  if(t.thing==='shelter'){
    for(const x of [-1.8,1.8])for(const z of [-1.4,1.4])post(x,z,2.5,0x7a4a38,.2);
    for(const e of [1,-1]){const q=[at(-2.5*e,2.45,2.1*e),at(2.5*e,2.45,2.1*e),at(2.5*e,3.35,0),at(-2.5*e,3.35,0)];solid.quad(q,0xa5552f);solid.quad([q[1],q[0],q[3],q[2]],0x6d4a38);}
    box(d,at,0,.72,0,.9,.08,.9,0xc3bdb0);box(d,at,0,.34,0,.3,.68,.3,0xa9a396,{top:false});for(const [x,z] of [[-.9,0],[.9,0],[0,-.9],[0,.9]])box(d,at,x,.22,z,.36,.44,.36,0xb7b1a4);return;
  }
  if(t.thing==='gym'){
    // Outdoor exercise frames in the usual yellow and blue.
    for(const [x,hex] of [[-1.3,0xe3b43a],[.2,0x2f6fa8],[1.5,0xe3b43a]]){box(solid,at,x,.75,0,.13,1.5,.13,hex);box(d,at,x,1.4,.12,.7,.06,.06,0x3a3f42);box(d,at,x,.28,.28,.55,.06,.3,0x3a3f42);box(d,at,x,.9,.2,.34,.34,.06,hex);}return;
  }
  if(t.thing==='backstop'){// High net behind home plate, bent forward at the sides.
    for(const [x,z] of [[-5.4,1.6],[-2.8,0],[0,-.3],[2.8,0],[5.4,1.6]])post(x,z,5,0x5f6b70,.12);const P=[[-5.4,1.6],[-2.8,0],[0,-.3],[2.8,0],[5.4,1.6]],bar=(p,q,y0,y1,hex)=>{const v=[at(p[0],y0,p[1]),at(q[0],y0,q[1]),at(q[0],y1,q[1]),at(p[0],y1,p[1])];solid.quad(v,hex);solid.quad([v[1],v[0],v[3],v[2]],hex);};
    for(let i=1;i<5;i++){bar(P[i-1],P[i],0,1,0x2f6f4a);for(let y=1.4;y<5.1;y+=.6)bar(P[i-1],P[i],y,y+.03,0xaab2b2);for(let k=1;k<6;k++){const m=j=>P[i-1].map((v,n)=>v+(P[i][n]-v)*j/6);bar(m(k-.03),m(k+.03),1,5,0xaab2b2);}}return;
  }
  if(t.thing==='dugout'){
    for(const x of [-4,0,4])post(x,-1.1,2.5,0x5f6b70,.12);box(solid,at,0,2.55,-.1,8.8,.12,2.4,0x2f6f4a,{bottom:true});box(solid,at,0,.7,-1.15,8.4,1.4,.12,0xc9c4b4);box(d,at,0,.44,-.4,7.6,.07,.4,0x8a5f3c,{bottom:true});for(const x of [-3.4,0,3.4])box(d,at,x,.21,-.4,.08,.42,.34,0x4a4f52,{top:false});return;
  }
  if(t.thing==='hoops'){
    // A court long enough for basketball gets a hoop at each end.
    let best=null;t.line.forEach((p,i)=>{const q=t.line[(i+1)%t.line.length],l=distance(p,q);if(!best||l>best.l)best={l,p,q};});if(!best||best.l<17||best.l>36||t.area/best.l<9)return;
    const ux=(best.q.x-best.p.x)/best.l,uz=(best.q.z-best.p.z)/best.l,yaw=Math.atan2(ux,uz);
    for(const e of [-1,1]){
      const q=frame({x:t.x+ux*e*(best.l/2-.7),z:t.z+uz*e*(best.l/2-.7),yaw:yaw+(e>0?Math.PI:0)});
      box(solid,q,0,1.6,0,.16,3.2,.16,0x3f5f7a);box(solid,q,0,3.1,.45,.1,.1,.9,0x3f5f7a);box(solid,q,0,3.35,.95,1.8,1.05,.06,0xeceae2,{bottom:true});front(d,q,-.3,.3,3.02,3.45,.985,0xc4442e);front(d,q,-.24,.24,3.08,3.39,.99,0xeceae2);box(d,q,0,3.05,1.2,.46,.04,.46,0xd8562e,{bottom:true});
    }
  }
}
