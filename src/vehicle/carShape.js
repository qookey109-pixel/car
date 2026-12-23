// Shape of the player car: an original 1980s-style light hatch coupé, not a copy of
// any real model and without badges. Plain numbers only, so the game, the GLB exporter
// and the shape test share one source. Car space: -Z is the nose, +Y up, metres; the
// road is at y = -.64 and the wheels (r .37) sit at z = ±1.25.
const WHITE=0xf1efe8,NAVY=0x16233f,AMBER=0xff9a2e,BLACK=0x14161a,RUBBER=0x24272c,GREY=0x565c64,SILVER=0xc9ced4,GLASS_LOW=0x101820,GLASS_HIGH=0x46607a;
const RED=0xff2a2f,LAMP=0xfff0c8,PLATE=0xe9ece6;

const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l);};
const mix=(a,b,t)=>a+(b-a)*t;

// Collects flat-shaded triangles; colours are sRGB hex, one per corner.
class Part{
  constructor(name,material){this.name=name;this.material=material;this.tris=[];}
  tri(a,b,c,ca,cb=ca,cc=ca){
    if(Math.hypot(...cross(sub(b,a),sub(c,a)))>1e-7)this.tris.push([a,b,c,ca,cb,cc]);
    return this;
  }
  // Corners counter-clockwise seen from outside.
  quad(a,b,c,d,ca,cb=ca,cc=ca,cd=ca){return this.tri(a,b,c,ca,cb,cc).tri(a,c,d,ca,cc,cd);}
  // The same face on the other side of the car.
  both(points,...colors){
    const flip=points.map(([x,y,z])=>[-x,y,z]).reverse(),c=points.map((_,i)=>colors[i]??colors[0]);
    this.quad(...points,...c);this.quad(...flip,...c.reverse());return this;
  }
  // Box from its centre; `top` shrinks/moves the upper face for wedges.
  box([x,y,z],[w,h,d],color,{topW=w,topD=d,topZ=0,tilt=0}={}){
    const cs=Math.cos(tilt),sn=Math.sin(tilt);
    const at=(sx,sy,sz)=>{
      const px=sx*(sy>0?topW:w)/2,py=sy*h/2,pz=sz*(sy>0?topD:d)/2+(sy>0?topZ:0);
      return [x+px,y+py*cs-pz*sn,z+py*sn+pz*cs];
    };
    const p=(i)=>at(i&1?1:-1,i&2?1:-1,i&4?1:-1);
    this.quad(p(5),p(1),p(3),p(7),color).quad(p(0),p(4),p(6),p(2),color)
      .quad(p(6),p(7),p(3),p(2),color).quad(p(0),p(1),p(5),p(4),color)
      .quad(p(4),p(5),p(7),p(6),color).quad(p(1),p(0),p(2),p(3),color);
    return this;
  }
  pair([x,y,z],size,color,options){return this.box([x,y,z],size,color,options).box([-x,y,z],size,color,options);}
}

const WHEEL_Y=-.27,WHEEL_Z=1.25,ARCH=.43,SILL=-.43,SPLIT=.1,HALF=.93;
// Side view of the lower body, nose to tail: [z, top edge, half width].
const TOP=[[-1.99,.17,.84],[-1.8,.225,.89],[-1.25,.3,HALF],[-.7,.37,HALF],[0,.4,HALF],[.8,.42,HALF],[1.25,.43,HALF],[1.7,.44,.91],[1.98,.45,.87]];
function topAt(z){
  let i=1;while(i<TOP.length-1&&TOP[i][0]<z)i++;
  const [z0,y0,w0]=TOP[i-1],[z1,y1,w1]=TOP[i],t=(z-z0)/(z1-z0);
  return [mix(y0,y1,t),mix(w0,w1,t)];
}
const archAt=z=>{
  const d=Math.min(Math.abs(z-WHEEL_Z),Math.abs(z+WHEEL_Z));
  return d<ARCH?Math.max(SILL,WHEEL_Y+Math.sqrt(ARCH*ARCH-d*d)):SILL;
};

function lowerBody(){
  const upper=new Part('BodyUpper','paint'),lower=new Part('BodyLower','paint'),deck=new Part('Hood','paint'),stripe=new Part('SideStripe','trim');
  const zs=new Set(TOP.map(p=>p[0]));
  for(const c of [-WHEEL_Z,WHEEL_Z])for(let i=0;i<=10;i++)zs.add(+(c-ARCH*Math.cos(Math.PI*i/10)).toFixed(4));
  const list=[...zs].sort((a,b)=>a-b);
  // Rows of the side: sill, widest line, shoulder. The two paint colours meet at SPLIT.
  const row=z=>{
    const [top,w]=topAt(z),bottom=archAt(z),split=Math.max(SPLIT,bottom);
    return {sill:[w-.035,bottom,z],split:[w,split,z],top:[w-.05,top,z],edge:[w-.13,top+.025,z],mid:[0,top+.05,z],bottom};
  };
  for(let i=1;i<list.length;i++){
    const a=row(list[i-1]),b=row(list[i]);
    lower.both([a.sill,a.split,b.split,b.sill],NAVY);
    upper.both([a.split,a.top,b.top,b.split],WHITE);
    deck.both([a.top,a.edge,b.edge,b.top],WHITE);deck.both([a.edge,a.mid,b.mid,b.edge],WHITE);
    // Thin amber line where the colours meet, except across the arches.
    if(a.bottom<SPLIT-.05&&b.bottom<SPLIT-.05)stripe.both([[a.split[0]+.006,SPLIT-.012,a.split[2]],[a.split[0]+.006,SPLIT+.012,a.split[2]],[b.split[0]+.006,SPLIT+.012,b.split[2]],[b.split[0]+.006,SPLIT-.012,b.split[2]]],AMBER);
  }
  // Closed nose and tail.
  const n=row(list[0]),t=row(list.at(-1)),flat=(p,y)=>[p[0],y,p[2]];
  for(const s of [1,-1]){
    const m=p=>[p[0]*s,p[1],p[2]],face=(part,p,c)=>s>0?part.quad(...p.map(m),c):part.quad(...p.map(m).reverse(),c);
    face(lower,[flat(n.sill,SILL),[0,SILL,n.mid[2]],[0,SPLIT,n.mid[2]],n.split],NAVY);
    face(upper,[n.split,[0,SPLIT,n.mid[2]],n.mid,n.top],WHITE);face(upper,[n.top,n.mid,n.edge,n.edge],WHITE);
    face(lower,[[0,SILL,t.mid[2]],flat(t.sill,SILL),t.split,[0,SPLIT,t.mid[2]]],NAVY);
    face(upper,[[0,SPLIT,t.mid[2]],t.split,t.top,t.mid],WHITE);face(upper,[t.mid,t.top,t.edge,t.edge],WHITE);
  }
  // Raised centre panel gives the bonnet its period crease.
  const hz=[-1.72,-.74],lift=z=>topAt(z)[0]+.066;
  deck.quad([-.4,lift(hz[0])-.012,hz[0]],[-.5,lift(hz[1]),hz[1]],[.5,lift(hz[1]),hz[1]],[.4,lift(hz[0])-.012,hz[0]],WHITE);
  deck.quad([.4,lift(hz[0])-.05,hz[0]],[-.4,lift(hz[0])-.05,hz[0]],[-.4,lift(hz[0])-.012,hz[0]],[.4,lift(hz[0])-.012,hz[0]],WHITE);
  deck.both([[.4,lift(hz[0])-.05,hz[0]],[.4,lift(hz[0])-.012,hz[0]],[.5,lift(hz[1]),hz[1]],[.54,lift(hz[1])-.05,hz[1]]],WHITE);
  return [upper,lower,deck,stripe];
}

// Upright glasshouse with a long sloping hatch. Corners: [half width, y, z].
const CAB={screenLow:[.8,.4,-.74],screenTop:[.645,.86,-.16],roofBack:[.65,.87,.74],hatchLow:[.76,.475,1.62]};
function glasshouse(){
  const shell=new Part('Cabin','paint'),glass=new Part('Glass','glass'),trim=new Part('CabinTrim','trim');
  const {screenLow:a,screenTop:b,roofBack:c,hatchLow:d}=CAB,m=p=>[-p[0],p[1],p[2]];
  shell.quad(m(a),m(b),b,a,WHITE).quad(m(c),m(d),d,c,WHITE);
  // Roof with a slight crown.
  const crown=p=>[0,p[1]+.022,p[2]];
  shell.both([b,c,crown(c),crown(b)].reverse(),WHITE);
  shell.tri(m(b),crown(b),b,WHITE).tri(c,crown(c),m(c),WHITE);
  const base=z=>[mix(a[0],d[0],(z-a[2])/(d[2]-a[2])),mix(a[1],d[1],(z-a[2])/(d[2]-a[2])),z];
  shell.both([a,b,c,d],WHITE);
  // A point on the side of the cabin: u along the car, v from belt (0) to roof (1).
  const side=(z,v,out)=>{
    const p=base(z),topZ=Math.min(c[2],Math.max(b[2],z)),t=(topZ-b[2])/(c[2]-b[2]),q=[mix(b[0],c[0],t),mix(b[1],c[1],t)];
    return [mix(p[0],q[0],v)+out,mix(p[1],q[1],v),z];
  };
  const pane=(z0,z1,z2,z3,out=.014)=>glass.both([side(z0,.1,out),side(z1,.86,out),side(z2,.86,out),side(z3,.1,out)],GLASS_LOW,GLASS_HIGH,GLASS_HIGH,GLASS_LOW);
  trim.both([side(-.62,.04,.007),side(-.12,.94,.007),side(.76,.94,.007),side(1.16,.04,.007)],BLACK);
  pane(-.52,-.09,.38,.38);pane(.45,.45,.72,1.04);
  // Windscreen and hatch glass sit just proud of the shell.
  const slope=(p,q,t,inset,n)=>[mix(p[0],q[0],t)-inset,mix(p[1],q[1],t)+n[0],mix(p[2],q[2],t)+n[1]];
  const sheet=(p,q,t0,t1,inset,n,part,...colors)=>{
    const l=slope(p,q,t0,inset,n),u=slope(p,q,t1,inset,n);
    part.quad(m(l),m(u),u,l,...colors);
  };
  sheet(a,b,.03,.95,.045,[.006,-.008],trim,BLACK);
  sheet(a,b,.1,.9,.085,[.012,-.016],glass,GLASS_LOW,GLASS_HIGH,GLASS_HIGH,GLASS_LOW);
  sheet(c,d,.06,.9,.05,[.012,.006],trim,BLACK);
  sheet(c,d,.12,.83,.095,[.024,.012],glass,GLASS_HIGH,GLASS_LOW,GLASS_LOW,GLASS_HIGH);
  // Louvre on the rear pillar, wipers and door mirrors on the wings.
  for(let i=0;i<3;i++){const v=.22+i*.11;trim.both([side(1.17-i*.03,v,.01),side(1.17-i*.03,v+.045,.01),side(1.33-i*.06,v+.045,.01),side(1.33-i*.06,v,.01)],BLACK);}
  trim.box([-.2,.455,-.71],[.5,.014,.02],BLACK,{tilt:-.3}).box([.32,.455,-.71],[.5,.014,.02],BLACK,{tilt:-.3});
  trim.box([.1,.605,1.38],[.42,.016,.02],BLACK,{tilt:.42});
  return [shell,glass,trim];
}

function details(){
  const pods=new Part('PopUps','paint'),lamps=new Part('Headlamps','lamp'),nose=new Part('NoseTrim','trim'),bumpers=new Part('Bumpers','trim');
  const flares=new Part('WheelArches','trim'),sides=new Part('SideTrim','trim'),tail=new Part('TailPanel','trim'),red=new Part('TailLamps','tail'),spoiler=new Part('Spoiler','trim'),floor=new Part('Floor','trim');
  // Raised pop-up lamps with a sloping lid.
  pods.pair([.57,.335,-1.62],[.38,.19,.26],WHITE,{topD:.17,topZ:.03});
  nose.pair([.57,.335,-1.752],[.34,.15,.012],BLACK);
  lamps.pair([.57,.335,-1.762],[.28,.11,.014],LAMP);
  nose.pair([.57,.236,-1.63],[.44,.02,.36],BLACK);
  // Slim grille, amber indicators, deep rubber bumpers, chin.
  nose.box([0,.045,-1.995],[1.16,.1,.03],BLACK);
  for(let i=0;i<2;i++)nose.box([0,.022+i*.045,-2.013],[1.1,.01,.012],GREY);
  nose.pair([.72,.045,-1.99],[.22,.09,.05],AMBER);
  bumpers.box([0,-.115,-2],[1.8,.19,.2],RUBBER,{topD:.15,topZ:.02}).box([0,-.1,-2.105],[1.62,.035,.014],GREY);
  bumpers.box([0,-.3,-1.95],[1.66,.18,.12],BLACK).box([0,-.4,-2],[1.7,.03,.2],BLACK);
  lamps.pair([.56,-.29,-2.013],[.22,.09,.014],0xffd27a);
  bumpers.box([0,-.115,2],[1.82,.2,.2],RUBBER,{topD:.15,topZ:-.02}).box([0,-.1,2.105],[1.64,.035,.014],GREY);
  bumpers.box([0,-.32,1.95],[1.62,.18,.1],BLACK);
  bumpers.box([-.52,-.39,1.95],[.09,.07,.18],GREY);
  // Square arch lips over the tyres.
  for(const c of [-WHEEL_Z,WHEEL_Z]){
    const steps=8,from=-.12*Math.PI,ring=(r,x,i)=>{const t=mix(from,Math.PI-from,i/steps);return [x,WHEEL_Y+Math.sin(t)*r,c-Math.cos(t)*r];};
    for(let i=0;i<steps;i++){
      const inner=ARCH-.025,outer=ARCH+.028,p=[ring(inner,1,i),ring(outer,.985,i),ring(outer,.985,i+1),ring(inner,1,i+1)];
      flares.both(p,BLACK);
      flares.both([ring(outer,.985,i),ring(outer+.01,.88,i),ring(outer+.01,.88,i+1),ring(outer,.985,i+1)],BLACK);
      flares.both([ring(inner,.8,i),ring(inner,1,i),ring(inner,1,i+1),ring(inner,.8,i+1)],BLACK);
    }
  }
  // Rubbing strip, door gaps, handles, sill, wing mirrors.
  sides.pair([HALF-.004,-.06,0],[.03,.05,1.56],RUBBER);
  sides.pair([HALF-.024,-.44,0],[.05,.07,1.58],BLACK);
  for(const z of [-.62,.5])sides.pair([HALF-.018,.12,z],[.02,.5,.012],BLACK);
  sides.pair([HALF-.022,.3,.36],[.02,.035,.15],BLACK);
  sides.pair([.74,.4,-.98],[.03,.12,.04],BLACK).pair([.76,.485,-.99],[.16,.08,.08],BLACK,{topD:.05});
  // Tail: one dark band with a stacked lamp cluster on each side and a plate below.
  tail.box([0,.265,1.99],[1.64,.23,.03],BLACK);
  red.pair([.6,.27,2.008],[.34,.16,.02],RED);
  tail.pair([.375,.27,2.006],[.09,.16,.02],AMBER).pair([.29,.27,2.006],[.06,.16,.02],SILVER);
  for(const y of [.24,.3])tail.pair([.6,y,2.02],[.34,.008,.008],BLACK);
  tail.box([0,.265,2.006],[.4,.14,.012],RUBBER).box([0,.045,1.99],[.36,.15,.03],PLATE);
  // Duck-tail lip on the hatch.
  spoiler.box([0,.51,1.82],[1.62,.07,.3],BLACK,{topD:.09,topZ:.12});
  // Dark floor and wheel wells: the shell is hollow.
  floor.box([0,-.17,0],[1.36,.44,3.86],BLACK).box([0,-.36,0],[1.74,.08,1.5],BLACK);
  return [pods,lamps,nose,bumpers,flares,sides,tail,red,spoiler,floor];
}

// Eight-segment steps keep the wheels round enough at chase-camera distance.
export function wheelShape(){
  const tyre=new Part('Tyre','tyre'),rim=new Part('Rim','rim'),hub=new Part('Hub','rim'),n=20;
  const at=(r,x,i,m=n)=>{const t=i/m*Math.PI*2;return [x,Math.cos(t)*r,Math.sin(t)*r];};
  const band=(part,r0,x0,r1,x1,c)=>{for(let i=0;i<n;i++)part.both([at(r0,x0,i),at(r1,x1,i),at(r1,x1,i+1),at(r0,x0,i+1)],c);};
  for(let i=0;i<n;i++)tyre.quad(at(.37,-.095,i),at(.37,-.095,i+1),at(.37,.095,i+1),at(.37,.095,i),0x101215);
  band(tyre,.35,.12,.37,.095,0x101215);band(tyre,.262,.122,.35,.12,0x1b1e22);
  // Polished stepped lip, then a deep dish with six flat spokes.
  band(rim,.245,.128,.264,.124,SILVER);band(rim,.225,.07,.245,.128,SILVER);band(rim,.03,.045,.225,.045,0x1d2024);
  for(let s=0;s<6;s++){
    const t=s/6*Math.PI*2,c=Math.cos(t),q=Math.sin(t),p=(r,w,x)=>[x,c*r-q*w,q*r+c*w];
    rim.both([p(.05,-.042,.1),p(.23,-.028,.085),p(.23,.028,.085),p(.05,.042,.1)],GREY);
    rim.both([p(.05,-.042,.045),p(.23,-.028,.045),p(.23,-.028,.085),p(.05,-.042,.1)],BLACK);
    rim.both([p(.05,.042,.1),p(.23,.028,.085),p(.23,.028,.045),p(.05,.042,.045)],BLACK);
  }
  for(let i=0;i<8;i++){
    hub.both([at(0,.118,i,8),at(.062,.112,i,8),at(.062,.112,i+1,8),at(0,.118,i,8)],SILVER);
    hub.both([at(.062,.112,i,8),at(.07,.09,i,8),at(.07,.09,i+1,8),at(.062,.112,i+1,8)],SILVER);
  }
  return [tyre,rim,hub];
}

export const bodyShape=()=>[...lowerBody(),...glasshouse(),...details()];

// Typed arrays for one part. Colours are linear, as glTF and three.js expect.
const linear=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
export function partArrays(part){
  const position=[],normal=[],color=[];
  for(const [a,b,c,...hex] of part.tris){
    const n=unit(cross(sub(b,a),sub(c,a)));
    [a,b,c].forEach((p,i)=>{position.push(...p);normal.push(...n);color.push(...[16,8,0].map(s=>linear((hex[i]>>s&255)/255)));});
  }
  return {position:new Float32Array(position),normal:new Float32Array(normal),color:new Float32Array(color)};
}
