// Dresses a person for close by: the same look that figures.js turns into tubes and boxes, here
// put together from a kit of modelled parts (public/people, made in Blender from MakeHuman's CC0
// figure): five bodies, fifteen faces, heads of hair, clothes. Colours are laid over pale
// pictures, so the kit serves everybody. Things in the hand, bags and hats still come from
// figures.js, rounder and moved to where the modelled body has its hands, waist and head.
// Plain numbers only, so it runs under node. y up, facing -z, like figures.js.
import {Figure,GEAR,HATS,JOINT as J,trunk} from './figures.js';

// The file: a list of contents, then every array as steps from one entry to the next (low bytes,
// then high bytes). Bodies and faces after the first hold only the difference from the first.
export const readKit=bytes=>{
  const n=new DataView(bytes).getUint32(0,true),info=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,n))),all=new Uint8Array(bytes,4+n);
  const take=([from,count,stride,wide,,],first)=>{const o=new Int32Array(count);for(let i=0;i<count;i++){const z=all[from+i]|(wide?all[from+count+i]<<8:0);o[i]=(z>>>1^-(z&1))+(i>=stride?o[i-stride]:0);}if(first)for(let i=0;i<count;i++)o[i]+=first[i];return o;};
  const group=l=>{const o={};let first=null;for(const [k,r] of Object.entries(l)){o[k]=take(r,r[4]?first:null);first??=o[k];}return o;},parts={};
  for(const [name,p] of Object.entries(info.parts)){const o=parts[name]={n:p.n,body:p.body};for(const k of ['index','uv','bone','weight','weld','group','zone','tile','along','head','rest'])if(p[k])o[k]=take(p[k]);for(let i=0;i<p.n;i++)o.weld[i]=i-o.weld[i];o.at=group(p.at);if(p.face)o.face=group(p.face);if(p.morph)o.morph=Object.fromEntries(Object.entries(p.morph).map(([k,r])=>[k,take(r)]));}
  return {...info,parts};
};
const PI=Math.PI,TAU=PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);},lin=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;},rgb=hex=>[lin(hex>>16&255),lin(hex>>8&255),lin(hex&255)];
const curve=(x,X,Y)=>{if(x<=X[0])return Y[0];for(let i=1;i<X.length;i++)if(x<X[i])return Y[i-1]+(Y[i]-Y[i-1])*(x-X[i-1])/(X[i]-X[i-1]);return Y.at(-1);};
export const greyHair=hex=>{const r=hex>>16&255,g=hex>>8&255,b=hex&255;return Math.min(r,g,b)>90&&Math.max(r,g,b)-Math.min(r,g,b)<20;};
// ---- Who wears their hair how. The look names a family, the person's own number picks within it.
const STYLES={
  man:{short:['part','spiky','curtain','slick','fringe','curly','flat'],crop:['crop','flat','spiky','part','slick','crop'],bob:['curtain','knot'],long:['knot','curtain'],pony:['knot'],bun:['knot'],perm:['curly'],bald:['ring']},
  elder:{short:['part','slick','crop'],crop:['crop','slick','part','flat'],bald:['ring'],perm:['curly']},
  woman:{bob:['bob','lob','pixie'],long:['long','straight','half','long','straight'],pony:['pony','braid','topbun','pony','pony','twin'],bun:['bun','topbun','bun'],perm:['perm'],short:['pixie','lob'],crop:['pixie'],bald:['pixie']},
  granny:{bob:['perm','pixie','bob'],perm:['perm'],bun:['bun'],long:['bun'],pony:['bun'],crop:['pixie'],short:['pixie']},
  boy:{crop:['bowl','crop','fringe','flat','spiky'],short:['fringe','bowl']},
  girl:{pony:['twin','pigtail','pony','braid'],bob:['bob','half'],long:['half','straight']}
};
const MAN=new Set(['crop','flat','spiky','slick','part','curtain','fringe','bowl','curly','ring','knot']);
// The hairline: how high above the eyes, by the angle from the front.
const LINE={man:[[0,.55,.85,1.05,1.2,1.42,1.5,1.62,1.9,2.3,3.2],[.066,.062,.047,.024,-.026,-.03,-.004,.012,-.012,-.055,-.062]],woman:[[0,.5,.9,1.1,1.25,1.42,1.5,1.8,2.2,3.2],[.07,.066,.049,.026,0,-.004,.013,0,-.055,-.065]]};
const COVER=new Set(['cap','hard','helmet','lid','chef','sun','beanie','round','board','beret','cone','scarf']),WHOLE=new Set(['bear','prince']);
const DONE=new Set(['quid','vest','flowers','stripes','check','pinstripes','collar','ink','jacket','sidestripe','yoke']);

// The same tubes and boxes, rounder.
class Round extends Figure{
  constructor(){super(0);this.rich=true;}
  tube(joint,rings,hex,o={}){
    const n=Math.min(20,Math.round((o.n??8)*1.7));if(rings.length>2){const out=[];for(let i=0;i<rings.length-1;i++){const [a,b,c,d]=[rings[Math.max(0,i-1)],rings[i],rings[i+1],rings[Math.min(rings.length-1,i+2)]];out.push(b);if(rings.length<7&&c[0]-b[0]>.03)out.push([(b[0]+c[0])/2,...[1,2,3,4].map(k=>{const [p,q,r,s]=[a[k]??0,b[k]??0,c[k]??0,d[k]??0],m=(-p+9*q+9*r-s)/16;return k<3?clamp(m,Math.min(q,r),Math.max(q,r)*1.08):m;})]);}out.push(rings.at(-1));rings=out;}
    return super.tube(joint,rings,hex,{...o,n});
  }
  ball(joint,p,r,hex,o={}){const big=Math.max(...r);return super.ball(joint,p,r,hex,{...o,n:big<.03?6:Math.round((o.n??8)*1.5),m:big<.03?4:Math.round((o.m??5)*1.4)});}
  rod(joint,a,b,r0,r1,hex,o={}){
    // What lies on the body bends with it.
    const l=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);if(joint===J.upper&&Math.max(r0,r1)<.04&&l>.07&&Math.hypot(a[0],a[2])<.24&&Math.hypot(b[0],b[2])<.24){const m=Math.ceil(l/.045);for(let i=0;i<m;i++){const at=t=>a.map((v,k)=>v+(b[k]-v)*t);super.rod(joint,at(i/m),at((i+1)/m),r0+(r1-r0)*i/m,r0+(r1-r0)*(i+1)/m,hex,{...o,n:5});}return this;}
    return super.rod(joint,a,b,r0,r1,hex,{...o,n:Math.max(r0,r1)<.014?5:Math.round((o.n??6)*1.6)});
  }
  box(joint,[x,y,z],[w,h,d],hex,{turn=[0,0,0],tint=0}={}){
    const s=[w/2,h/2,d/2],small=Math.min(w,h,d),e=Math.min(.02,small*.28);if(small<.012)return super.box(joint,[x,y,z],[w,h,d],hex,{turn,tint});
    const [a,b,c]=turn,R=([p,q,r])=>{[q,r]=[q*Math.cos(a)-r*Math.sin(a),q*Math.sin(a)+r*Math.cos(a)];[p,r]=[p*Math.cos(b)+r*Math.sin(b),r*Math.cos(b)-p*Math.sin(b)];return [p*Math.cos(c)-q*Math.sin(c),p*Math.sin(c)+q*Math.cos(c),r];};
    // Three corners at each corner of the box, one on each of its faces.
    const at=[];for(let i=0;i<8;i++){const g=[i&1?1:-1,i&2?1:-1,i&4?1:-1];at.push([0,1,2].map(k=>{const p=g.map((v,j)=>v*(s[j]-(j===k?0:e))),n=g.map((v,j)=>v*(j===k?1:.28)),q=R(p);return this.corner(joint,[x+q[0],y+q[1],z+q[2]],R(n),hex,tint);}));}
    const quad=(p,q,r,t)=>{this.face(p,q,r);this.face(p,r,t);};
    for(let k=0;k<3;k++){const u=1<<(k+1)%3,v=1<<(k+2)%3;for(const o of [0,1<<k])quad(at[o][k],at[o|u][k],at[o|u|v][k],at[o|v][k]);}
    for(let k=0;k<3;k++){const u=(k+1)%3,v=(k+2)%3;for(const m of [0,1<<u])for(const n of [0,1<<v]){const i=m|n,j=i|1<<k;quad(at[i][u],at[j][u],at[j][v],at[i][v]);}}
    for(let i=0;i<8;i++)this.face(...at[i]);return this;
  }
}
const shade=(hex,k)=>[16,8,0].reduce((o,s)=>o|Math.max(0,Math.min(255,Math.round((hex>>s&255)*k)))<<s,0);
// Hats of this kit's own; the rest are figures.js's.
const BRIMS={
  // A rider's helmet (fineSit.js): open at the face, or with a chin guard and the visor down.
  lid(f,hex,{open=true}={}){
    f.tube(J.head,[[1.645,.128,.148,0,.006],[1.71,.132,.15,0,.008],[1.768,.11,.126,0,.01],[1.804,.064,.074,0,.01],[1.816,0,0,0,.01]],hex,{n:13});
    f.tube(J.head,[[1.505,.098,.11,0,.024],[1.57,.128,.14,0,.014],[1.645,.128,.148,0,.006]],hex,{n:13,from:.17,to:.83});
    f.tube(J.head,[[1.636,.132,.152,0,.006],[1.652,.132,.152,0,.006]],0x1d2126,{n:13});
    if(open)return;
    f.tube(J.head,[[1.49,.086,.128,0,-.006],[1.522,.116,.15,0,-.002],[1.562,.128,.155,0,.004]],hex,{n:12,from:-.24,to:.24});
    f.tube(J.head,[[1.56,.127,.153,0,.004],[1.6,.13,.155,0,.005],[1.64,.129,.15,0,.006]],0x243440,{n:12,from:-.22,to:.22});
  },
  cap(f,hex,{brim=hex,flip=false,badge}={}){
    const s=flip?-1:1;f.tube(J.head,[[1.638,.118,.138,0,.004],[1.69,.117,.137,0,.004],[1.74,.1,.118,0,.004],[1.775,.06,.07,0,.004],[1.785,0,0,0,.004]],hex,{n:12});
    // The peak: bent over, longest in the middle.
    const rows=[0,.5,1].map(u=>Array.from({length:9},(_,i)=>{const t=(i/8-.5)*2,a=t*1.15,x=Math.sin(a)*(.112+.0*u),z=-Math.cos(a)*.134-u*.088*Math.cos(t*1.35);return f.corner(J.head,[x*(1+.06*u),1.652-.03*t*t*(.5+u*.6)-u*.014,(z+.004)*s],[x*.8,1,-.1*s],u<.02?shade(brim,.85):brim);}));
    const low=rows.map(r=>r.map(i=>f.corner(J.head,[f.position[i*3],f.position[i*3+1]-.006,f.position[i*3+2]],[0,-1,0],shade(brim,.6))));
    for(const g of [rows,low])for(let i=0;i<2;i++)for(let k=0;k<8;k++){f.face(g[i][k],g[i][k+1],g[i+1][k+1]);f.face(g[i][k],g[i+1][k+1],g[i+1][k]);}
    f.ball(J.head,[0,1.787,.004],[.011,.006,.011],shade(hex,.85),{n:6,m:3});if(badge)f.box(J.head,[0,1.7,-.134*s],[.05,.04,.014],badge);
  }
};

// Cloth hanging round the body, with folds, from y1 down to y0; from..to in turns, 0 is the front.
function hang(f,joint,y0,y1,hex,{grow=.02,flare=0,from=0,to=1,folds=0,n=34,lie=1}={}){
  const rows=f.trunk,m=Math.max(2,Math.ceil((y1-y0)/.09)),k=Math.max(3,Math.round(n*(to-from))),grid=[];
  for(let i=0;i<=m;i++){const y=y1+(y0-y1)*i/m,yy=clamp(y,rows[0][0],1.455);let q=1;while(q<rows.length-1&&rows[q][0]<yy)q++;const a=rows[q-1],b=rows[q],t=(yy-a[0])/(b[0]-a[0]),[rx,rz,cx,cz]=[1,2,3,4].map(c=>(a[c]??0)+((b[c]??0)-(a[c]??0))*t),out=Math.max(0,.95-y);
    grid.push(Array.from({length:k+1},(_,j)=>{const v=(from+(to-from)*j/k)*TAU,g=grow+out*flare+folds*Math.min(1,(y1-y)/.3)*Math.cos(v*9)*(.6+.4*Math.sin(v*4+1)),s=Math.sin(v),c=Math.cos(v);return f.corner(joint,[cx+(rx+g)*s,y,cz-(rz+g)*c],[s-folds*40*Math.sin(v*9)*c*-.4,flare*.5,-c-folds*40*Math.sin(v*9)*s*.4],hex);}));}
  for(let i=0;i<m;i++)for(let j=0;j<k;j++){f.face(grid[i][j],grid[i+1][j],grid[i+1][j+1]);f.face(grid[i][j],grid[i+1][j+1],grid[i][j+1]);}
}
// A point on the chest, just clear of the clothes.
const onChest=(f,[x,y],out=.006,s=-1)=>{const rows=f.trunk;let q=1;while(q<rows.length-1&&rows[q][0]<y)q++;const a=rows[q-1],b=rows[q],t=clamp((y-a[0])/(b[0]-a[0])),[rx,rz,,cz]=[1,2,3,4].map(c=>(a[c]??0)+((b[c]??0)-(a[c]??0))*t);return [x,y,cz+s*(rz*Math.sqrt(Math.max(.05,1-(x/rx)**2))+out)];};
// A strip of cloth lying on the chest: rows of [x, y, width], from the top down.
function strip(f,rows,hex,out=.008,s=-1){
  const grid=rows.map(([x,y,w],i)=>[-1,0,1].map(k=>{const q=onChest(f,[x+k*w/2,y],(out.call?out(y):out)+(k?0:.004),s);return f.corner(J.upper,q,[k*.35,0,s],Array.isArray(hex)?hex[i]:hex);}));
  for(let i=1;i<grid.length;i++)for(let k=0;k<2;k++){const [a,b,c,d]=[grid[i-1][k],grid[i-1][k+1],grid[i][k+1],grid[i][k]];if(s<0){f.face(a,b,c);f.face(a,c,d);}else{f.face(a,c,b);f.face(a,d,c);}}
}
// Worn things of this kit's own; the rest are figures.js's.
const WORN={
  apron(f,a,b){hang(f,J.body,.55,1.05,a,{grow:.026,flare:.06,folds:.004,from:-.27,to:.27});hang(f,J.upper,1.03,1.31,a,{grow:.022,from:-.13,to:.13});hang(f,J.upper,1.0,1.035,b??a,{grow:.03});for(const s of [-1,1]){hang(f,J.upper,1.29,1.455,b??a,{grow:.017,from:.085*s-.017,to:.085*s+.017,n:60});hang(f,J.upper,1.05,1.455,b??a,{grow:.007,from:.5-.085*s-.017,to:.5-.085*s+.017,n:60});}},
  chain(f,a,big=1){const p=[];for(let i=0;i<=18;i++){const t=(i/18-.5)*2,x=Math.sin(t*1.5)*.074,y=1.262+.185*(1-Math.cos(t*1.45))/(1-Math.cos(1.45));p.push([x,y]);}const at=q=>onChest(f,q);for(let i=1;i<p.length;i++)Figure.prototype.rod.call(f,J.upper,at(p[i-1]),at(p[i]),.0062*big+.001,.0062*big+.001,i%2?a:shade(a,.78),{n:5});const q=at([0,1.243]);if(big>1)f.box(J.upper,[0,q[1],q[2]-.004],[.03*big,.035*big,.014],a);},
  scope(f){const n=f.position.length;WORN.chain(f,0x2a3a44,.6);for(let i=n+1;i<f.position.length;i+=3)f.position[i]=f.position[i]>1.4?f.position[i]:1.4-(1.4-f.position[i])*1.1;f.ball(J.upper,[0,1.24,-.15],[.017,.017,.009],0xb9c2c7,{n:7,m:3});},
  whistle(f,a){WORN.chain(f,0x20242a,.45);f.ball(J.upper,[0,1.25,-.15],[.014,.018,.018],a,{n:6,m:3});},
  tie(f,a){strip(f,[[0,1.435,.034],[0,1.415,.036],[0,1.4,.024],[0,1.36,.032],[0,1.3,.038],[0,1.24,.043],[0,1.18,.046],[0,1.145,.04],[0,1.12,.006]],[shade(a,.85),shade(a,.85),shade(a,.8),a,a,a,a,a,a],.01);},
  letter(f,a){for(const [x,y,w,h] of [[.1,1.29,.014,.075],[.078,1.32,.05,.015],[.078,1.26,.05,.015],[.058,1.305,.013,.03],[.058,1.275,.013,.03]])strip(f,[[x,y+h/2,w],[x,y-h/2,w]],a,.008);},
  pack(f,a,b){f.box(J.upper,[0,1.2,.2],[.29,.37,.16],a);f.box(J.upper,[0,1.12,.295],[.22,.17,.05],b??shade(a,.8));for(const s of [-1,1])strip(f,[[s*.082,1.425,.03],[s*.09,1.38,.034],[s*.1,1.32,.034],[s*.112,1.26,.034],[s*.12,1.2,.03],[s*.13,1.14,.026]],shade(a,1.15),.009);},
  lanyard(f,a){for(const s of [-1,1])for(let i=0;i<7;i++){const at=k=>onChest(f,[s*.07*(1-k/7),1.445-.245*k/7],.009);Figure.prototype.rod.call(f,J.upper,at(i),at(i+1),.006,.006,a,{n:5});}const q=onChest(f,[0,1.15],.012);f.box(J.upper,q,[.06,.085,.01],0xf7f7f2);f.box(J.upper,[0,1.165,q[2]-.007],[.03,.034,.004],0x6f8fb0);},
  towel(f){f.towel=true;},
  sash(f,a){f.bands.push([a,.082]);},
  belt(f,a,b){hang(f,J.body,.925,.97,a,{grow:.004});f.box(J.body,[0,.948,-.134-(f.trunk[1][2]-.124)],[.05,.045,.012],b??0xc9a24a);},
  handbag(f,a,woman=1){const x=woman?-.235:-.25;f.box(J.upper,[x,1.0,.02],[.075,.17,.25],a);for(const z of [-.07,.11])f.rod(J.upper,[x,1.08,z],[woman?-.135:-.15,1.425,.02],.008,.008,shade(a,.75),{n:3});},
  robe(f,a,b,y0=.2){hang(f,J.body,y0||.16,1.06,a,{grow:.022,flare:.13,folds:.011,n:40});for(const [j,s] of [[J.armL,-1],[J.armR,1]])f.tube(j,[[.9,.1,.105,.2*s,0],[1.02,.082,.086,.2*s,0],[1.15,.066,.07,.2*s,0],[1.33,.058,.06,.198*s,0]],a,{n:9});if(b)for(const s of [-1,1])hang(f,J.upper,1.0,1.44,b,{grow:.014,from:.06*s-.03,to:.06*s+.03,n:60});else f.tube(J.upper,[[1.0,.19,.14],[1.03,.19,.14]],shade(a,.7),{n:12});},
  coat(f,a){hang(f,J.body,.5,1.08,a,{grow:.022,flare:.07,folds:.005,from:.075,to:.925});},
  gown(f,a){hang(f,J.body,.03,1.06,a,{grow:.01,flare:.42,folds:.02,n:48});hang(f,J.body,.03,.98,shade(a,.96),{grow:.03,flare:.5,folds:.014,n:30,from:.16,to:.84});f.tube(J.head,[[.95,.24,.05,0,.26],[1.4,.16,.05,0,.16],[1.72,.09,.04,0,.1]],0xfafaf6,{n:7,from:.2,to:.8});f.ball(J.handR,[.18,.84,-.07],[.06,.07,.06],0x5f8a52,{n:7,m:4});for(let i=0;i<9;i++)f.ball(J.handR,[.18+Math.sin(i*2.4)*.05,.89+.012*(i%3),-.07+Math.cos(i*2.4)*.05],[.027,.024,.027],[0xe88fa8,0xf6f0e6,0xf2c65a][i%3],{n:6,m:4});},
  cape(f,a){hang(f,J.upper,.5,1.44,a,{grow:.02,flare:.22,folds:.012,from:.2,to:.8});}
};

// Puts one person together. who: {seed, kid, tall}.
export function dressFine(kit,look,who){
  const seed=who.seed>>>0,pick=(l,s=0)=>l[(Math.imul(seed^s*0x9e3779b1,0x2c1b3c6d)>>>16)%l.length],w=Boolean(look.woman),kid=Boolean(who.kid),grey=greyHair(look.hairHex??0),belly=look.belly??0,gear=look.gear??[],has=n=>gear.find(g=>g[0]===n);
  const body=kid?'k':w?grey||belly>=.015?'g':'w':belly>=.022||grey?'b':'m',face=pick({m:['m1','m2','m3','m4'],b:grey?['b1','b3']:['b2','b1'],w:['w1','w2','w3','w4'],g:['g1','g2'],k:['k1','k2']}[body],3),F=kit.faces[face],hat=look.hat?.[0],whole=WHOLE.has(hat);
  const P=[],N=[],U=[],C=[],D=[],E=[],B=[],G=[],I=[],S=kit.scale,bone=n=>kit.bones.indexOf(n),HEAD=bone('head'),CHEST=bone('chest'),tileUV=(t,u,v)=>{const a=kit.tiles[t];return [a[0]+u*a[2],a[1]+v*a[2]];},joints_=kit.bodies[body].joints;let joints=joints_;
  const rings=new Map();let count=0;
  // ---- Nobody has quite the same face: this person's own measures over the modelled one, and a mood.
  const own=k=>{let z=Math.imul(seed^Math.imul(k+11,0x9e3779b1),0x85ebca6b);z^=z>>>13;z=Math.imul(z,0xc2b2ae35);return ((z^z>>>16)>>>0)/2147483648-1;};
  function faceOf(q,morph){
    const o=Float32Array.from(q),mood=who.mood??pick(['soft','smile','soft','tired','smile','grump'],7),k=kid?.5:1,much=.6+.4*Math.abs(own(20)),add=(n,t)=>{const d=morph?.[n];if(d)for(let i=0;i<o.length;i++)o[i]+=d[i]*t;};
    for(const [i,n] of ['jaw','chin','nosew','nosel','hump','cheek','bones','lips','mouth','brow','slant'].entries()){let t=own(i)*.75*k;if(w&&(n==='jaw'||n==='hump'))t=Math.min(.1,t);if(n==='hump')t=Math.max(-.3,t);add(n,t);}
    add(mood,mood==='soft'?.9:much*(kid&&mood!=='smile'?.5:1));if(mood!=='soft')add('soft',mood==='smile'?.4:.15);return o;
  }
  // ---- Modelled parts. paint(i, x, y, z) gives the colour over the picture, [r, g, b, more].
  function part(name,tile,{pos,paint,move,keep,all=false,uv,outer=false}={}){
    const p=kit.parts[name],from=P.length/3,n=p.n,q=pos??p.at[body]??p.at[p.body],at=new Float32Array(n*3);
    for(let i=0;i<n;i++){let x=q[i*3]*S,y=q[i*3+1]*S,z=q[i*3+2]*S;if(move)[x,y,z]=move(x,y,z);at[i*3]=x;at[i*3+1]=y;at[i*3+2]=z;}
    const nn=new Float32Array(n*3),idx=p.index,use=[];
    for(let t=0;t<idx.length;t+=3){const a=idx[t],b=idx[t+1],c=idx[t+2];if(keep&&!(all?keep(a,at)&&keep(b,at)&&keep(c,at):keep(a,at)||keep(b,at)||keep(c,at)))continue;use.push(a,b,c);const [A,BB,CC]=[a*3,b*3,c*3],ux=at[BB]-at[A],uy=at[BB+1]-at[A+1],uz=at[BB+2]-at[A+2],vx=at[CC]-at[A],vy=at[CC+1]-at[A+1],vz=at[CC+2]-at[A+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(const i of [a,b,c]){const k=p.weld[i]*3;nn[k]+=nx;nn[k+1]+=ny;nn[k+2]+=nz;}}
    if(!use.length)return;const map=new Int32Array(n).fill(-1);let m=from;
    for(const i of use)if(map[i]<0){map[i]=m++;const k=p.weld[i]*3,l=Math.hypot(nn[k],nn[k+1],nn[k+2])||1,x=at[i*3],y=at[i*3+1],z=at[i*3+2];P.push(x,y,z);N.push(nn[k]/l,nn[k+1]/l,nn[k+2]/l);
      const t=typeof tile==='function'?tile(i):tile;U.push(...(uv?uv(i,x,y,z):tileUV(t,p.uv[i*2]/4095,p.uv[i*2+1]/4095)));const c=paint(i,x,y,z);C.push(c[0],c[1],c[2]);const d=c[3];if(d){D.push(d.b[0],d.b[1],d.b[2],d.type/8);E.push(...d.c,0);}else{D.push(0,0,0,0);E.push(0,0,0,0);}
      if(p.bone)for(let j=0;j<4;j++){B.push(p.bone[i*4+j]);G.push(p.weight[i*4+j]/31);}else{const t=name==='eyes'?1:ease(0,1,(y-joints.neck[1]+.05)/.1);B.push(HEAD,CHEST,0,0);G.push(t,1-t,0,0);}}
    for(const i of use)I.push(map[i]);
    if(outer)for(let t=0;t<use.length;t+=3){const q=[use[t],use[t+1],use[t+2]];if(p.group&&q.some(i=>p.group[i]&1))continue;for(const [a,b,c] of [[1,0,0],[0,1,0],[.34,.33,.33],[.5,.5,0],[0,.5,.5],[.5,0,.5]]){const v=[0,1,2].map(k=>at[q[0]*3+k]*a+at[q[1]*3+k]*b+at[q[2]*3+k]*c);ring(v);}}
    count++;
  }
  // How far out the clothes reach, by height and direction: what is worn over them goes by this.
  const AX=.0,SIDES=24,row=y=>Math.round(y/.025),mid=-(joints.spine[2]??0)*0;
  function ring([x,y,z]){const k=row(y),r=rings.get(k)??rings.set(k,new Float32Array(SIDES)).get(k),a=Math.atan2(x,-(z-mid)),i=(Math.round(a/TAU*SIDES)+SIDES)%SIDES;r[i]=Math.max(r[i],Math.hypot(x-AX,z-mid));}
  let filled=null;
  function reach(y,a){
    if(!filled){filled=new Map();for(const [k,r] of rings){const o=new Float32Array(SIDES);for(let i=0;i<SIDES;i++){let v=r[i];for(let s=1;!v&&s<SIDES/2;s++)v=Math.max(r[(i+s)%SIDES],r[(i-s+SIDES)%SIDES]);o[i]=v;}filled.set(k,o.map((v,i)=>Math.max(v,(o[(i+1)%SIDES]+o[(i+SIDES-1)%SIDES])/2)));}}
    const keys=reach.keys??=[...filled.keys()].sort((p,q)=>p-q),k=clamp(y/.025,keys[0],keys.at(-1)),near=v=>filled.get(v)??filled.get(keys.reduce((p,q)=>Math.abs(q-v)<Math.abs(p-v)?q:p)),f=(((a/TAU*SIDES)%SIDES)+SIDES)%SIDES,i=Math.floor(f),t=f-i,g=r=>r[i%SIDES]*(1-t)+r[(i+1)%SIDES]*t,u=Math.floor(k);return g(near(u))*(1-(k-u))+g(near(u+1))*(k-u);
  }
  // Colours over the pictures are kept at half strength, so that they can also make paler.
  const over=(hex,base=0xffffff,k=1)=>{const a=rgb(hex),b=rgb(base);return a.map((v,i)=>clamp(v/b[i]*k/2));};
  const SKIN=0xe8bb98,skin=(c=>[c[0]*(1+.02*own(30)),c[1]*(1+.025*own(31)),c[2]*(1+.04*own(32))])(over(look.skin,SKIN).map(v=>(v>.5?Math.sqrt(v/2):v)*.76)),deco=!1;
  // ---- What is worn.
  const robe=has('robe'),gown=has('gown'),white=has('coat'),coat=has('jacket')??(white&&['jacket',white[1],white[2]??shade(white[1],.95)]),vest=has('vest'),long=look.sleeve==='long',bare=look.sleeve==='none'||Boolean(gown),open=Boolean(has('shirtfront')&&has('flowers')&&!w&&!kid&&!long),legs=gown?'hidden':robe?'long':look.legs??'long',loose=Boolean(look.untucked||(look.loose??0)>.011||robe||vest);
  const top=open?'hawaii':bare?w||body==='w'||body==='g'?'wtank':'tank':long?coat?(w?'blouse':'tucklong'):loose?'long':w?'blouse':body==='g'?'blouse':'tucklong':loose?'tee':'tuck';
  const over_=loose||coat||open,tucked=!over_&&legs!=='hidden',bottoms={outer:true,all:over_,keep:over_?(i,q)=>q[i*3+1]<1.02:undefined,move:tucked||over_?(x,y,z)=>{const t=tucked?ease(.97,1.03,y)*.01:-.03*ease(.84,.91,y),l=Math.hypot(x,z)||1;return [x+x/l*t,y,z+z/l*t];}:undefined};
  const line_=has('sidestripe'),side=line_&&{type:6,b:rgb(line_[1]),c:[0,0,0]};
  const pattern=()=>{const f=has('flowers'),s=has('stripes'),c=has('check'),p=has('pinstripes');if(f)return {type:1,b:rgb(f[1]),c:rgb(f[2])};if(s)return {type:2,b:rgb(s[1]),c:[0,0,0]};if(c)return {type:3,b:rgb(c[1]),c:[0,0,0]};if(p)return {type:4,b:rgb(p[1]),c:[0,0,0]};return null;},pat=pattern();
  // Something open over a shirt, or the top of it in another colour: worked out for every point of
  // the picture, so that the edge is as clean as a seam.
  const front=!coat&&!open&&!pat&&has('shirtfront'),yoke=!pat&&has('yoke'),plain=vest&&vest[1]===vest[2]&&long&&!coat&&!pat?vest[1]:null,seam=plain!==null||!coat&&!open&&!pat&&!yoke&&!vest&&look.sleeves!==undefined&&look.sleeves!==look.top,panel=front&&!seam?{type:7.6,b:rgb(front[1]),c:[0,0,0]}:yoke?{type:7.72,b:rgb(yoke[1]),c:[0,0,0]}:seam?{type:front?w?8:7.94:w?7.88:7.82,b:rgb(look.sleeves??look.top),c:rgb(plain??look.top)}:null;
  const shirtC=over(robe?robe[1]:look.top),sleeveC=robe?over(robe[1]):look.sleeves!==undefined?over(look.sleeves):shirtC,topC=plain!==null?over(plain):shirtC,part_=(n,g)=>kit.parts[n].group[g];
  const cuff=look.cuffs!==undefined?over(look.cuffs):null;
  if(!robe||true){
    const p=kit.parts[top];
    if(coat){
      // Only the front of the shirt shows between the lapels.
      part(top,top,{paint:()=>over(white?look.top:0xf4f4f0),move:(x,y,z)=>{const l=Math.hypot(x,z)||1,t=.004+.012*ease(.035,.075,Math.abs(x));return [x-x/l*t,y,z-z/l*t];},keep:(i,q)=>Math.abs(q[i*3])<.1&&q[i*3+2]<-.02&&q[i*3+1]>1.085});
      const jc=over(coat[1]),lp=over(coat[2]??shade(coat[1],.82)),pr=kit.parts.jacket;if(pr.at[body])part('jacket','jacket',{outer:true,paint:i=>{const g=pr.group[i]>>1;return g===1?lp:g===3?over(0x22252a):jc;}});else part('long','long',{outer:true,paint:()=>jc});
    }else{
      if(open)part('tank','tank',{outer:true,paint:()=>over(0xf3f2ec),keep:(i,q)=>q[i*3+2]<.0&&Math.abs(q[i*3])<.13});
      part(top,top,{outer:true,all:true,keep:tucked?(i,q)=>q[i*3+1]>.93:undefined,move:bare||tucked||vest&&plain===null?(x,y,z)=>{const l=Math.hypot(x,z)||1,t=(vest&&plain===null?-.014*ease(1.4,1.36,y)*ease(.19,.15,Math.abs(x)):0)+(bare?.0045*ease(1.5,1.4,y):0)-(tucked&&l<.24?.03*ease(1.062,1.02,y):0);return [x+x/l*t,y,z+z/l*t];}:undefined,paint:(i,x,y)=>{const g=p.group[i],s=g&1,c=s?sleeveC:topC,hand=kit.parts[top].weight;if(!pat)return panel?[...c,panel]:c;if(!s||open||pat.type===1||look.sleeves===undefined)return [...c,pat];return [...c,{...pat,b:c.map(v=>v*2)}];}});
    }
  }
  if(vest&&plain===null){const t=kit.parts.tee,c=over(vest[1]),d=vest[2]!==vest[1]?{type:7,b:rgb(vest[2]),c:[0,0,0]}:null;part('tee','tee',{outer:true,all:true,keep:i=>t.group[i]===0,move:(x,y,z)=>{const l=Math.hypot(x,z)||1,o=.013;return [x+x/l*o,y+(y>1.38?.004:0),z+z/l*o];},paint:()=>[...c,d]});}
  const collar=has('collar');if(collar&&!coat&&!open)part('collar','collar',{paint:()=>over(collar[1])});else if(coat&&!white||has('tie')&&!kid)part('collar','collar',{paint:()=>over(0xf4f4f0)});
  // The waist sits where the trunk of figures.js has it.
  if(legs==='long')part('trousers','trousers',{...bottoms,paint:()=>side?[...over(look.bottom),side]:over(look.bottom)});
  else if(legs==='short')part('shorts','shorts',{...bottoms,paint:()=>side?[...over(look.bottom),side]:over(look.bottom)});
  else if(legs==='skirt'){const name=(look.flare??.2)<.175&&(body==='w'||body==='g')?'pencil':'skirt',low=name==='pencil'?.5:.56,hem=clamp(look.hem??.52,.4,.64),ws=1.06,k=(ws-hem)/(ws-low);part(name,name,{outer:true,move:(x,y,z)=>{const t=tucked?ease(.97,1.03,y)*.009:over_?-ease(.87,.95,y)*.03:0,l=Math.hypot(x,z)||1;return [x+x/l*t,y<ws?ws-(ws-y)*k:y,z+z/l*t];},paint:()=>over(look.bottom)});}
  // ---- Shoes.
  const feet=look.heels&&w&&!kid?'pumps':look.sandals?'slipper':look.sole!==undefined&&look.sole===look.shoe?'flat':'trainer';
  if(!gown){const p=kit.parts[feet],sole=over(look.sole??0xe9e7e0);part(feet,feet,{paint:(i,x,y)=>feet==='slipper'?over(p.group[i]>>1?look.strap??0x2b62b8:look.shoe):feet==='pumps'||y>.0275?over(look.shoe):sole});}
  // ---- Skin, hair.
  const line=LINE[w||kid&&w?'woman':'man'],family=STYLES[kid?w?'girl':'boy':w?grey?'granny':'woman':grey?'elder':'man'];let style=hat==='wig'?'straight':!look.hair||look.hair==='none'?null:pick(family[look.hair]??['crop'],1);
  if(hat==='scarf'||whole)style=null;const hides=COVER.has(hat);if(hides&&['topbun','twin','knot','curly','perm'].includes(style))style=w||kid&&w?'bun':'crop';
  const hairC=over(hat==='wig'?look.hat[1]:look.hairHex??0x1d1816,0xffffff,1.25),tips=look.hairTips!==undefined?over(look.hairTips,0xffffff,1.25):null,mid_=(F.eye[0][2]+.1),eyeY=F.eye[0][1],shaved=!style&&!whole&&hat!=='scarf'&&!w;
  const sk=kit.parts.skin,pos=new Int32Array(sk.n*3),H=faceOf(sk.face[face],sk.morph),R=sk.at[body];for(let i=0;i<sk.head.length;i++)for(let k=0;k<3;k++)pos[sk.head[i]*3+k]=H[i*3+k];for(let i=0;i<sk.rest.length;i++)for(let k=0;k<3;k++)pos[sk.rest[i]*3+k]=R[i*3+k];
  const ink=has('ink'),gloves=look.gloves!==undefined?over(look.gloves,SKIN):null,socks=look.socks?over(look.socks,SKIN):null,sockTop=curve(look.sockTop??.24,[0,.1,.47],[0,.12,.51]),tights=look.tights!==undefined?over(look.tights,SKIN):null,beard=look.beard?over(look.beard,SKIN):null;
  const shows=z=>z===0?!whole:z===1?true:z===2||z===3?bare:z===4?!long&&!robe:z===5?!long&&!robe:z===6?true:z===8?legs==='skirt'&&(look.hem??.52)>.58:z===9||z===10?legs!=='long'&&legs!=='hidden':z===11?feet==='slipper'||feet==='pumps':false;
  const lineOf=MAN.has(style)||!style?LINE.man:LINE.woman,scalp=hairC.map(v=>v*.62);
  part('skin',i=>sk.tile[i]===0?'skin-'+F.tile:sk.tile[i]===1?ink&&(ink[4]!==0||i%1===0)?'skin-ink':'skin-arms':'skin-rest',{pos,all:true,keep:(i,q)=>{const z=sk.zone[i],y=q[i*3+1];if(z===0)return shows(0);if(z===1||z===2||z===3)return bare||Math.hypot(q[i*3],q[i*3+2]-joints.neck[2])<(open||collar?.1:.088);if(z===4)return !long&&!robe&&(bare||sk.along[i]>58);if(z===5)return !long&&!robe||sk.along[i]>165;if(z===6)return true;if(z>=10&&feet!=='slipper'&&feet!=='pumps'&&y<.085)return false;if(z===8)return shows(8);return legs!=='long'&&legs!=='hidden'||z===11&&shows(11)||z===10&&y<.13&&feet==='slipper';},paint:(i,x,y,z)=>{
    const zone=sk.zone[i];if(zone===6&&gloves)return gloves;if(zone>=8){if(socks)return [...skin,{type:5,b:over(look.socks,SKIN),c:[sockTop,0,0]}];if(tights)return tights;return skin;}
    if(zone===0&&!whole){
      const a=Math.atan2(Math.abs(x),-(z-mid_)),h=y-eyeY-curve(a,...lineOf);
      if(style==='ring'){const t=ease(.0,.02,h)*ease(1.25,1.5,a)*ease(.1,.07,y-eyeY)*.75;if(t>0)return skin.map((v,k)=>v+(scalp[k]-v)*t);}
      else if(style||shaved&&look.hair!=='none'){const t=ease(-.004,.016,h)*(style?.96:.5);if(t>0)return skin.map((v,k)=>v+(scalp[k]-v)*t);}
      if(beard){const t=ease(-.03,-.055,y-eyeY)*ease(joints.neck[1]-.0,joints.neck[1]+.04,y)*ease(.03,-.02,z-(F.eye[0][2]+.03))*(Math.hypot(x,(y-(eyeY-.066))*1.9)<.024?0:1);if(t>0)return skin.map((v,k)=>v+(beard[k]*.9-v)*t*.92);}
    }
    return skin;}});
  if(!whole)part('eyes','eye',{pos:kit.parts.eyes.at[face],paint:()=>[.5,.5,.5]});
  const SK=F.skull,topY=SK[1]+SK[4];
  const hairAt=[0,0];
  if(style){
    const f=F.fit[MAN.has(style)?'m':'w'],brim=eyeY+.028;
    hairAt[0]=P.length/3;part('hair-'+style,'hair-'+style,{move:(x,y,z)=>{x=x*f[0]+f[3];y=y*f[1]+f[4];z=z*f[2]+f[5];
      if(hides&&y>brim-.012){// Under a hat the hair lies flat.
        const dy=(y-SK[1]+.03)/(SK[4]+.03),dx=(x-SK[0])/SK[3],dz=(z-SK[2])/SK[5],l=Math.hypot(dx,Math.max(0,dy),dz)||1,t=ease(brim-.012,brim+.02,y),k=Math.min(1,1.035/l);x+=(SK[0]+dx*k*SK[3]-x)*t;z+=(SK[2]+dz*k*SK[5]-z)*t;if(dy>0)y+=(SK[1]-.03+dy*k*(SK[4]+.03)-y)*t;}
      // Long hair lies on the clothes, not under them.
      {const t=ease(joints.neck[1]+.05,joints.neck[1]-.05,y)*(coat||has('hood')?.03:.017);z+=z>mid_?t:-t*.9;}
      return [x,y,z];},paint:(i,x,y)=>{if(!tips)return hairC;const t=ease(topY-.03,topY-.14,y);return hairC.map((v,k)=>v+(tips[k]-v)*t);}});
  }
  hairAt[1]=P.length/3;
  // A mask is the lower half of the face once more, a little further out.
  if(look.mask&&!whole){const nose=F.nose;part('skin','cloth',{pos,uv:(i,x,y,z)=>tileUV('cloth',.5+x*2,.2+(y-1.5)*2),keep:(i,q)=>{const x=q[i*3],y=q[i*3+1],z=q[i*3+2];return sk.zone[i]===0&&y<eyeY-.021&&y>eyeY-.112&&z<F.eye[0][2]+.062&&y-eyeY>-.112+Math.max(0,z-F.eye[0][2]-.0)*.6;},move:(x,y,z)=>{const cz=F.eye[0][2]+.07,dx=x,dz=z-cz,l=Math.hypot(dx,dz)||1,r=Math.max(l+.006,ease(.05,.0,Math.abs(y-nose[1]+.012))*(cz-nose[2]-.006)*Math.max(0,1-Math.abs(x)/.055));return [dx/l*r,y,cz+dz/l*r];},paint:()=>over(look.mask)});}

  // ---- Everything else out of figures.js, moved over to this body.
  const worn=P.length/3,f=new Round();f.trunk=trunk(look);
  // Straps and sashes over one shoulder are laid on at the very end (band).
  f.bands=[];f.strap=a=>f.bands.push([a,.036]);
  if(look.hat&&hat!=='wig')(BRIMS[hat]??HATS[hat])(f,...look.hat.slice(1));
  for(const [name,...rest] of gear)if(!DONE.has(name)&&!(name==='shirtfront'&&(open||coat||front)))(WORN[name]??GEAR[name])?.(f,...rest);
  if(look.glasses&&!whole){
    const ey=F.eye,lens=look.lens??0xbfd3dc,r=.0215;for(const e of ey){const s=Math.sign(e[0]),x=e[0]*1.06,z=e[2]-F.r-.0115,y=e[1]-.002;
      const loop=(k,dz,hex)=>Array.from({length:12},(_,i)=>{const a=i/12*TAU,q=[Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.75,Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.75],px=x+q[0]*r*k*1.05;return f.corner(J.rigid,[px,y+q[1]*r*k*.82,z+dz+Math.abs(px)*.22],[q[0]*.4,q[1]*.4,-1],hex);});
      const A=loop(1.1,-.002,look.glasses),O=loop(.88,-.002,look.glasses),back=loop(1.1,.003,look.glasses),L=loop(.9,0,lens);for(let i=0;i<12;i++){const j=(i+1)%12;f.face(A[i],A[j],O[j]);f.face(A[i],O[j],O[i]);f.face(back[i],back[j],A[j]);f.face(back[i],A[j],A[i]);if(i>0&&i<11)f.face(L[0],L[i],L[i+1]);}
      const ear=[s*(SK[3]+.006),y+.003,F.eye[0][2]+.095];f.rod(J.rigid,[x+s*r*1.1,y+.005,z+Math.abs(x+s*r)*.22],ear,.0022,.0022,look.glasses,{n:3});}
    f.rod(J.rigid,[-.0105,ey[0][1]+.003,ey[0][2]-F.r-.011],[.0105,ey[0][1]+.003,ey[0][2]-F.r-.011],.0022,.0022,look.glasses,{n:3});
  }
  const glassFrom=look.glasses&&!whole;
  {
    const Q=f.position,T=f.normal,base=P.length/3,X=w?.178:.2,total=Q.length/3;
    const headK=whole?[1,1,1]:[(SK[3]+.0095)/.108,.79,(SK[5]+.0095)/.127],headY=whole?joints.neck[1]-1.47:0,headZ=SK[2];
    const mapY=y=>curve(y,[0,.47,.84,.95,1.2,1.34,1.41,1.455,1.6],[0,.51,.9,1.045,1.235,1.36,1.425,1.475,1.62]);
    const limb=(S_)=>({sh:joints['arm'+S_],el:joints['fore'+S_],ha:joints['hand'+S_]}),arms={L:limb('L'),R:limb('R')};
    const turnTo=(d,v)=>{// Turns what hangs straight down along d.
      const a=Math.atan2(d[2],-d[1]),c=Math.cos(a),s=Math.sin(a),y=v[1]*c+v[2]*s*-1,z=v[2]*c+v[1]*-s;void y;const Y=v[1]*Math.cos(a)+v[2]*Math.sin(a)*1,Z=v[2]*Math.cos(a)-v[1]*Math.sin(a);const b=Math.atan2(d[0],Math.hypot(d[1],d[2])),cb=Math.cos(b),sb=Math.sin(b);return [v[0]*cb-Y*sb,Y*cb+v[0]*sb,Z];};
    const give=(...l)=>{for(let j=0;j<4;j++){B.push(l[j]?bone(l[j][0]):0);G.push(l[j]?l[j][1]:0);}},extra=n=>kit.bones.length+['loose','phoneL','phoneR','wet','still'].indexOf(n);
    for(let i=0;i<total;i++){
      const j=T[i*4+3],p=[Q[i*3],Q[i*3+1],Q[i*3+2]],hex=f.color[i*4]<<16|f.color[i*4+1]<<8|f.color[i*4+2];let q=p,put=null;
      const left=j===J.legL||j===J.armL||j===J.handL||j===J.phoneL,S_=left?'L':'R',s=left?-1:1;let n=[T[i*4],T[i*4+1],T[i*4+2]];
      if(j===J.head){q=whole?[p[0],p[1]+headY,p[2]]:[p[0]*headK[0],p[1]>1.45?eyeY+(p[1]-1.612)*headK[1]:mapY(p[1]),p[1]>1.45?headZ+p[2]*headK[2]:p[2]];if(p[1]<1.45&&hat!=='scarf'){put=()=>give(['chest',1]);}else put=()=>give(['head',1]);}
      else if(j===J.rigid&&glassFrom&&p[1]<1.8&&p[1]>1.4){put=()=>give(['head',1]);}
      // A rain hood goes round this head, where it was round the plain one, with room for the hair.
      else if(f.hood&&i>=f.hood[0]&&i<f.hood[1]){q=[p[0]*headK[0]*1.17,eyeY+(p[1]-1.612)*headK[1]*1.12,headZ+p[2]*headK[2]*1.17];const k=extra('wet');put=()=>{B.push(k,0,0,0);G.push(1,0,0,0);};}
      else if(f.free&&i>=f.free[0]&&i<f.free[1]){const k=extra('wet');put=()=>{B.push(k,0,0,0);G.push(1,0,0,0);};}
      else if(j===J.rigid||j===J.loose){const k=extra(j===J.loose?'loose':'still');put=()=>{B.push(k,0,0,0);G.push(1,0,0,0);};}
      else if(j===J.handL||j===J.handR||j===J.phoneL||j===J.phoneR){
        const a=arms[S_],d=[a.ha[0]-a.el[0],a.ha[1]-a.el[1],a.ha[2]-a.el[2]],l=Math.hypot(...d),u=d.map(v=>v/l),v=turnTo(u,[p[0]-X*s,p[1]-.83,p[2]]);q=[a.ha[0]+u[0]*.082-s*.012+v[0],a.ha[1]+u[1]*.082+v[1],a.ha[2]+u[2]*.082+v[2]-.012];n=turnTo(u,n);
        if(j===J.phoneL||j===J.phoneR){const k=extra('phone'+S_);put=()=>{B.push(k,0,0,0);G.push(1,0,0,0);};}else put=()=>give(['hand'+S_,1]);
      }else if(j===J.armL||j===J.armR){
        const a=arms[S_],up=p[1]>1.12,t=up?clamp((1.37-p[1])/.25,-.3,1):clamp((1.12-p[1])/.275,0,1.1),[o,e]=up?[a.sh,a.el]:[a.el,a.ha],dx=p[0]-X*s,dz=p[2],r=Math.hypot(dx,dz)||1e-6,out=Math.max(r,r-.046+(long||robe?.064:.05));q=[o[0]+(e[0]-o[0])*t+dx/r*out,o[1]+(e[1]-o[1])*t,o[2]+(e[2]-o[2])*t+dz/r*out];
        const z=clamp((1.14-p[1])/.06);put=()=>give(['arm'+S_,1-z],['fore'+S_,z]);
      }else if(j===J.legL||j===J.legR){const th=joints['thigh'+S_],ca=joints['calf'+S_],fo=joints['foot'+S_],y=curve(p[1],[0,.47,.9],[0,ca[1],th[1]]),c=y>ca[1]?[ca,th,(y-ca[1])/(th[1]-ca[1])]:[fo,ca,clamp((y-fo[1])/(ca[1]-fo[1]))],ax=c[0][0]+(c[1][0]-c[0][0])*c[2],az=c[0][2]+(c[1][2]-c[0][2])*c[2];q=[ax+(p[0]-.092*s)*1.18,y,az+p[2]*1.18];const z=clamp((ca[1]+.03-y)/.06);put=()=>give(['thigh'+S_,1-z],['calf'+S_,z]);}
      else{
        // Round the trunk: as far outside the clothes as it was outside the tube.
        const rows=f.trunk,yy=clamp(p[1],rows[0][0],1.455);let k=1;while(k<rows.length-1&&rows[k][0]<yy)k++;const a=rows[k-1],b=rows[k],t=(yy-a[0])/(b[0]-a[0]),[rx,rz,cx,cz]=[1,2,3,4].map(m=>(a[m]??0)+((b[m]??0)-(a[m]??0))*t),dx=p[0]-cx,dz=p[2]-cz,rr=Math.hypot(dx,dz)||1e-6,rho=Math.hypot(dx/rx,dz/rz)||1e-6,off=Math.max(.0045,(rr-rr/rho)*1.25),ang=Math.atan2(dx,-dz),y=mapY(p[1]),far=ease(.13,.34,off);
        const R_=p[1]>1.43?Math.min(reach(y,ang),rr+.03):reach(Math.max(y,.62),ang);q=[Math.sin(ang)*(R_+off+.003),y,mid-Math.cos(ang)*(R_+off+.003)];if(far>0){const sh=(R_-rr/rho)*ease(.6,1,p[1]);q=[q[0]+(p[0]+Math.sin(ang)*sh-q[0])*far,q[1]+((p[1]>1?y:p[1]+(y-p[1])*ease(.6,1,p[1]))-q[1])*far,q[2]+(p[2]-Math.cos(ang)*sh-q[2])*far];}
        if(j===J.wet){const k=extra('wet');put=()=>{B.push(k,0,0,0);G.push(1,0,0,0);};}
        else{const ch=ease(1.1,1.26,q[1]),sp=ease(.98,1.1,q[1]),legsK=q[1]<.92&&off<.1?ease(.92,.66,q[1])*.85:0,lr=clamp(q[0]/.24+.5);if(legsK>0)put=()=>give(['hips',1-legsK],['thighL',legsK*(1-lr)],['thighR',legsK*lr]);else put=()=>give(['hips',1-sp],['spine',sp*(1-ch)],['chest',sp*ch]);}
      }
      P.push(...q);const l=Math.hypot(...n)||1;N.push(n[0]/l,n[1]/l,n[2]/l);
      const straw=j===J.head&&(hat==='cone'||hat==='sun');U.push(...(straw?tileUV('straw',.5+p[0]*1.55,.5+p[2]*1.55):tileUV('cloth',clamp(.5+Math.atan2(p[0],-p[2])/TAU*.94,.02,.98),clamp(.04+((p[1]*.93)%1)*.0+p[1]*.44,.02,.98))));
      C.push(...over(hex,straw?0xd8d8d8:0xf2f2f2));D.push(0,0,0,0);E.push(0,0,0,0);put();
    }
    for(const i of f.index)I.push(i+base);
  }
  if(f.towel)towel(has('towel')[1]);
  // A towel lies on whoever wears it: a strip over the chest and round the neck that is let down
  // onto the nearest skin and cloth, then smoothed, a few times over.
  function towel(hex){
    const pts=[],yn=joints.neck[1],zn=joints.neck[2],cols=7,rows=33,wide=.088,tuck=.0075;
    for(let i=0;i<P.length/3;i++)if(P[i*3+1]>1.02&&P[i*3+1]<yn+.075&&Math.abs(P[i*3])<.24&&HEAD!==B[i*4])pts.push(i);
    const line=t=>{const s=t<0?-1:1,u=Math.abs(t);// u: 0 behind the neck, 1 the end on the chest
      if(u<.42){const a=PI-u/.42*PI*.62;return [Math.sin(a)*.083*s,yn+.012-.02*u,zn-Math.cos(a)*.078+.012,Math.sin(a)*s,.15,-Math.cos(a)];}
      const v=(u-.42)/.58;return [(.077+.016*v)*s,yn-.008-v*.33,zn-.03-.11*Math.sqrt(v),s*.97,.0,-.25*(1-v)];};
    let g=[];for(let i=0;i<rows;i++){const c=line((i/(rows-1)-.5)*2),l=Math.hypot(c[3],c[4],c[5]);for(let j=0;j<cols;j++){const k=(j/(cols-1)-.5)*wide;g.push([c[0]+c[3]/l*k,c[1]+c[4]/l*k-Math.max(0,k)*.35*(Math.abs(i/(rows-1)-.5)<.24?1:0),c[2]+c[5]/l*k]);}}
    const on=(p,lift)=>{let w_=0,d=0;const n=[0,0,0];for(const i of pts){const x=p[0]-P[i*3],y=p[1]-P[i*3+1],z=p[2]-P[i*3+2],r=x*x+y*y+z*z;if(r>.006)continue;const q=Math.exp(-r/.0007),e=x*N[i*3]+y*N[i*3+1]+z*N[i*3+2];w_+=q;d+=q*e;n[0]+=q*N[i*3];n[1]+=q*N[i*3+1];n[2]+=q*N[i*3+2];}if(w_<1e-7)return p;const l=Math.hypot(...n)||1,t=lift-d/w_;return p.map((v,k)=>v+n[k]/l*clamp(t,-.03,.05));};
    const smooth=()=>{g=g.map((p,m)=>{const i=Math.floor(m/cols),j=m%cols,o=[];if(i>0)o.push(g[m-cols]);if(i<rows-1)o.push(g[m+cols]);if(j>0&&j<cols-1)o.push(g[m-1],g[m+1]);if(i===0||i===rows-1)return p;return p.map((v,k)=>v*.5+o.reduce((a,q)=>a+q[k],0)/o.length*.5);});};
    for(let r=0;r<5;r++){g=g.map(p=>on(p,tuck+.004));smooth();}g=g.map(p=>on(p,tuck));
    const base=P.length/3,at=(i,j)=>g[i*cols+j],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],white=over(hex,0xf2f2f2),blue=over(0x3a6fb5,0xf2f2f2);
    // Which way is out: as the skin under the middle of it has it.
    let side=0;for(const i of [4,10,16,22,28]){const p=at(i,3),n=cross(at(i+1,3).map((v,k)=>v-p[k]),at(i,4).map((v,k)=>v-p[k]));let best=9,m=0;for(const q of pts){const r=Math.hypot(p[0]-P[q*3],p[1]-P[q*3+1],p[2]-P[q*3+2]);if(r<best){best=r;m=q;}}side+=Math.sign(n[0]*N[m*3]+n[1]*N[m*3+1]+n[2]*N[m*3+2]);}side=side<0?-1:1;
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const p=at(i,j),du=at(Math.min(rows-1,i+1),j).map((v,k)=>v-at(Math.max(0,i-1),j)[k]),dv=at(i,Math.min(cols-1,j+1)).map((v,k)=>v-at(i,Math.max(0,j-1))[k]);let n=cross(du,dv);const l=Math.hypot(...n)||1;n=n.map(v=>v/l);n=n.map(v=>v*side);
      const edge=j===0||j===cols-1||i===0||i===rows-1,thick=edge?.001:.006+.0025*Math.sin(j*2.1+Math.sin(i*.5)*1.3),u=Math.abs(i/(rows-1)-.5)*2;
      P.push(...p.map((v,k)=>v+n[k]*thick));N.push(...n);U.push(...tileUV('cloth',clamp(.1+j/cols*.3,.02,.98),clamp(.05+i/rows*.9,.02,.98)));C.push(...(u>.9&&u<.96?blue:white));D.push(0,0,0,0);E.push(0,0,0,0);const c=ease(1.1,1.26,p[1]);B.push(CHEST,bone('spine'),0,0);G.push(c,1-c,0,0);
    }
    for(let i=0;i<rows-1;i++)for(let j=0;j<cols-1;j++){const k=base+i*cols+j;for(const [a,b,c] of [[k,k+cols,k+cols+1],[k,k+cols+1,k+1]])side>0?I.push(a,b,c):I.push(a,c,b);}
  }
  // Women: a narrower, softer line from neck to hand, each her own. Everything worn or carried goes along.
  if((w||body==='w'||body==='g')&&!kid){
    const arms=['clavL','armL','foreL','handL','clavR','armR','foreR','handR'].map(bone),limbs=arms.filter((_,i)=>i%4),J_=joints,d=(body==='g'?.027:.038)+.009*own(40),thin=.86+.05*own(41),neck=.89+.03*own(42),yn=J_.neck[1],zn=J_.neck[2],own_=Object.fromEntries(Object.entries(J_).map(([k,v])=>[k,[...v]]));
    const seg=s=>[J_['arm'+s],J_['fore'+s],J_['hand'+s]],to=(p,a,b)=>{const u=b.map((v,k)=>v-a[k]),t=clamp(((p[0]-a[0])*u[0]+(p[1]-a[1])*u[1]+(p[2]-a[2])*u[2])/(u[0]**2+u[1]**2+u[2]**2));return a.map((v,k)=>v+u[k]*t);};
    for(let i=0;i<P.length/3;i++){
      let A=0,L=0,hand=0;for(let j=0;j<4;j++){const b=B[i*4+j],g=G[i*4+j];if(!g)continue;if(b>=kit.bones.length){A=-1;break;}if(arms.includes(b))A+=g;if(limbs.includes(b))L+=g;if(b===arms[3]||b===arms[7])hand+=g;}
      if(A<0)continue;const p=[P[i*3],P[i*3+1],P[i*3+2]],s=p[0]<0?-1:1;
      if(L>.02&&hand<.9){const [a,b,c]=seg(s<0?'R':'L'),[a2,b2,c2]=Math.sign(a[0])===s?[a,b,c]:seg(s<0?'L':'R'),q=p[1]>b2[1]?to(p,a2,b2):to(p,b2,c2),k=1-(1-thin)*L*(1-hand);for(let m=0;m<3;m++)p[m]=q[m]+(p[m]-q[m])*k;}
      const headed=B[i*4]===HEAD&&G[i*4]>.5&&!(p[1]<yn+.06),x=Math.abs(p[0]);
      if(!headed){const r=Math.hypot(p[0],p[2]-zn),k=1-(1-neck)*ease(yn-.045,yn-.0,p[1])*ease(yn+.075,yn+.03,p[1])*ease(.13,.075,r);p[0]*=k;p[2]=zn+(p[2]-zn)*k;}
      const torso=ease(.05,.17,x)*ease(1.05,1.3,p[1])*(headed||p[1]>yn+.05?0:1);p[0]-=s*d*(A+(1-Math.min(1,A))*torso);
      P[i*3]=p[0];P[i*3+1]=p[1];P[i*3+2]=p[2];
    }
    for(const s of ['L','R'])for(const k of ['clav','arm','fore','hand']){const q=own_[k+s],e=k==='clav'?ease(.05,.17,Math.abs(q[0])):1;q[0]-=Math.sign(q[0])*d*e;}
    joints=own_;
  }
  for(const [a,wide] of f.bands)band(a,wide);
  // A band of cloth from one hip over the other shoulder and down the back: let down onto whatever
  // is there, from the front, from above and from behind, then smoothed.
  function band(hex,wide){
    const limb=new Set(['armL','foreL','handL','armR','foreR','handR','head'].map(bone)),tri=[],n=robe?P.length/3:worn,neck=joints.neck[1],fits=i=>i<n&&(i<hairAt[0]||i>=hairAt[1])&&P[i*3+1]>.8&&P[i*3+1]<neck+.03&&B[i*4]<kit.bones.length&&!limb.has(B[i*4])&&Math.abs(P[i*3])<.27;
    for(let t=0;t<I.length;t+=3)if(fits(I[t])&&fits(I[t+1])&&fits(I[t+2]))tri.push([I[t]*3,I[t+1]*3,I[t+2]*3]);
    const top=neck-.035,sx=-Math.abs(joints.armL[0])*.62,line=[],cols=4,lift=loose?.013:.009;
    // How far out the clothes are at (u, v), seen along axis k from side s.
    const out=(ku,u,kv,v,k,s,fall)=>{let best=null;for(const [a,b,c] of tri){
      const au=P[a+ku]-u,bu=P[b+ku]-u,cu=P[c+ku]-u;if(au>0&&bu>0&&cu>0||au<0&&bu<0&&cu<0)continue;const av=P[a+kv]-v,bv=P[b+kv]-v,cv=P[c+kv]-v,x=bu*cv-cu*bv,y=cu*av-au*cv,z=au*bv-bu*av;if(x<0||y<0||z<0)if(x>0||y>0||z>0)continue;const w_=x+y+z;if(!w_)continue;
      const q=(P[a+k]*x+P[b+k]*y+P[c+k]*z)/w_*s;if(best===null||q>best)best=q;}return best===null?fall:best*s;};
    for(let i=0;i<=12;i++){const t=i/12,x=.165+(sx-.165)*t,y=.93+(top-.045-.93)*t;line.push([x,y,out(0,x,1,y,2,-1,-.13),0,0,-1]);}
    for(let i=1;i<6;i++){const a=(i/6-.5)*2,z=joints.neck[2]+a*.055;line.push([sx,out(0,sx,2,z,1,1,top),z,0,1,a*.5]);}
    for(let i=12;i>=0;i--){const t=i/12,x=.165+(sx-.165)*t,y=.93+(top-.045-.93)*t;line.push([x,y,out(0,x,1,y,2,1,.13),0,0,1]);}
    const rows=line.length,base=P.length/3,c=over(hex,0xf2f2f2);
    for(let k=0;k<3;k++)for(let i=1;i<rows-1;i++)for(let m=0;m<3;m++){const v=(line[i-1][m]+line[i+1][m])/2;line[i][m]=line[i][m]*.5+v*.5;}
    for(let i=0;i<rows;i++){
      const p=line[i],a=line[Math.max(0,i-1)],b=line[Math.min(rows-1,i+1)],d=[0,1,2].map(k=>b[k]-a[k]),l=Math.hypot(...d)||1,N0=p.slice(3),nl=Math.hypot(...N0),no=N0.map(v=>v/nl),w_=[d[1]*no[2]-d[2]*no[1],d[2]*no[0]-d[0]*no[2],d[0]*no[1]-d[1]*no[0]].map(v=>v/l),wl=Math.hypot(...w_)||1;
      for(let j=0;j<cols;j++){
        const u=(j/(cols-1)-.5)*wide;let q=[0,1,2].map(k=>p[k]+w_[k]/wl*u);
        // Each edge lies on the cloth below it.
        const side=i<13?-1:i>17?1:0;if(side){const z=out(0,q[0],1,q[1],2,side,p[2]);q[2]=side<0?Math.min(z,p[2]):Math.max(z,p[2]);}else q[1]=Math.max(out(0,q[0],2,q[2],1,1,p[1]),p[1]-.03);
        q=q.map((v,k)=>v+no[k]*(lift+(j%(cols-1)?.002:0)));
        P.push(...q);N.push(...no);U.push(...tileUV('cloth',.1+j/cols*.2,clamp(.05+i/rows*.9,.02,.98)));C.push(...c);D.push(0,0,0,0);E.push(0,0,0,0);const ch=ease(1.1,1.26,q[1]),sp=ease(.98,1.1,q[1]);B.push(bone('hips'),bone('spine'),CHEST,0);G.push(1-sp,sp*(1-ch),sp*ch,0);
      }
    }
    for(let i=0;i<rows-1;i++)for(let j=0;j<cols-1;j++){const k=base+i*cols+j;I.push(k,k+cols+1,k+cols,k,k+1,k+cols+1);}
  }
  return {body,face,style,joints,eye:F.eye,position:new Float32Array(P),normal:new Float32Array(N),uv:new Float32Array(U),color:new Float32Array(C),deco:new Float32Array(D),more:new Float32Array(E),bone:new Uint8Array(B),weight:new Float32Array(G),index:P.length/3>65535?new Uint32Array(I):new Uint16Array(I)};
}
