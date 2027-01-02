// The bodies of the people on the street, built from tubes, balls and boxes, each person their
// own: kind of work, clothes, hair, skin. Plain numbers only. A figure stands at the origin,
// 1.74 m tall, facing -z; every corner knows which joint it hangs on (see bend in poses.js).
export const JOINT=Object.freeze({body:0,legL:1,legR:2,armL:3,armR:4,handL:5,handR:6,head:7,upper:8,wet:9,loose:10,phoneL:11,phoneR:12,rigid:13});
export const HIP=.88,KNEE=.47,SHOULDER=[.19,1.37],ELBOW=1.12,WAIST=.95,NECK=1.47;
const PI=Math.PI,TAU=PI*2;

// Collects corners and triangles. level 0 is the near version, with faces, straps and buttons;
// 1 is plainer, 2 only has to look like somebody from the other side of the park.
export class Figure{
  constructor(level){this.fine=level===0;this.tiny=level===2;this.position=[];this.normal=[];this.color=[];this.index=[];}
  corner(joint,p,n,hex,tint=0){const l=Math.hypot(...n)||1;this.position.push(...p);this.normal.push(n[0]/l*127,n[1]/l*127,n[2]/l*127,joint);this.color.push(hex>>16&255,hex>>8&255,hex&255,tint);return this.position.length/3-1;}
  // Corners turn so that the face looks the way its normals point.
  face(a,b,c){
    const P=this.position,N=this.normal,p=i=>[P[i*3],P[i*3+1],P[i*3+2]],[A,B,C]=[a,b,c].map(p),u=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],v=[C[0]-A[0],C[1]-A[1],C[2]-A[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    if(Math.hypot(...n)<1e-7)return;
    let d=0;for(const i of [a,b,c])d+=N[i*4]*n[0]+N[i*4+1]*n[1]+N[i*4+2]*n[2];if(d<0)this.index.push(a,c,b);else this.index.push(a,b,c);
  }
  // Rings around an upright axis: [y, half width, half depth, x, z]. from..to in turns, 0 is the
  // front, .25 the right-hand side (+x).
  tube(joint,rings,hex,{n=8,from=0,to=1,tint=0}={}){
    if(!this.fine&&rings.length>4)rings=rings.filter((_,i)=>i%2===0||i===rings.length-1);if(this.tiny&&rings.length>3)rings=[rings[0],rings[rings.length>>1],rings.at(-1)];
    if(this.lean)n*=.8;
    const sides=Math.max(this.fine?3:2,Math.round((this.fine?n:this.tiny?Math.min(4,n*.42):Math.min(5,n*.6))*(to-from))),row=rings.map(([y,rx,rz,cx=0,cz=0],i)=>{
      const [a,b]=[rings[Math.max(0,i-1)],rings[Math.min(rings.length-1,i+1)]],rise=(b[0]-a[0])||1e-6,slope=-((b[1]+b[2])-(a[1]+a[2]))/2/rise,out=[];
      for(let k=0;k<=sides;k++){const t=(from+(to-from)*k/sides)*TAU,s=Math.sin(t),c=Math.cos(t);out.push(this.corner(joint,[cx+rx*s,y,cz-rz*c],[s,Math.max(-3,Math.min(3,slope)),-c],hex,tint));}
      return out;
    });
    for(let i=1;i<row.length;i++)for(let k=0;k<sides;k++){const [a,b,c,d]=[row[i-1][k],row[i-1][k+1],row[i][k+1],row[i][k]];this.face(a,b,c);this.face(a,c,d);}
    return this;
  }
  // A round stick from a to b.
  rod(joint,a,b,r0,r1,hex,{n=6,tint=0}={}){
    if(this.tiny&&Math.max(r0,r1)<.02)return this;
    const d=b.map((v,i)=>v-a[i]),l=Math.hypot(...d)||1,u=d.map(v=>v/l),h=Math.abs(u[1])<.9?[0,1,0]:[1,0,0],x=[u[1]*h[2]-u[2]*h[1],u[2]*h[0]-u[0]*h[2],u[0]*h[1]-u[1]*h[0]],m=Math.hypot(...x);for(let i=0;i<3;i++)x[i]/=m;
    const z=[u[1]*x[2]-u[2]*x[1],u[2]*x[0]-u[0]*x[2],u[0]*x[1]-u[1]*x[0]],sides=this.fine?n:3,ring=(p,r)=>Array.from({length:sides+1},(_,k)=>{const t=k/sides*TAU,o=x.map((v,i)=>v*Math.cos(t)+z[i]*Math.sin(t));return this.corner(joint,p.map((v,i)=>v+o[i]*r),o,hex,tint);});
    const A=ring(a,r0),B=ring(b,r1);for(let k=0;k<sides;k++){this.face(A[k],A[k+1],B[k+1]);this.face(A[k],B[k+1],B[k]);}
    if(this.fine)for(const [p,r,s] of [[a,r0,-1],[b,r1,1]]){if(r<.012)continue;const o=u.map(v=>v*s),m=this.corner(joint,p,o,hex,tint),q=Array.from({length:sides+1},(_,k)=>{const t=k/sides*TAU;return this.corner(joint,p.map((v,i)=>v+(x[i]*Math.cos(t)+z[i]*Math.sin(t))*r),o,hex,tint);});for(let k=0;k<sides;k++)this.face(m,q[k],q[k+1]);}
    return this;
  }
  ball(joint,[x,y,z],[rx,ry,rz],hex,{n=8,m=5,tint=0}={}){
    // A costume is so full of round things that each has to do with fewer corners.
    if(this.lean){n=Math.max(5,Math.round(n*.72));m=Math.max(3,Math.round(m*.68));if(!this.fine&&Math.max(rx,ry,rz)<(this.tiny?.07:.045))return this;}
    const M=this.fine?m:this.tiny?2:3,rings=Array.from({length:M+1},(_,i)=>{const t=-PI/2+PI*i/M;return [t,Math.cos(t)];}),N=this.fine?n:this.tiny?4:5,row=rings.map(([t,c])=>Array.from({length:N+1},(_,k)=>{const a=k/N*TAU,s=Math.sin(a)*c,q=-Math.cos(a)*c,h=Math.sin(t);return this.corner(joint,[x+rx*s,y+ry*h,z+rz*q],[s/rx,h/ry,q/rz],hex,tint);}));
    for(let i=1;i<=M;i++)for(let k=0;k<N;k++){this.face(row[i-1][k],row[i-1][k+1],row[i][k+1]);this.face(row[i-1][k],row[i][k+1],row[i][k]);}
    return this;
  }
  // turn: about x, then y, then z, round the box's own middle.
  box(joint,[x,y,z],[w,h,d],hex,{turn=[0,0,0],tint=0}={}){
    if(this.tiny&&w*h+h*d+w*d<.016)return this;
    const [a,b,c]=turn,R=([p,q,r])=>{[q,r]=[q*Math.cos(a)-r*Math.sin(a),q*Math.sin(a)+r*Math.cos(a)];[p,r]=[p*Math.cos(b)+r*Math.sin(b),r*Math.cos(b)-p*Math.sin(b)];return [p*Math.cos(c)-q*Math.sin(c),p*Math.sin(c)+q*Math.cos(c),r];};
    for(const [n,u,v] of [[[1,0,0],[0,1,0],[0,0,1]],[[-1,0,0],[0,1,0],[0,0,1]],[[0,1,0],[1,0,0],[0,0,1]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[1,0,0],[0,1,0]]]){
      const o=R(n),q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>{const p=R([0,1,2].map(i=>(n[i]+u[i]*s+v[i]*t)*[w,h,d][i]/2));return this.corner(joint,[x+p[0],y+p[1],z+p[2]],o,hex,tint);});
      this.face(q[0],q[1],q[2]);this.face(q[0],q[2],q[3]);
    }
    return this;
  }
}

const J=JOINT,shade=(hex,k)=>[16,8,0].reduce((o,s)=>o|Math.max(0,Math.min(255,Math.round((hex>>s&255)*k)))<<s,0);
// ---- Head and hair.
function head(f,{skin,hair,hairHex,woman,glasses,lens=0xbfd3dc,mask,beard}){
  f.tube(J.head,[[1.4,.052,.052,0,.012],[1.5,.05,.05,0,.008]],shade(skin,.9),{n:7});
  f.tube(J.head,[[1.468,.0,.0,0,-.03],[1.476,.045,.05,0,-.03],[1.515,woman?.08:.088,.096,0,-.012],[1.59,.101,.118],[1.66,.102,.12],[1.72,.08,.095],[1.752,0,0]],skin,{n:10});
  if(f.fine){
    f.ball(J.head,[0,1.578,-.122],[.014,.024,.018],shade(skin,.95),{n:5,m:3});
    for(const s of [-1,1]){f.box(J.head,[.04*s,1.612,-.111],[.026,.018,.012],0x1d1a1c);f.box(J.head,[.041*s,1.64,-.112],[.034,.007,.01],shade(hairHex,.8));f.ball(J.head,[.102*s,1.6,.012],[.013,.028,.018],shade(skin,.93),{n:5,m:3});}
    if(mask)f.tube(J.head,[[1.485,.06,.075,0,-.03],[1.53,.092,.108,0,-.012],[1.585,.1,.128,0,-.006]],mask,{n:10,from:-.2,to:.2});else f.box(J.head,[0,1.534,-.107],[.044,.009,.014],0xa8584f);
    if(glasses){for(const s of [-1,1]){f.box(J.head,[.042*s,1.612,-.128],[.056,.04,.004],lens);f.box(J.head,[.042*s,1.634,-.129],[.062,.007,.007],glasses);f.box(J.head,[.102*s,1.622,-.06],[.005,.008,.13],glasses);}f.box(J.head,[0,1.622,-.13],[.024,.006,.006],glasses);}
    if(beard)f.tube(J.head,[[1.47,.03,.03,0,-.035],[1.5,.08,.092,0,-.018],[1.545,.096,.108,0,-.006]],beard,{n:10,from:-.24,to:.24});
  }
  const H=(rings,o)=>f.tube(J.head,rings,hairHex,{n:10,...o}),top=(k=1)=>H([[1.645,.108*k,.127*k,0,.006],[1.7,.1*k,.118*k,0,.006],[1.752,.066*k,.08*k,0,.004],[1.774,0,0,0,.004]]),back=(low,k=1,o={})=>H([[low,.085*k,.09*k,0,.03],[1.58,.108*k,.118*k,0,.018],[1.66,.11*k,.127*k,0,.008]],{from:.2,to:.8,...o});
  if(hair==='short'){top();back(1.535);if(f.fine)H([[1.655,.106,.13],[1.69,.1,.128]],{from:-.2,to:.2});}
  else if(hair==='crop'){top(.985);back(1.56,.975);}
  else if(hair==='bob'){top(1.05);back(1.475,1.14,{from:.14,to:.86});H([[1.645,.108,.134],[1.7,.1,.128]],{from:-.17,to:.17});}
  else if(hair==='long'){top(1.05);H([[1.27,.1,.045,0,.1],[1.4,.118,.075,0,.075],[1.52,.118,.105,0,.03],[1.66,.116,.133,0,.008]],{from:.15,to:.85});}
  else if(hair==='pony'){top(1.02);back(1.53,1.02);f.ball(J.head,[0,1.68,.145],[.028,.028,.028],0xc94f6d,{n:6,m:3});f.tube(J.head,[[1.38,.012,.012,0,.17],[1.5,.034,.034,0,.185],[1.64,.036,.036,0,.17],[1.69,.02,.02,0,.14]],hairHex,{n:6});}
  else if(hair==='bun'){top(1.02);back(1.53,1.02);f.ball(J.head,[0,1.715,.12],[.052,.05,.05],hairHex,{n:7,m:4});}
  else if(hair==='perm'){top(1.13);back(1.52,1.18,{from:.13,to:.87});if(f.fine)for(let i=0;i<9;i++){const a=(i/9)*TAU;f.ball(J.head,[Math.sin(a)*.092,1.685+.03*(i%2),-Math.cos(a)*.105+.01],[.042,.04,.042],shade(hairHex,.94+.12*(i%2)),{n:5,m:3});}}
  else if(hair==='bald'){back(1.55,1.01,{from:.24,to:.76});}
}
// Hats; each sits on the hair.
export const HATS={
  cap(f,hex,{brim=hex,flip=false,badge}={}){const s=flip?-1:1;f.tube(J.head,[[1.635,.116,.135,0,.004],[1.71,.112,.13,0,.004],[1.77,.074,.086,0,.004],[1.79,0,0,0,.004]],hex,{n:10});f.box(J.head,[0,1.645,-.175*s],[.17,.014,.125],brim,{turn:[.14*s,0,0]});if(badge&&f.fine)f.box(J.head,[0,1.7,-.132*s],[.05,.045,.012],badge);},
  cone(f,hex){f.tube(J.head,[[1.62,.29,.29],[1.7,.17,.17],[1.84,0,0]],hex,{n:12});f.tube(J.head,[[1.62,.29,.29],[1.68,.1,.1]],shade(hex,.62),{n:12});if(f.fine)for(const s of [-1,1])f.rod(J.head,[.1*s,1.66,0],[.03*s,1.47,-.04],.004,.004,0xb23a34,{n:3});},
  hard(f,hex){f.tube(J.head,[[1.65,.13,.148],[1.72,.126,.144],[1.785,.08,.095],[1.805,0,0]],hex,{n:11});f.tube(J.head,[[1.645,.148,.185,0,-.012],[1.655,.13,.148]],shade(hex,.9),{n:11});if(f.fine)f.box(J.head,[0,1.775,0],[.03,.05,.2],shade(hex,1.06));},
  helmet(f,hex,{tint=0,open=true}={}){f.tube(J.head,[[1.53,.12,.12,0,.03],[1.62,.142,.155,0,.01],[1.71,.132,.148,0,.01],[1.78,.08,.095,0,.01],[1.805,0,0,0,.01]],hex,{n:11,from:open?.17:0,to:open?.83:1,tint});f.tube(J.head,[[1.67,.142,.158,0,.006],[1.73,.126,.142,0,.008],[1.79,.068,.08,0,.01],[1.805,0,0,0,.01]],hex,{n:11,tint});if(f.fine)f.tube(J.head,[[1.585,.128,.156],[1.68,.142,.166,0,.006]],0x2a3942,{n:11,from:-.19,to:.19});},
  chef(f,hex){f.tube(J.head,[[1.65,.116,.133],[1.73,.116,.133],[1.76,.15,.165],[1.84,.15,.165],[1.88,.08,.09],[1.885,0,0]],hex,{n:10});},
  sun(f,hex,{band=0x7a4a35}={}){f.tube(J.head,[[1.645,.25,.27],[1.66,.12,.137],[1.72,.112,.128],[1.775,.076,.09],[1.785,0,0]],hex,{n:12});f.tube(J.head,[[1.645,.25,.27],[1.655,.1,.12]],shade(hex,.7),{n:12});if(f.fine)f.tube(J.head,[[1.662,.122,.139],[1.69,.119,.136]],band,{n:12});},
  band(f,hex){f.tube(J.head,[[1.655,.113,.133,0,.004],[1.69,.109,.129,0,.004]],hex,{n:10});},
  visor(f,hex){f.tube(J.head,[[1.65,.116,.135,0,.004],[1.685,.114,.132,0,.004]],hex,{n:10});f.box(J.head,[0,1.655,-.18],[.19,.012,.13],hex,{turn:[.18,0,0]});},
  beanie(f,hex){f.tube(J.head,[[1.63,.118,.137,0,.004],[1.67,.12,.138,0,.004],[1.74,.1,.115,0,.006],[1.795,.03,.035,0,.01],[1.8,0,0,0,.01]],hex,{n:10});},
  round(f,hex){f.tube(J.head,[[1.64,.19,.21,0,0],[1.66,.12,.138],[1.74,.114,.13],[1.79,.05,.06],[1.8,0,0]],hex,{n:11});f.tube(J.head,[[1.64,.19,.21],[1.65,.1,.12]],shade(hex,.75),{n:11});},
  board(f,hex,{tassel=0xe0b040}={}){f.tube(J.head,[[1.65,.112,.13,0,.004],[1.75,.105,.12,0,.004]],hex,{n:9});f.box(J.head,[0,1.765,0],[.29,.018,.29],hex,{turn:[0,.78,0]});f.rod(J.head,[0,1.78,0],[.17,1.775,-.02],.006,.006,tassel,{n:3});f.rod(J.head,[.17,1.775,-.02],[.175,1.62,-.02],.007,.013,tassel,{n:4});},
  scarf(f,hex){f.tube(J.head,[[1.36,.17,.15,0,.02],[1.47,.105,.12,0,.02],[1.58,.13,.14,0,.02],[1.7,.12,.135,0,.012],[1.78,.05,.06,0,.01],[1.79,0,0]],hex,{n:10,from:.13,to:.87});f.tube(J.head,[[1.36,.15,.14,0,-.02],[1.485,.07,.085,0,-.03]],hex,{n:6,from:-.2,to:.2});f.tube(J.head,[[1.665,.118,.134,0,.004],[1.72,.106,.124,0,.004]],shade(hex,.92),{n:8,from:-.2,to:.2});},
  beret(f,hex){f.tube(J.head,[[1.67,.118,.134,0,.004],[1.72,.155,.165,.03,.01],[1.765,.12,.13,.035,.01],[1.785,0,0,.03,.01]],hex,{n:10});},
  bear(f,hex){f.ball(J.head,[0,1.62,0],[.185,.185,.18],hex,{n:11,m:7});for(const s of [-1,1]){f.ball(J.head,[.13*s,1.775,.01],[.055,.055,.035],hex,{n:7,m:4});f.ball(J.head,[.07*s,1.66,-.165],[.02,.026,.016],0x1c1a1a,{n:6,m:4});}f.ball(J.head,[0,1.57,-.155],[.075,.058,.05],0xf3e3c8,{n:8,m:4});f.ball(J.head,[0,1.595,-.205],[.024,.018,.014],0x1c1a1a,{n:6,m:3});},
  prince(f,hex){// A big painted head with sunglasses and a crown with pompoms.
    f.ball(J.head,[0,1.6,0],[.15,.165,.15],0xf6c9b0,{n:11,m:7});for(const s of [-1,1]){f.ball(J.head,[.15*s,1.71,.02],[.055,.055,.055],0x1c1a1a,{n:7,m:4});f.box(J.head,[.058*s,1.62,-.147],[.09,.052,.02],0x15171a);f.ball(J.head,[.085*s,1.55,-.13],[.026,.022,.012],0xe86a6a,{n:6,m:3});}f.box(J.head,[0,1.527,-.143],[.06,.016,.012],0xc8322f);
    f.tube(J.head,[[1.7,.15,.15],[1.78,.17,.16],[1.86,.05,.05]],hex,{n:10});for(const [x,c] of [[-.13,0xe0483a],[-.05,0x3fa0d0],[.05,0x5ab04a],[.13,0xe0483a]])f.ball(J.head,[x,1.84-Math.abs(x)*.4,-.13],[.032,.032,.032],c,{n:6,m:4});},
  smile(f,hex){// The laughing mask that teases the lion, as big as a washtub.
    f.ball(J.head,[0,1.62,0],[.23,.225,.215],hex,{n:12,m:8});for(const s of [-1,1]){f.ball(J.head,[.13*s,1.57,-.165],[.05,.042,.03],0xe8686a,{n:7,m:4});f.box(J.head,[.085*s,1.665,-.196],[.07,.014,.02],0x1c1a1a,{turn:[0,.35*s,-.3*s]});f.ball(J.head,[.15*s,1.85,.02],[.06,.06,.06],0x1c1a1a,{n:7,m:4});f.ball(J.head,[.235*s,1.61,.01],[.03,.06,.04],hex,{n:6,m:4});}
    f.ball(J.head,[0,1.61,-.215],[.03,.026,.03],hex,{n:6,m:4});f.box(J.head,[0,1.53,-.195],[.13,.04,.02],0xa8242a);f.box(J.head,[0,1.54,-.205],[.1,.014,.012],0xfaf6ea);},
  // Half a helmet, striped like half a watermelon.
  melon(f,hex){for(let i=0;i<12;i++)f.tube(J.head,[[1.645,.128,.146,0,.004],[1.7,.126,.142,0,.004],[1.765,.084,.098,0,.006],[1.795,0,0,0,.006]],i%2?0x24592c:hex,{n:24,from:i/12,to:(i+1)/12});if(f.fine)for(const s of [-1,1])f.rod(J.head,[.112*s,1.65,-.01],[.05*s,1.47,-.06],.005,.005,0x1d1f23,{n:3});},
  wig(f,hex){f.tube(J.head,[[1.2,.06,.04,0,.12],[1.42,.125,.08,0,.08],[1.55,.13,.115,0,.03],[1.68,.125,.142,0,.01],[1.76,.08,.1,0,.006],[1.79,0,0]],hex,{n:10,from:.15,to:.85});f.tube(J.head,[[1.64,.118,.142],[1.71,.112,.134],[1.78,.05,.06],[1.79,0,0]],hex,{n:9});for(const s of [-1,1])f.tube(J.head,[[1.1,.02,.02,.2*s,.05],[1.35,.055,.055,.19*s,.04],[1.62,.03,.03,.13*s,.02]],hex,{n:6});},
  phones(f,hex){f.tube(J.head,[[1.6,.122,.03],[1.7,.12,.028],[1.775,.07,.026],[1.8,0,.024]],hex,{n:8});for(const s of [-1,1])f.ball(J.head,[.118*s,1.6,.005],[.026,.045,.04],shade(hex,.8),{n:7,m:4});}
};
// ---- Clothes. The trunk as rings; whatever is worn over it follows the same rings, a little
// wider, so nothing pokes through.
export const trunk=({woman:w,belly=0,loose:g=0,untucked})=>[[untucked?.78:.84,.19+g,.128+g+belly*.3],[.92,.186+g,.124+g+belly*.8,0,-belly*.3],[1.04,(w?.146:.164)+g,(w?.106:.11)+g+belly,0,-belly*.5],[1.2,(w?.156:.182)+g,.122+g+belly*.4+(w?.012:0),0,-.004-belly*.2-(w?.01:0)],[1.34,(w?.166:.196)+g,.108+g],[1.41,w?.134:.164,.086,0,.004],[1.455,.06,.058,0,.01]];
const ringAt=(rows,y)=>{let i=1;while(i<rows.length-1&&rows[i][0]<y)i++;const a=rows[i-1],b=rows[i],t=(y-a[0])/(b[0]-a[0]);return [1,2,3,4].map(k=>(a[k]??0)+((b[k]??0)-(a[k]??0))*t);};
function over(f,joint,y0,y1,hex,{grow=.016,flare=0,...o}={}){
  const rows=f.trunk,ys=[y0,...rows.map(q=>q[0]).filter(y=>y>y0+.02&&y<y1-.02),y1];
  f.tube(joint,ys.map(y=>{const [rx,rz,cx,cz]=ringAt(rows,Math.max(y,rows[0][0]));const k=grow+Math.max(0,.92-y)*flare;return [y,rx+k,rz+k,cx,cz];}),hex,{n:10,...o});
}
function dress(f,o){
  const {skin,woman,top,bottom,shoe,legs='long',sleeve='short',belly=0,loose=0}=o,w=woman?1:0,g=loose;
  const wide=(a,b)=>(w?b:a)+g,cuff=legs==='short'?.56:legs==='skirt'||legs==='bare'?1:.1;
  for(const [j,s] of [[J.legL,-1],[J.legR,1]]){
    const x=.092*s,cloth=(y,r)=>[y,r,r,x,0],skinny=o.tight?-.008:.008+g*.5;
    if(cuff>.9)f.tube(j,[cloth(.08,.036),cloth(.3,.052),cloth(.47,.05),cloth(.9,.082)],o.tights??skin,{n:7});
    else if(cuff>.4){f.tube(j,[cloth(.08,.037),cloth(.3,.054),cloth(.47,.052),cloth(.6,.06)],skin,{n:7});f.tube(j,[cloth(.53,.088+g),cloth(.72,.092+g),cloth(.9,.09)],bottom,{n:8});}
    else f.tube(j,[cloth(cuff,.05+skinny),cloth(.3,.057+skinny),cloth(.47,.06+skinny),cloth(.7,.079+skinny*.6),cloth(.9,.09)],bottom,{n:8});
    if(o.heels){f.box(j,[x,.045,-.055],[.072,.03,.17],shoe,{turn:[.32,0,0]});f.rod(j,[x,.07,.045],[x,0,.05],.014,.01,shoe,{n:4});}
    else if(o.sandals){f.box(j,[x,.022,-.05],[.09,.03,.26],shoe);f.box(j,[x,.05,-.055],[.074,.04,.2],skin);if(f.fine)f.box(j,[x,.075,-.09],[.088,.014,.05],o.strap??0x2b62b8);}
    else{f.box(j,[x,.05,-.045],[.092,.085,.2],shoe);if(f.fine)f.box(j,[x,.035,-.135],[.086,.055,.09],shoe);if(f.fine)f.box(j,[x,.012,-.055],[.098,.024,.27],o.sole??0xe9e7e0);}
    if(o.socks)f.tube(j,[cloth(.09,.043),cloth(o.sockTop??.24,.057)],o.socks,{n:7});
  }
  f.trunk=trunk(o);const shirt=legs==='skirt'&&!o.untucked?[[.97,...ringAt(f.trunk,1.02)],...f.trunk.slice(2)]:f.trunk;
  f.tube(J.body,[[.83,.176,.108],[.92,.18,.118],[1.0,(w?.148:.166),.11]],legs==='skirt'?top:bottom,{n:10});
  f.tube(J.body,shirt,top,{n:10,tint:o.tint??0});
  if(legs==='skirt')f.tube(J.body,[[o.hem??.52,(o.flare??.2)+.02,(o.flare??.2)-.02],[.86,.204,.146],[1.01,.17,.13]],bottom,{n:11});
  for(const [j,s] of [[J.armL,-1],[J.armR,1]]){
    const x=(w?.178:.2)*s,r=(y,q)=>[y,q,q,x,0],c=o.sleeves??top,k=g*.6,tint=o.tint??0;
    f.ball(j,[x*(sleeve==='none'?.92:.97),1.365,0],[(sleeve==='none'?.046:.056)+k,.05,.05+k],sleeve==='none'?skin:c,{n:7,m:4,tint});
    if(sleeve==='long')f.tube(j,[r(.885,.036+k),r(1.0,.042+k),r(1.12,.046+k),r(1.25,.052+k),r(1.375,.054+k)],c,{n:7,tint});
    else{f.tube(j,[r(.88,.028),r(1.0,.037),r(1.12,.036),r(1.25,.044),r(1.37,.048)],skin,{n:7});if(sleeve==='short')f.tube(j,[r(1.175,.06+k),r(1.3,.058+k),r(1.38,.054+k)],c,{n:7,tint});}
    f.ball(j,[x,.845,-.006],[.026,.048,.034],o.gloves??skin,{n:6,m:4});
    if(o.cuffs&&f.fine)f.tube(j,[r(.878,.039+k),r(.905,.04+k)],o.cuffs,{n:7});
  }
}
// ---- Things worn or carried, by name. a is the main colour, b a second one.
const X=w=>w?.178:.2;
export const GEAR={
  collar(f,a){f.tube(J.upper,[[1.425,.075,.072,0,.006],[1.475,.064,.064,0,.01]],a,{n:8});},
  shirtfront(f,a){over(f,J.upper,1.0,1.42,a,{grow:.012,from:-.1,to:.1});},
  tie(f,a){f.box(J.upper,[0,1.415,-.098],[.03,.035,.018],shade(a,.85));f.box(J.upper,[0,1.27,-.137],[.042,.27,.02],a,{turn:[-.06,0,0]});},
  buttons(f,a){if(f.fine)for(let i=0;i<4;i++)f.box(J.upper,[0,1.08+i*.08,-.122-(i%4===1||i===2?.006:0)],[.014,.014,.012],a);},
  vest(f,a,b){over(f,J.upper,.94,1.43,a,{grow:.018});for(const y of [1.03,1.17])over(f,J.upper,y,y+.035,b,{grow:.022});if(f.fine)for(const s of [-1,1])over(f,J.upper,1.215,1.41,b,{grow:.024,from:.085*s-.02,to:.085*s+.02});},
  apron(f,a,b){over(f,J.body,.55,1.05,a,{grow:.026,flare:.05,from:-.27,to:.27});over(f,J.upper,1.03,1.31,a,{grow:.022,from:-.13,to:.13});over(f,J.upper,1.0,1.035,b??a,{grow:.03});if(f.fine)for(const s of [-1,1])f.rod(J.upper,[.09*s,1.3,-.13],[.05*s,1.46,.02],.007,.007,b??a,{n:3});},
  pack(f,a,b){f.box(J.upper,[0,1.2,.2],[.29,.37,.16],a);f.box(J.upper,[0,1.12,.295],[.22,.17,.05],b??shade(a,.8));if(f.fine)for(const s of [-1,1])over(f,J.upper,1.05,1.42,b??shade(a,.8),{grow:.022,from:.085*s-.022,to:.085*s+.022});},
  bigpack(f,a,b){f.box(J.upper,[0,1.24,.24],[.34,.56,.23],a);f.rod(J.upper,[-.17,1.58,.24],[.17,1.58,.24],.07,.07,b,{n:7});if(f.fine)for(const s of [-1,1])over(f,J.upper,1.05,1.42,shade(a,.7),{grow:.022,from:.085*s-.022,to:.085*s+.022});},
  courierbox(f,a,b){f.box(J.upper,[0,1.27,.32],[.44,.46,.38],a);f.box(J.upper,[0,1.47,.32],[.45,.05,.39],b);f.ball(J.upper,[0,1.27,.515],[.1,.1,.008],b,{n:10,m:3});if(f.fine)for(const s of [-1,1])over(f,J.upper,1.05,1.42,shade(a,.6),{grow:.022,from:.085*s-.022,to:.085*s+.022});},
  strap(f,a){if(f.strap)return f.strap(a);const p=[[-.16,1.4,.02],[-.06,1.33,-.12],[.08,1.14,-.13],[.17,.95,-.06]],q=[[-.16,1.4,.02],[-.04,1.3,.12],[.1,1.1,.12],[.17,.95,.06]];for(const l of [p,q])for(let i=1;i<l.length;i++)f.rod(J.upper,l[i-1],l[i],.012,.012,a,{n:3});},
  satchel(f,a,b){GEAR.sling(f,b??shade(a,.7));f.box(J.body,[.235,.86,.02],[.1,.24,.32],a);if(f.fine)f.box(J.body,[.289,.91,.02],[.012,.14,.33],shade(a,.86));},
  envelope(f){if(f.fine)f.box(J.body,[.297,.9,.02],[.01,.07,.11],0xf4efe0);},
  handbag(f,a,woman=1){const x=-X(woman)-.045;f.box(J.upper,[x,1.02,.02],[.075,.17,.25],a);if(f.fine)for(const z of [-.06,.1])f.rod(J.upper,[x,1.1,z],[x+.05,1.39,.02],.008,.008,shade(a,.75),{n:3});},
  briefcase(f,a,woman=0){const x=X(woman);f.box(J.handR,[x,.68,-.01],[.075,.25,.38],a);f.box(J.handR,[x,.815,-.01],[.022,.03,.11],shade(a,.6));},
  bags(f,a,b,woman=1){for(const [j,s,c] of [[J.handL,-1,a],[J.handR,1,b]]){const x=X(woman)*s+.02*s;f.tube(j,[[.52,.06,.1,x,0],[.7,.075,.12,x,0],[.8,.02,.05,x,0]],c,{n:6});if(f.fine)f.ball(j,[x,.735,-.03],[.045,.05,.07],s>0?0x5a9a4a:0xd9a14a,{n:6,m:3});}},
  // Only in the hand while it is looked at.
  phone(f,side,woman=0){const j=side<0?J.phoneL:J.phoneR,x=(X(woman)-.005)*side;f.box(j,[x,.785,-.03],[.07,.14,.012],0x15181c);if(f.fine)f.box(j,[x,.785,-.022],[.06,.125,.006],0x9fd0ea);},
  cup(f,a,woman=0){const x=X(woman);f.rod(J.handR,[x,.83,.05],[x,.83,-.1],.032,.042,a,{n:8});f.rod(J.handR,[x,.83,-.1],[x,.83,-.106],.044,.044,0xf4f1ea,{n:8});if(f.fine)f.rod(J.handR,[x,.83,-.1],[x,.835,-.17],.006,.006,0xd9486a,{n:4});},
  books(f,a,b,woman=1){const x=-X(woman);f.box(J.handL,[x+.03,.93,-.05],[.05,.27,.2],a);f.box(J.handL,[x+.066,.93,-.052],[.022,.25,.185],b);if(f.fine)f.box(J.handL,[x+.03,.93,-.146],[.04,.25,.01],0xf4f1e4);},
  board(f,a,woman=1){const x=-X(woman);f.box(J.handL,[x+.035,.9,-.05],[.014,.31,.23],a);f.box(J.handL,[x+.046,.9,-.05],[.006,.27,.2],0xf6f4ec);},
  bat(f,a){f.rod(J.handR,[.2,.83,.09],[.2,.83,-.18],.015,.017,0x2a2a2e,{n:6});f.rod(J.handR,[.2,.83,-.18],[.2,.83,-.48],.018,.033,a,{n:7});f.rod(J.handR,[.2,.83,-.48],[.2,.83,-.76],.033,.03,a,{n:7});},
  mitt(f,a){f.ball(J.handL,[-.2,.8,-.01],[.05,.095,.08],a,{n:7,m:4});},
  number(f,a,n){if(!f.fine)return;const S={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg'},t=String(n),w=.05,h=.055;[...t].forEach((c,i)=>{const x=((t.length-1)/2-i)*.085,seg=(dx,dy,sx,sy)=>f.box(J.upper,[x+dx,1.23+dy,.128],[sx,sy,.012],a);for(const k of S[c])({a:()=>seg(0,h,w,.014),g:()=>seg(0,0,w,.014),d:()=>seg(0,-h,w,.014),f:()=>seg(w/2,h/2,.014,h),b:()=>seg(-w/2,h/2,.014,h),e:()=>seg(w/2,-h/2,.014,h),c:()=>seg(-w/2,-h/2,.014,h)})[k]();});},
  pinstripes(f,a){if(f.fine)for(const x of [-.13,-.08,-.03,.03,.08,.13])for(const s of [-1,1]){const at=y=>{const [rx,rz,,cz]=ringAt(f.trunk,y);return [x*rx/.18,y,cz+s*(rz*Math.sqrt(Math.max(0,1-(x/.18)**2))+.001)];};f.rod(J.upper,at(.96),at(1.2),.003,.003,a,{n:3});f.rod(J.upper,at(1.2),at(1.34),.003,.003,a,{n:3});}},
  whistle(f,a){if(f.fine){f.tube(J.upper,[[1.27,.05,.128,0,0],[1.43,.075,.078,0,0]],0x20242a,{n:3,from:-.12,to:.12});f.ball(J.upper,[0,1.255,-.135],[.016,.02,.02],a,{n:5,m:3});}},
  lanyard(f,a){f.rod(J.upper,[-.06,1.44,-.06],[0,1.2,-.132],.006,.006,a,{n:3});f.rod(J.upper,[.06,1.44,-.06],[0,1.2,-.132],.006,.006,a,{n:3});f.box(J.upper,[0,1.155,-.143],[.06,.085,.01],0xf7f7f2);if(f.fine)f.box(J.upper,[0,1.17,-.15],[.03,.034,.004],0x6f8fb0);},
  trolley(f,a){f.box(J.body,[.33,.42,.4],[.3,.48,.24],a);f.box(J.body,[.33,.67,.4],[.31,.04,.25],shade(a,.7));f.rod(J.body,[.33,.66,.4],[.33,.93,.27],.012,.012,0x8d9499,{n:4});f.rod(J.body,[.27,.93,.27],[.39,.93,.27],.014,.014,0x2a2d30,{n:4});for(const s of [-1,1])f.rod(J.body,[.33+.15*s,.08,.48],[.33+.18*s,.08,.48],.08,.08,0x1c1e20,{n:8});},
  broom(f,a,b){f.rod(J.upper,[.16,1.32,-.16],[-.04,.24,-.52],.013,.013,0xb98d55,{n:5});f.rod(J.upper,[-.04,.26,-.51],[-.075,.05,-.57],.05,.12,a,{n:6});},
  dustpan(f,a){f.rod(J.handL,[-.2,.85,0],[-.2,.3,-.05],.01,.01,0x8d9499,{n:4});f.box(J.handL,[-.2,.25,-.1],[.24,.06,.2],a);},
  carton(f,a){f.box(J.upper,[0,1.17,-.34],[.46,.34,.34],a);f.box(J.upper,[0,1.343,-.34],[.07,.004,.342],0xe0c89a);if(f.fine)f.box(J.upper,[.1,1.2,-.512],[.12,.08,.004],0xf5f2e8);},
  guitar(f,a){f.ball(J.upper,[.13,1.03,-.18],[.17,.15,.05],a,{n:10,m:5});f.ball(J.upper,[-.05,1.09,-.18],[.12,.115,.048],a,{n:9,m:5});f.rod(J.upper,[-.1,1.12,-.2],[-.56,1.3,-.21],.02,.017,0x4a2f20,{n:4});f.box(J.upper,[-.6,1.317,-.21],[.1,.05,.02],0x2d1d14,{turn:[0,0,-.37]});if(f.fine){f.ball(J.upper,[.02,1.06,-.226],[.042,.042,.006],0x2d1d14,{n:9,m:3});f.rod(J.upper,[.24,.99,-.236],[-.56,1.3,-.232],.003,.003,0xe8e8e8,{n:3});}GEAR.strap(f,0x5a3a2a);},
  camera(f){f.box(J.upper,[0,1.17,-.17],[.15,.095,.06],0x22262a);f.rod(J.upper,[0,1.17,-.19],[0,1.17,-.27],.035,.038,0x15181b,{n:8});if(f.fine){f.rod(J.upper,[-.075,1.2,-.16],[-.05,1.44,-.04],.006,.006,0xc23b32,{n:3});f.rod(J.upper,[.075,1.2,-.16],[.05,1.44,-.04],.006,.006,0xc23b32,{n:3});}},
  ball(f,a){f.ball(J.loose,[0,0,0],[.12,.12,.12],a,{n:10,m:7});if(f.fine){f.tube(J.loose,[[-.005,.1215,.1215],[.005,.1215,.1215]],0x33241c,{n:12});}},
  flag(f,a,b){f.rod(J.handR,[.2,.83,.1],[.2,.83,-.62],.01,.01,0xd8d2c2,{n:4});f.box(J.handR,[.2,.93,-.47],[.012,.22,.3],a);if(b)f.box(J.handR,[.2,.93,-.47],[.014,.07,.302],b);},
  baton(f,a){f.rod(J.handR,[.2,.83,.06],[.2,.83,-.08],.017,.017,0x22262a,{n:6});f.rod(J.handR,[.2,.83,-.08],[.2,.83,-.42],.022,.02,a,{n:7});},
  wrench(f){f.rod(J.handR,[.2,.83,.08],[.2,.83,-.2],.013,.013,0x9aa3a8,{n:5});f.box(J.handR,[.2,.83,-.225],[.02,.06,.055],0x9aa3a8);},
  toolbox(f,a){f.box(J.handR,[.21,.66,0],[.17,.18,.38],a);f.rod(J.handR,[.21,.8,-.09],[.21,.8,.09],.012,.012,0x2a2d30,{n:4});if(f.fine)f.box(J.handR,[.21,.75,0],[.175,.02,.385],shade(a,.7));},
  towel(f,a){f.tube(J.upper,[[1.38,.13,.105,0,0],[1.45,.085,.08,0,.004]],a,{n:9});for(const s of [-1,1])f.box(J.upper,[.085*s,1.29,-.126],[.06,.21,.018],a);},
  rod(f,a){f.rod(J.handR,[.2,.83,.2],[.2,.83,-1.15],.013,.006,a,{n:5});if(f.fine)f.ball(J.handR,[.2,.78,.02],[.03,.035,.03],0x33383d,{n:6,m:3});},
  cooler(f,a){const x=-.26;f.box(J.handL,[x,.62,0],[.22,.24,.34],a);f.box(J.handL,[x,.755,0],[.23,.04,.35],0xf1f3f3);f.rod(J.handL,[x,.8,-.12],[x,.8,.12],.012,.012,0xf1f3f3,{n:4});},
  belt(f,a,b){over(f,J.body,.925,.97,a,{grow:.02});if(f.fine){f.box(J.body,[0,.948,-.146-(f.trunk[1][2]-.124)],[.05,.045,.012],b??0xc9a24a);}},
  pouch(f,a){f.box(J.body,[.19,.88,-.03],[.05,.14,.14],a);if(f.fine)for(const z of [-.06,-.02,.03])f.rod(J.body,[.2,.94,z],[.2,1.0,z],.007,.007,0xc7ced2,{n:4});},
  scope(f){f.tube(J.upper,[[1.3,.07,.128],[1.44,.085,.088]],0x24323c,{n:7,from:-.22,to:.22});if(f.fine)f.ball(J.upper,[.05,1.28,-.132],[.018,.018,.012],0xb9c2c7,{n:6,m:3});},
  coat(f,a,b){over(f,J.body,.56,1.02,a,{grow:.024,flare:.07,from:.07,to:.93});over(f,J.upper,1.0,1.44,a,{grow:.02,from:.06,to:.94});if(f.fine)for(const s of [-1,1])f.box(J.upper,[.066*s,1.35,-.125],[.045,.15,.012],b??shade(a,.93),{turn:[-.25,0,.25*s]});},
  jacket(f,a,b){over(f,J.body,.77,1.03,a,{grow:.02,from:.05,to:.95});over(f,J.upper,1.01,1.44,a,{grow:.018,from:.05,to:.95});if(f.fine)for(const s of [-1,1])f.box(J.upper,[.058*s,1.33,-.13],[.045,.19,.012],b??shade(a,.8),{turn:[-.2,0,.25*s]});},
  hood(f,a){f.tube(J.upper,[[1.36,.12,.05,0,.1],[1.44,.13,.075,0,.075],[1.5,.1,.045,0,.09]],a,{n:9});if(f.fine){for(const s of [-1,1])f.rod(J.upper,[.03*s,1.42,-.09],[.035*s,1.3,-.126],.005,.005,0xf2efe6,{n:3});f.box(J.upper,[0,1.03,-.115],[.2,.11,.03],shade(a,.92));}},
  flowers(f,a,b){for(let i=0;i<(f.fine?30:7);i++){const t=i*2.4,y=.86+(i*.137%1)*.5,[rx,rz,cx,cz]=ringAt(f.trunk,y);const at=[cx+Math.sin(t)*rx,y,cz-Math.cos(t)*rz];if(f.fine)f.ball(J.upper,at,[.022,.022,.022],i%3?a:b,{n:5,m:2});else f.box(J.upper,at,[.05,.05,.05],i%3?a:b);}},
  check(f,a){if(f.fine)for(const y of [.95,1.06,1.17,1.28])over(f,J.upper,y,y+.022,a,{grow:.004});},
  stripes(f,a){for(const y of [1.0,1.1,1.2,1.3])over(f,J.upper,y,y+.04,a,{grow:.004});},
  chest(f,a){if(f.fine)f.box(J.upper,[.075,1.27,-.134],[.055,.03,.016],a,{turn:[0,-.35,0]});},
  sidestripe(f,a){if(f.fine)for(const [j,s] of [[J.legL,-1],[J.legR,1]])f.box(j,[.18*s,.5,0],[.012,.78,.025],a,{turn:[0,0,-.03*s]});},
  // Long clothes: a robe or a gown to y0, wide sleeves; a wedding dress.
  robe(f,a,b,y0=.2){over(f,J.body,y0,1.04,a,{grow:.03,flare:.1});over(f,J.upper,1.0,1.43,a,{grow:.022});for(const [j,s] of [[J.armL,-1],[J.armR,1]])f.tube(j,[[.93,.085,.09,.2*s,0],[1.15,.066,.07,.2*s,0],[1.38,.062,.064,.198*s,0]],a,{n:7});if(b)for(const s of [-1,1])over(f,J.upper,1.0,1.42,b,{grow:.028,from:.055*s-.03,to:.055*s+.03});},
  gown(f,a){f.tube(J.body,[[.04,.5,.52,0,.1],[.45,.31,.31,0,.05],[.86,.2,.15],[1.02,.158,.118]],a,{n:12});f.tube(J.head,[[.95,.24,.05,0,.26],[1.4,.16,.05,0,.16],[1.72,.09,.04,0,.1]],0xfafaf6,{n:7,from:.2,to:.8});f.ball(J.handR,[.18,.84,-.07],[.075,.085,.075],0xe88fa8,{n:7,m:4});if(f.fine)for(let i=0;i<5;i++)f.ball(J.handR,[.18+Math.sin(i*1.3)*.05,.9,-.07+Math.cos(i*1.3)*.05],[.03,.03,.03],i%2?0xf6f0e6:0xf2c65a,{n:5,m:3});},
  stroller(f,a){const z=-.78;f.tube(J.body,[[.42,.17,.26,0,z],[.62,.22,.32,0,z]],a,{n:8});f.tube(J.body,[[.62,.22,.2,0,z+.1],[.86,.2,.2,0,z+.14],[.97,.02,.02,0,z+.16]],shade(a,.8),{n:9,from:.2,to:.8});
    // Whoever lies in it: a face under a cap, two small hands on a blanket.
    const R=f.rich,S=0xf0c4a4,y=.735,q=z-.03,cap=shade(a,1.5),cover=0xcfe3ea;f.ball(J.body,[0,y,q],[.078,.08,.076],S,{n:R?9:7,m:R?6:5});
    f.tube(J.body,R?[[y+.018,.083,.081,0,q+.006],[y+.055,.074,.073,0,q+.008],[y+.084,.04,.04,0,q+.01],[y+.092,0,0,0,q+.01]]:[[y+.018,.086,.084,0,q+.006],[y+.06,.072,.071,0,q+.008],[y+.095,0,0,0,q+.01]],cap,{n:R?10:7});
    if(R)f.ball(J.body,[0,.625,q-.01],[.1,.075,.085],0xfaf6ea,{n:8,m:4});f.ball(J.body,[0,.6,z-.125],[.15,.055,.155],cover,{n:R?10:7,m:R?4:3});
    if(!f.rich&&f.fine){for(const s of [-1,1])f.box(J.body,[.028*s,y,q-.074],[.017,.017,.008],0x2a1a14);f.box(J.body,[0,y-.033,q-.07],[.026,.008,.008],0xc4605c);}
    if(f.rich){
      f.tube(J.body,[[y+.012,.087,.085,0,q+.006],[y+.032,.087,.085,0,q+.006]],shade(cap,.82),{n:10});f.ball(J.body,[0,y+.1,q+.01],[.018,.018,.018],0xfaf6ea,{n:7,m:4});
      for(const s of [-1,1]){f.ball(J.body,[.029*s,y+.001,q-.0685],[.0125,.0105,.006],0xfbf8f2,{n:7,m:4});f.ball(J.body,[.029*s,y+.001,q-.0725],[.0075,.0085,.005],0x2a1a14,{n:7,m:4});f.ball(J.body,[.026*s,y+.0045,q-.0765],[.0022,.0022,.002],0xffffff,{n:5,m:3});
        f.ball(J.body,[.046*s,y-.022,q-.056],[.015,.011,.008],0xee9f8c,{n:7,m:4});f.ball(J.body,[.078*s,y-.006,q+.004],[.01,.017,.013],shade(S,.95),{n:6,m:4});f.ball(J.body,[.055*s,.655,z-.085],[.02,.017,.022],S,{n:7,m:4});}
      f.ball(J.body,[0,y-.014,q-.0775],[.0085,.007,.008],shade(S,.96),{n:7,m:4});f.ball(J.body,[0,y-.034,q-.069],[.0135,.0045,.005],0xc4605c,{n:7,m:3});
      // The turned down edge of the blanket, and dots on it.
      f.rod(J.body,[-.108,.638,z-.06],[.108,.638,z-.06],.018,.018,0xfaf6ea,{n:7});for(const [x,d] of [[-.06,.15],[.055,.13],[0,.2],[-.02,.1]])f.ball(J.body,[x,.6+.055*Math.sqrt(1-(x/.15)**2-((d-.125)/.155)**2),z-d],[.014,.006,.014],cap,{n:7,m:3});
    }
    for(const s of [-1,1]){f.rod(J.body,[.2*s,.16,z-.24],[.19*s,1.0,-.33],.014,.014,0x8d9499,{n:4});f.rod(J.body,[.2*s,.16,z+.26],[.19*s,.6,z-.05],.014,.014,0x8d9499,{n:4});for(const q of [-.24,.26])f.rod(J.body,[.17*s,.1,z+q],[.23*s,.1,z+q],.1,.1,0x24282b,{n:8});}f.rod(J.body,[-.2,1.0,-.33],[.2,1.0,-.33],.018,.018,0x2a2d30,{n:5});},
  dog(f,a,b,size=1){// On its lead, a step ahead; nose to -z.
    const k=size,at=(x,y,z)=>[x*k,y*k,z*k],q=J.loose;f.tube(q,[[.24,.075,.2],[.36,.09,.23],[.45,.05,.19]].map(([y,x,z])=>[y*k,x*k,z*k,0,0]),a,{n:8});f.ball(q,at(0,.5,-.27),[.075*k,.08*k,.1*k],a,{n:8,m:5});f.ball(q,at(0,.475,-.37),[.04*k,.038*k,.055*k],b,{n:6,m:4});f.ball(q,at(0,.485,-.425),[.014*k,.012*k,.012*k],0x1a1a1c,{n:5,m:3});
    for(const s of [-1,1]){f.box(q,at(.055*s,.58,-.25),[.04*k,.08*k,.035*k],b,{turn:[0,0,-.3*s]});for(const z of [-.15,.15])f.rod(q,at(.055*s,.28,z),at(.055*s,0,z-.02),.026*k,.02*k,z<0?b:a,{n:5});if(f.fine)f.box(q,at(.035*s,.515,-.352),[.014*k,.016*k,.01],0x1a1a1c);}
    f.rod(q,at(0,.42,.2),at(0,.6,.3),.025*k,.012*k,a,{n:5});f.tube(q,[[.41,.075,.07],[.44,.075,.07]].map(([y,x,z])=>[y*k,x*k,z*k,0,-.2*k]),0xc8322f,{n:7});f.rod(q,at(0,.46,-.17),[-.12,.36-.06*k,.42],.005,.005,0xb03a34,{n:3});},
  balloons(f,n=6){const c=[0xe0483a,0xf2c12b,0x3f8fd0,0x5ab04a,0xe77fa6,0x8f6fd0,0xf08a2c];for(let i=0;i<n;i++){const t=i*2.4,r=i?.2+.05*(i%3):0,p=[-.2+Math.sin(t)*r,2.3+(i*7%5)*.09,-.12+Math.cos(t)*r];f.ball(J.rigid,p,[.13,.16,.13],c[i%7],{n:8,m:6});if(f.fine)f.rod(J.rigid,[-.2,1.18,-.3],[p[0],p[1]-.15,p[2]],.003,.003,0xe8e8e8,{n:3});}},
  cane(f,a){f.rod(J.handR,[.2,.84,-.02],[.21,.02,-.1],.013,.011,a,{n:5});f.rod(J.handR,[.2,.85,.05],[.2,.85,-.07],.015,.015,a,{n:5});},
  basket(f,a,b){const x=-.3;f.tube(J.upper,[[.96,.13,.17,x,-.02],[1.06,.16,.2,x,-.02]],a,{n:9});f.ball(J.upper,[x,1.07,-.02],[.14,.05,.18],b,{n:9,m:3});for(let i=0;i<(f.fine?9:3);i++)f.ball(J.upper,[x+Math.sin(i*2.4)*.09,1.115,-.02+Math.cos(i*2.4)*.12],[.024,.024,.03],0xfbfaf2,{n:5,m:3});f.rod(J.upper,[x,1.06,-.2],[-.06,1.42,-.06],.009,.009,shade(a,.8),{n:3});f.rod(J.upper,[x,1.06,.16],[-.06,1.43,.05],.009,.009,shade(a,.8),{n:3});},
  tickets(f){f.box(J.upper,[0,1.12,-.27],[.46,.34,.02],0xd8322f,{turn:[-.5,0,0]});if(f.fine)for(let i=0;i<12;i++)f.box(J.upper,[-.165+(i%4)*.11,1.22-(i/4|0)*.092,-.235-(i/4|0)*.05+.0],[.09,.075,.012],[0xf2d25a,0xf6f0dc,0x7fc0d8,0xf0a0b0][(i*5+(i/4|0))%4],{turn:[-.5,0,0]});for(const s of [-1,1])f.rod(J.upper,[.2*s,1.27,-.2],[.07*s,1.44,-.02],.006,.006,0x2a2d30,{n:3});},
  suitcase(f,a){f.box(J.body,[.36,.36,.36],[.24,.54,.36],a);for(const y of [.24,.36,.48])if(f.fine)f.box(J.body,[.36,y,.36],[.246,.02,.366],shade(a,.8));f.rod(J.body,[.36,.62,.3],[.34,.98,.2],.011,.011,0x8d9499,{n:4});f.rod(J.body,[.28,.98,.2],[.4,.98,.2],.014,.014,0x2a2d30,{n:4});for(const s of [-1,1])f.rod(J.body,[.36+.08*s,.05,.48],[.36+.1*s,.05,.48],.05,.05,0x1c1e20,{n:7});},
  scrap(f,a){f.box(J.body,[0,.2,.95],[.6,.06,.9],0x4f8f6c);for(let i=0;i<4;i++)f.box(J.body,[(i%2)*.06-.03,.32+i*.16,.95],[.56-i*.04,.15,.8-i*.06],[a,shade(a,.86),0xc9b08a,shade(a,1.06)][i]);for(const s of [-1,1]){f.rod(J.body,[.28*s,.24,.5],[.27*s,.86,.12],.014,.014,0x8d9499,{n:4});f.rod(J.body,[.25*s,.12,1.2],[.31*s,.12,1.2],.12,.12,0x24282b,{n:8});}},
  pompoms(f,a){for(const [j,s] of [[J.handL,-1],[J.handR,1]]){f.ball(j,[.18*s,.8,0],[.12,.12,.12],a,{n:7,m:5});if(f.fine)for(let i=0;i<6;i++)f.ball(j,[.18*s+Math.sin(i)*.09,.8+Math.cos(i*1.7)*.09,Math.cos(i)*.09],[.05,.05,.05],i%2?shade(a,1.2):shade(a,.85),{n:5,m:3});}},
  racket(f,a){f.rod(J.handR,[.2,.83,.08],[.2,.83,-.34],.013,.01,0x2a2d30,{n:5});f.tube(J.handR,[[.825,.005,.005,.2,-.47],[.83,.1,.13,.2,-.47],[.835,.005,.005,.2,-.47]],a,{n:9});},
  dumbbells(f){for(const [j,s] of [[J.handL,-1],[J.handR,1]]){f.rod(j,[.2*s,.83,-.14],[.2*s,.83,.14],.014,.014,0x9aa3a8,{n:5});for(const z of [-.13,.13])f.rod(j,[.2*s,.83,z-.035],[.2*s,.83,z+.035],.058,.058,0x24282b,{n:8});}},
  deck(f,a){f.box(J.handL,[-.27,.86,0],[.025,.22,.78],a);for(const z of [-.26,.26])f.rod(J.handL,[-.31,.78,z],[-.31,.94,z],.03,.03,0xf2e6c0,{n:7});},
  palette(f){f.ball(J.handL,[-.2,.9,-.06],[.13,.012,.16],0xc89a5e,{n:9,m:3});if(f.fine)for(let i=0;i<5;i++)f.ball(J.handL,[-.2+Math.sin(i*1.1)*.08,.915,-.06+Math.cos(i*1.1)*.1],[.022,.01,.022],[0xd8322f,0xf2c12b,0x3f6fb0,0x5ab04a,0xf6f4ee][i],{n:5,m:3});f.rod(J.handR,[.2,.83,.06],[.2,.83,-.2],.007,.005,0x8a5f3c,{n:4});},
  easel(f){for(const x of [-.28,.28])f.rod(J.loose,[x,0,.05],[x*.3,1.6,-.05],.014,.012,0x9a6b42,{n:4});f.rod(J.loose,[0,0,-.42],[0,1.5,-.06],.014,.012,0x9a6b42,{n:4});f.box(J.loose,[0,1.16,0],[.62,.5,.025],0xf6f4ec);f.box(J.loose,[0,1.24,.014],[.56,.24,.004],0x9fcbe0);f.box(J.loose,[0,1.04,.014],[.56,.18,.004],0x6fa052);if(f.fine)f.ball(J.loose,[.14,1.22,.016],[.08,.1,.004],0x3f7f45,{n:7,m:3});},
  banners(f,a){// The flags on the back of a temple prince.
    for(const s of [-1,1])for(const k of [.5,1]){const b=[.34*s*k,1.95-.25*(k-.5),.16];f.rod(J.upper,[.05*s,1.3,.13],b,.01,.008,0xd8c070,{n:4});f.box(J.upper,[b[0]+.09*s,b[1]-.13,.16],[.2,.26,.012],k<1?a:0xf2c12b);}},
  cape(f,a){f.tube(J.upper,[[.5,.36,.1,0,.2],[1.0,.27,.09,0,.13],[1.4,.17,.07,0,.06]],a,{n:8,from:.22,to:.78});},
  wand(f,a){f.rod(J.handR,[.2,.83,.05],[.2,.83,-.45],.012,.01,0xf4f1ea,{n:5});f.ball(J.handR,[.2,.83,-.5],[.055,.055,.055],a,{n:6,m:3});},
  drum(f,a){f.rod(J.upper,[0,1.0,-.3],[0,.8,-.3],.21,.21,a,{n:11});f.rod(J.upper,[0,1.02,-.3],[0,.995,-.3],.215,.215,0xf3e8cc,{n:11});GEAR.strap(f,0xc8322f);for(const [j,s] of [[J.handL,-1],[J.handR,1]])f.rod(j,[.2*s,.83,.05],[.2*s,.83,-.28],.011,.011,0xd8b48a,{n:4});},
  sash(f,a,b){const p=[[-.17,1.42,.02],[-.07,1.33,-.125],[.08,1.12,-.135],[.18,.93,-.06]];for(let i=1;i<4;i++)f.rod(J.upper,p[i-1],p[i],.036,.036,a,{n:4});if(b&&f.fine)for(let i=0;i<3;i++)f.box(J.upper,[-.03+i*.045,1.27-i*.07,-.17],[.028,.028,.01],b);},
  sack(f,a){f.ball(J.upper,[0,1.18,.23],[.2,.27,.15],a,{n:8,m:5});GEAR.strap(f,shade(a,.7));},
  tray(f){f.rod(J.handR,[.2,.86,-.08],[.2,.875,-.08],.17,.18,0x3a2a22,{n:10});for(const [x,z] of [[.13,-.1],[.26,-.02],[.22,-.17]])f.rod(J.handR,[x,.88,z],[x,.96,z],.03,.036,0xf6f4ee,{n:7});},
  hose(f){f.tube(J.upper,[[.96,.2,.07,.0,.17],[1.05,.24,.1,0,.18],[1.35,.24,.1,0,.18],[1.42,.16,.06,0,.17]],0xe0b83a,{n:8});},
  bowl(f){f.ball(J.handR,[.12,.84,-.05],[.075,.05,.075],0x4a3428,{n:8,m:4});},
  paddle(f,a){f.rod(J.handR,[.2,.83,.1],[.2,.83,-.05],.014,.014,0x2a2d30,{n:4});f.rod(J.handR,[.2,.82,-.16],[.2,.84,-.16],.09,.09,a,{n:9});},
  guards(f,a){// What a catcher wears.
    over(f,J.upper,.98,1.4,a,{grow:.045,from:-.22,to:.22});for(const [j,s] of [[J.legL,-1],[J.legR,1]])f.tube(j,[[.1,.055,.05,.092*s,-.03],[.5,.066,.06,.092*s,-.03]],a,{n:6,from:-.28,to:.28});f.tube(J.head,[[1.5,.12,.17],[1.6,.13,.18]],0x2a2d30,{n:7,from:-.2,to:.2});},
  // What the 8+9 wear and hold.
  chain(f,a,big=1){const p=[[-.085,1.45,-.01],[-.075,1.37,-.108],[-.035,1.29,-.14],[0,1.265,-.146],[.035,1.29,-.14],[.075,1.37,-.108],[.085,1.45,-.01]],g=(f.trunk[4][2]-.108)+.012;for(let i=1;i<p.length;i++)f.rod(J.upper,...[p[i-1],p[i]].map(([x,y,z])=>[x,y,z-(z<-.05?g:0)]),.011*big,.011*big,a,{n:4});f.box(J.upper,[0,1.24,-.156-g],[.045*big,.05*big,.014],a);},
  ink(f,a,b,woman=0,both=1){for(const [j,s] of both?[[J.armL,-1],[J.armR,1]]:[[J.armR,1]]){const x=X(woman)*s,r=(y,q)=>[y,q,q,x,0];f.tube(j,[r(.9,.033),r(1.0,.041),r(1.08,.041)],a,{n:7});f.tube(j,[r(1.11,.041),r(1.17,.045)],b,{n:7});f.tube(j,[r(1.185,.045),r(1.29,.051)],a,{n:7});}},
  backprint(f,a,b){const z=.112+f.trunk[4][2]-.096;f.ball(J.upper,[0,1.24,z],[.088,.088,.016],a,{n:10,m:3});f.ball(J.upper,[0,1.24,z+.008],[.058,.058,.014],b,{n:8,m:3});if(f.fine)for(const s of [-1,0,1])f.box(J.upper,[s*.055,1.11,z+.004],[.042,.046,.012],a);},
  waistbag(f,a,b){over(f,J.body,.93,.965,shade(a,.7),{grow:.022});f.box(J.body,[.07,.935,-.185-(f.trunk[1][2]-.124)],[.19,.11,.07],a);if(f.fine)f.box(J.body,[.07,.95,-.223-(f.trunk[1][2]-.124)],[.15,.012,.006],b);},
  clutch(f,a){f.box(J.handL,[-.25,.86,-.03],[.05,.15,.24],a);if(f.fine)f.box(J.handL,[-.278,.86,-.03],[.006,.05,.07],0xe0b83a);},
  blade(f){f.rod(J.handR,[.2,.83,.06],[.2,.83,-.07],.016,.015,0x2a211b,{n:5});f.box(J.handR,[.2,.836,-.08],[.03,.07,.018],0x6d7276);f.box(J.handR,[.2,.84,-.3],[.008,.062,.43],0xd3dade);f.box(J.handR,[.2,.812,-.31],[.004,.012,.43],0xf4f8fa);},
  pole(f,a=0xb98d55){f.rod(J.handR,[.2,.83,.2],[.2,.83,-.86],.02,.018,a,{n:6});},
  lid(f,a=0xc8322f){f.ball(J.handR,[.2,.74,-.05],[.13,.115,.15],a,{n:9,m:5});f.ball(J.handR,[.2,.67,-.05],[.1,.06,.12],0x24282b,{n:7,m:3});},
  slipper(f){f.box(J.handR,[.2,.82,-.13],[.09,.022,.26],0xf1f3f3);f.box(J.handR,[.2,.845,-.17],[.088,.03,.06],0x2b62b8);},
  // After a fight. How bad: 1 a bloody nose, 2 a split brow and a stained shirt, 3 all over; cut: by a blade.
  hurt(f,n,cut=0){
    const B=0x9c1012,D=0x6e0c10,g=f.trunk[4][2]-.108,b=f.trunk[2][2]-.11;
    if(f.fine){f.box(J.head,[.012,1.538,-.126],[.014,.05,.012],B);f.ball(J.head,[-.045,1.607,-.112],[.032,.027,.012],0x5d3a66,{n:7,m:3});}
    if(n>1){f.tube(J.head,[[1.5,.083,.1,0,-.014],[1.6,.104,.122],[1.69,.1,.117]],B,{n:10,from:.055,to:.115});f.ball(J.head,[-.07,1.55,-.085],[.034,.032,.03],0xc2605a,{n:6,m:4});over(f,J.upper,1.2,1.4,B,{grow:.007,from:-.09,to:.1});if(f.fine){over(f,J.upper,1.09,1.2,B,{grow:.007,from:0,to:.07});f.box(J.head,[.058,1.665,-.117],[.05,.012,.012],D);}}
    if(n>2){over(f,J.upper,.98,1.16,B,{grow:.008,from:-.2,to:-.06});f.tube(J.armL,[[.9,.04,.04,-.195,0],[1.08,.05,.05,-.195,0]],B,{n:7,from:-.1,to:.45});f.tube(J.legR,[[.4,.078,.078,.092,0],[.58,.092,.092,.092,0]],D,{n:7,from:-.18,to:.2});for(const [j,s] of [[J.handL,-1],[J.handR,1]])f.ball(j,[.198*s,.835,-.012],[.028,.04,.036],B,{n:6,m:3});}
    if(cut)for(const [x,y,w] of n>2?[[-.02,1.28,.2],[.05,1.1,.15]]:[[-.02,1.28,.17]]){f.box(J.upper,[x,y,-.134-(y>1.2?g:b)],[w,.02,.014],D,{turn:[0,0,-.5]});if(f.fine)f.box(J.upper,[x,y,-.14-(y>1.2?g:b)],[w*.86,.007,.012],0xe0605a,{turn:[0,0,-.5]});}
  },
  // Seen to: a bandage round the head, one on the arm, a plaster on the cheek, a black eye.
  patch(f,n){
    const W=0xf1efe6;if(f.fine){f.ball(J.head,[-.045,1.607,-.112],[.03,.025,.012],0x6a4a72,{n:7,m:3});f.box(J.head,[.062,1.56,-.108],[.046,.016,.01],0xe2bd94,{turn:[0,-.5,.4]});f.box(J.head,[.062,1.56,-.11],[.046,.016,.01],0xe2bd94,{turn:[0,-.5,-.7]});}
    if(n>1){f.tube(J.head,[[1.655,.114,.134,0,.004],[1.715,.108,.126,0,.004]],W,{n:10});if(f.fine)f.ball(J.head,[.05,1.685,-.118],[.02,.016,.008],0xb0383a,{n:6,m:3});}
    if(n>2)f.tube(J.armL,[[.93,.045,.045,-.195,0],[1.1,.055,.055,-.195,0]],W,{n:7});
  },
  // ---- School, office, kitchen, letters.
  // A flat canvas bag across the shoulder, with the school's own mark on the flap: a ring and a bar.
  // Lies on the cloth all the way, front and back.
  sling(f,a){if(f.strap)return f.strap(a);const on=(x,y,s)=>{const [rx,rz,,cz]=ringAt(f.trunk,y);return [x,y,cz+s*(rz*Math.sqrt(Math.max(.02,1-(x/rx)**2))+.008)];};for(const s of [-1,1]){const p=[[-.115,1.405],[-.05,1.31],[.02,1.2],[.09,1.08],[.15,.97]].map(([x,y])=>on(x,y,s));for(let i=1;i<p.length;i++)f.rod(J.upper,p[i-1],p[i],.013,.013,a,{n:4});}},
  schoolbag(f,a,b){const q=f.trunk[1][1]-.186;GEAR.sling(f,b);f.box(J.body,[.245+q,.8,.03],[.09,.27,.37],a);f.box(J.body,[.294+q,.86,.03],[.014,.16,.38],shade(a,1.14));f.ball(J.body,[.308+q,.85,.03],[.008,.055,.055],b,{n:9,m:3});if(f.fine){f.ball(J.body,[.313+q,.85,.03],[.008,.036,.036],shade(a,1.14),{n:8,m:3});f.box(J.body,[.321+q,.85,.03],[.006,.014,.07],b);}},
  yoke(f,a){over(f,J.upper,1.26,1.405,a,{grow:.012});},
  letter(f,a){if(f.fine){const z=-.137-(f.trunk[4][2]-.108);for(const [x,y,w,h] of [[.098,1.29,.016,.075],[.075,1.32,.05,.016],[.075,1.26,.05,.016],[.055,1.305,.014,.03],[.055,1.275,.014,.03]])f.box(J.upper,[x,y,z],[w,h,.014],a,{turn:[0,-.35,0]});}},
  // The bib of a pair of dungarees.
  bib(f,a){over(f,J.upper,.95,1.27,a,{grow:.016,from:-.16,to:.16});over(f,J.body,.83,1.1,a,{grow:.012});for(const s of [-1,1])over(f,J.upper,1.25,1.43,a,{grow:.016,from:.07*s-.018,to:.07*s+.018});if(f.fine)for(const s of [-1,1])f.ball(J.upper,[.075*s,1.255,-.135],[.012,.012,.008],0xe0b83a,{n:5,m:3});},
  clip(f,a){if(f.fine)f.box(J.head,[-.117,1.65,-.05],[.014,.02,.06],a,{turn:[0,.2,0]});},
  tote(f,a,b){const x=-.265;f.box(J.upper,[x,.93,.02],[.06,.34,.33],a);f.ball(J.upper,[x-.032,.92,.02],[.008,.07,.07],b,{n:8,m:3});for(const z of [-.08,.12])f.rod(J.upper,[x,1.09,z],[x+.07,1.41,.02],.009,.009,shade(a,.85),{n:3});},
  boombox(f,a){const x=-.275,y=1.54;f.box(J.upper,[x,y,0],[.13,.23,.46],a);f.rod(J.upper,[x,y+.14,-.16],[x,y+.14,.16],.013,.013,0xc3c8cb,{n:4});for(const z of [-.14,.14]){f.rod(J.upper,[x-.06,y-.01,z],[x-.075,y-.01,z],.085,.075,0xc3c8cb,{n:9});f.rod(J.upper,[x-.07,y-.01,z],[x-.08,y-.01,z],.055,.05,0x15171a,{n:8});}if(f.fine)f.box(J.upper,[x-.068,y+.05,0],[.01,.06,.1],0xe0553a);},
  // The seller's folder, open towards you: an umbrella on the cover.
  folder(f,a,b,woman=1){const x=-X(woman)+.04;f.box(J.handL,[x,.9,-.06],[.02,.33,.25],a);f.box(J.handL,[x+.014,.9,-.06],[.008,.29,.21],b);if(f.fine){f.ball(J.handL,[x-.012,.93,-.06],[.006,.045,.07],b,{n:8,m:4});f.box(J.handL,[x-.014,.9,-.06],[.006,.1,.01],b);}},
  papers(f,woman=1){const x=-X(woman)+.076;f.box(J.handL,[x+.01,.95,-.05],[.018,.29,.2],0xfbfaf4);if(f.fine)for(let i=0;i<3;i++)f.box(J.handL,[x+.021,1.03-i*.07,-.05],[.004,.012,.12],i?0x9aa4b4:0xd8322f);},
  letters(f,woman=0){const x=-X(woman)+.05;f.box(J.handL,[x,.9,-.06],[.05,.15,.21],0xf6f1e2);if(f.fine){f.box(J.handL,[x+.027,.925,-.12],[.004,.04,.035],0xd8574a);f.box(J.handL,[x+.027,.88,-.04],[.004,.01,.1],0x6a7280);f.box(J.handL,[x,.985,-.05],[.03,.03,.18],0xe8d6a8);}},
  // A net bag in one hand, a carrier bag in the other; leeks and a radish stick out.
  groceries(f,a,woman=1){const x=-X(woman)-.02;f.tube(J.handL,[[.5,.07,.12,x,0],[.7,.09,.15,x,0],[.8,.03,.07,x,0]],a,{n:7});for(const [dx,dz,l] of [[.01,-.07,.34],[-.02,.02,.36]]){f.rod(J.handL,[x+dx,.66,dz],[x+dx*1.5,.66+l*.6,dz-.06],.02,.02,0xf4f3e6,{n:4});f.rod(J.handL,[x+dx*1.5,.66+l*.6,dz-.06],[x+dx*3,.7+l,dz-.17],.02,.008,0x4f9a45,{n:4});}
    const y=X(woman)+.02;f.tube(J.handR,[[.52,.06,.1,y,0],[.7,.075,.12,y,0],[.8,.02,.05,y,0]],0xd8443c,{n:6});if(f.fine)for(let i=0;i<3;i++)f.ball(J.handR,[y+(i%2-.5)*.06,.74,-.05+i*.05],[.035,.035,.035],[0xe8862c,0xe8862c,0xd8322f][i],{n:5,m:3});},
  bottle(f,a){f.rod(J.body,[-.235,.72,.05],[-.235,.9,.05],.036,.036,a,{n:7});f.rod(J.body,[-.235,.9,.05],[-.235,.94,.05],.022,.022,0xf4f4f0,{n:6});if(f.fine)f.rod(J.upper,[-.23,.94,.05],[.12,1.42,.02],.007,.007,shade(a,.7),{n:3});},
  // A board on a stick: a small house, two windows.
  placard(f,a,b){f.rod(J.handR,[.2,.83,.12],[.2,.83,-.98],.013,.013,0xd8d2c2,{n:4});f.box(J.handR,[.2,.83,-.9],[.02,.5,.4],a);for(const s of [-1,1]){f.box(J.handR,[.2+.012*s,.81,-.87],[.006,.2,.16],0xf6f4ea);f.box(J.handR,[.2+.012*s,.81,-.985],[.006,.3,.05],b);f.box(J.handR,[.2+.016*s,.81,-.85],[.006,.06,.08],b);}},
  coil(f,a){for(let i=0;i<9;i++){const t=k=>{const u=k/9*TAU;return [.02+Math.sin(u)*.235*.8,1.17-Math.cos(u)*.27,Math.sin(u)*.02-.155*Math.sin(u*.5)*0+(Math.cos(u)>.8?0:0)];},p=t(i),q=t(i+1),z=(x,y)=>{const [rx,rz]=ringAt(f.trunk,Math.min(1.4,Math.max(.84,y)));return rz+.03;};f.rod(J.upper,[p[0],p[1],z(p[0],p[1])],[q[0],q[1],z(q[0],q[1])],.03,.03,a,{n:5});}},
  pipe(f,a){f.rod(J.handR,[.2,.83,.55],[.2,.83,-.85],.026,.026,a,{n:7});if(f.fine)f.rod(J.handR,[.2,.83,-.78],[.2,.83,-.86],.036,.036,0x9aa3a8,{n:7});},
  // What the fire brigade wears and holds; what comes over the counter of a snack truck.
  tank(f,a){f.rod(J.upper,[0,1.02,.21],[0,1.38,.21],.075,.075,a,{n:9});f.ball(J.upper,[0,1.39,.21],[.075,.05,.075],a,{n:9,m:4});f.rod(J.upper,[0,1.43,.21],[0,1.47,.21],.025,.025,0x2a2d30,{n:6});if(f.fine)for(const s of [-1,1])over(f,J.upper,1.05,1.42,0x22262a,{grow:.024,from:.085*s-.02,to:.085*s+.02});},
  nozzle(f,a){f.rod(J.handR,[.2,.83,.3],[.2,.83,-.08],.035,.035,0xe8dcae,{n:7});f.rod(J.handR,[.2,.83,-.08],[.2,.83,-.34],.045,.03,a,{n:8});f.rod(J.handR,[.2,.83,-.34],[.2,.83,-.38],.042,.042,0x2a2d30,{n:8});},
  snackbag(f,a,woman=0){const x=X(woman);f.box(J.handR,[x,.83,-.05],[.07,.06,.13],0xf6efd8);f.ball(J.handR,[x,.87,-.06],[.035,.035,.065],a,{n:7,m:4});if(f.fine)f.rod(J.handR,[x,.86,-.02],[x,.99,-.12],.005,.005,0xd8b48a,{n:3});},
  // ---- What goes along with gods and lions (icons.js).
  pennant(f,a,b){f.rod(J.upper,[.12,.8,-.3],[.12,3.36,-.3],.018,.014,0xd8c070,{n:5});f.rod(J.upper,[-.24,3.26,-.3],[.48,3.26,-.3],.014,.014,0xd8c070,{n:4});f.box(J.upper,[.12,2.58,-.31],[.62,1.3,.014],a);for(const s of [-1,1])f.box(J.upper,[.12+.29*s,2.58,-.312],[.05,1.3,.018],b);f.ball(J.upper,[.12,2.7,-.316],[.17,.17,.012],b,{n:12,m:3});f.ball(J.upper,[.12,2.7,-.322],[.1,.1,.012],a,{n:10,m:3});for(let i=0;i<5;i++)f.box(J.upper,[-.12+i*.12,1.88,-.31],[.07,.12,.012],b);f.ball(J.upper,[.12,3.39,-.3],[.045,.07,.045],0xe0b83a,{n:6,m:4});},
  fan(f,a){f.rod(J.handR,[.2,.83,.05],[.2,.83,-.12],.012,.012,0x8a5a34,{n:4});f.ball(J.handR,[.2,.83,-.27],[.014,.14,.17],a,{n:10,m:5});},
  sticks(f){for(const [j,s] of [[J.handL,-1],[J.handR,1]]){f.rod(j,[.2*s,.83,.08],[.2*s,.83,-.34],.014,.014,0xd8b48a,{n:5});f.ball(j,[.2*s,.83,-.36],[.03,.03,.035],0xc8322f,{n:6,m:3});}},
  cymbals(f){for(const [j,s] of [[J.handL,-1],[J.handR,1]]){f.rod(j,[.155*s,.82,-.03],[.165*s,.82,-.03],.15,.15,0xe0b83a,{n:12});f.ball(j,[.17*s,.82,-.03],[.03,.05,.05],0xc99a2e,{n:7,m:4});}},
  // A betel nut in the cheek, and what it does to the lips.
  quid(f){f.ball(J.head,[.07,1.555,-.088],[.036,.034,.036],0xcf9a76,{n:6,m:4});if(f.fine)f.box(J.head,[0,1.534,-.111],[.056,.016,.014],0xb3261e);},
  // Rain things: shown only while it rains. hood: corners that go round the head of a finer body.
  // A domed umbrella of six panels with a scalloped edge, held by its grip in the left hand (the
  // spot CARRY.umbrella puts it) with the canopy clear over head and hat. Few faces: an armed
  // figure that also carries one stays within its budget. free: which corners it is made of, so a
  // finer body (fineLook.js) leaves them where they are and fits none of them to itself.
  umbrella(f,a,b){
    const from=f.position.length/3,cx=-.1,cz=-.1,top=[cx,2.19,cz],metal=0x9aa0a4,grip=0x2a211c;
    const at=(i,r,y)=>{const t=i/6*Math.PI*2;return [cx+Math.sin(t)*r,y,cz-Math.cos(t)*r];};
    // Stick, grip with its hook, and the tip above the cloth.
    f.rod(J.wet,[-.151,1.17,-.412],top,f.tiny?.02:.011,f.tiny?.02:.011,metal,{n:3});
    f.rod(J.wet,[-.152,1.15,-.416],[-.146,1.34,-.358],.022,.022,grip,{n:3});f.rod(J.wet,[-.152,1.16,-.414],[-.152,1.11,-.345],.0119,.0119,grip,{n:3});
    f.rod(J.wet,top,[cx,2.28,cz],.0119,.004,metal,{n:3});
    for(let i=0;i<6;i++){
      const s=Math.sin((i+.5)/6*Math.PI*2),c=-Math.cos((i+.5)/6*Math.PI*2),hex=i%2?a:shade(a,.8),m0=at(i,.37,2.11),m1=at(i+1,.37,2.11),r0=at(i,.57,1.9),r1=at(i+1,.57,1.9),mid=at(i+.5,.52,1.96);
      // The cloth from outside, then from beneath, darker, as a plain shallow cone inside it.
      const out=(f.tiny?[top,r0,r1]:[top,m0,m1,r0,r1,mid]).map(v=>f.corner(J.wet,v,[s*.6,.8,c*.6],hex));
      for(const [i,j,k] of f.tiny?[[0,1,2]]:[[0,1,2],[1,3,5],[1,5,2],[2,5,4]])f.face(out[i],out[j],out[k]);
      const under=[top,r0,r1].map(v=>f.corner(J.wet,[v[0],v[1]-.012,v[2]],[-s*.6,-.8,-c*.6],shade(a,.55)));f.face(under[0],under[1],under[2]);
    }
    f.free=[from,f.position.length/3];
  },
  poncho(f,a,b){f.tube(J.wet,[[.62,.29,.2,0,.01],[1.0,.27,.18,0,.01],[1.3,.245,.15],[1.43,.13,.1],[1.47,.085,.085]],a,{n:11});const from=f.position.length/3;f.tube(J.wet,[[1.46,.1,.11,0,.012],[1.58,.128,.14,0,.02],[1.7,.125,.142,0,.012],[1.79,.07,.08,0,.01],[1.815,0,0]],a,{n:10,from:.17,to:.83});f.hood=[from,f.position.length/3];}
};
// Upright through y; swings hang from their bar at the origin.
const PROPS={
  ball(f,r,a,b){f.ball(J.loose,[0,0,0],[r,r,r],a,{n:9,m:6});if(b&&f.fine)f.tube(J.loose,[[-.004,r*1.01,r*1.01],[.004,r*1.01,r*1.01]],b,{n:10});},
  swing(f,a){for(const s of [-1,1])f.rod(J.loose,[.22*s,0,0],[.22*s,-1.78,0],.011,.011,0x7d8385,{n:4});f.box(J.loose,[0,-1.79,0],[.5,.05,.24],a);},
  shuttle(f){f.tube(J.loose,[[0,.012,.012],[.09,.05,.05]],0xe0483a,{n:6});f.rod(J.loose,[0,-.02,0],[0,.005,0],.022,.022,0xc9a24a,{n:7});},
  speaker(f){f.box(J.loose,[0,.35,0],[.34,.7,.3],0x24282b);f.rod(J.loose,[0,.24,-.15],[0,.24,-.17],.12,.1,0x4a5054,{n:10});f.rod(J.loose,[0,.52,-.15],[0,.52,-.17],.06,.05,0x4a5054,{n:8});},
  stretcher(f){const q=J.loose;f.box(q,[0,.56,0],[.5,.09,1.85],0xf2f4f4);f.box(q,[0,.63,.72],[.4,.07,.3],0xdfe9ee);f.box(q,[0,.615,-.25],[.52,.02,1.05],0x3f7fb0);for(const s of [-1,1]){f.rod(q,[.27*s,.52,-1.02],[.27*s,.52,1.02],.018,.018,0xb9c0c4,{n:5});for(const z of [-.7,.7]){f.rod(q,[.24*s,.5,z],[.24*s,.1,z*.82],.014,.014,0x8d9499,{n:4});f.rod(q,[.215*s,.09,z*.82],[.265*s,.09,z*.82],.09,.09,0x24282b,{n:7});}}},
  // A done-up scooter at the kerb: low nose, high tail, fat pipe, a strip of light along the floor.
  ride(f,a,b){const q=J.loose,K=0x1d2024,C=0xc9ced2;
    for(const z of [-.66,.64]){f.rod(q,[-.06,.27,z],[.06,.27,z],.27,.27,0x17191b,{n:11});f.rod(q,[-.065,.27,z],[.065,.27,z],.17,.17,0xe0b030,{n:8});}
    f.box(q,[0,.62,-.56],[.34,.58,.14],a,{turn:[.28,0,0]});f.box(q,[0,.5,-.74],[.2,.1,.34],a,{turn:[-.2,0,0]});f.box(q,[0,.3,-.1],[.3,.1,.62],K);f.box(q,[0,.245,-.1],[.34,.022,.66],b);f.box(q,[0,.56,.46],[.3,.34,.66],a,{turn:[-.14,0,0]});f.box(q,[0,.79,.42],[.27,.09,.72],K,{turn:[-.14,0,0]});f.box(q,[0,.95,.84],[.34,.03,.16],a,{turn:[-.3,0,0]});
    f.rod(q,[.2,.3,.3],[.24,.5,.98],.045,.07,C,{n:8});f.rod(q,[-.31,1.0,-.5],[.31,1.0,-.5],.018,.018,K,{n:5});for(const s of [-1,1]){f.rod(q,[.22*s,1.0,-.5],[.3*s,1.2,-.5],.008,.008,C,{n:3});f.box(q,[.33*s,1.22,-.5],[.13,.07,.02],K);f.box(q,[.12*s,.3,.66],[.02,.03,.3],b);}f.box(q,[0,.9,-.66],[.2,.1,.06],0xfff3cf);f.box(q,[0,.8,.82],[.2,.06,.04],0xe0261c);f.rod(q,[-.14,.3,.1],[-.24,.02,.14],.012,.012,C,{n:4});},
  // A small god's chair with its two long poles, at the height of a shoulder.
  chair(f,a){const q=J.loose,G=0xe0b83a;for(const s of [-1,1])f.rod(q,[.42*s,1.43,-1.5],[.42*s,1.43,1.5],.038,.038,0x8a4a2a,{n:7});for(const z of [-.38,.38])f.box(q,[0,1.44,z],[.92,.06,.07],0x8a4a2a);
    f.box(q,[0,1.52,0],[.66,.1,.72],G);f.box(q,[0,1.66,0],[.6,.18,.66],a);for(const s of [-1,1])for(const z of [-.28,.28])f.rod(q,[.26*s,1.74,z],[.26*s,2.18,z],.022,.022,G,{n:5});f.box(q,[0,1.95,.26],[.5,.4,.04],a);f.box(q,[0,1.86,.06],[.3,.24,.24],0xf2c65a);f.ball(q,[0,2.04,.04],[.075,.09,.075],0x2a1a14,{n:7,m:4});
    f.tube(q,[[2.16,.5,.52],[2.24,.34,.36],[2.4,.08,.1],[2.5,0,0]],a,{n:4});f.tube(q,[[2.15,.52,.54],[2.18,.52,.54]],G,{n:4});f.ball(q,[0,2.52,0],[.05,.07,.05],G,{n:6,m:4});for(const s of [-1,1])for(const z of [-.34,.34]){f.ball(q,[.34*s,2.06,z],[.05,.065,.05],0xff6a3c,{n:6,m:4});if(f.fine)f.rod(q,[.34*s,2.0,z],[.34*s,1.88,z],.006,.014,G,{n:3});}},
  // A drum as wide as a table, on a cart with four wheels.
  bigdrum(f,a){const q=J.loose,G=0xe0b83a,W=0x8a4a2a;f.box(q,[0,.46,0],[.96,.08,1.06],W);for(const s of [-1,1])for(const z of [-.4,.4]){f.rod(q,[.44*s,.2,z],[.52*s,.2,z],.2,.2,0x24282b,{n:10});f.rod(q,[.515*s,.2,z],[.53*s,.2,z],.1,.1,G,{n:7});}
    f.tube(q,[[.52,.34,.34],[.72,.47,.47],[.95,.47,.47],[1.14,.37,.37]],a,{n:14});f.rod(q,[0,1.13,0],[0,1.165,0],.385,.385,0xf3e8cc,{n:14});f.tube(q,[[1.07,.415,.415],[1.13,.395,.395]],G,{n:14});f.tube(q,[[.54,.37,.37],[.6,.42,.42]],G,{n:14});if(f.fine)for(let i=0;i<12;i++){const t=i/12*TAU;f.ball(q,[Math.sin(t)*.475,.835,Math.cos(t)*.475],[.035,.035,.035],G,{n:5,m:3});}
    for(const s of [-1,1]){f.rod(q,[.42*s,.5,-.48],[.42*s,1.75,-.48],.018,.018,G,{n:5});f.box(q,[.42*s,1.52,-.48],[.02,.4,.3],s<0?0xf2c12b:0x2f8f63);f.rod(q,[.3*s,.5,.5],[.24*s,.95,.86],.02,.02,W,{n:4});}f.rod(q,[-.26,.95,.86],[.26,.95,.86],.022,.022,W,{n:5});},
  // A letterbox as they hang beside the doors: red, with a slot and a small roof.
  letterbox(f,a=0xb8322c){const q=J.loose;f.box(q,[0,1.22,0],[.3,.36,.12],a);f.box(q,[0,1.415,-.01],[.35,.035,.18],shade(a,.75));f.box(q,[0,1.31,-.064],[.19,.022,.01],0x1d1f23);f.box(q,[0,1.19,-.064],[.15,.09,.008],0xf2ecd8);if(f.fine)f.box(q,[.09,1.35,-.075],[.1,.02,.03],0xf6f1e2,{turn:[.5,0,0]});},
  // A scooter that has burnt: the same lines, black and grey, no seat left.
  wreck(f){const q=J.loose,K=0x1b1a1a,G=0x4a4643,R=0x6a4a38;for(const z of [-.62,.6])f.rod(q,[-.05,.23,z],[.05,.23,z],.23,.21,K,{n:9});f.box(q,[0,.56,-.52],[.28,.5,.1],K,{turn:[.3,0,0]});f.box(q,[0,.28,-.05],[.26,.07,.62],G);f.box(q,[0,.5,.42],[.22,.26,.58],K,{turn:[-.1,0,.05]});f.rod(q,[-.27,.96,-.46],[.25,.9,-.46],.018,.018,R,{n:5});f.rod(q,[.16,.28,.3],[.2,.42,.88],.05,.05,R,{n:7});f.box(q,[.05,.66,.3],[.16,.03,.4],G);},
  bird(f){f.ball(J.loose,[0,.12,0],[.05,.055,.1],0x7f8a96,{n:6,m:4});f.ball(J.loose,[0,.2,-.08],[.03,.032,.035],0x4f6a6a,{n:6,m:4});f.box(J.loose,[0,.12,.12],[.05,.012,.09],0x5a636c);f.rod(J.loose,[0,0,0],[0,.08,0],.021,.01,0xc9685a,{n:3});}
};
// ---- Costumes that take the place of a body.
const FORMS={
  // A god with somebody inside, 3.2 m from boots to crown: heights are for somebody 1.72 times as
  // tall, widths in metres. Long arms hang from wide shoulders and swing by themselves.
  god(f,{c:[a,b,c],face,beard,crown}){
    const G=0xe6b93c,K=0x17181b;
    for(const [j,s] of [[J.legL,-1],[J.legR,1]]){f.tube(j,[[.04,.085,.09,.16*s,0],[.5,.1,.1,.16*s,0],[.9,.13,.13,.14*s,0]],K,{n:7});f.box(j,[.16*s,.035,-.06],[.18,.05,.36],K);f.box(j,[.16*s,.01,-.06],[.2,.02,.38],0xf4f1ea);}
    f.tube(J.body,[[.15,.47,.37],[.5,.43,.34],[.96,.385,.3]],a,{n:14});f.tube(J.body,[[.135,.485,.385],[.19,.478,.378]],b,{n:14});f.tube(J.body,[[.22,.48,.38],[.235,.478,.378]],c,{n:14});
    f.tube(J.upper,[[.93,.385,.3],[1.12,.425,.335],[1.32,.42,.3],[1.4,.33,.22],[1.45,.16,.15]],a,{n:14});f.tube(J.upper,[[.93,.405,.32],[.985,.41,.325]],b,{n:14});f.ball(J.upper,[0,.957,-.33],[.075,.045,.03],G,{n:9,m:4});
    // Panel down the front, chest mirror, sash, scales.
    f.tube(J.body,[[.2,.49,.39],[.5,.45,.36],[.94,.4,.315]],c,{n:20,from:-.07,to:.07});if(f.fine)for(const y of [.3,.45,.6,.75])f.ball(J.body,[0,y,-.4+(y-.2)*.09],[.055,.032,.02],G,{n:7,m:3});
    f.ball(J.upper,[0,1.18,-.335],[.115,.066,.03],G,{n:10,m:4});f.ball(J.upper,[0,1.18,-.355],[.07,.04,.025],0xdfe6ea,{n:9,m:4});for(const s of [-1,1])f.rod(J.upper,[.3*s,1.38,-.16],[.07*s,1.22,-.34],.022,.022,b,{n:5});
    if(f.fine)for(let i=0;i<14;i++){const t=(i-6.5)/14*.8*PI;for(const y of [1.03,1.08])f.ball(J.upper,[Math.sin(t)*.418,y,-Math.cos(t)*.33],[.03,.018,.02],y>1.05?b:G,{n:5,m:2});}
    f.tube(J.upper,[[1.38,.27,.25],[1.47,.2,.2]],c,{n:12});
    for(const [j,h,s] of [[J.armL,J.handL,-1],[J.armR,J.handR,1]]){
      const x=.47*s,r=(y,q,k=1)=>[y,q,q*k,x,0];f.ball(j,[.42*s,1.345,0],[.15,.065,.16],b,{n:9,m:5});f.ball(j,[.43*s,1.365,0],[.1,.05,.11],c,{n:8,m:4});
      f.tube(j,[r(.9,.13,1.2),r(1.1,.105),r(1.33,.1)],a,{n:9});f.tube(j,[r(.885,.137,1.2),r(.92,.134,1.2)],b,{n:9});f.ball(h,[x,.835,-.01],[.075,.055,.085],face,{n:8,m:5});if(f.fine)for(let i=0;i<4;i++)f.box(h,[x,.785,-.065+i*.036],[.05,.05,.03],face);f.box(h,[x-.06*s,.83,-.08],[.035,.04,.05],face);
    }
    // The painted head, carved with a smile, and a crown that bobs.
    f.ball(J.head,[0,1.61,0],[.225,.14,.215],face,{n:14,m:9});f.ball(J.head,[0,1.598,-.222],[.04,.026,.04],shade(face,.92),{n:7,m:4});
    for(const s of [-1,1]){f.ball(J.head,[.088*s,1.632,-.185],[.05,.021,.03],0xfaf8f0,{n:8,m:4});f.ball(J.head,[.085*s,1.63,-.209],[.02,.013,.014],K,{n:6,m:3});f.box(J.head,[.1*s,1.672,-.186],[.11,.014,.03],beard&&beard!==K?beard:K,{turn:[0,.4*s,(crown?-.34:.3)*s]});f.ball(J.head,[.235*s,1.6,.01],[.035,.05,.05],shade(face,.94),{n:6,m:4});f.ball(J.head,[.14*s,1.585,-.165],[.045,.022,.03],shade(face,1.14),{n:6,m:3});f.ball(J.head,[.262*s,1.55,.01],[.022,.018,.022],G,{n:6,m:3});}
    f.box(J.head,[0,1.553,-.19],[.12,.018,.03],0xb5302c);if(f.fine)f.box(J.head,[0,1.557,-.203],[.09,.007,.012],0xfaf8f0);
    if(beard){f.tube(J.head,[[1.33,.035,.03,0,-.2],[1.42,.1,.05,0,-.19],[1.52,.13,.07,0,-.14]],beard,{n:9});for(const s of [-1,1])f.rod(J.head,[.03*s,1.572,-.22],[.15*s,1.49,-.2],.016,.006,beard,{n:5});}
    f.tube(J.head,[[1.53,.22,.2,0,.03],[1.68,.232,.225,0,.012],[1.73,.2,.2]],K,{n:12,from:.22,to:.78});f.tube(J.head,[[1.69,.235,.225],[1.745,.24,.23]],G,{n:14});f.tube(J.head,[[1.74,.205,.2],[1.82,.17,.16],[1.87,.05,.05],[1.88,0,0]],c,{n:12});
    for(let i=0;i<7;i++){const t=(i-3)*.42;f.ball(J.head,[Math.sin(t)*.235,1.78+(i===3?.02:0),-Math.cos(t)*.225],[.036,.022,.036],[0xe0483a,0xf2c12b,0x3fa0d0][i%3],{n:7,m:4});}
    if(crown)for(const s of [-1,1]){f.box(J.head,[.36*s,1.725,.03],[.26,.045,.02],K,{turn:[0,0,.16*s]});f.ball(J.head,[.49*s,1.74,.03],[.035,.022,.02],G,{n:6,m:3});}
    else for(const s of [-1,1]){const p=[[.1*s,1.8,.06],[.22*s,1.95,.12],[.34*s,1.99,.3],[.42*s,1.95,.5]];for(let i=1;i<4;i++)f.rod(J.head,p[i-1],p[i],.02-.004*i,.016-.004*i,i%2?0x8a5a34:0xe8d6a8,{n:4});}
    // Small flags on the back.
    for(const s of [-1,1])for(const k of [0,1]){const x=(.14+.17*k)*s,y=1.62-.1*k;f.rod(J.upper,[x*.6,1.2,.27],[x*1.5,y,.34],.012,.01,G,{n:4});f.box(J.upper,[x*1.5+.1*s,y-.075,.34],[.22,.12,.012],k?c:b);}
  },
  // The front half of a lion: the dancer's legs, and the head held up over their own.
  lionhead(f,look){
    const [a,b,c]=look.c,y=1.62,z=-.24;dress(f,{...look,top:a,sleeve:'long',sleeves:a,bottom:a,legs:'long',shoe:b,gloves:a,belly:0,loose:.01});for(const [j,s] of [[J.legL,-1],[J.legR,1]])for(const h of [.2,.42])f.tube(j,[[h-.07,.098,.1,.092*s,0],[h+.03,.066,.068,.092*s,0]],h<.3?c:b,{n:8});
    f.tube(J.upper,[[.92,.27,.25,0,.12],[1.2,.3,.29,0,.12],[1.5,.27,.28,0,.06]],a,{n:12,from:.16,to:.84});for(const q of [1.0,1.22])f.tube(J.upper,[[q,.305,.3,0,.12],[q+.06,.31,.305,0,.12]],q<1.1?c:b,{n:12,from:.16,to:.84});
    f.ball(J.upper,[0,y+.02,z],[.34,.27,.31],a,{n:14,m:9});f.ball(J.upper,[0,y-.1,z-.3],[.25,.09,.17],b,{n:12,m:6});f.ball(J.upper,[0,y-.01,z-.42],[.075,.06,.055],0xe0483a,{n:8,m:5});
    for(const s of [-1,1]){f.ball(J.upper,[.165*s,y+.1,z-.235],[.1,.1,.085],0xfaf8f0,{n:10,m:6});f.ball(J.upper,[.16*s,y+.095,z-.305],[.045,.05,.03],0x17181b,{n:8,m:4});f.tube(J.upper,[[y+.15,.115,.1,.165*s,z-.225],[y+.2,.09,.075,.165*s,z-.215]],b,{n:9});for(let i=0;i<3;i++)f.ball(J.upper,[(.1+i*.07)*s,y+.215+.012*(i%2),z-.24],[.045,.035,.045],c,{n:6,m:3});
      f.box(J.upper,[.36*s,y+.14,z+.05],[.17,.14,.05],a,{turn:[0,0,.5*s]});f.box(J.upper,[.365*s,y+.14,z+.02],[.1,.08,.03],0xf0a7b5,{turn:[0,0,.5*s]});f.ball(J.upper,[.32*s,y-.06,z-.13],[.06,.06,.06],b,{n:7,m:5});}
    f.ball(J.upper,[0,y+.19,z-.26],[.07,.07,.025],0xdfe6ea,{n:10,m:4});f.tube(J.upper,[[y+.24,.07,.07,0,z-.06],[y+.4,.045,.045,0,z-.1],[y+.46,0,0,0,z-.13]],b,{n:8});
    // A mane all round, and the jaw: it hangs on the neck, so a nod opens it.
    for(let i=0;i<(f.fine?15:8);i++){const t=(i/(f.fine?15:8)*.9+.05)*TAU;f.ball(J.upper,[Math.sin(t)*.38,y-.08-.2*Math.cos(t)*(Math.cos(t)>0?1:0)+.16*Math.max(0,-Math.cos(t)),z+.04-Math.cos(t)*.22*(Math.cos(t)>0?0:1)],[.1,.12,.1],i%3?c:b,{n:6,m:4});}
    for(let i=0;i<5;i++)f.ball(J.upper,[0,y+.25-.09*i,z+.2+.05*i],[.1,.08,.09],i%2?c:b,{n:6,m:4});
    f.ball(J.head,[0,1.425,z-.27],[.21,.045,.17],b,{n:11,m:5});f.ball(J.head,[0,1.45,z-.27],[.17,.03,.14],0xa8242a,{n:10,m:4});f.ball(J.head,[0,1.472,z-.3],[.075,.02,.11],0xe8686a,{n:8,m:3});for(let i=0;i<5;i++)f.ball(J.head,[(i-2)*.085,1.36,z-.34-.03*(2-Math.abs(i-2))],[.055,.08,.05],c,{n:6,m:4});
  },
  // The back half: bent right over, so the cloth over shoulders and head lies level behind the head.
  lionback(f,look){
    const [a,b,c]=look.c;dress(f,{...look,top:a,sleeve:'long',sleeves:a,bottom:a,legs:'long',shoe:b,gloves:a,belly:0,loose:.01});for(const [j,s] of [[J.legL,-1],[J.legR,1]])for(const h of [.2,.42])f.tube(j,[[h-.07,.098,.1,.092*s,0],[h+.03,.066,.068,.092*s,0]],h<.3?c:b,{n:8});
    const r=[[.86,.2,.16,0,.05],[.95,.29,.24,0,.02],[1.4,.31,.25,0,0],[1.86,.29,.25,0,.02]];f.tube(J.upper,r,a,{n:13});f.ball(J.upper,[0,.95,.06],[.27,.14,.2],a,{n:11,m:6});
    for(const [i,y] of [1.06,1.24,1.42,1.6,1.78].entries())f.tube(J.upper,[[y-.03,.318,.262,0,.005],[y+.03,.318,.262,0,.005]],i%2?b:c,{n:13});
    // Fringe along both flanks, tufts down the spine, a tail that stands up.
    for(let i=0;i<(f.fine?7:4);i++)for(const s of [-1,1])f.ball(J.upper,[.27*s,1.0+i*.84/(f.fine?6:3),-.17],[.07,.085,.1],i%2?c:b,{n:5,m:3});for(let i=0;i<(f.fine?8:4);i++)f.ball(J.upper,[0,.98+i*.84/(f.fine?7:3),.26],[.06,.07,.06],i%2?b:c,{n:6,m:3});
    f.rod(J.upper,[0,.93,.16],[0,.86,.44],.05,.035,b,{n:7});for(let i=0;i<4;i++)f.ball(J.upper,[0,.86-.035*i,.44+.05*i],[.085-.012*i,.085-.012*i,.085-.012*i],i%2?b:c,{n:7,m:4});
  }
};
// Draws one person. look: what dress() and head() take, hat: [name, colour, options] and
// gear: [[name, ...colours], ...]; big: a head larger than life, as children and mascots have.
export function drawFigure(look,level=0){
  const f=new Figure(level===true?0:level===false?1:level);if(look.form){f.lean=true;FORMS[look.form](f,look);}else{dress(f,look);head(f,look);}if(look.hat)HATS[look.hat[0]](f,look.hat[1],look.hat[2]);for(const [name,...rest] of look.gear??[])GEAR[name](f,...rest);
  if(look.big)for(let i=0,p=f.position;i<p.length/3;i++)if(f.normal[i*4+3]===J.head){p[i*3]*=look.big;p[i*3+1]=NECK+(p[i*3+1]-NECK)*look.big;p[i*3+2]*=look.big;}
  return f;
}
// Things of their own: a ball in the air, a swing.
export function drawProp(look,level=0){const f=new Figure(level);PROPS[look.prop](f,...(look.with??[]));return f;}
