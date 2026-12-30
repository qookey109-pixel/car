// What bank.js and siwei.js laid out, drawn: the bank with its stone portals, the inside of the
// culvert, the bridges and big trees of 四維路, its rounded corner houses. All shapes are ours.
import {SURF,blob,box,flat,frame,front} from '../sanchong/meshKit.js';
import {SCOOTERS,keepClear,scooter} from '../sanchong/StreetScene.js';
import {distance} from '../sanchong/courses.js';
import {random} from '../sanchong/layout.js';
import {BANK,CULVERT} from './bank.js';
import {GROUND,roof,shopFront,signage} from './houses.js';
import {DECK,THICK} from './cover.js';
import {boardUV} from './signs.js';

const shade=(hex,k)=>[16,8,0].reduce((s,b)=>s|Math.min(255,Math.round((hex>>b&255)*k))<<b,0);
const TOP=DECK-THICK,STONE=0xcdcabf,GRASS=0x6f8f56,clamp=v=>Math.max(0,Math.min(1,v)),{half:H,post:T,walk:W,wall:O,high:Y}=CULVERT,INNER=H+T+W;

// Lengths the bank is drawn in, so that far tiles can hold it: [from, to, start and end of its piece].
export const bankParts=bank=>bank.pieces.flatMap(([a,b])=>{const n=Math.ceil((b-a)/40);return Array.from({length:n},(_,i)=>{const s=[a+(b-a)*i/n,a+(b-a)*(i+1)/n,a,b];return {s,...bank.line.point((s[0]+s[1])/2)};});});
// The street through the culvert, above the paved strip that was there.
export const drawTube=(solid,r)=>{solid.surf=SURF.asphalt;flat(solid,(r.a.x+r.b.x)/2,(r.a.z+r.b.z)/2,Math.atan2(r.b.x-r.a.x,r.b.z-r.a.z),r.half*2,distance(r.a,r.b)+1.6,.0115,0x43484f);solid.surf=SURF.plain;};
export function drawBank(solid,bank,[from,to,first,last]){
  const {line,culvert}=bank,P=(s,o,y)=>{const p=line.point(s,o);return [p.x,y,p.z];},rise=s=>clamp(Math.min(s-first,last-s)/BANK.slope);
  for(const e of [1,-1]){
    const mouth=culvert.mid+e*culvert.shift,face=s=>{const t=Math.abs(s-mouth);return BANK.face*clamp((BANK.wing-t)/(BANK.wing-BANK.flat));};
    const stops=[from,to,first+BANK.slope,last-BANK.slope,...[INNER,BANK.flat,BANK.wing].flatMap(t=>[mouth-t,mouth+t])].filter(s=>s>=from&&s<=to).sort((a,b)=>a-b);
    // A corner that closes to a point must not come first, or the face has no direction.
    const quad=(a,b,c,d,hex)=>{let q=e>0?[a,b,c,d]:[b,a,d,c];if(Math.abs(q[0][1]-q[3][1])+Math.abs(q[0][0]-q[3][0])<.01)q=[q[1],q[2],q[3],q[0]];solid.quad(q,hex);};
    for(let i=1;i<stops.length;i++){
      const a=stops[i-1],b=stops[i],f=e*BANK.foot,t=e*BANK.top;if(b-a<.02)continue;
      const fa=Math.max(0,face(a)),fb=Math.max(0,face(b)),open=Math.abs((a+b)/2-mouth)<INNER?Y:0;
      solid.surf=SURF.plain;quad(P(a,f,fa),P(b,f,fb),P(b,t,TOP*rise(b)),P(a,t,TOP*rise(a)),GRASS);
      if(fa+fb>.1){solid.surf=SURF.brick;quad(P(a,f,open),P(b,f,open),P(b,f,fb),P(a,f,fa),STONE);solid.surf=SURF.plain;const g=e*(BANK.foot+.12);quad(P(a,g,fa-.3),P(b,g,fb-.3),P(b,g,fb),P(a,g,fa),0xe0ddd2);quad(P(a,g,fa),P(b,g,fb),P(b,e*(BANK.foot-.2),fb),P(a,e*(BANK.foot-.2),fa),0xe0ddd2);}
    }
  }
  // Paved slopes where a street passes.
  solid.surf=SURF.pave;
  if(from===first)solid.quad([P(first,-BANK.foot,.02),P(first,BANK.foot,.02),P(first+BANK.slope,BANK.top,TOP),P(first+BANK.slope,-BANK.top,TOP)],0x9a8b78);
  if(to===last)solid.quad([P(last,BANK.foot,.02),P(last,-BANK.foot,.02),P(last-BANK.slope,-BANK.top,TOP),P(last-BANK.slope,BANK.top,TOP)],0x9a8b78);
  solid.surf=SURF.plain;
}
// Green noise barrier along both edges of a length of deck.
export function drawBarrier(solid,at,half,l,y,hex){
  solid.surf=SURF.rib;for(const s of [-1,1])box(solid,at,s*half,y+2.1,0,.14,2.2,l*2,hex);solid.surf=SURF.plain;
}

function culvert(main,detail,bank,plates){
  const {solid,glow}=main,{culvert:c}=bank,L=BANK.foot,at=(x,y,z)=>{const p=c.point(x,z);return [p.x,y,p.z];},wall=0xb9b6ab,up=(x0,x1,z0,z1,y,hex)=>solid.quad([at(x0,y,z1),at(x1,y,z1),at(x1,y,z0),at(x0,y,z0)],hex);
  for(const x of [-.16,.16])up(x-.05,x+.05,-L-9,L+9,.02,0xe6bb33);
  for(const e of [-1,1]){
    const a=e*(H+T),b=e*INNER,x0=Math.min(a,b),x1=Math.max(a,b),side=(x,z0,z1,y0,y1,hex,k=e)=>solid.quad(k<0?[at(x,y0,z1),at(x,y0,z0),at(x,y1,z0),at(x,y1,z1)]:[at(x,y0,z0),at(x,y0,z1),at(x,y1,z1),at(x,y1,z0)],hex);
    // Walk behind the posts, the far wall with its tiled foot, handrail.
    solid.surf=SURF.pave;up(x0,x1,-L,L,.15,0xa86a58);solid.surf=SURF.cement;side(b,-L,L,0,Y,0xb4b1a6);solid.surf=SURF.tile;side(b-e*.02,-L,L,.15,1.25,0x6f8f8c);solid.surf=SURF.plain;
    box(solid,at,e*(H+T/2),.1,0,T,.2,L*2,0xd6d3c8);box(solid,at,e*(H+T/2),Y-.2,0,T,.4,L*2,wall,{bottom:true});
    for(let z=-L+.25;z<=L;z+=4.95)box(solid,at,e*(H+T/2),Y/2,z,T,Y,.5,0xc4c1b6,{top:false});
    for(const y of [.62,1.05])box(solid,at,e*(H+T-.04),y,0,.05,.05,L*2,0x8f979a,{bottom:true});
    // Wing walls beside the road in front of the portal, and their kerb.
    for(const v of [-1,1])box(solid,at,e*(INNER+.15),.55,v*(L+3),.3,1.1,6,STONE);
    // Lamps under the slab, and one bay of light at each end.
    for(let z=-L+3;z<L;z+=5.5){box(solid,at,e*2.5,Y-.05,z,.26,.1,1.5,0x7d8386,{top:false});glow.quad([at(e*2.5-.1,Y-.11,z-.7),at(e*2.5+.1,Y-.11,z-.7),at(e*2.5+.1,Y-.11,z+.7),at(e*2.5-.1,Y-.11,z+.7)],0xfff1cf);}
  }
  solid.surf=SURF.cement;solid.quad([at(-INNER,Y,-L),at(INNER,Y,-L),at(INNER,Y,L),at(-INNER,Y,L)],0x86847c);solid.surf=SURF.plain;
  // Portals: a striped edge, the round height sign and the name above the mouth.
  for(const e of [1,-1]){
    const q=(x,y,z)=>at(x*e,y,(L+z)*e);for(let i=0;i<18;i++)front(solid,q,-H+i*.5,-H+i*.5+.5,Y,Y+.28,.05,i%2?0x1c1d1f:0xe8bd2f);
    front(solid,q,-INNER,-H,Y,Y+.2,.04,0xb9b6ab);front(solid,q,H,INNER,Y,Y+.2,.04,0xb9b6ab);
    disc(solid,q,2.2,Y+1.05,.1,.68,0xc4261d);disc(solid,q,2.2,Y+1.05,.12,.55,0xf4f3ee);
    main.plate(q,{nameId:plates.high},1.7,2.7,Y+.8,Y+1.3,.14);main.plate(q,{nameId:plates.name},-2.9,.5,Y+.6,Y+1.45,.12);
    // Joints of the stone facing.
    const joint=0xa9a69b;for(let y=.62;y<BANK.face;y+=.62)for(const s of [-1,1]){const a=y<Y?INNER:0,b=BANK.flat-.05;front(detail.solid,q,Math.min(s*a,s*b),Math.max(s*a,s*b),y,y+.03,.03,joint);}
    for(let i=0,y=0;y<BANK.face-.1;y+=.62,i++)for(let x=-BANK.flat+(i%2)*.6+.4;x<BANK.flat;x+=1.2)if(Math.abs(x)>INNER+.1||y>Y)front(detail.solid,q,x,x+.03,y,y+.62,.03,joint);
  }
}
function disc(buffer,at,x,y,z,r,hex){const v=i=>at(x+Math.cos(i*Math.PI/6)*r,y+Math.sin(i*Math.PI/6)*r,z);for(let i=1;i<11;i+=2)buffer.quad([v(0),v(i),v(i+1),v(Math.min(i+2,11))],hex);}

const SET={
  // Stairs along the kerb up to the deck, under a green roof. Local x runs along the street.
  stair({solid},d,q){
    const at=frame(q),X=t=>8-16*t,y=t=>5.2*(1-t),hex=0xd8b95a;
    // t 0 at the deck, 1 on the pavement.
    for(let i=0;i<8;i++){const a=i/8,b=(i+1)/8,m=(X(a)+X(b))/2,w=X(a)-X(b);solid.quad([at(X(b),y(b),.8),at(X(a),y(a),.8),at(X(a),y(a),-.8),at(X(b),y(b),-.8)],0x9a9488);if(i%2)box(d.solid,at,m,y(a),0,w*.5,.06,1.56,0x85806f);}
    for(const s of [-.82,.82])for(const [lo,hi,c] of [[-.45,.95,hex],[2.3,2.42,0x3f6f5a]]){const p=[at(X(0),y(0)+lo,s),at(X(1),Math.max(0,y(1)+lo),s),at(X(1),y(1)+hi,s),at(X(0),y(0)+hi,s)];solid.quad(p,c);solid.quad([p[1],p[0],p[3],p[2]],c);}
    for(const t of [0,.33,.66,1])for(const s of [-.82,.82])box(d.solid,at,X(t),y(t)+1.6,s,.07,1.5,.07,0x3f6f5a);
    const p=[at(X(0),y(0)+2.42,.95),at(X(1),y(1)+2.42,.95),at(X(1),y(1)+2.42,-.95),at(X(0),y(0)+2.42,-.95)];for(const v of [p,[p[1],p[0],p[3],p[2]]])solid.quad(v,0x4f9a7c);
    box(solid,at,X(.02),2.4,0,.7,4.8,1.1,0xc9b684,{top:false});box(solid,at,X(.5),1.1,0,.4,2.2,.9,0xc9b684,{top:false});
  },
  // The deck across, with its painted sides.
  span({solid},d,q){
    const at=frame({...q,yaw:q.yaw+Math.PI/2}),l=q.half;
    box(solid,at,0,5.1,0,l*2,.5,2.6,0xcdb04c,{bottom:true});box(solid,at,0,4.75,0,l*2,.3,1.5,0x9a5a2e,{bottom:true});
    for(const e of [-1,1]){const p=(x,y,z)=>at(x*e,y,(1.32+z)*e);front(solid,p,-l,l,5.3,6.5,0,0xd9bd55);solid.quad([at(l*e,5.3,1.28*e),at(-l*e,5.3,1.28*e),at(-l*e,6.5,1.28*e),at(l*e,6.5,1.28*e)],0xb89f49);
      for(let x=-l+.2;x<l-1.3;x+=1.7)solid.quad([p(x,4.86,.02),p(x+1.5,4.86,.02),p(x+.75,5.34,.02),p(x+.75,5.34,.02)],0xa8372a);
      box(d.solid,at,0,6.55,1.3*e,l*2,.08,.1,0x3f6f5a);for(let x=-l+.5;x<l;x+=2.4)box(d.solid,at,x,7.1,1.3*e,.07,1.1,.07,0x3f6f5a);}
    solid.quad([at(-l,7.75,1.5),at(l,7.75,1.5),at(l,7.75,-1.5),at(-l,7.75,-1.5)],0x4f9a7c);solid.quad([at(-l,7.73,-1.5),at(l,7.73,-1.5),at(l,7.73,1.5),at(-l,7.73,1.5)],0x3f7a63);
  },
  // 水漾路: a long ramp beside the school, and the deck from its head over to the flood wall.
  ramp({solid,plate},d,q){
    const n=11,A=0x9f9b8f,rail=0x7d8a80,run=distance(q,q.to),yaw=Math.atan2(q.to.x-q.x,q.to.z-q.z),at=frame({x:(q.x+q.to.x)/2,z:(q.z+q.to.z)/2,yaw}),y=z=>5.2*(.5-z/run);
    for(let i=0;i<n;i++){const z0=-run/2+run*i/n,z1=z0+run/n,ya=y(z0),yb=y(z1),v=(x,h,z)=>at(x,h,z);
      solid.quad([v(-1,yb,z1),v(1,yb,z1),v(1,ya,z0),v(-1,ya,z0)],0xb0aca0);solid.quad([v(-1,ya-.35,z0),v(1,ya-.35,z0),v(1,yb-.35,z1),v(-1,yb-.35,z1)],0x7f7b70);
      for(const s of [-1,1]){const p=[v(s,ya-.35,z0),v(s,yb-.35,z1),v(s,yb+.04,z1),v(s,ya+.04,z0)];solid.quad(p,A);solid.quad([p[1],p[0],p[3],p[2]],A);
        for(const h of [.65,1.05]){const r=[v(s,ya+h,z0),v(s,yb+h,z1),v(s,yb+h+.06,z1),v(s,ya+h+.06,z0)];solid.quad(r,rail);solid.quad([r[1],r[0],r[3],r[2]],rail);}box(d.solid,at,s,(ya+yb)/2+.6,z0,.06,1.1,.06,rail);}
      if(ya>1.4&&i%2===0)box(solid,at,0,ya/2-.2,z0+.3,1.1,ya-.3,.5,A,{top:false});
    }
    // The deck leaves the head of the ramp and crosses the junction.
    const to=q.over,l=distance(q,to),b=frame({x:(q.x+to.x)/2,z:(q.z+to.z)/2,yaw:Math.atan2(to.x-q.x,to.z-q.z)});
    box(solid,b,0,5,0,2.4,.55,l+1.4,A,{bottom:true});for(const s of [-1,1]){box(solid,b,s*1.2,5.5,0,.12,.7,l+1.4,0xb5b1a5);for(const h of [6.1,6.5])box(d.solid,b,s*1.2,h,0,.05,.05,l+1.4,rail);for(let z=-l/2;z<l/2;z+=2.2)box(d.solid,b,s*1.2,6.1,z,.05,.9,.05,rail);
      plate((x,h,z)=>b(z*s,h,-x*s),q,-1.6,1.6,5.16,5.86,1.27);}
    box(solid,b,0,2.4,-l/2+.6,1.1,4.8,.9,A,{top:false});
  },
  // Transformer box on a post, striped at the foot.
  post({solid},d,q){
    const at=frame(q);box(solid,at,0,2,0,.34,4,.34,0x3f6a4a,{top:false});for(let i=0;i<5;i++)box(solid,at,0,.15+i*.3,0,.4,.3,.4,i%2?0x1c1d1f:0xe8bd2f,{top:false});
    box(solid,at,0,4.15,0,2.1,.3,1.5,0x4c7a54,{bottom:true});box(solid,at,0,4.95,0,1.7,1.3,1.1,0x6f7f72);box(d.solid,at,0,4.85,.78,2.1,.05,.05,0x4c7a54);
  },
  // Used cars under a long steel roof.
  cars(main,d,q,car){
    const {solid,signs}=main,at=frame(q),w=q.w,z0=-q.d/2,z1=q.d/2;
    solid.surf=SURF.cement;solid.quad([at(-w/2,.02,z1),at(w/2,.02,z1),at(w/2,.02,z0),at(-w/2,.02,z0)],0x8f9496);
    solid.surf=SURF.sheet;solid.quad([at(-w/2,4.1,z1),at(w/2,4.1,z1),at(w/2,5.3,z0),at(-w/2,5.3,z0)],0x4a5358);solid.surf=SURF.plain;solid.quad([at(-w/2,5.26,z0),at(w/2,5.26,z0),at(w/2,4.06,z1),at(-w/2,4.06,z1)],0x24292c);
    for(let x=-w/2+.4;x<=w/2;x+=(w-.8)/4){box(solid,at,x,2,z1-.4,.2,4.1,.2,0x2a2f33,{top:false});box(d.solid,at,x,4.6,0,.12,.25,q.d,0x2a2f33,{bottom:true});}
    solid.surf=SURF.sheet;front(solid,at,-w/2,w/2,0,5.1,z0+.1,0x5f676a);solid.surf=SURF.plain;
    front(solid,at,-w/2,-w/2+9,3.6,4.9,z1+.02,0xb3261e);front(signs,at,-w/2+.3,-w/2+8.7,3.75,4.75,z1+.04,0xffffff,boardUV(q.sign));
    const hexes=[0xe9ebea,0x1d2023,0xe9ebea,0xb9bfc3,0x23272b,0xe9ebea,0x7c2f2a,0xe9ebea];
    for(let i=0,x=-w/2+2;x<w/2-1;x+=2.9,i++){const p=at(x,0,1.6);car(solid,{x:p[0],z:p[2],yaw:q.yaw+.2,hex:hexes[i%8]});if(i%2){const r=at(x,0,-3.6);car(d.solid,{x:r[0],z:r[2],yaw:q.yaw,hex:hexes[(i+3)%8]});}}
  },
  // Low wall with a fence, thick green behind it.
  wall({solid},d,q){
    const at=frame(q),w=q.w,r=random(Math.round(q.x*3+q.z*7));box(solid,at,0,.45,0,w,.9,.24,0xa19d92);
    for(let i=0;i<=(d.solid.lite?3:9);i++)box(d.solid,at,-w/2+w*i/(d.solid.lite?3:9),1.25,0,.05,.8,.05,0x5f6b62,{top:false});box(d.solid,at,0,1.6,0,w,.06,.06,0x5f6b62);
    for(let i=0;i<3;i++)blob(solid,at,-w/2+w*(i+.5)/3,1.3+r()*.6,-1.3-r(),1.3,2.1+r(),[0x47803f,0x55904a,0x3c7440][i],6,false);
    if(r()<.7)for(const [dx,h,k] of [[0,4.6,2.1],[.9,5.9,1.5]])blob(solid,at,dx,h,-3.6,k,3.4,0x43793d,7);if(r()<.8)box(solid,at,0,1.9,-3.6,.3,3.8,.3,0x5f4d3c,{top:false});
  },
  // Steel hoop at the kerb.
  guard(main,{solid},q){const at=frame(q);for(const x of [-.7,.7])box(solid,at,x,.36,0,.07,.72,.07,0xb9bfc0,{top:false});box(solid,at,0,.72,0,1.47,.07,.07,0xc9cecf,{bottom:true});},
  grid({solid},d,q){
    const arm=(half,yaw)=>({road:{half},p:q,q:{x:q.x+Math.sin(yaw)*9,z:q.z+Math.cos(yaw)*9}}),yaw=q.yaw+Math.PI/2;keepClear(solid,{p:q,cluster:{arms:[arm(5.6,yaw),arm(4.6,yaw+Math.PI/2)]}});
  },
  // One bay below the bridge: post, beam, blue wall, and parked scooters behind it on the west side.
  pier({solid,glow},d,q){
    const at=frame(q),n=q.id;box(solid,at,0,.42,0,5.44,.84,.36,0x7fa9bd);box(solid,at,0,.87,0,5.44,.08,.44,0xa9c3cc);
    if(q.first)for(let i=0;i<4;i++)box(solid,at,q.first*(2.95+i*.01),.13+i*.25,0,.5,.25,.6,i%2?0x1c1d1f:0xe8bd2f,{top:i===3});
    if(q.under){
      box(solid,at,0,3.5,0,.95,7,.8,0xc9c7bd,{top:false});box(solid,at,0,TOP-.55,0,5.44,1.1,1.1,0xa9a79d,{bottom:true});
      box(solid,at,1.4,6.35,.7,.5,.16,.3,0x6f767a);glow.quad([at(1.15,6.26,.55),at(1.65,6.26,.55),at(1.65,6.26,.85),at(1.15,6.26,.85)],0xf4fbff);front(glow,at,1.15,1.65,6.27,6.43,.86,0xf4fbff);
    }
    if(q.scooters)for(let x=-2.3;x<2.4;x+=.85)scooter(d.solid,at,x,-1.7,SCOOTERS[Math.abs(Math.round(q.z*2+x*3))%6],false);
  },
  // Girders under the freeway above the street.
  soffit({solid},d,q){const at=frame(q);for(let x=-15.3;x<16;x+=2.35)box(solid,at,x,TOP-.45,0,.55,.95,q.long,0x6f6d66,{bottom:true});}
};
export function drawSet(main,detail,q,car){if(q.thing==='culvert')culvert(main,detail,q.bank,q.plates);else SET[q.thing](main,detail,q,car);}

// A corner house whose front runs round into the side street: bands of windows, an arcade below.
export function roundHouse(main,detail,b,index){
  const {solid,signs}=main,at=frame(b),D=b.d/2,X=b.w/2,m=b.round,R=5,top=GROUND+(b.floors-1)*3,deep=2.2,arc=Array.from({length:7},(_,i)=>{const a=i/6*Math.PI/2;return [X-R+Math.sin(a)*R,D-R+Math.cos(a)*R];});
  let path=[[-X,D],...arc,[X,-D]];if(m<0)path=path.map(([x,z])=>[-x,z]).reverse();
  const rand=random(index*31+7),iron=0x8d9492,ledge=shade(b.wall,.8);
  // One stretch of wall from p to q, pushed out by o.
  const band=(p,q,y0,y1,o,hex,buffer=solid,uv)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]),n=[-(q[1]-p[1])/l*o,(q[0]-p[0])/l*o];buffer.quad([at(p[0]+n[0],y0,p[1]+n[1]),at(q[0]+n[0],y0,q[1]+n[1]),at(q[0]+n[0],y1,q[1]+n[1]),at(p[0]+n[0],y1,p[1]+n[1])],hex,uv);};
  const cut=(p,q,a,c)=>[[p[0]+(q[0]-p[0])*a,p[1]+(q[1]-p[1])*a],[p[0]+(q[0]-p[0])*c,p[1]+(q[1]-p[1])*c]];
  for(let i=1;i<path.length;i++){
    const p=path[i-1],q=path[i],l=Math.hypot(q[0]-p[0],q[1]-p[1]),straight=l>2;
    solid.surf=b.surf;band(p,q,GROUND-.45,top+.9,0,b.wall);solid.surf=SURF.plain;
    for(let f=0;f<b.floors-1;f++){
      const y=GROUND+f*3;band(p,q,y-.12,y+.08,.1,ledge);
      const bays=straight?Math.max(1,Math.round(l/2.6)):1;
      for(let k=0;k<bays;k++){const [u,v]=cut(p,q,(k+(straight?.13:.04))/bays,(k+(straight?.87:.96))/bays),caged=straight&&rand()<.55;solid.surf=caged?SURF.caged:SURF.window;solid.columns=straight?2:1;band(u,v,y+.95,y+2.35,.04,caged?iron:0xb4b9b7);solid.columns=1;solid.surf=SURF.plain;
        if(straight&&rand()<.45){const e=cut(u,v,.3,.7);band(e[0],e[1],y+.2,y+.75,.32,0xdedfd9,detail.solid);}}
    }
    band(p,q,top+.8,top+.92,.08,shade(b.wall,.9));
    if(!straight&&i%2===0)continue;
    box(solid,at,p[0]*.965,GROUND/2,p[1]*.965,.6,GROUND,.6,shade(b.wall,.92),{top:false});
  }
  // Ground floor behind the arcade, its ceiling and floor; plain walls at the back.
  const inner=[-X+(m<0?deep:0),X-(m>0?deep:0)],z=D-deep;
  const shops=2,step=(inner[1]-inner[0])/shops;for(let i=0;i<shops;i++)shopFront(main,detail,at,b,{x0:inner[0]+step*i+.15,x1:inner[0]+step*(i+1)-.15,z,rand,open:b.sign>=0,sign:i&&b.sign2>=0?b.sign2:b.sign,room:deep});
  solid.surf=SURF.cement;const sx=m>0?inner[1]:inner[0],sq=m>0?[[sx,z],[sx,-D]]:[[sx,-D],[sx,z]];band(...sq,0,GROUND,0,shade(b.wall,.86));solid.surf=SURF.shutter;for(const [a,c] of [[.06,.44],[.54,.94]])band(...cut(...sq,a,c),0,2.6,.03,0x8f9694);
  solid.surf=SURF.plain;const lid=(y,hex,down)=>{const o=at(0,y,-D),v=path.map(([x,w])=>at(x,y,w));for(let i=1;i<v.length;i++)solid.quad(down?[o,v[i],v[i-1],v[i-1]]:[o,v[i-1],v[i],v[i]],hex);};
  lid(GROUND-.02,0x8f8a80,true);solid.surf=SURF.pave;lid(.05,0xa79c90);solid.surf=SURF.cement;lid(top,0x9c978b);
  const sideq=m>0?[[-X,-D],[-X,D]]:[[X,D],[X,-D]];solid.surf=SURF.side;band(...sideq,0,top+.9,0,shade(b.wall,.86));band([X,-D],[-X,-D],0,top+.9,0,shade(b.wall,.86));solid.surf=SURF.plain;
  const shift=(x,y,w)=>at(x-m*R*.55,y,w);roof(main,detail,shift,{...b,id:index},{w:b.w-R*1.2,d:b.d-2,top,rand});signage(main,detail,shift,b,{w:b.w-R*1.15,face:D,top});
  if(b.sign>=0)band(path[3],path[5],2.95,3.6,.3,0xffffff,signs,boardUV(b.sign));
  if(b.boards){// Two hoardings on the roof edge, one to each street.
    for(const [p,q,hex,id] of [[path[1],path[4],0x2f6fb3,3],[path[4],path[path.length-1],0xb8322a,8]]){const [u,v]=cut(p,q,.02,Math.min(1,8/Math.hypot(q[0]-p[0],q[1]-p[1])));band(u,v,top+1.2,top+6.2,.2,hex);band(v,u,top+1.2,top+6.2,-.1,0x6f767a);const [s,t]=cut(u,v,.06,.94);band(s,t,top+2.2,top+3.1,.24,0xffffff,signs,boardUV(id));band(s,t,top+3.6,top+5.6,.24,shade(hex,1.35));}
  }
}
