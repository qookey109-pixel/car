// The looks of everything that drives round town (models.js), as low shapes for instancing:
// bodies are drawn through a few cross-sections, windows and lamps laid on top. The paint is
// white here and tinted per vehicle. All designs are our own.
import {Buffer,PART,box,blob,extrude,wheelFace} from '../sanchong/meshKit.js';
const {PAINT,HEAD,TAIL,TAXI,COAT,CAPE,STRIPE,RIDER,JACKET,BLINK_L,BLINK_R,LAMP_A,LAMP_B}=PART;
const at=(x,y,z)=>[x,y,z],W=0xffffff,GLASS=0x1f2b34,DARK=0x1d2024,RUBBER=0x16181a,CHROME=0xc3c8cb,PLATE=0xf2f2ee,mix=(a,b,k)=>a+(b-a)*k;

// ---- Triangles whose normals are smoothed over gentle bends and kept sharp at edges.
class Skin{
  constructor(buffer){this.b=buffer;this.list=[];}
  tri(p,q,r,hex){
    const ux=q[0]-p[0],uy=q[1]-p[1],uz=q[2]-p[2],vx=r[0]-p[0],vy=r[1]-p[1],vz=r[2]-p[2],n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx],l=Math.hypot(...n);
    if(l>1e-7)this.list.push({p:[p,q,r],n,u:n.map(v=>v/l),hex,surf:this.b.surf});
  }
  quad(p,q,r,s,hex){this.tri(p,q,r,hex);this.tri(p,r,s,hex);}
  // rings: for each z the outline of the right half from the sill up to the middle of the top.
  loft(rings,hex){
    for(const s of [1,-1])for(let i=1;i<rings.length;i++){
      const [za,A]=rings[i-1],[zb,B]=rings[i];
      for(let k=1;k<A.length;k++){const q=[at(A[k-1][0]*s,A[k-1][1],za),at(A[k][0]*s,A[k][1],za),at(B[k][0]*s,B[k][1],zb),at(B[k-1][0]*s,B[k-1][1],zb)];s>0?this.quad(q[0],q[1],q[2],q[3],hex):this.quad(q[3],q[2],q[1],q[0],hex);}
    }
    // Front and back closed.
    for(const [e,[z,R]] of [[-1,rings[0]],[1,rings.at(-1)]]){const c=at(0,(R[0][1]+R.at(-1)[1])/2,z),line=[...R.map(([x,y])=>at(x,y,z)),...[...R].reverse().map(([x,y])=>at(-x,y,z))];
      for(let i=0;i<line.length;i++){const a=line[i],b=line[(i+1)%line.length];e>0?this.tri(c,a,b,hex):this.tri(c,b,a,hex);}}
  }
  done(){
    const near=new Map(),key=p=>p.map(v=>Math.round(v*500)).join();
    for(const t of this.list)for(const p of t.p){const k=key(p);near.has(k)?near.get(k).push(t):near.set(k,[t]);}
    for(const t of this.list)for(const p of t.p){
      let x=0,y=0,z=0;for(const o of near.get(key(p)))if(o.u[0]*t.u[0]+o.u[1]*t.u[1]+o.u[2]*t.u[2]>.74){x+=o.n[0];y+=o.n[1];z+=o.n[2];}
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
function car({secs,cab:[z0,z1,z2,z3],y0,y1=y0,roof,wide,narrow,posts,wheels:[wf,wr],r=.32,rim,paint=PAINT,top=paint,glass=GLASS}){
  const b=new Buffer(),s=new Skin(b);b.surf=paint;
  s.loft(secs.map(([z,w,lo,belt,deck])=>[z,[[w*.9,lo],[w*.99,lo+(belt-lo)*.22],[w,lo+(belt-lo)*.6],[w*.965,belt],[w*.84,mix(belt,deck,.8)],[0,deck]]]),W);
  // Glass house: painted shell, windows laid on it.
  const foot=z=>mix(y0,y1,(z-z0)/(z3-z0)),ring=(z,y,k)=>[z,[[wide,foot(z)-.05],[mix(wide,narrow+.04,k),mix(foot(z),roof-.07,k)],[mix(wide*.96,narrow-.05,k),mix(foot(z)+.004,roof-.005,k)],[0,mix(foot(z)+.01,roof+.02,k)]]];
  b.surf=top;s.loft([ring(z0,0,0),ring(z1,0,1),ring((z1+z2)/2,0,1.02),ring(z2,0,1),ring(z3,0,0)],W);s.done();b.surf=0;
  const side=(z,y,o=.012)=>{const h=(y-foot(z))/(roof-.07-foot(z));return mix(wide,narrow+.04,Math.max(0,h))+o;};
  const slope=(za,zb,k)=>mix(za,zb,k);
  // Windscreen and rear window.
  const pane=(za,zb,back)=>{const p=k=>{const z=slope(za,zb,k),y=mix(foot(za),roof-.02,k);return [mix(wide*.93,narrow-.07,k),y+.014,z+(back?.014:-.014)];},[x1,q1,zz1]=p(.08),[x2,q2,zz2]=p(.9);
    // Two halves, following the crown of the roof.
    const m1=at(0,q1+.014,zz1),m2=at(0,q2+.024,zz2);for(const e of [1,-1]){const v=[at(e*x1,q1,zz1),m1,m2,at(e*x2,q2,zz2)];b.quad((e>0)===back?[v[1],v[0],v[3],v[2]]:v,glass);}};
  pane(z0,z1,false);pane(z3,z2,true);
  // Side windows between the posts; the first and last follow the slope of the glass.
  const lowY=z=>foot(z)+.05,hi=roof-.12,edge=(k)=>{const h=(hi-foot(z0))/(roof-foot(z0));return k?mix(z3,z2,h)-.1:mix(z0,z1,h)+.1;};
  posts.forEach(([a,c],i)=>{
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
  b.doors([-.6,.24]);b.surf=HEAD;for(const s of [-1,1])blob(b,at,s*.52,.68,-1.76,.15,.24,0xfff3cf,7);b.surf=0;return finish(b,{f:-1.88,e:1.86,x:.0,w:.02,h:.02,xb:.6,yb:.86,wb:.2,hb:.24,grille:[.5,.1,.5],bx:.74});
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
  b.surf=HEAD;for(const s of [-1,1])blob(b,at,s*.48,.64,-1.98,.13,.24,0xfff3cf,8);b.surf=0;return finish(b,{f:-2.03,e:2.03,x:0,w:.02,h:.02,yb:.66,xb:.56,wb:.13,hb:.22,py:.56,grille:[.5,.18,.62],bx:.66});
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
function omnibus(L,W2,H,skirt,axles,r){
  const b=new Buffer(),s=new Skin(b),W1=W2;
  const side=[[W1,.42],[W1,H-.34],[W1-.1,H-.06],[W1-.34,H],[0,H+.03]];s.loft([[-L+.0,side.map(([x,y],i)=>[x*(i<3?.95:.94),y])],[-L+.16,side],[L-.1,side],[L,side.map(([x,y])=>[x*.96,y])]],0xeceee9);s.done();
  b.surf=PAINT;box(b,at,0,.74,.03,W1*2+.03,.6,L*2-.22,W,{top:false,back:false});for(const q of [-1,1])box(b,at,q*(W1+.004),H-.4,.03,.03,.22,L*2-.26,W);b.surf=0;
  for(const q of [-1,1]){box(b,at,q*(W1+.006),1.86,.1,.03,.98,L*2-1.5,GLASS);for(let z=-L+1.9;z<L-.8;z+=1.42)box(b,at,q*(W1+.02),1.86,z,.03,.98,.09,0xdfe2dd);}
  // Doors are on the kerb side, which is the right.
  for(const z of L>4?[-L+1,.4]:[-L+1.05]){box(b,at,W1+.03,1.42,z,.03,1.9,1.05,0x33434d);box(b,at,W1+.046,1.42,z,.02,1.9,.05,0xdfe2dd);}
  b.quad([at(W1-.16,1.12,-L-.03),at(-W1+.16,1.12,-L-.03),at(-W1+.16,H-.62,-L-.03),at(W1-.16,H-.62,-L-.03)],GLASS);box(b,at,0,2,L+.01,W1*2-.6,.7,.05,GLASS);box(b,at,0,.36,0,W1*2-.2,.2,L*2-.5,RUBBER);
  for(const q of [-1,1]){box(b,at,q*(W1+.14),2.05,-L-.14,.1,.46,.18,DARK);box(b,at,q*(W1+.06),2.32,-L-.08,.22,.04,.05,DARK);}
  box(b,at,0,H+.12,L*.25,1.4,.2,L*.42,0xc3c8c6);b.surf=HEAD;box(b,at,0,H-.4,-L-.01,1.4,.26,.05,0xffb347);b.surf=0;
  lamp(b,HEAD,W1-.3,.72,-L-.02,.34,.2,0xfff3cf);lamp(b,TAIL,W1-.22,.95,L+.02,.18,.42,0xe0261c);blinkers(b,W1-.08,.72,-L-.01,L+.02,1.28);plates(b,.52,-L-.04,L+.04,.62);
  for(const z of axles)wheel(b,W1+.01,z,r,0x9aa0a3);return b;
}

// A round helmet: a dome with a rim.
const helmet=(b,z)=>{const s=new Skin(b),R=[[.13,1.45],[.165,1.53],[.172,1.62],[.145,1.71],[.08,1.765],[0,1.78]],v=([r,y],i)=>at(Math.sin(i/8*Math.PI*2)*r,y,z+Math.cos(i/8*Math.PI*2)*r*1.08);for(let k=1;k<R.length;k++)for(let i=0;i<8;i++)s.quad(v(R[k-1],i),v(R[k-1],i+1),v(R[k],i+1),v(R[k],i),0xe9e6dc);s.done();};
// ---- Two wheels. Everything sits where the scooter's rider sits, so one rider fits all.
function rider(b,{tuck=0}={}){
  const z=y=>tuck*(y-.86)*-1;
  // Jacket in the paint's colour, plain trousers, round helmet.
  b.surf=JACKET;extrude(b,at,[[-.06,.86],[-.12+z(1.42),1.42],[.12+z(1.44),1.44],[.24,.86]],.2,0xdcdcdc,.22);
  for(const s of [-1,1]){const t=z(1.35);b.quad(s>0?[at(.3,1.02,-.56),at(.2,1.4,.04+t),at(.2,1.26,.06+t),at(.3,.94,-.52)]:[at(-.3,.94,-.52),at(-.2,1.26,.06+t),at(-.2,1.4,.04+t),at(-.3,1.02,-.56)],0xdcdcdc);}
  b.surf=RIDER;for(const s of [-1,1]){box(b,at,s*.13,.8,-.1,.13,.14,.44,0x343a44);box(b,at,s*.13,.56,-.3,.12,.42,.13,0x343a44);}
  const h=z(1.6);helmet(b,-.02+h);box(b,at,0,1.61,-.175+h,.24,.12,.06,0x20262b);
  // Raincoat over all that: body, a skirt over the knees, a tail over the seat, sleeves and
  // the hood behind the helmet. Some wear the cape that reaches over the handlebar.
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
function escooter(){
  // Clean and slim, a ring of light in front, a coloured floor.
  const b=new Buffer();b.surf=PAINT;extrude(b,at,[[-.74,.34],[-.7,.9],[-.6,1.06],[-.5,1.04],[-.42,.38]],.19,W,.13);extrude(b,at,[[0,.38],[.04,.74],[.72,.78],[.84,.66],[.7,.38]],.18,W,.15);b.surf=0;
  extrude(b,at,[[.02,.76],[.05,.84],[.7,.86],[.76,.78]],.15,0x454b50,.13);box(b,at,0,.33,-.2,.34,.08,.6,0x59c9b4);const p=.0;b.surf=HEAD;disc2(b,0,.86,-.735,.11,0xfff3cf,10);b.surf=0;disc2(b,0,.86,-.74,.07,DARK,10);
  spin(b,-.68,.25,.055,0xe9ecea);spin(b,.6,.25,.06,0xe9ecea);bar(b,1.07,-.56);small(b,-.72,.7,.83,.64,.02);return rider(b);
}
function courier(){
  // A big insulated box for dinners, in a colour no delivery firm here uses.
  const b=scooterBody(new Buffer());box(b,at,0,1.12,.74,.52,.5,.48,0x2f7f93);box(b,at,0,1.39,.74,.54,.05,.5,0x205c6b);box(b,at,0,1.12,.985,.54,.05,.01,0xe6eef0);b.surf=STRIPE;b.surf=0;blob(b,at,0,1.13,.99,.11,.2,0xf6f2e4,8);return rider(b);
}
function gasman(){
  // Two gas bottles hung over the back.
  const b=scooterBody(new Buffer());for(const s of [-1,1]){const x=s*.29;for(let i=0;i<8;i++){const v=k=>{const a=k/8*Math.PI*2;return [x+Math.sin(a)*.15,.62+Math.cos(a)*.15];},[x0,y0]=v(i),[x1,y1]=v(i+1);b.quad([at(x0,y0,.98),at(x1,y1,.98),at(x1,y1,.42),at(x0,y0,.42)],0x9aa3a8);b.quad([at(x,.62,1.02),at(x1,y1,.98),at(x0,y0,.98),at(x,.62,1.02)],0xc94a35);b.quad([at(x,.62,.38),at(x0,y0,.42),at(x1,y1,.42),at(x,.62,.38)],0x8b9398);}box(b,at,x,.62,1.05,.07,.07,.08,DARK);}
  box(b,at,0,.8,.7,.7,.05,.5,0x3a3f44);return rider(b);
}
export const VEHICLES={sedan:saloon,taxi,hatch,suv,mpv,ecar,supercar,racer,classic,police,wagon,ambulance,truck,boxtruck,garbage,scooter,retro,sport,moto,bigbike,escooter,courier,gasman,
  bus:()=>omnibus(4.9,1.18,3,0,[-3.05,2.6],.48),minibus:()=>omnibus(3.5,1.04,2.72,0,[-2.2,1.9],.4)};
