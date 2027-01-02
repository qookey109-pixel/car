// The looks of everything that drives round town (models.js), as low shapes for instancing:
// bodies are drawn through a few cross-sections, windows and lamps laid on top. The paint is
// white here and tinted per vehicle. All designs are our own.
import {Buffer,PART,PEDAL,box,blob,extrude,wheelFace} from '../sanchong/meshKit.js';
const {PAINT,HEAD,TAIL,TAXI,COAT,CAPE,STRIPE,RIDER,JACKET,HELMET,BLINK_L,BLINK_R,LAMP_A,LAMP_B,CRANK,THIGH,SHIN}=PART;
const at=(x,y,z)=>[x,y,z],W=0xffffff,GLASS=0x1f2b34,DARK=0x1d2024,RUBBER=0x16181a,CHROME=0xc3c8cb,PLATE=0xf2f2ee,mix=(a,b,k)=>a+(b-a)*k;

// ---- Triangles whose normals are smoothed over gentle bends and kept sharp at edges.
class Skin{
  constructor(buffer){this.b=buffer;this.list=[];}
  tri(p,q,r,hex){
    const ux=q[0]-p[0],uy=q[1]-p[1],uz=q[2]-p[2],vx=r[0]-p[0],vy=r[1]-p[1],vz=r[2]-p[2],n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx],l=Math.hypot(...n);
    if(l>1e-7)this.list.push({p:[p,q,r],n,u:n.map(v=>v/l),hex,surf:this.b.surf,flat:this.flat});
  }
  quad(p,q,r,s,hex){this.tri(p,q,r,hex);this.tri(p,r,s,hex);}
  // rings: for each z the outline of the right half from the sill up to the middle of the top.
  // flat(i,k): strips that glass lies on; their own normals keep city/refine.js from bulging
  // them out through the pane.
  loft(rings,hex,flat=()=>false){
    for(const s of [1,-1])for(let i=1;i<rings.length;i++){
      const [za,A]=rings[i-1],[zb,B]=rings[i];
      for(let k=1;k<A.length;k++){this.flat=flat(i,k);const q=[at(A[k-1][0]*s,A[k-1][1],za),at(A[k][0]*s,A[k][1],za),at(B[k][0]*s,B[k][1],zb),at(B[k-1][0]*s,B[k-1][1],zb)];s>0?this.quad(q[0],q[1],q[2],q[3],hex):this.quad(q[3],q[2],q[1],q[0],hex);}
      this.flat=false;
    }
    // Front and back closed.
    for(const [e,[z,R]] of [[-1,rings[0]],[1,rings.at(-1)]]){const c=at(0,(R[0][1]+R.at(-1)[1])/2,z),line=[...R.map(([x,y])=>at(x,y,z)),...[...R].reverse().map(([x,y])=>at(-x,y,z))];
      for(let i=0;i<line.length;i++){const a=line[i],b=line[(i+1)%line.length];e>0?this.tri(c,a,b,hex):this.tri(c,b,a,hex);}}
  }
  done(){
    const near=new Map(),key=p=>p.map(v=>Math.round(v*500)).join();
    for(const t of this.list)for(const p of t.p){const k=key(p);near.has(k)?near.get(k).push(t):near.set(k,[t]);}
    for(const t of this.list)for(const p of t.p){
      let [x,y,z]=t.flat?t.n:[0,0,0];if(!t.flat)for(const o of near.get(key(p)))if(o.u[0]*t.u[0]+o.u[1]*t.u[1]+o.u[2]*t.u[2]>.74){x+=o.n[0];y+=o.n[1];z+=o.n[2];}
      const l=Math.hypot(x,y,z)||1,h=t.hex;this.b.position.push(...p);this.b.normal.push(x/l*127,y/l*127,z/l*127,0);this.b.color.push(h>>16&255,h>>8&255,h&255,t.surf);
    }
    this.list=[];
  }
}
// A flat round thing seen from the side, n-cornered.
const disc=(b,x,y,z,r,hex,n=10)=>{const s=Math.sign(x),v=i=>{const a=i/n*Math.PI*2;return at(x,y+Math.sin(a)*r,z+Math.cos(a)*r*(s>0?-1:1));};for(let i=1;i<n-1;i+=2)b.quad([v(0),v(i),v(i+1),v(Math.min(n-1,i+2))],hex);};
const wheel=(b,x,z,r,rim=CHROME,w=.2)=>{
  for(const s of [-1,1]){disc(b,s*(x+.004),r+.03,z,r+.07,RUBBER,12);disc(b,s*(x+.014),r,z,r,0x232629,12);disc(b,s*(x+.022),r,z,r*.64,rim,8);disc(b,s*(x+.028),r,z,r*.2,0x4a4f53,6);
    box(b,at,s*(x-w/2),r*.62,z,w,r*1.2,r*1.5,RUBBER,{top:false});}
};
const lamp=(b,part,x,y,z,w,h,hex,d=.06)=>{b.surf=part;for(const s of [-1,1])box(b,at,s*x,y,z,w,h,d,hex,{bottom:true});b.surf=0;};
// Turn signals at both ends: left ones on -x.
const blinkers=(b,x,y,front,back,yb=y)=>{for(const [s,part] of [[-1,BLINK_L],[1,BLINK_R]]){b.surf=part;box(b,at,s*x,y,front,.12,.09,.07,0xf08a1c);box(b,at,s*x,yb,back,.12,.1,.07,0xf08a1c);}b.surf=0;};
const plates=(b,y,front,back,yb=y)=>{box(b,at,0,y,front,.36,.13,.03,PLATE);box(b,at,0,yb,back,.36,.13,.03,PLATE);};

// ---- A car from numbers. secs: [z, half width, sill, belt, deck] front to back; cab: glass
// house as z of the foot of the windscreen, its top, the top of the rear window and its foot;
// y0/y1 the belt at both feet, roof height, half widths at belt and roof; posts: side windows.
function car({secs,cab:[z0,z1,z2,z3],y0,y1=y0,roof,wide,narrow,posts,wheels:[wf,wr],r=.32,rim,paint=PAINT,top=paint,glass=GLASS,open=false}){
  const b=new Buffer(),s=new Skin(b);b.surf=paint;
  s.loft(secs.map(([z,w,lo,belt,deck])=>[z,[[w*.9,lo],[w*.99,lo+(belt-lo)*.22],[w,lo+(belt-lo)*.6],[w*.965,belt],[w*.84,mix(belt,deck,.8)],[0,deck]]]),W);
  // Glass house: painted shell, windows laid on it.
  const foot=z=>mix(y0,y1,(z-z0)/(z3-z0)),ring=(z,y,k)=>[z,[[wide,foot(z)-.05],[mix(wide,narrow+.04,k),mix(foot(z),roof-.07,k)],[mix(wide*.96,narrow-.05,k),mix(foot(z)+.004,roof-.005,k)],[0,mix(foot(z)+.01,roof+.02,k)]]];
  b.surf=top;if(!open)s.loft([ring(z0,0,0),ring(z1,0,1),ring((z1+z2)/2,0,1.02),ring(z2,0,1),ring(z3,0,0)],W,(i,k)=>k===3&&(i===1||i===4));s.done();b.surf=0;
  const side=(z,y,o=.012)=>{const h=(y-foot(z))/(roof-.07-foot(z));return mix(wide,narrow+.04,Math.max(0,h))+o;};
  const slope=(za,zb,k)=>mix(za,zb,k);
  // Windscreen and rear window.
  const pane=(za,zb,back)=>{const p=k=>{const z=slope(za,zb,k),y=mix(foot(za),roof-.02,k);return [mix(wide*.93,narrow-.07,k),y+.014,z+(back?.014:-.014)];},[x1,q1,zz1]=p(.08),[x2,q2,zz2]=p(.9);
    // Two halves, following the crown of the roof.
    const m1=at(0,q1+.014,zz1),m2=at(0,q2+.024,zz2);for(const e of [1,-1]){const v=[at(e*x1,q1,zz1),m1,m2,at(e*x2,q2,zz2)];b.quad((e>0)===back?[v[1],v[0],v[3],v[2]]:v,glass);}};
  pane(z0,z1,false);if(open)pane(z0-.03,z1-.03,true);else pane(z3,z2,true);
  // Side windows between the posts; the first and last follow the slope of the glass.
  const lowY=z=>foot(z)+.05,hi=roof-.12,edge=(k)=>{const h=(hi-foot(z0))/(roof-foot(z0));return k?mix(z3,z2,h)-.1:mix(z0,z1,h)+.1;};
  if(!open)posts.forEach(([a,c],i)=>{
    const p=[[a??z0+.2,0],[c??z3-.2,0],[c??edge(1),1],[a??edge(0),1]].map(([z,t])=>{const y=t?hi:lowY(z);return [z,y];});
    for(const q of [1,-1]){const v=p.map(([z,y])=>at(q*side(z,y),y,z));b.quad(q>0?[v[1],v[0],v[3],v[2]]:v,glass);}
  });
  // Half width of the body at a place on its side.
  b.cuts=secs.map(q=>q[0]);b.hull=(z,y)=>{
    let i=1;while(i<secs.length-1&&secs[i][0]<z)i++;const p=secs[i-1],q=secs[i],k=Math.max(0,Math.min(1,(z-p[0])/(q[0]-p[0]))),[w,lo,belt]=[1,2,3].map(j=>mix(p[j],q[j],k)),line=[[w*.9,lo],[w*.99,lo+(belt-lo)*.22],[w,lo+(belt-lo)*.6],[w*.965,belt]];
    let j=1;while(j<3&&line[j][1]<y)j++;const [a,c]=[line[j-1],line[j]];return mix(a[0],c[0],Math.max(0,Math.min(1,(y-a[1])/(c[1]-a[1]))));
  };
  b.deck=z=>{let i=1;while(i<secs.length-1&&secs[i][0]<z)i++;const p=secs[i-1],q=secs[i];return mix(p[4],q[4],Math.max(0,Math.min(1,(z-p[0])/(q[0]-p[0]))));};
  wheel(b,b.hull(wf,.5),wf,r,rim);wheel(b,b.hull(wr,.5),wr,r,rim);
  // Shadow under the floor.
  const [f,e]=[secs[0][0],secs.at(-1)[0]];box(b,at,0,.24,(f+e)/2,wide*1.7,.12,e-f-.5,RUBBER);
  b.mirror=(z=z0+.42,hex=null)=>{b.surf=hex===null?paint:0;for(const q of [-1,1])box(b,at,q*(wide+.1),foot(z)+.09,z,.2,.13,.09,hex??W);b.surf=0;};b.mirror();
  // A thin dark line where the doors part, handles.
  b.doors=list=>{for(const z of list){const y=[.42,mix(.42,foot(z),.55),foot(z)-.06];for(let i=1;i<3;i++)for(const q of [-1,1]){const x=h=>q*(b.hull(z,h)+.006),p=[at(x(y[i-1]),y[i-1],z+.012),at(x(y[i-1]),y[i-1],z-.012),at(x(y[i]),y[i],z-.012),at(x(y[i]),y[i],z+.012)];b.quad(q>0?p:p.reverse(),0x33383c);}}};
  return b;
}
// A strip along both sides, laid on the body where it is; w: half width of a plain box instead.
const band=(b,w,z0,z1,y0,y1,hex)=>{
  const zs=b.hull?[z0,...b.cuts.filter(z=>z>z0+.02&&z<z1-.02),z1]:[z0,z1],x=(z,y)=>(b.hull?b.hull(z,y):w)+.012;
  for(let i=1;i<zs.length;i++)for(const s of [-1,1]){const [a,c]=[zs[i-1],zs[i]],p=[at(s*x(c,y0),y0,c),at(s*x(a,y0),y0,a),at(s*x(a,y1),y1,a),at(s*x(c,y1),y1,c)];b.quad(s>0?p:p.reverse(),hex);}
};
const top=(b,x0,x1,z0,z1,y,hex,ya=y)=>b.quad([at(x0,y,z1),at(x1,y,z1),at(x1,ya,z0),at(x0,ya,z0)],hex);
// The same, following the bonnet of a car.
const hood=(b,x0,x1,z0,z1,hex)=>{const zs=[z0,...b.cuts.filter(z=>z>z0+.02&&z<z1-.02),z1];for(let i=1;i<zs.length;i++)top(b,x0,x1,zs[i-1],zs[i],b.deck(zs[i])+.014,hex,b.deck(zs[i-1])+.014);};
// Blue and red lights on the roof that go in turn (only while it is in a hurry).
const beacons=(b,y,z,w=1.1)=>{box(b,at,0,y,z,w+.06,.05,.26,0x2a2e31);b.surf=LAMP_A;box(b,at,-w/4,y+.09,z,w/2-.04,.13,.22,0xd8262a);b.surf=LAMP_B;box(b,at,w/4,y+.09,z,w/2-.04,.13,.22,0x2b55e0);b.surf=0;};

const SALOON={secs:[[-2.24,.66,.3,.52,.6],[-2.12,.8,.24,.64,.7],[-1.5,.88,.22,.78,.86],[-.75,.89,.22,.85,.92],[.4,.89,.22,.88,.94],[1.3,.88,.22,.9,.97],[2,.83,.26,.86,.96],[2.24,.72,.34,.74,.84]],cab:[-.95,-.2,.95,1.72],y0:.9,y1:.95,roof:1.45,wide:.8,narrow:.6,posts:[[null,.3],[.38,null]],wheels:[-1.38,1.38]};
function finish(b,{f,e,y=.62,yb=.76,x=.56,w=.34,h=.13,xb=x,wb=w,hb=.13,py=.42,grille=[.7,.16,.42],bx=.8}){
  lamp(b,HEAD,x,y,f+.03,w,h,0xfff3cf,.12);lamp(b,TAIL,xb,yb,e-.03,wb,hb,0xe0261c,.12);blinkers(b,bx,y-.01,f+.14,e-.13,yb);plates(b,py,f-.02,e+.02,py+.1);box(b,at,0,py-.1,e-.03,1.36,.12,.08,DARK);box(b,at,0,py-.14,f+.03,1.2,.1,.08,DARK);if(grille)box(b,at,0,grille[2],f+.02,grille[0],grille[1],.06,DARK);return b;
}
const saloon=()=>{const b=car(SALOON);b.doors([-.62,.34,1.2]);return finish(b,{f:-2.24,e:2.24,x:.5,y:.56,xb:.52});};
function taxi(){
  const b=saloon();b.surf=TAXI;box(b,at,0,1.55,.2,.52,.16,.2,0xffe9a0);b.surf=0;box(b,at,0,1.465,.2,.6,.03,.26,DARK);
  // A dark door line and little squares, so it reads as a cab from the side.
  for(let i=0;i<9;i++)band(b,.89,-.95+i*.24,-.83+i*.24,.62,.69,0x2a2d30);return b;
}
function hatch(){
  const b=car({secs:[[-1.86,.64,.32,.62,.7],[-1.74,.78,.24,.74,.8],[-1.2,.84,.22,.84,.94],[-.6,.85,.22,.9,.98],[.5,.85,.22,.92,.98],[1.4,.84,.24,.94,1],[1.78,.76,.3,.92,1],[1.86,.7,.36,.86,.94]],cab:[-1.0,-.35,1.25,1.72],y0:.95,y1:.99,roof:1.52,wide:.77,narrow:.6,posts:[[null,.2],[.28,null]],wheels:[-1.16,1.18],r:.29});
  b.doors([-.6,.24]);b.surf=HEAD;for(const s of [-1,1])disc2(b,s*.46,.56,-1.875,.115,0xfff3cf,10);b.surf=0;return finish(b,{f:-1.88,e:1.86,x:.0,w:.02,h:.02,xb:.6,yb:.86,wb:.2,hb:.24,grille:[.5,.1,.5],bx:.74});
}
function suv(){
  const b=car({secs:[[-2.26,.72,.42,.78,.88],[-2.14,.86,.34,.88,.98],[-1.5,.92,.32,.98,1.08],[-.7,.93,.32,1.02,1.1],[.5,.93,.32,1.04,1.1],[1.6,.92,.32,1.06,1.12],[2.16,.88,.36,1.04,1.12],[2.28,.8,.44,.98,1.06]],cab:[-1.02,-.42,1.75,2.16],y0:1.07,y1:1.12,roof:1.72,wide:.84,narrow:.68,posts:[[null,.12],[.2,1.08],[1.18,null]],wheels:[-1.42,1.42],r:.37});
  b.doors([-.68,.16,1.1]);band(b,.93,-1.05,1.05,.36,.48,DARK);for(const s of [-1,1])box(b,at,s*.62,1.77,.6,.05,.06,1.9,0x8c9195);
  return finish(b,{f:-2.28,e:2.28,y:.82,yb:.96,x:.58,xb:.7,wb:.2,hb:.26,py:.56,grille:[.84,.2,.66],bx:.84});
}
function mpv(){
  // One tall, boxy lounge on wheels: a broad bright grille, sliding doors, a kick in the window line.
  const b=car({secs:[[-2.42,.76,.32,.82,.92],[-2.32,.88,.24,.94,1.02],[-1.75,.94,.22,1.04,1.14],[-1,.94,.22,1.06,1.16],[.6,.94,.22,1.08,1.16],[2,.94,.22,1.1,1.18],[2.38,.91,.26,1.08,1.18],[2.46,.86,.34,1.04,1.14]],cab:[-1.72,-.88,2.2,2.42],y0:1.13,y1:1.19,roof:1.93,wide:.87,narrow:.76,posts:[[null,-.42],[-.34,.92],[1.02,null]],wheels:[-1.5,1.5],r:.34});
  b.doors([-1.0,-.38,.96]);band(b,.94,-.4,2.1,.98,1.01,CHROME);
  for(let i=0;i<4;i++)box(b,at,0,.5+i*.1,-2.44+(i===3?.04:0),1.16-i*.06,.045,.06,CHROME);
  return finish(b,{f:-2.44,e:2.46,y:.86,yb:1.16,x:.7,w:.26,h:.12,xb:.78,wb:.13,hb:.5,py:.36,grille:[1.24,.42,.62],bx:.86});
}
function ecar(){
  // Smooth, closed nose, a thin line of light at both ends, a glass roof.
  const b=car({secs:[[-2.3,.6,.32,.52,.6],[-2.16,.82,.24,.66,.74],[-1.5,.91,.2,.8,.9],[-.7,.93,.2,.86,.95],[.5,.93,.2,.88,.96],[1.5,.91,.2,.92,1.02],[2.15,.84,.28,.92,1.04],[2.32,.7,.38,.84,.96]],cab:[-1.22,-.2,.75,1.98],y0:.9,y1:1.0,roof:1.45,wide:.83,narrow:.6,posts:[[null,.32],[.4,null]],wheels:[-1.45,1.45],r:.35,rim:0x5b6064});
  b.doors([-.66,.36,1.24]);top(b,-.48,.48,-.18,.7,1.5,GLASS);
  b.surf=HEAD;box(b,at,0,.62,-2.27,1.16,.035,.05,0xf4fbff);b.surf=TAIL;box(b,at,0,.8,2.32,1.2,.045,.06,0xe0261c);
  return finish(b,{f:-2.24,e:2.28,y:.6,x:.62,w:.24,h:.09,xb:.62,yb:.86,wb:.2,hb:.07,grille:null,bx:.78});
}
function supercar(){
  // Low wedge, engine behind the seats: long flat deck, deep side scoops, a lip at the back.
  const b=car({secs:[[-2.2,.6,.18,.34,.4],[-2.05,.86,.13,.46,.52],[-1.4,.96,.12,.62,.7],[-.7,.95,.12,.66,.76],[.3,.95,.12,.7,.82],[1.1,.97,.12,.82,.9],[1.9,.96,.16,.84,.92],[2.2,.88,.26,.8,.88]],cab:[-1.02,-.02,.52,1.5],y0:.74,y1:.88,roof:1.14,wide:.74,narrow:.5,posts:[[null,null]],wheels:[-1.36,1.32],r:.34,rim:0x3a3e42});
  for(const s of [-1,1]){const x=s*.968,p=[at(x,.3,1.0),at(x,.34,.42),at(x,.62,.62),at(x,.66,1.02)];b.quad(s>0?p:p.slice().reverse(),DARK);const q=[at(s*.7,.545,-1.86),at(s*.3,.56,-1.86),at(s*.34,.66,-1.44),at(s*.66,.65,-1.44)];b.quad(s>0?q:q.slice().reverse(),DARK);}
  for(let i=0;i<4;i++)top(b,-.42,.42,1.0+i*.17,1.09+i*.17,1.02-i*.045,DARK,1.045-i*.045);
  b.surf=PAINT;box(b,at,0,.95,2.1,1.7,.04,.2,W,{bottom:true});b.surf=0;box(b,at,0,.3,2.16,1.3,.2,.1,DARK);for(const s of [-1,1])box(b,at,s*.2,.34,2.22,.14,.12,.08,CHROME);
  return finish(b,{f:-2.12,e:2.2,y:.44,x:.68,w:.26,h:.06,yb:.72,xb:.66,wb:.34,hb:.07,py:.25,grille:[1.1,.1,.24],bx:.84});
}
function racer(){
  // A saloon made for the track: wide arches, big wing, number and stripes.
  const b=car({secs:[[-2.24,.74,.16,.46,.54],[-2.1,.9,.12,.6,.66],[-1.5,.95,.11,.76,.82],[-.75,.92,.11,.82,.88],[.4,.92,.11,.84,.9],[1.3,.95,.11,.86,.93],[2,.94,.14,.84,.92],[2.22,.86,.24,.76,.84]],cab:[-.95,-.15,.8,1.66],y0:.86,y1:.91,roof:1.33,wide:.78,narrow:.56,posts:[[null,.3],[.38,null]],wheels:[-1.38,1.38],r:.34,rim:0xd9a92b});
  for(const x of [-.17,.17]){hood(b,x-.11,x+.11,-2.05,-.98,0xf4f2ea);top(b,x-.11,x+.11,-.12,.78,1.375,0xf4f2ea);}
  for(const s of [-1,1]){disc(b,s*.945,.58,.02,.24,0xf6f4ec,12);for(const [y,h,z,w] of [[.58,.3,.02,.07]])box(b,at,s*.95,y,z,.012,h,w,0x16181a);}
  band(b,.935,-1.0,1.0,.2,.27,0xd8262a);box(b,at,0,.13,-2.18,1.86,.03,.26,DARK,{bottom:true});
  for(const s of [-1,1])box(b,at,s*.52,1.02,2,.05,.3,.14,DARK);box(b,at,0,1.2,2.06,1.84,.04,.34,DARK,{bottom:true});for(const s of [-1,1])box(b,at,s*.92,1.2,2.06,.03,.2,.42,0xd8262a);
  return finish(b,{f:-2.2,e:2.2,y:.54,x:.6,w:.3,h:.12,yb:.72,xb:.6,wb:.32,hb:.1,py:.3,grille:[1,.18,.32],bx:.84});
}
function classic(){
  // Upright and narrow, round eyes, chrome bumpers, a boot like a shelf.
  const b=car({secs:[[-2.02,.6,.36,.72,.78],[-1.95,.72,.32,.78,.84],[-1.4,.78,.3,.82,.88],[-.8,.79,.3,.86,.9],[.6,.79,.3,.86,.9],[1.3,.78,.3,.84,.88],[1.9,.74,.32,.8,.84],[2.02,.66,.36,.74,.79]],cab:[-.86,-.5,.86,1.2],y0:.89,roof:1.42,wide:.7,narrow:.6,posts:[[null,.12],[.2,null]],wheels:[-1.28,1.22],r:.29,rim:0xe2e4e2,glass:0x2c3a42});
  b.doors([-.46,.16,.8]);for(const z of [-2.06,2.06])box(b,at,0,.42,z,1.5,.1,.09,CHROME,{bottom:true});band(b,.79,-1.8,1.8,.68,.705,CHROME);
  b.surf=HEAD;for(const s of [-1,1])disc2(b,s*.45,.6,-2.035,.12,0xfff3cf,10);b.surf=0;return finish(b,{f:-2.03,e:2.03,x:0,w:.02,h:.02,yb:.66,xb:.56,wb:.13,hb:.22,py:.56,grille:[.5,.18,.62],bx:.66});
}
function police(){
  const b=car({...SALOON,wheels:[-1.38,1.38]});b.doors([-.62,.34,1.2]);band(b,.89,-1.9,1.9,.5,.66,0x2a4d9c);band(b,.89,-1.9,1.9,.68,.71,0xd8262a);
  // Dark bonnet and boot; a star would be somebody's badge, so there is none.
  hood(b,-.5,.5,-1.95,-1.02,0x2a4d9c);beacons(b,1.5,.25,1.2);return finish(b,{f:-2.24,e:2.24,x:.5,y:.56,xb:.52});
}
const VAN={secs:[[-2.34,.74,.36,.86,.96],[-2.26,.86,.3,.98,1.06],[-1.9,.9,.26,1.08,1.2],[-1,.9,.26,1.1,1.2],[.6,.9,.26,1.1,1.2],[1.8,.9,.26,1.1,1.2],[2.3,.88,.28,1.1,1.2],[2.36,.84,.34,1.08,1.18]],cab:[-2.02,-1.32,2.26,2.34],y0:1.17,y1:1.2,roof:1.98,wide:.85,narrow:.74,posts:[[null,-.86],[-.72,.46],[.6,null]],wheels:[-1.45,1.4],r:.32};
function wagon(){
  const b=car(VAN);b.doors([-1.42,-.78,.54]);band(b,.9,-.7,1.9,.92,.95,0x6d7276);box(b,at,0,2.03,.5,1.1,.05,2.2,0x9aa0a3);for(const z of [-.4,.5,1.4])box(b,at,0,2.07,z,1.3,.05,.06,0x9aa0a3);
  return finish(b,{f:-2.35,e:2.36,y:.78,yb:.92,x:.62,w:.24,h:.2,xb:.79,wb:.12,hb:.42,py:.5,grille:[.8,.14,.72],bx:.82});
}
function ambulance(){
  const b=car({...VAN,secs:VAN.secs.map(([z,...q])=>[z*1.1,q[0]*1.03,...q.slice(1)]),cab:[-2.22,-1.4,2.5,2.58],roof:2.16,wide:.88,narrow:.78,posts:[[null,-.95],[-.55,.15]],wheels:[-1.6,1.55],r:.34});
  b.doors([-1.5,-.7,.4]);band(b,.925,-2.0,2.45,.72,.9,0xd8262a);band(b,.925,-2.0,2.45,.62,.66,0x2b55e0);
  // A plain red cross is a protected sign; a red heart with a pulse line does the same job.
  for(const s of [-1,1]){const x=s*.866,z=1.4,y=1.62,h=(a,c)=>at(x-s*(c>.0?.03:0),y+c,z+a),p=[h(0,-.26),h(.25*-s,.04),h(0,.12),h(.25*s,.04)];b.quad(p,0xd8262a);for(const k of [-1,1])disc(b,x,y+.08,z+k*.12,.135,0xd8262a,8);box(b,at,s*(.875),y+.01,z,.012,.035,.34,W);box(b,at,s*(.876),y+.02,z,.012,.16,.035,W);}
  beacons(b,2.2,-1.1,1.3);b.surf=LAMP_A;for(const s of [-1,1])box(b,at,s*.7,2.12,2.5,.2,.1,.1,0xd8262a);b.surf=0;box(b,at,0,1.6,2.6,.02,.9,.02,0x8b9094);
  return finish(b,{f:-2.58,e:2.6,y:.78,yb:.96,x:.64,w:.24,h:.2,xb:.8,wb:.12,hb:.34,py:.5,grille:[.8,.14,.72],bx:.84});
}

// ---- Trucks: a cab over the front wheels and something behind it.
function cab(b,{f,w,floor=.42,belt=1.08,roof,deep=1.25,steep=.32}){
  const s=new Skin(b);b.surf=PAINT;const e=f+deep;
  s.loft([[f,[[w*.92,floor],[w*.96,floor+.2],[w*.97,belt-.1],[w*.93,belt],[0,belt+.02]]],[f+.06,[[w,floor],[w,floor+.2],[w,belt-.1],[w*.98,belt+.02],[0,belt+.05]]],[f+steep,[[w,floor],[w,floor+.2],[w*.99,belt+.2],[w*.91,roof-.06],[0,roof]]],[e,[[w,floor],[w,floor+.2],[w*.99,belt+.2],[w*.91,roof-.05],[0,roof+.02]]]],W);s.done();b.surf=0;
  const p=(k,x)=>at(x*mix(w*.92,w*.84,k),mix(belt+.05,roof-.1,k),mix(f+.075,f+steep-.03,k)-.03-(x?0:.022));for(const q of [1,-1]){const v=[p(0,q),p(0,0),p(1,0),p(1,q)];b.quad(q>0?v:[v[1],v[0],v[3],v[2]],GLASS);}
  for(const q of [-1,1]){const v=[at(q*(w+.008),belt+.06,f+.26),at(q*(w+.008),belt+.06,e-.16),at(q*(w*.93+.012),roof-.16,e-.16),at(q*(w*.93+.012),roof-.16,f+steep+.12)];b.quad(q>0?[v[1],v[0],v[3],v[2]]:v,GLASS);box(b,at,q*(w+.12),belt+.3,f+.05,.09,.32,.06,DARK);}
  lamp(b,HEAD,w*.7,floor+.24,f-.01,.28,.16,0xfff3cf);box(b,at,0,floor+.02,f-.01,w*1.9,.16,.12,0x33383c);box(b,at,0,floor+.32,f-.005,w*.8,.12,.03,DARK);return b;
}
const rear=(b,w,e,y=.56)=>{lamp(b,TAIL,w*.82,y,e,.24,.13,0xe0261c);};
function truck(){
  const b=new Buffer();cab(b,{f:-2.28,w:.82,roof:1.86});
  b.surf=PAINT;box(b,at,0,.68,.76,1.66,.1,3,0xe0e0e0,{bottom:true});for(const x of [-.82,.82])box(b,at,x,.9,.76,.05,.36,3,W);box(b,at,0,.9,2.26,1.66,.36,.05,W);b.surf=0;
  box(b,at,-.3,.98,.0,.95,.52,.95,0xb9853f);box(b,at,.35,.92,1.0,.8,.42,.9,0x3f8f4e);box(b,at,-.35,.94,1.4,.6,.44,.7,0xc9ccc6);for(const x of [-.78,.78])box(b,at,x,1.5,-.76,.05,.9,.05,0x8c9195);box(b,at,0,1.94,-.76,1.6,.05,.05,0x8c9195);
  box(b,at,0,.44,.2,1.3,.16,4,RUBBER);wheel(b,.8,-1.45,.3);wheel(b,.8,1.3,.3);rear(b,.82,2.3);blinkers(b,.74,.58,-2.27,2.3,.44);plates(b,.44,-2.36,2.32);return b;
}
function boxtruck(){
  const b=new Buffer();cab(b,{f:-2.78,w:.92,roof:2.05,belt:1.16,deep:1.35});
  b.surf=0;box(b,at,0,1.66,.68,1.92,2.1,4.14,0xeff0ec);b.surf=PAINT;box(b,at,0,1.12,.68,1.935,.34,4.15,W);b.surf=0;
  // Ribs of the box, corner posts, a roller door; three tilted stripes for a made-up haulier.
  for(const x of [-.965,.965])for(const z of [-1.38,2.72])box(b,at,x,1.66,z,.05,2.12,.05,0xa9aeb0);box(b,at,0,1.7,2.76,1.7,1.9,.03,0xc7cbca);for(let i=0;i<5;i++)box(b,at,0,1+i*.36,2.78,1.7,.03,.02,0x9da2a2);
  for(const s of [-1,1])for(let i=0;i<3;i++){const z=.2+i*.42,x=s*.972,p=[at(x,1.5,z+.24),at(x,1.5,z),at(x,2.3,z-.4),at(x,2.3,z-.16)];b.surf=PAINT;b.quad(s>0?p:p.reverse(),W);}b.surf=0;
  box(b,at,0,.46,.2,1.4,.2,5,RUBBER);wheel(b,.92,-1.95,.38);wheel(b,.92,1.55,.38);rear(b,.92,2.78,.5);blinkers(b,.8,.7,-2.77,2.78,.36);plates(b,.46,-2.86,2.8);return b;
}
function garbage(){
  // Yellow lorry with a rounded hopper at the back, a rail to stand on and an orange lamp.
  const b=new Buffer(),s=new Skin(b);cab(b,{f:-3.12,w:1,roof:2.3,belt:1.32,deep:1.45,floor:.5});b.surf=PAINT;
  s.loft([[-1.55,[[.98,.85],[1.02,1.2],[1.02,2.3],[.9,2.55],[0,2.6]]],[1.6,[[.98,.85],[1.02,1.2],[1.02,2.3],[.9,2.55],[0,2.6]]],[2.5,[[.98,.62],[1.03,1],[1.03,1.9],[.92,2.2],[0,2.26]]],[3.0,[[.96,.62],[1,.9],[1,1.3],[.92,1.45],[0,1.5]]]],W);s.done();b.surf=0;
  for(const z of [-1,-.3,.4,1.1])for(const q of [-1,1])box(b,at,q*1.03,1.7,z,.05,1.5,.07,0xc99a1e);
  b.quad([at(-.84,.98,3.02),at(.84,.98,3.02),at(.84,1.4,3.02),at(-.84,1.4,3.02)],DARK);box(b,at,0,.66,3.1,1.96,.08,.2,0x2f3336,{bottom:true});for(const q of [-1,1])box(b,at,q*.94,1.35,3.06,.04,1.2,.04,0xd8d8d0);
  band(b,1.03,-1.5,1.55,1.0,1.14,0x2f8a55);b.surf=TAIL;box(b,at,.6,2.42,2.3,.2,.16,.2,0xf08a1c);b.surf=0;
  box(b,at,0,.56,0,1.5,.3,5.6,RUBBER);for(const z of [-2.35,1.0,1.95])wheel(b,1,z,.44);rear(b,1,3.12,.86);blinkers(b,.88,.86,-3.11,3.12,1.06);plates(b,.52,-3.2,3.2,.52);return b;
}

// ---- Buses: long boxes full of windows.
function omnibus(L,W2,H,skirt,axles,r,{decks=1,glass=GLASS,base=0xeceee9}={}){
  const b=new Buffer(),s=new Skin(b),W1=W2;
  const side=[[W1,.42],[W1,H-.34],[W1-.1,H-.06],[W1-.34,H],[0,H+.03]];s.loft([[-L+.0,side.map(([x,y],i)=>[x*(i<3?.95:.94),y])],[-L+.16,side],[L-.1,side],[L,side.map(([x,y])=>[x*.96,y])]],base);s.done();
  b.surf=PAINT;box(b,at,0,.74,.03,W1*2+.03,.6,L*2-.22,W,{top:false,back:false});for(const q of [-1,1])box(b,at,q*(W1+.004),H-.4,.03,.03,.22,L*2-.26,W);b.surf=0;
  for(const q of [-1,1])for(const up of decks>1?[0,1.42]:[0]){box(b,at,q*(W1+.006),1.86+up,.1,.03,.98,L*2-1.5,glass);for(let z=-L+1.9;z<L-.8;z+=1.42)box(b,at,q*(W1+.02),1.86+up,z,.03,.98,.09,base);}
  // Doors are on the kerb side, which is the right.
  for(const z of L>4?[-L+1,.4]:[-L+1.05]){box(b,at,W1+.03,1.42,z,.03,1.9,1.05,0x33434d);box(b,at,W1+.046,1.42,z,.02,1.9,.05,0xdfe2dd);}
  b.quad([at(W1-.16,1.12,-L-.03),at(-W1+.16,1.12,-L-.03),at(-W1+.16,decks>1?2.25:H-.62,-L-.03),at(W1-.16,decks>1?2.25:H-.62,-L-.03)],glass);if(decks>1)b.quad([at(W1-.16,2.72,-L-.03),at(-W1+.16,2.72,-L-.03),at(-W1+.16,H-.33,-L-.03),at(W1-.16,H-.33,-L-.03)],glass);box(b,at,0,2,L+.01,W1*2-.6,.7,.05,GLASS);box(b,at,0,.36,0,W1*2-.2,.2,L*2-.5,RUBBER);
  for(const q of [-1,1]){box(b,at,q*(W1+.14),2.05,-L-.14,.1,.46,.18,DARK);box(b,at,q*(W1+.06),2.32,-L-.08,.22,.04,.05,DARK);}
  box(b,at,0,H+.12,L*.25,1.4,.2,L*.42,0xc3c8c6);b.surf=HEAD;box(b,at,0,decks>1?2.48:H-.4,-L-.01,1.4,.26,.05,0xffb347);b.surf=0;
  lamp(b,HEAD,W1-.3,.72,-L-.02,.34,.2,0xfff3cf);lamp(b,TAIL,W1-.22,.95,L+.02,.18,.42,0xe0261c);blinkers(b,W1-.08,.72,-L-.01,L+.02,1.28);plates(b,.52,-L-.04,L+.04,.62);
  for(const z of axles)wheel(b,W1+.01,z,r,0x9aa0a3);return b;
}

// Something round, by its outline from the bottom up as [radius, height]; k: longer than wide.
const dome=(b,z,R,hex,part,k=1.08,x=0)=>{b.surf=part;const s=new Skin(b),v=([r,y],i)=>at(x+Math.sin(i/8*Math.PI*2)*r,y,z+Math.cos(i/8*Math.PI*2)*r*k);for(let j=1;j<R.length;j++)for(let i=0;i<8;i++)s.quad(v(R[j-1],i),v(R[j-1],i+1),v(R[j],i+1),v(R[j],i),hex);s.done();b.surf=RIDER;};
const helmet=(b,z)=>dome(b,z,[[.13,1.45],[.165,1.53],[.172,1.62],[.145,1.71],[.08,1.765],[0,1.78]],0xffffff,HELMET);
// A small helmet for a passenger, from the chin up.
const lid=(b,z,y,hex,k=1)=>dome(b,z,[[.11,0],[.155,.09],[.15,.2],[.09,.28],[0,.3]].map(([r,h])=>[r*k,y+h*k]),hex,RIDER);
// ---- Two wheels. Everything sits where the scooter's rider sits, so one rider fits all.
function rider(b,{tuck=0}={}){
  const z=y=>tuck*(y-.86)*-1;
  // Jacket in the paint's colour, plain trousers, round helmet.
  b.surf=JACKET;extrude(b,at,[[-.06,.86],[-.12+z(1.42),1.42],[.12+z(1.44),1.44],[.24,.86]],.2,0xdcdcdc,.22);
  for(const s of [-1,1]){const t=z(1.35);b.quad(s>0?[at(.3,1.02,-.56),at(.2,1.4,.04+t),at(.2,1.26,.06+t),at(.3,.94,-.52)]:[at(-.3,.94,-.52),at(-.2,1.26,.06+t),at(-.2,1.4,.04+t),at(-.3,1.02,-.56)],0xdcdcdc);}
  b.surf=RIDER;for(const s of [-1,1]){box(b,at,s*.13,.8,-.1,.13,.14,.44,0x343a44);box(b,at,s*.13,.56,-.3,.12,.42,.13,0x343a44);}
  const h=z(1.6);helmet(b,-.02+h);box(b,at,0,1.61,-.175+h,.24,.12,.06,0x20262b);
  return raincoat(b,z);
}
// Raincoat over all that: body, a skirt over the knees, a tail over the seat, sleeves and
// the hood behind the helmet. Some wear the cape that reaches over the handlebar.
function raincoat(b,z){
  b.surf=COAT;extrude(b,at,[[-.12,.8],[-.17+z(1.44),1.44],[.15+z(1.5),1.5],[.31,.8]],.25,0xffffff,.25);extrude(b,at,[[-.44,.48],[-.4,.92],[-.02,1],[.08,.74],[-.3,.44]],.27,0xf2f2f2,.23);extrude(b,at,[[.12,.78],[.14,1],[.3,1],[.5,.6],[.42,.58]],.23,0xe6e6e6,.2);
  blob(b,at,0,1.47,.13+z(1.47),.14,.2,0xdedede,6);
  for(const s of [-1,1]){const t=z(1.3),p=[at(s*.36,1.09,-.56),at(s*.27,1.46,.08+t),at(s*.29,1.2,.1+t),at(s*.37,.9,-.52)],q=[at(s*.2,1.1,-.58),at(s*.2,1.48,.02+t),p[1],p[0]];b.quad(s>0?p:p.slice().reverse(),0xf2f2f2);b.quad(s>0?q:q.slice().reverse(),0xffffff);}
  b.surf=CAPE;extrude(b,at,[[-.68,.9],[-.66,1.12],[-.16,1.44],[-.05,1.2],[-.4,.7]],.36,0xffffff,.26);
  b.surf=STRIPE;extrude(b,at,[[-.15+z(1.2),1.14],[-.155+z(1.2),1.2],[.235+z(1.2),1.2],[.25+z(1.14),1.14]],.256,0xe6ecee);b.surf=0;return b;
}
const spin=(b,z,r,w=.07,rim=0xaab0b3)=>{for(const s of [-1,1]){disc(b,s*w,r,z,r,0x17191b,12);disc(b,s*(w+.006),r,z,r*.66,rim,8);disc(b,s*(w+.012),r,z,r*.4,0x2b2f33,8);}box(b,at,0,r,z,w*2,r*1.72,r*.95,0x17191b,{bottom:true});box(b,at,0,r,z,w*2,r*.95,r*1.72,0x17191b,{bottom:true});};
const tube=(b,p,q,t,hex)=>{const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],l=Math.hypot(dx,dy,dz),u=[dx/l,dy/l,dz/l],a=Math.abs(u[0])>.8?[0,0,1]:[1,0,0],n=[u[1]*a[2]-u[2]*a[1],u[2]*a[0]-u[0]*a[2],u[0]*a[1]-u[1]*a[0]],k=Math.hypot(...n),A=n.map(v=>v/k*t),B=[u[1]*A[2]-u[2]*A[1],u[2]*A[0]-u[0]*A[2],u[0]*A[1]-u[1]*A[0]];
  const v=(o,i)=>{const [c,s]=[[1,0],[0,1],[-1,0],[0,-1]][i%4];return o.map((w,j)=>w+A[j]*c+B[j]*s);};for(let i=0;i<4;i++)b.quad([v(p,i),v(p,i+1),v(q,i+1),v(q,i)],hex);};
const bar=(b,y=1.05,z=-.6,mirrors=true)=>{box(b,at,0,y,z,.62,.05,.06,0x2a2d31);for(const s of [-1,1]){box(b,at,s*.29,y,z+.03,.12,.06,.07,DARK);if(mirrors){tube(b,at(s*.22,y,z),at(s*.3,y+.2,z-.04),.008,DARK);box(b,at,s*.32,y+.23,z-.04,.13,.09,.03,DARK);}}};
const small=(b,z,y,e=.88,ye=.68,w=.18)=>{b.surf=HEAD;box(b,at,0,y,z,w,.12,.06,0xfff3cf);b.surf=TAIL;box(b,at,0,ye,e,.2,.08,.05,0xe0261c);for(const [s,part] of [[-1,BLINK_L],[1,BLINK_R]]){b.surf=part;box(b,at,s*.17,y-.02,z+.03,.07,.07,.05,0xf08a1c);box(b,at,s*.17,ye,e-.02,.07,.07,.05,0xf08a1c);}b.surf=0;box(b,at,0,ye-.17,e+.02,.2,.12,.02,PLATE);};
// The everyday scooter, and what others carry on it.
function scooterBody(b){
  b.surf=PAINT;extrude(b,at,[[-.78,.36],[-.72,.98],[-.55,1],[-.42,.4]],.2,W,.17);extrude(b,at,[[-.02,.42],[.06,.72],[.86,.78],[.8,.44]],.19,W,.15);blob(b,at,0,1,-.62,.19,.2,W,7);
  b.surf=0;box(b,at,0,.35,-.15,.34,.1,.62,0x2a2d31);box(b,at,0,.8,.36,.26,.1,.72,DARK);box(b,at,0,.86,.86,.24,.04,.2,0x3a3f44);tube(b,at(.16,.3,.3),at(.2,.36,.84),.05,0x8d959a);
  spin(b,-.7,.26);spin(b,.64,.26);bar(b);small(b,-.79,.9);return b;
}
const scooter=()=>rider(scooterBody(new Buffer()));
function retro(){
  // Round all over: a wide curved shield, bulging sides, a round eye on the bar, two colours.
  const b=new Buffer();b.surf=PAINT;extrude(b,at,[[-.7,.3],[-.66,.8],[-.56,.98],[-.48,.98],[-.46,.34]],.25,W,.13);blob(b,at,0,.5,-.72,.17,.42,W,8);
  for(const s of [-1,1]){blob(b,at,s*.13,.56,.5,.2,.5,W,8);}extrude(b,at,[[-.02,.4],[.04,.74],[.7,.8],[.94,.56],[.84,.36]],.15,W,.11);blob(b,at,0,1.03,-.6,.13,.2,W,8);b.surf=0;
  extrude(b,at,[[-.47,.36],[-.47,.9],[-.44,.9],[-.42,.36]],.17,0xf3ecd8,.09);box(b,at,0,.33,-.18,.36,.07,.6,0xf3ecd8);blob(b,at,0,.85,.14,.17,.13,0x7a4a2c,8);blob(b,at,0,.85,.52,.18,.13,0x7a4a2c,8);
  tube(b,at(-.17,.3,.98),at(.17,.3,.98),.02,CHROME);tube(b,at(0,.88,.78),at(0,1.0,.98),.012,CHROME);
  spin(b,-.7,.24,.06,0xf3ecd8);spin(b,.6,.24,.06,0xf3ecd8);bar(b,1.06,-.58);small(b,-.7,.99,.95,.62,.02);b.surf=HEAD;blob(b,at,0,1.02,-.7,.085,.15,0xfff3cf,8);b.surf=0;return rider(b);
}
function sport(){
  const b=new Buffer();b.surf=PAINT;extrude(b,at,[[-.98,.52],[-.86,.86],[-.6,1.08],[-.5,1.02],[-.4,.36],[-.7,.4]],.2,W,.1);extrude(b,at,[[-.05,.46],[.1,.78],[.95,1.0],[1.0,.92],[.7,.5]],.17,W,.09);b.surf=0;
  extrude(b,at,[[-.86,.9],[-.66,1.3],[-.62,1.3],[-.62,1.0]],.13,0x3a4650,.08);box(b,at,0,.36,-.15,.32,.1,.6,DARK);extrude(b,at,[[.04,.78],[.06,.86],[.48,.88],[.6,1],[.94,1.04],[.94,.99]],.14,DARK,.12);
  for(const s of [-1,1]){const p=[at(s*.205,.5,-.5),at(s*.2,.56,-.82),at(s*.17,.72,-.78),at(s*.185,.7,-.5)];b.quad(s>0?p:p.reverse(),0xf2c21c);}
  tube(b,at(.18,.34,.3),at(.24,.5,.9),.055,0x3a3f44);spin(b,-.74,.28,.075,0xd9a92b);spin(b,.68,.28,.085,0xd9a92b);bar(b,1.06,-.6);small(b,-.94,.74,.99,.92,.26);return rider(b,{tuck:.12});
}
function tuned(){
  // Done up by its owner: nose down, tail up, gold wheels, a fat pipe, light along the floor.
  const b=new Buffer();b.surf=PAINT;extrude(b,at,[[-.94,.5],[-.84,.84],[-.6,1.02],[-.5,.98],[-.42,.34],[-.7,.36]],.2,W,.1);extrude(b,at,[[-.05,.44],[.1,.76],[.9,1.04],[1.0,1.0],[.72,.48]],.17,W,.09);box(b,at,0,1.16,.9,.36,.03,.16,W,{bottom:true});b.surf=0;
  for(const s of [-1,1])box(b,at,s*.14,1.1,.92,.02,.12,.08,CHROME);extrude(b,at,[[.04,.78],[.06,.85],[.48,.88],[.6,.99],[.9,1.07],[.9,1.02]],.14,DARK,.12);box(b,at,0,.35,-.15,.32,.08,.6,DARK);
  b.surf=HEAD;for(const s of [-1,1])box(b,at,s*.17,.3,-.13,.02,.035,.62,0xff3fd0,{bottom:true});box(b,at,0,.24,.66,.3,.03,.05,0x39f0ff,{bottom:true});b.surf=0;
  tube(b,at(.18,.32,.3),at(.24,.5,.74),.05,CHROME);tube(b,at(.24,.5,.74),at(.26,.58,1.0),.085,CHROME);spin(b,-.72,.27,.075,0xf0b429);spin(b,.68,.27,.09,0xf0b429);bar(b,1.03,-.6);small(b,-.9,.74,.98,.88,.26);return rider(b,{tuck:.02});
}
function motoBody(b,{r=.31,tank=PAINT}={}){
  // Bare geared bike: round lamp, long tank and seat, fins and pipes to be seen.
  b.surf=tank;blob(b,at,0,.86,-.2,.17,.26,W,8);extrude(b,at,[[-.44,.78],[-.34,.94],[.04,.92],[.12,.76]],.15,W,.1);extrude(b,at,[[-.98,.6],[-.8,.7],[-.56,.6],[-.56,.56],[-.8,.64],[-.98,.55]],.07,W);extrude(b,at,[[.42,.74],[.46,.82],[.98,.72],[.98,.66]],.09,W,.07);b.surf=0;
  extrude(b,at,[[.06,.8],[.1,.88],[.76,.9],[.8,.82]],.13,DARK,.11);box(b,at,0,.46,-.06,.26,.32,.36,0x565d62);for(let i=0;i<3;i++)box(b,at,0,.56+i*.06,-.14,.29,.02,.26,0x3a3f44);
  tube(b,at(0,.9,-.5),at(0,.36,-.3),.03,DARK);for(const s of [-1,1]){tube(b,at(s*.08,1.02,-.5),at(s*.08,r,-.76),.024,CHROME);tube(b,at(s*.09,.72,.4),at(s*.09,r,.72),.022,CHROME);tube(b,at(s*.08,.42,.1),at(s*.08,r,.72),.02,DARK);}
  tube(b,at(.1,.55,-.24),at(.14,.28,-.1),.028,CHROME);tube(b,at(.14,.28,-.1),at(.2,.4,.86),.042,CHROME);spin(b,-.76,r,.05,CHROME);spin(b,.74,r,.06,CHROME);return b;
}
function moto(){const b=motoBody(new Buffer());bar(b,1.07,-.54);small(b,-.7,.95,.96,.78,.02);b.surf=0;blob(b,at,0,.96,-.6,.12,.2,DARK,8);b.surf=HEAD;disc2(b,0,.965,-.71,.095,0xfff3cf);b.surf=0;return rider(b,{tuck:.1});}
const disc2=(b,x,y,z,r,hex,n=8)=>{const v=i=>{const a=-i/n*Math.PI*2;return at(x+Math.cos(a)*r,y+Math.sin(a)*r,z);};for(let i=1;i<n-1;i+=2)b.quad([v(0),v(i),v(i+1),v(Math.min(n-1,i+2))],hex);};
function bigbike(){
  // Full fairing, a high tail, fat tyres.
  const b=new Buffer();b.surf=PAINT;extrude(b,at,[[-1.0,.72],[-.92,.92],[-.6,1.12],[-.44,1.0],[-.3,.5],[.1,.34],[-.3,.3],[-.62,.44]],.21,W,.13);blob(b,at,0,.92,-.14,.19,.28,W,8);extrude(b,at,[[.16,.8],[.3,.92],[1.02,1.08],[1.04,1.0],[.5,.76]],.13,W,.07);b.surf=0;
  extrude(b,at,[[-.9,.96],[-.62,1.26],[-.58,1.24],[-.6,1.08]],.12,0x35424c,.07);extrude(b,at,[[.1,.84],[.12,.92],[.44,.94],[.44,.86]],.13,DARK,.12);box(b,at,0,.44,-.04,.3,.24,.4,0x3a3f44);
  tube(b,at(.12,.34,-.1),at(.2,.4,.4),.04,0x565d62);tube(b,at(.2,.4,.4),at(.23,.56,.86),.065,0x3a3f44);for(const s of [-1,1]){tube(b,at(s*.1,.96,-.58),at(s*.1,.32,-.8),.03,0xd9a92b);tube(b,at(s*.1,.5,.2),at(s*.1,.32,.76),.03,DARK);}
  spin(b,-.8,.32,.065,0xd9a92b);spin(b,.76,.32,.1,0xd9a92b);bar(b,1.02,-.6);small(b,-.97,.82,1.05,1.0,.24);return rider(b,{tuck:.42});
}
// Undershirt, belly, bare arms, shorts, slippers, a cheek full of betel nut and half a helmet
// striped like a watermelon; a bag of nuts hangs from the hook.
function melon(){
  const b=scooterBody(new Buffer()),skin=0xcf9a76;b.surf=JACKET;extrude(b,at,[[-.1,.86],[-.19,1.05],[-.13,1.4],[.11,1.43],[.22,.86]],.2,W,.19);b.surf=RIDER;
  for(const s of [-1,1]){tube(b,at(s*.235,1.37,.0),at(s*.33,1.12,-.24),.052,skin);tube(b,at(s*.33,1.12,-.24),at(s*.29,1.07,-.55),.042,skin);box(b,at,s*.15,.82,-.1,.15,.16,.42,0x3f5f8a);box(b,at,s*.17,.56,-.32,.1,.42,.11,skin);box(b,at,s*.19,.38,-.38,.11,.05,.27,0xf1f3f3);box(b,at,s*.19,.43,-.42,.115,.05,.06,0x2b62b8);}
  box(b,at,0,1.44,-.0,.11,.12,.11,skin);dome(b,-.03,[[.06,1.45],[.105,1.5],[.12,1.58],[.115,1.68],[.07,1.74],[0,1.75]],skin,RIDER,1.12);blob(b,at,.075,1.515,-.13,.045,.08,skin,6);box(b,at,0,1.525,-.166,.06,.02,.015,0xb3261e);box(b,at,0,1.61,-.165,.2,.05,.03,0x17191b);box(b,at,0,1.575,-.172,.03,.05,.03,skin);
  const S=new Skin(b),R=[[.142,1.635],[.145,1.69],[.1,1.765],[0,1.795]];for(const part of [HELMET,RIDER]){b.surf=part;const v=([r,y],i)=>at(Math.sin(i/12*Math.PI*2)*r,y,-.02+Math.cos(i/12*Math.PI*2)*r*1.1);for(let i=part===HELMET?0:1;i<12;i+=2)for(let j=1;j<4;j++)S.quad(v(R[j-1],i),v(R[j-1],i+1),v(R[j],i+1),v(R[j],i),part===HELMET?W:0x24592c);}S.done();
  b.surf=RIDER;for(const s of [-1,1])tube(b,at(s*.13,1.64,-.03),at(s*.05,1.46,-.1),.006,DARK);b.surf=0;box(b,at,.02,.72,-.5,.15,.2,.1,0xe8483a,{bottom:true});box(b,at,.02,.73,-.555,.1,.08,.01,0x9dd05a);
  return raincoat(b,()=>0);
}
function escooter(){
  // Clean and slim, a ring of light in front, a coloured floor.
  const b=new Buffer();b.surf=PAINT;extrude(b,at,[[-.74,.34],[-.7,.9],[-.6,1.06],[-.5,1.04],[-.42,.38]],.19,W,.13);extrude(b,at,[[0,.38],[.04,.74],[.72,.78],[.84,.66],[.7,.38]],.18,W,.15);b.surf=0;
  extrude(b,at,[[.02,.76],[.05,.84],[.7,.86],[.76,.78]],.15,0x454b50,.13);box(b,at,0,.33,-.2,.34,.08,.6,0x59c9b4);const p=.0;b.surf=HEAD;disc2(b,0,.86,-.735,.11,0xfff3cf,10);b.surf=0;disc2(b,0,.86,-.74,.07,DARK,10);
  spin(b,-.68,.25,.055,0xe9ecea);spin(b,.6,.25,.06,0xe9ecea);bar(b,1.07,-.56);small(b,-.72,.7,.83,.64,.02);return rider(b);
}
function courier(){
  // A big insulated box for dinners, in a colour no delivery firm here uses.
  const b=scooterBody(new Buffer());box(b,at,0,1.12,.74,.52,.5,.48,0x2f7f93);box(b,at,0,1.39,.74,.54,.05,.5,0x205c6b);box(b,at,0,1.12,.985,.54,.05,.01,0xe6eef0);box(b,at,0,1.12,.99,.17,.17,.02,0xf6f2e4);return rider(b);
}
function gasman(){
  // Two gas bottles hung over the back.
  const b=scooterBody(new Buffer());for(const s of [-1,1]){const x=s*.29;for(let i=0;i<8;i++){const v=k=>{const a=k/8*Math.PI*2;return [x+Math.sin(a)*.15,.62+Math.cos(a)*.15];},[x0,y0]=v(i),[x1,y1]=v(i+1);b.quad([at(x0,y0,.98),at(x1,y1,.98),at(x1,y1,.42),at(x0,y0,.42)],0x9aa3a8);b.quad([at(x,.62,1.02),at(x1,y1,.98),at(x0,y0,.98),at(x,.62,1.02)],0xc94a35);b.quad([at(x,.62,.38),at(x0,y0,.42),at(x1,y1,.42),at(x,.62,.38)],0x8b9398);}box(b,at,x,.62,1.05,.07,.07,.08,DARK);}
  box(b,at,0,.8,.7,.7,.05,.5,0x3a3f44);return rider(b);
}
// ---- More cars.
const driver=(b,x,y,z)=>{b.surf=JACKET;box(b,at,x,y+.26,z,.38,.5,.26,0xe0e0e0);b.surf=0;dome(b,z,[[.05,y+.5],[.1,y+.6],[.1,y+.7],[0,y+.77]],0xe8b693,0,1.1,x);dome(b,z+.02,[[.115,y+.67],[.11,y+.73],[0,y+.8]],0x241c1a,0,1.1,x);b.surf=0;};
function pickup(){
  const b=car({secs:[[-2.5,.74,.46,.86,.96],[-2.36,.88,.38,.96,1.06],[-1.6,.93,.36,1.04,1.12],[-.7,.93,.36,1.06,1.12],[.8,.93,.36,1.06,1.1],[1.6,.93,.38,1.06,1.1],[2.4,.92,.42,1.06,1.1],[2.52,.9,.48,1.04,1.08]],cab:[-1.18,-.6,.52,.78],y0:1.1,roof:1.74,wide:.84,narrow:.7,posts:[[null,null]],wheels:[-1.6,1.55],r:.38});
  b.doors([-.86,.44]);top(b,-.78,.78,.98,2.42,1.125,0x33383c);for(const s of [-1,1]){b.surf=PAINT;box(b,at,s*.86,1.16,1.7,.1,.14,1.5,W);b.surf=0;}b.surf=PAINT;box(b,at,0,1.16,2.45,1.76,.14,.1,W);b.surf=0;box(b,at,-.3,1.3,1.5,.7,.36,.6,0xb9853f);box(b,at,.4,1.24,2,.5,.24,.5,0x3f7fa8);
  return finish(b,{f:-2.52,e:2.52,y:.82,yb:.86,x:.6,xb:.8,wb:.14,hb:.3,py:.58,grille:[.84,.22,.72],bx:.84});
}
function cabrio(){
  const b=car({secs:[[-2.12,.62,.24,.5,.58],[-1.98,.82,.18,.6,.68],[-1.4,.9,.16,.74,.82],[-.7,.9,.16,.8,.86],[.5,.9,.16,.82,.86],[1.2,.9,.16,.84,.9],[1.9,.86,.22,.82,.9],[2.12,.76,.3,.74,.82]],cab:[-.92,-.42,.9,1.0],y0:.86,roof:1.3,wide:.76,narrow:.66,posts:[],wheels:[-1.32,1.3],r:.32,open:true});
  b.doors([-.6,.5]);top(b,-.7,.7,-.78,.92,.885,0x2a1f1c);for(const x of [-.36,.36])box(b,at,x,.96,.56,.5,.42,.16,0x9a5b3c);driver(b,-.36,.66,.3);driver(b,.36,.64,.32);blob(b,at,0,.92,1.05,.62,.24,0x2f3338,8);
  return finish(b,{f:-2.1,e:2.12,y:.5,x:.6,w:.26,h:.1,yb:.7,xb:.58,wb:.3,hb:.09,py:.3,grille:[.7,.12,.36],bx:.78});
}
function kei(){
  // A little box on wheels, as tall as it is wide.
  const b=car({secs:[[-1.64,.6,.34,.8,.88],[-1.56,.7,.28,.9,.98],[-1.1,.74,.26,.98,1.04],[-.5,.74,.26,1,1.04],[.6,.74,.26,1,1.04],[1.3,.74,.26,1,1.04],[1.6,.72,.3,1,1.04],[1.66,.7,.36,.96,1]],cab:[-1.14,-.82,1.42,1.6],y0:1.02,roof:1.74,wide:.69,narrow:.62,posts:[[null,-.06],[.02,.86],[.94,null]],wheels:[-1.1,1.12],r:.27,rim:0xf0f0ea});
  b.doors([-.6,.02,.86]);b.surf=HEAD;for(const s of [-1,1])disc2(b,s*.48,.68,-1.66,.1,0xfff3cf,10);b.surf=0;return finish(b,{f:-1.64,e:1.66,x:0,w:.02,h:.02,xb:.6,yb:.72,wb:.12,hb:.3,grille:[.4,.06,.56],bx:.64});
}
function jeep(){
  const b=car({secs:[[-2.0,.66,.5,.98,1.02],[-1.94,.74,.46,1.02,1.08],[-1.4,.76,.46,1.06,1.12],[-.8,.78,.46,1.08,1.12],[.6,.78,.46,1.08,1.12],[1.4,.78,.46,1.08,1.12],[1.84,.77,.48,1.08,1.12],[1.9,.75,.52,1.06,1.1]],cab:[-.86,-.62,1.7,1.82],y0:1.1,roof:1.84,wide:.74,narrow:.68,posts:[[null,.2],[.3,1.06],[1.16,null]],wheels:[-1.26,1.24],r:.42,rim:0x3a3e42});
  b.doors([-.6,.24]);for(const z of [-1.26,1.24])for(const s of [-1,1])box(b,at,s*.84,.92,z,.24,.07,1.0,DARK,{bottom:true});for(let i=0;i<6;i++)box(b,at,-.25+i*.1,.8,-2.0,.05,.26,.04,DARK);b.surf=HEAD;for(const s of [-1,1])disc2(b,s*.5,.84,-2.03,.12,0xfff3cf,10);b.surf=0;
  for(const r of [[.4,RUBBER],[.22,0x3a3e42]])blob(b,(x,y,z)=>at(x,.98+z,1.98+(y-.98)*.4),0,.98,0,r[0],r[0]*.5,r[1],10);box(b,at,0,.5,-2.08,1.5,.14,.12,DARK,{bottom:true});box(b,at,0,1.88,.5,1.2,.05,1.7,0x3a3e42);
  return finish(b,{f:-2.02,e:1.92,x:0,w:.02,h:.02,xb:.66,yb:.84,wb:.12,hb:.22,py:.56,grille:null,bx:.68});
}
function bridal(){
  // Dressed up for a wedding: ribbons over the bonnet, flowers on the nose and the doors.
  const b=saloon(),red=0xd8263f;for(const q of [-1,1])for(let i=0;i<4;i++){const z=-2.1+i*.28,n=z+.28,x=.04+i*.15,m=x+.15,h=z=>b.deck(z)+.02,p=[at(q*x,h(z),z),at(q*(x+.09),h(z),z),at(q*(m+.09),h(n),n),at(q*m,h(n),n)];b.quad(q>0?p.reverse():p,red);}
  blob(b,at,0,.72,-2.1,.2,.2,red,8);for(let i=0;i<6;i++)blob(b,at,Math.sin(i)*.17,.78,-2.08+Math.cos(i)*.1,.06,.09,i%2?0xfaf6ee:0xf0a0b4,5);for(const q of [-1,1])for(const z of [-.1,.76])blob(b,at,q*.92,.8,z,.07,.12,0xf0a0b4,6);return b;
}
function lesson(){
  // Driving school: a board on the roof, a broad band, learners' plates.
  const b=hatch();box(b,at,0,1.66,.1,1.0,.24,.1,0xf2c21c);for(const z of [.04,.16])box(b,at,0,1.66,z,.7,.09,.02,0x24282b);band(b,.85,-1.2,1.4,.5,.66,0x2f7f5a);hood(b,-.24,.24,-1.7,-1.08,0xf2c21c);return b;
}
function camper(){
  const b=new Buffer();cab(b,{f:-2.9,w:.92,roof:1.96,belt:1.12,deep:1.4,steep:.5});const s=new Skin(b);
  s.loft([[-2.5,[[.9,1.98],[1,2.1],[1,2.6],[.9,2.74],[0,2.76]]],[-1.5,[[1,1.98],[1.02,2.1],[1.02,2.62],[.92,2.76],[0,2.78]]],[-1.49,[[1,.6],[1.02,1.2],[1.02,2.62],[.92,2.76],[0,2.78]]],[2.86,[[1,.6],[1.02,1.2],[1.02,2.62],[.92,2.74],[0,2.76]]]],0xf3efe4);s.done();
  b.surf=PAINT;for(const q of [-1,1]){box(b,at,q*1.02,1.0,.7,.02,.16,4.2,W);box(b,at,q*1.02,1.24,.7,.02,.06,4.2,W);}b.surf=0;for(const q of [-1,1]){box(b,at,q*1.025,1.86,-.3,.02,.56,1.1,GLASS);box(b,at,q*1.025,1.86,1.9,.02,.5,.8,GLASS);}box(b,at,1.03,1.5,.8,.02,1.7,.66,0xd8d2c0);box(b,at,1.12,2.56,.5,.2,.14,3,0xc9685a);box(b,at,0,2.84,.9,.8,.14,.8,0xc7cbca);
  box(b,at,0,1.7,2.88,.9,.6,.03,GLASS);box(b,at,0,.46,.2,1.4,.2,5,RUBBER);wheel(b,.92,-2.0,.36);wheel(b,.94,1.6,.36);rear(b,.96,2.9,.8);blinkers(b,.8,.7,-2.89,2.9,1.02);plates(b,.46,-2.98,2.92);return b;
}

// ---- Working lorries.
const chassis=(b,L,axles,r,w=1)=>{box(b,at,0,.62,.3,1.2,.26,L-1,RUBBER);box(b,at,0,.7,L/2-.06,w*1.92,.3,.07,DARK);for(const z of axles)wheel(b,w,z,r);rear(b,w,L/2,.7);blinkers(b,w*.88,.86,-L/2+.02,L/2,.92);plates(b,.52,-L/2-.06,L/2+.04,.5);};
function fire(){
  const b=new Buffer(),L=7;cab(b,{f:-3.48,w:1.06,roof:2.36,belt:1.36,deep:1.9,floor:.5,steep:.26});b.surf=PAINT;box(b,at,0,1.62,1.0,2.16,1.9,4.9,W);b.surf=0;
  for(const q of [-1,1]){for(let i=0;i<3;i++){box(b,at,q*1.09,1.72,-.6+i*1.5,.03,1.1,1.24,0xc3c8cb);for(let k=0;k<4;k++)box(b,at,q*1.106,1.32+k*.26,-.6+i*1.5,.02,.03,1.2,0x9aa0a3);}box(b,at,q*1.09,.94,.98,.03,.12,4.8,0xf6f4ec);}
  // The ladder on top, its turntable at the back.
  box(b,at,0,2.66,2.7,1.3,.2,1.3,0x8d9499);for(const x of [-.4,.4])box(b,at,x,2.92,-.2,.09,.16,6.2,0xe6e9ea);for(let z=-3.1;z<2.9;z+=.55)box(b,at,0,2.92,z,.8,.05,.07,0xe6e9ea);
  beacons(b,2.42,-2.7,1.7);chassis(b,L,[-2.3,1.9],.5,1.07);return b;
}
function mixer(){
  // The drum lies aslant on its frame, wide in the middle, spiral bands round it.
  const b=new Buffer(),s=new Skin(b),L=7.4;cab(b,{f:-3.68,w:1.04,roof:2.4,belt:1.4,deep:1.5,floor:.55});const R=[[-2.0,.5,1.7],[-1.4,1.0,1.85],[.2,1.12,2.0],[1.4,.98,2.2],[2.6,.62,2.5],[2.9,.6,2.55]];
  for(let i=1;i<R.length;i++)for(let k=0;k<12;k++){const v=([z,r,y],q)=>at(Math.sin(q/12*Math.PI*2)*r,y+Math.cos(q/12*Math.PI*2)*r,z);b.surf=(k+i*2)%6<2?PAINT:0;s.quad(v(R[i-1],k),v(R[i-1],k+1),v(R[i],k+1),v(R[i],k),b.surf?0xffffff:0xe6e4dc);}s.done();b.surf=0;
  for(const q of [-1,1]){tube(b,at(q*.8,.7,2.3),at(q*.5,1.95,2.4),.07,0x8d9499);tube(b,at(q*.8,.7,-1.6),at(q*.4,1.5,-1.8),.07,0x8d9499);}b.quad([at(-.35,2.0,3.6),at(.35,2.0,3.6),at(.5,2.9,2.85),at(-.5,2.9,2.85)],0x8d9499);b.quad([at(.35,2.0,3.6),at(-.35,2.0,3.6),at(-.5,2.9,2.85),at(.5,2.9,2.85)],0x6d7276);chassis(b,L,[-2.6,1.3,2.35],.5,1.05);return b;
}
function dump(){
  const b=new Buffer(),L=7;cab(b,{f:-3.48,w:1.06,roof:2.4,belt:1.4,deep:1.5,floor:.55});b.surf=PAINT;for(const x of [-1.08,1.08])box(b,at,x,1.62,.9,.1,1.2,4.9,W);box(b,at,0,1.7,-1.6,2.16,1.5,.1,W);box(b,at,0,1.5,3.36,2.16,1.0,.1,W);box(b,at,0,1.06,.9,2.1,.12,4.9,W,{bottom:true});box(b,at,0,2.46,-2.1,2.1,.08,1.1,W,{bottom:true});b.surf=0;
  for(const q of [-1,1])for(let z=-1.2;z<3.3;z+=.9)box(b,at,q*1.14,1.62,z,.06,1.2,.12,0x4a5054);blob(b,(x,y,z)=>at(x,y,.9+(z-.9)*2.1),0,1.9,.9,1.02,.9,0xa88c62,9,false);chassis(b,L,[-2.35,1.4,2.45],.52,1.07);return b;
}
function tow(){
  // A flat bed with a small car on it.
  const b=new Buffer(),L=6.6;cab(b,{f:-3.28,w:.98,roof:2.16,belt:1.22,deep:1.4});b.surf=PAINT;box(b,at,0,.98,.75,2,.16,5.0,W,{bottom:true});b.surf=0;for(let i=0;i<7;i++)box(b,at,0,1.07,-1.2+i*.62,1.9,.02,.1,0x4a5054);box(b,at,0,1.7,-1.75,1.8,1.3,.1,0x8d9499);b.surf=LAMP_A;box(b,at,0,2.24,-2.4,1.1,.14,.2,0xf08a1c);b.surf=0;
  const c=hatch(),k=1.06;for(let i=0;i<c.position.length;i+=3){b.position.push(c.position[i],c.position[i+1]+k,c.position[i+2]+1.15);}b.normal.push(...c.normal);for(let i=0;i<c.color.length;i+=4){const p=c.color[i+3],lit=p===HEAD||p===TAIL||p===BLINK_L||p===BLINK_R;b.color.push(...(p===PAINT?[0x5f,0x93,0xa8]:c.color.slice(i,i+3)),lit?0:p===PAINT?0:p);}
  chassis(b,L,[-2.25,1.9],.42,.98);return b;
}
function recycle(){
  // Open lorry with wire sides, sacks and cardboard piled up, helpers' step at the back.
  const b=new Buffer(),L=6;cab(b,{f:-2.98,w:.94,roof:2.1,belt:1.18,deep:1.3});b.surf=PAINT;box(b,at,0,.94,.8,1.96,.3,4.3,W,{bottom:true});b.surf=0;for(const q of [-1,1]){for(const y of [1.3,1.66,2.02])box(b,at,q*.97,y,.8,.04,.05,4.3,0x8d9499);for(let z=-1.3;z<3;z+=.7)box(b,at,q*.97,1.56,z,.05,1.0,.05,0x8d9499);}
  for(let i=0;i<13;i++){const x=(i*7%5-2)*.34,z=-1.0+(i*5%9)*.44,h=i%3;blob(b,at,x,1.3+h*.3,z,.36,.62,[0x3f6f8f,0xd8d4c4,0x4f8a5a,0x2f3438,0xb98a55][i%5],6);}box(b,at,.2,2.1,.2,.8,.4,.7,0xb98a55);box(b,at,-.3,2.16,1.6,.7,.3,.8,0xa97c4a);chassis(b,L,[-2.0,1.7],.4,.94);return b;
}
// Kitchen on wheels. On the road the hatch is down; parked and selling (errands.js) it is up over
// the counter, with a striped awning, lamps, and the cook looking out.
const snack=()=>kitchen(false),snackOpen=()=>kitchen(true);
function kitchen(open){
  const b=new Buffer(),s=new Skin(b),L=5.2;cab(b,{f:-2.58,w:.92,roof:2.0,belt:1.14,deep:1.2,steep:.4});b.surf=PAINT;s.loft([[-1.35,[[.98,.5],[1,1],[1,2.5],[.9,2.66],[0,2.7]]],[2.56,[[.98,.5],[1,1],[1,2.5],[.9,2.66],[0,2.7]]]],W);s.done();b.surf=0;
  if(!open){box(b,at,1.01,1.82,.7,.03,.9,2.36,0xf6f2e6);for(const y of [1.5,1.66,1.98,2.14])box(b,at,1.026,y,.7,.01,.03,2.3,0xcfc8b6);box(b,at,1.03,1.82,.7,.01,.13,1.5,0xd8432f);box(b,at,1.04,1.33,.7,.05,.05,2.4,0xc3c8cb);}
  else{box(b,at,1.01,1.82,.7,.03,.86,2.3,0x3a2f28);box(b,at,1.12,1.36,.7,.3,.06,2.4,0xe6dfcc,{bottom:true});
  // The cook behind the counter: white jacket, tall hat, a ladle. And the board with the prices.
  blob(b,at,1.06,1.56,.62,.17,.42,0xf6f5f0,8);blob(b,at,1.08,1.94,.62,.1,.24,0xe8b693,8);box(b,at,1.08,2.12,.62,.19,.14,.19,0xfaf9f5);box(b,at,1.18,1.94,.62,.02,.02,.1,0x3a2a22);for(const q of [-.2,.2])box(b,at,1.14,1.5,.62+q,.26,.1,.1,0xf0eee6);tube(b,at(1.26,1.5,.42),at(1.3,1.66,.3),.014,CHROME);box(b,at,1.03,1.84,1.5,.02,.62,.5,0x2f4a3a);for(let i=0;i<4;i++)box(b,at,1.045,2.04-i*.13,1.5,.01,.04,.34,i%2?0xf2c65a:0xf6f4ec);
  for(let i=0;i<8;i++){const z=-.5+i*.3,p=[at(1.0,2.36,z),at(1.4,2.06,z),at(1.4,2.06,z+.3),at(1.0,2.36,z+.3)],h=i%2?0xf6f2e6:0xd8432f;b.quad(p,h);b.quad(p.slice().reverse(),h);}b.surf=TAXI;for(let i=0;i<8;i++)box(b,at,1.37,1.98,-.4+i*.3,.07,.08,.07,0xffd98a);b.surf=0;
  for(let i=0;i<4;i++)blob(b,at,1.16,1.44,-.35+i*.62,.07,.14,[0xe0a03a,0x7fae4a,0xc9543f,0xf2e6c0][i],6);}
  box(b,at,0,2.86,1.4,.6,.34,.6,0x9aa0a3);box(b,at,-1.01,1.7,.6,.02,.7,1.9,0xf6f2e6);blob(b,(x,y,z)=>at(-1.03+(x+1.03)*.1,y,z),-1.03,1.7,.6,.3,.5,0xe8a23a,9);chassis(b,L,[-1.65,1.55],.34,.94);return b;
}
function tanker(){
  // Waters the trees on the central reservation: a long oval tank and a spray bar.
  const b=new Buffer(),s=new Skin(b),L=6.8;cab(b,{f:-3.38,w:1,roof:2.26,belt:1.3,deep:1.45,floor:.5});b.surf=PAINT;const o=k=>[[.55*k,.95],[.98*k,1.3],[1.02*k,1.75],[.7*k,2.18],[0,1.75+.53*k]];s.loft([[-1.6,o(.86)],[-1.45,o(1)],[2.95,o(1)],[3.1,o(.86)]],W);s.done();b.surf=0;
  for(const z of [-1.0,.8,2.5])for(const q of [-1,1])box(b,at,q*1.03,1.6,z,.03,.7,.08,0xe6e9ea);for(const z of [-.4,1.6])blob(b,at,0,2.3,z,.24,.26,0xc3c8cb,8);box(b,at,0,2.4,.8,.5,.04,3.4,0xc3c8cb);box(b,at,0,.8,3.3,2.0,.1,.1,0xc3c8cb);b.surf=LAMP_A;box(b,at,0,2.34,-2.6,.3,.16,.3,0xf08a1c);b.surf=0;chassis(b,L,[-2.3,1.8],.46,1);return b;
}
function float(){
  // A temple float: lit steps, lanterns, a little pavilion, more colours than it needs.
  const b=new Buffer(),L=6.4;cab(b,{f:-3.18,w:.96,roof:2.1,belt:1.2,deep:1.35});for(const [y,w,h,c] of [[1.0,2.1,.5,0xc8322f],[1.34,2.0,.18,0xe0b83a],[1.62,1.7,.4,0x2f7f8a],[1.86,1.6,.1,0xe0b83a]])box(b,at,0,y,.9,w,h,4.5,c,{bottom:true});
  for(const x of [-.6,.6])for(const z of [.0,1.9])box(b,at,x,2.4,z,.14,1.0,.14,0xc8322f);for(const [y,w,l,c] of [[2.95,1.9,2.7,0x2f7f5a],[3.1,1.3,2.0,0xe0b83a],[3.24,.7,1.3,0xc8322f]])box(b,at,0,y,.95,w,.14,l,c,{bottom:true});blob(b,at,0,2.2,.95,.34,.8,0xf2c65a,8);blob(b,at,0,2.62,.95,.16,.3,0xe8b693,8);
  b.surf=TAXI;for(const q of [-1,1])for(let i=0;i<6;i++){blob(b,at,q*1.03,1.28,-1.05+i*.78,.1,.2,[0xff6a4a,0xffd98a,0x7fe0ff,0xff9ad0][i%4],6);}for(let i=0;i<3;i++)blob(b,at,-.8+i*.8,2.82,-.42,.09,.18,0xff6a4a,5);b.surf=0;chassis(b,L,[-2.15,1.8],.4,.96);return b;
}

// ---- Buses of other sorts.
const decker=()=>omnibus(4.7,1.18,3.9,0,[-2.95,2.5],.48,{decks:2});
const coach=()=>{const b=omnibus(5.1,1.2,3.25,0,[-3.1,2.2,3.3],.5,{glass:0x11181d,base:0xffffff});
  // Waves along the sides, as tour coaches here love them.
  b.surf=PAINT;for(const q of [-1,1])for(let i=0;i<9;i++){const z=-4.6+i*1.02,y=2.5+Math.sin(i*.9)*.2,n=2.5+Math.sin((i+1)*.9)*.2,x=q*1.225,p=[at(x,y,z+0),at(x,n,z+1.02),at(x,n+.22,z+1.02),at(x,y+.22,z)];b.quad(q<0?p:[p[1],p[0],p[3],p[2]],W);}b.surf=0;return b;};
const school=()=>{const b=omnibus(2.6,.98,2.5,0,[-1.55,1.4],.34,{base:0xf2c21c});for(const q of [-1,1]){box(b,at,q*.995,1.16,.1,.02,.1,4.7,0x24282b);for(let i=0;i<3;i++)blob(b,(x,y,z)=>at(q*1.0+(x-q)*.08,y,z),q,.78,-1.2+i*1.2,.17,.32,[0xe0483a,0x3f8fd0,0x5ab04a][i],8);}return b;};

// ---- More on two wheels.
// Green all over, bags bulging with letters, an envelope painted on the box.
function post(){const b=scooterBody(new Buffer()),G=0x1f6a42,L=0xf4efe0;for(const s of [-1,1]){box(b,at,s*.31,.72,.62,.19,.36,.5,G);box(b,at,s*.31,.915,.62,.15,.05,.42,L);box(b,at,s*.41,.74,.62,.01,.05,.5,0xf2c65a);}box(b,at,0,1.06,.74,.46,.4,.44,0x2f8a57);box(b,at,0,1.275,.74,.48,.04,.46,G);box(b,at,0,1.08,.965,.3,.19,.01,L);tube(b,at(-.15,1.17,.975),at(0,1.07,.975),.008,0xb8322c);tube(b,at(.15,1.17,.975),at(0,1.07,.975),.008,0xb8322c);box(b,at,0,1.12,-.86,.34,.24,.22,G,{bottom:true});for(const x of [-.08,.03,.1])box(b,at,x,1.27,-.86,.06,.1,.15,L);return rider(b);}
function patrol(){const b=motoBody(new Buffer(),{r:.32});b.surf=PAINT;extrude(b,at,[[-.86,.9],[-.66,1.36],[-.6,1.36],[-.58,.9]],.24,W,.12);for(const s of [-1,1])box(b,at,s*.3,.74,.66,.16,.34,.44,W);b.surf=0;box(b,at,0,.96,.78,.36,.24,.3,0x2a4d9c);bar(b,1.07,-.54);small(b,-.86,.98,1.02,.8,.2);tube(b,at(.2,.9,.88),at(.2,1.5,.92),.015,CHROME);b.surf=LAMP_A;box(b,at,.2,1.54,.92,.09,.1,.09,0xd8262a);b.surf=LAMP_B;box(b,at,-.16,1.12,-.76,.09,.08,.07,0x2b55e0);b.surf=0;return rider(b,{tuck:.02});}
// Somebody on the pillion, holding on.
const pillion=(b,z,k=1)=>{b.surf=RIDER;const c=0x5b9a8b;extrude(b,at,[[z-.09,.9],[z-.13,.9+.52*k],[z+.09,.9+.54*k],[z+.16,.9]],.19*k,c,.2*k);for(const s of [-1,1]){box(b,at,s*.19,.78,z-.1,.12,.13,.4*k,0x4a5a78);box(b,at,s*.21,.55,z-.24,.11,.38*k,.12,0x4a5a78);b.quad(s>0?[at(.2,1.05,z-.32),at(.19*k+.02,.86+.5*k,z),at(.19*k+.02,.74+.5*k,z+.05),at(.2,.95,z-.3)]:[at(-.2,.95,z-.3),at(-.19*k-.02,.74+.5*k,z+.05),at(-.19*k-.02,.86+.5*k,z),at(-.2,1.05,z-.32)],c);}
  const y=.9+.54*k;lid(b,z,y-.02,0xf0c65a);box(b,at,0,y+.12,z-.14,.2,.1,.05,0x20262b);b.surf=0;};
const duo=()=>{const b=scooterBody(new Buffer());pillion(b,.5);return rider(b);};
// The whole family: a child standing in front, a grown-up behind.
const family=()=>{const b=scooterBody(new Buffer());pillion(b,.52,.98);b.surf=RIDER;extrude(b,at,[[-.46,.42],[-.46,1.02],[-.28,1.04],[-.26,.42]],.12,0xe0553a,.13);lid(b,-.38,1.03,0xe77fa6,.84);b.surf=0;return rider(b);};
const doggy=()=>{const b=scooterBody(new Buffer());b.surf=0;const c=0xc98a45;extrude(b,at,[[-.46,.4],[-.44,.78],[-.3,.8],[-.14,.42]],.09,c,.08);blob(b,at,0,.93,-.44,.1,.22,c,7);box(b,at,0,.9,-.57,.07,.07,.12,0xf3e3c8);box(b,at,0,.92,-.635,.03,.03,.02,DARK);for(const s of [-1,1])box(b,at,s*.09,.95,-.4,.03,.13,.07,0x8a5a30);b.surf=0;return rider(b);};
const bagman=()=>{// The other firm: a tall soft bag instead of a box.
  const b=scooterBody(new Buffer());box(b,at,0,1.16,.7,.46,.6,.4,0xe86a3a);box(b,at,0,1.48,.7,.4,.06,.34,0x24282b);box(b,at,0,1.24,.905,.3,.2,.01,0xf6f2e4);box(b,at,0,1.24,.912,.16,.05,.01,0xe86a3a);return rider(b);};
function cart(){
  // Slow little electric cart with four wheels, for whoever does not walk far any more.
  const b=new Buffer();b.surf=PAINT;extrude(b,at,[[-.62,.26],[-.6,.42],[-.5,.96],[-.42,.96],[-.38,.38],[.1,.34],[.2,.52],[.62,.54],[.64,.28]],.24,W,.2);b.surf=0;box(b,at,0,.66,.3,.46,.1,.44,0x2a2d31);box(b,at,0,.98,.52,.46,.6,.09,0x2a2d31);for(const s of [-1,1])box(b,at,s*.27,.86,.34,.06,.06,.36,0x3a3f44);
  for(const z of [-.46,.44])for(const s of [-1,1]){disc(b,s*.33,.14,z,.14,0x17191b,10);disc(b,s*.336,.14,z,.07,0xaab0b3,8);box(b,at,s*.28,.14,z,.1,.2,.2,0x17191b);}box(b,at,0,.98,-.5,.5,.05,.06,DARK);box(b,at,0,.72,-.68,.36,.24,.22,0x8d9499);small(b,-.66,.5,.68,.42,.14);return rider(b);
}

// ---- Bicycles. Whoever rides one turns the pedals: thighs and shins hang straight down from the
// hip here and are bent to the crank in the shader (agents.js).
function pedaller(b,{tuck=0,hair=0x241c1a,cap=null,trousers=0x34476b,shoe=0xe9e6df,bag=0,bar:[by,bz]=[1.04,-.4]}={}){
  const [hy,hz]=PEDAL.hip,{thigh,shin}=PEDAL,lean=y=>hz-(y-hy)*tuck;
  b.surf=JACKET;extrude(b,at,[[hz-.13,hy-.04],[lean(1.46)-.11,1.42],[lean(1.48)+.1,1.46],[hz+.15,hy-.04]],.17,0xf0f0f0,.2);
  for(const s of [-1,1]){const z=lean(1.36),p=[at(s*.25,by+.02,bz),at(s*.2,1.41,z-.02),at(s*.2,1.28,z+.06),at(s*.27,by-.06,bz+.03)],q=[at(s*.17,by+.02,bz),at(s*.13,1.43,z-.06),p[1],p[0]];b.quad(s>0?p:p.slice().reverse(),0xe6e6e6);b.quad(s>0?q:q.slice().reverse(),0xf0f0f0);}
  b.surf=THIGH;for(const s of [-1,1])box(b,at,s*.1,hy-thigh/2,hz,.13,thigh+.06,.15,trousers,{bottom:true});b.surf=SHIN;for(const s of [-1,1]){box(b,at,s*.1,hy-thigh-shin/2,hz,.1,shin,.11,trousers,{bottom:true});box(b,at,s*.1,hy-thigh-shin+.02,hz-.05,.09,.07,.23,shoe,{bottom:true});}
  b.surf=RIDER;const z=lean(1.62)-.03;dome(b,z,[[.05,1.46],[.092,1.5],[.106,1.58],[.1,1.67],[.05,1.73],[0,1.74]],0xe8b693,RIDER,1.1);box(b,at,0,1.5,z+.02,.09,.12,.09,0xdca983);if(cap===null){dome(b,z+.02,[[.118,1.645],[.116,1.69],[.07,1.75],[0,1.765]],hair,RIDER,1.12);dome(b,z+.045,[[.085,1.5],[.106,1.56],[.114,1.65]],hair,RIDER,.95);}
  if(cap==='helm'){dome(b,z+.02,[[.135,1.625],[.145,1.68],[.105,1.76],[0,1.79]],W,HELMET,1.3);}else if(cap){dome(b,z+.01,[[.122,1.64],[.118,1.7],[.07,1.765],[0,1.78]],cap,RIDER,1.12);box(b,at,0,1.67,z-.15,.17,.02,.12,cap,{bottom:true});}
  if(bag){box(b,at,0,1.2,lean(1.2)+.24,.28,.36,.16,bag);}
  b.surf=COAT;extrude(b,at,[[hz-.3,.84],[lean(1.46)-.15,1.45],[lean(1.5)+.14,1.5],[hz+.24,.76]],.24,W,.24);blob(b,at,0,1.6,z+.03,.17,.34,0xe6e6e6,8);b.surf=STRIPE;extrude(b,at,[[lean(1.2)-.19,1.14],[lean(1.2)-.185,1.19],[lean(1.2)+.2,1.19],[lean(1.2)+.21,1.14]],.25,0xe6ecee);b.surf=0;return b;
}
function bikeBody(b,{r=.33,front=-.55,back=.52,low=false,basket=0,rack=true,guard=true,bar:[by,bz]=[1.04,-.4],spoke=0x9aa0a3}={}){
  const [cy,cz]=PEDAL.crank;for(const z of [front,back]){for(const s of [-1,1]){const n=12,ring=(R,x,h)=>{for(let i=0;i<n;i++){const v=(k,q)=>{const a=k/n*Math.PI*2;return at(s*x,r+Math.sin(a)*q,z+Math.cos(a)*q);},p=[v(i,R),v(i+1,R),v(i+1,R-.05),v(i,R-.05)];b.quad(s>0?p.reverse():p,h);}};ring(r,.022,0x17191b);}for(let i=0;i<3;i++){const a=i/3*Math.PI;tube(b,at(0,r+Math.sin(a)*(r-.04),z+Math.cos(a)*(r-.04)),at(0,r-Math.sin(a)*(r-.04),z-Math.cos(a)*(r-.04)),.005,spoke);}}
  const head=[.86,front+.18],seat=[.84,.2];b.surf=PAINT;tube(b,at(0,head[0],head[1]),at(0,cy,cz),.026,W);if(low)tube(b,at(0,head[0]-.14,head[1]-.01),at(0,cy+.16,cz+.04),.02,W);else tube(b,at(0,head[0],head[1]),at(0,seat[0]-.06,seat[1]-.02),.022,W);tube(b,at(0,seat[0],seat[1]),at(0,cy,cz),.022,W);
  for(const s of [-1,1]){tube(b,at(s*.03,cy,cz),at(s*.045,r,back),.014,W);tube(b,at(s*.02,seat[0]-.08,seat[1]),at(s*.045,r,back),.012,W);tube(b,at(s*.03,head[0]-.06,head[1]),at(s*.045,r,front),.016,W);}if(guard)for(const z of [front,back])for(let i=0;i<4;i++){const v=k=>{const a=(z<0?.12:.02)*Math.PI+k/4*.86*Math.PI;return [r+Math.sin(a)*(r+.035),z+Math.cos(a)*(r+.035)];},[y0,z0]=v(i),[y1,z1]=v(i+1);b.quad([at(-.035,y0,z0),at(.035,y0,z0),at(.035,y1,z1),at(-.035,y1,z1)],W);}b.surf=0;
  tube(b,at(0,head[0],head[1]),at(0,by,bz+.03),.018,CHROME);box(b,at,0,by,bz,.52,.03,.04,0x2a2d31,{bottom:true});for(const s of [-1,1])box(b,at,s*.24,by,bz+.03,.09,.04,.09,DARK);box(b,at,0,.88,.22,.15,.06,.26,DARK,{bottom:true});
  if(basket)box(b,at,0,.86,front+.02,.34,.24,.26,basket,{bottom:true});if(rack){box(b,at,0,.72,back+.02,.14,.03,.42,0x4a5054,{bottom:true});}
  // Crank arms and pedals go round.
  b.surf=CRANK;for(const s of [-1,1]){box(b,at,s*.055,cy-s*PEDAL.arm/2*-1*-1+0,cz,.02,PEDAL.arm,.03,CHROME,{bottom:true});box(b,at,s*.1,cy-PEDAL.arm*s,cz,.09,.025,.08,DARK,{bottom:true});}disc(b,.045,cy,cz,.09,0x8d9499,10);
  b.surf=PAINT;box(b,at,0,.78,front+.12,.02,.02,.02,W);lampSet(b,front,back);return b;
}
const lampSet=(b,f,e)=>{b.surf=HEAD;box(b,at,0,.8,f+.08,.07,.07,.06,0xfff3cf);b.surf=TAIL;box(b,at,0,.68,e+.24,.08,.05,.03,0xe0261c);for(const [s,part] of [[-1,BLINK_L],[1,BLINK_R]]){b.surf=part;box(b,at,s*.02,.63,e+.24,.02,.02,.02,0xf08a1c);}b.surf=0;};
// The shared one with its fat pale frame, a lady's bicycle with a basket, a racing one, one with a child behind.
const share=()=>{const b=bikeBody(new Buffer(),{low:true,basket:0x5c6668});box(b,at,0,.6,.5,.07,.3,.5,0x4f9fc4);return pedaller(b,{bag:0x3a3d42});};
const lady=()=>{const b=bikeBody(new Buffer(),{low:true,basket:0xb98a55});for(let i=0;i<4;i++)blob(b,at,-.09+i%2*.18,1.0,-.58+(i>>1)*.12,.07,.16,[0x5a9a4a,0xe0a03a,0xd9543f,0x7fae4a][i],5);return pedaller(b,{cap:0xe2cf9a,trousers:0x7d3b46});};
const race=()=>pedaller(bikeBody(new Buffer(),{guard:false,rack:false,bar:[.96,-.5]}),{tuck:.95,cap:'helm',trousers:0x1d1f23,shoe:0xd6f25a,bar:[.96,-.5]});
const mama=()=>{const b=bikeBody(new Buffer(),{low:true,basket:0x3a3d42,back:.56});box(b,at,0,.86,.66,.3,.16,.28,0x35567f);box(b,at,0,1.06,.8,.3,.4,.05,0x35567f);b.surf=RIDER;extrude(b,at,[[.58,.9],[.6,1.2],[.72,1.22],[.76,.9]],.11,0xf2c12b,.11);lid(b,.65,1.2,0xe0483a,.84);for(const s of [-1,1])box(b,at,s*.13,.76,.56,.08,.26,.1,0x4a5a78);b.surf=0;return pedaller(b,{trousers:0x34476b});};
const pupilbike=()=>pedaller(bikeBody(new Buffer(),{basket:0x9aa0a3}),{cap:0xf2c12b,trousers:0x2f3a50,bag:0x2f5fa8});
function trike(){
  // Three wheels and a platform for cardboard: the recycling round.
  const b=bikeBody(new Buffer(),{r:.3,front:-.72,back:.62,rack:false,bar:[1.04,-.56]});b.surf=0;for(const s of [-1,1]){disc(b,s*.44,.3,.86,.3,0x17191b,12);disc(b,s*.446,.3,.86,.22,0x9aa0a3,8);disc(b,-s*.38,.3,.86,.3,0x17191b,12);}b.surf=PAINT;box(b,at,0,.62,.86,.86,.06,.98,W,{bottom:true});b.surf=0;for(let i=0;i<4;i++)box(b,at,(i%2-.5)*.06,.72+i*.15,.86,.8-i*.05,.13,.88-i*.06,[0xb98a55,0xa97c4a,0xc9a06a,0xb08250][i]);blob(b,at,.1,1.36,.8,.28,.4,0x3f6f8f,7);
  return pedaller(b,{cap:0xd8b878,trousers:0x46505e,bar:[1.04,-.56]});
}
export const VEHICLES={melon,sedan:saloon,taxi,hatch,suv,mpv,ecar,supercar,racer,classic,police,wagon,ambulance,truck,boxtruck,garbage,scooter,retro,sport,tuned,moto,bigbike,escooter,courier,gasman,
  pickup,cabrio,kei,jeep,bridal,lesson,camper,fire,mixer,dump,tow,recycle,snack,snackOpen,tanker,float,decker,coach,school,post,patrol,duo,family,doggy,bagman,cart,share,lady,race,mama,pupilbike,trike,
  bus:()=>omnibus(4.9,1.18,3,0,[-3.05,2.6],.48),minibus:()=>omnibus(3.5,1.04,2.72,0,[-2.2,1.9],.4)};
