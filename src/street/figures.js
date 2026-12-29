// The bodies of the people on the street, built from tubes, balls and boxes, each person their
// own: kind of work, clothes, hair, skin. Plain numbers only. A figure stands at the origin,
// 1.74 m tall, facing -z; every corner knows which joint it hangs on (see bend in poses.js).
export const JOINT=Object.freeze({body:0,legL:1,legR:2,armL:3,armR:4,handL:5,handR:6,head:7,upper:8,wet:9,loose:10,phoneL:11,phoneR:12});
export const HIP=.88,KNEE=.47,SHOULDER=[.19,1.37],ELBOW=1.12,WAIST=.95,NECK=1.47;
const PI=Math.PI,TAU=PI*2;

// Collects corners and triangles. fine: the near version, with faces, straps and buttons.
export class Figure{
  constructor(fine){this.fine=fine;this.position=[];this.normal=[];this.color=[];this.index=[];}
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
    if(!this.fine&&rings.length>4)rings=rings.filter((_,i)=>i%2===0||i===rings.length-1);
    const sides=Math.max(this.fine?3:2,Math.round((this.fine?n:Math.min(5,n*.6))*(to-from))),row=rings.map(([y,rx,rz,cx=0,cz=0],i)=>{
      const [a,b]=[rings[Math.max(0,i-1)],rings[Math.min(rings.length-1,i+1)]],rise=(b[0]-a[0])||1e-6,slope=-((b[1]+b[2])-(a[1]+a[2]))/2/rise,out=[];
      for(let k=0;k<=sides;k++){const t=(from+(to-from)*k/sides)*TAU,s=Math.sin(t),c=Math.cos(t);out.push(this.corner(joint,[cx+rx*s,y,cz-rz*c],[s,Math.max(-3,Math.min(3,slope)),-c],hex,tint));}
      return out;
    });
    for(let i=1;i<row.length;i++)for(let k=0;k<sides;k++){const [a,b,c,d]=[row[i-1][k],row[i-1][k+1],row[i][k+1],row[i][k]];this.face(a,b,c);this.face(a,c,d);}
    return this;
  }
  // A round stick from a to b.
  rod(joint,a,b,r0,r1,hex,{n=6,tint=0}={}){
    const d=b.map((v,i)=>v-a[i]),l=Math.hypot(...d)||1,u=d.map(v=>v/l),h=Math.abs(u[1])<.9?[0,1,0]:[1,0,0],x=[u[1]*h[2]-u[2]*h[1],u[2]*h[0]-u[0]*h[2],u[0]*h[1]-u[1]*h[0]],m=Math.hypot(...x);for(let i=0;i<3;i++)x[i]/=m;
    const z=[u[1]*x[2]-u[2]*x[1],u[2]*x[0]-u[0]*x[2],u[0]*x[1]-u[1]*x[0]],sides=this.fine?n:3,ring=(p,r)=>Array.from({length:sides+1},(_,k)=>{const t=k/sides*TAU,o=x.map((v,i)=>v*Math.cos(t)+z[i]*Math.sin(t));return this.corner(joint,p.map((v,i)=>v+o[i]*r),o,hex,tint);});
    const A=ring(a,r0),B=ring(b,r1);for(let k=0;k<sides;k++){this.face(A[k],A[k+1],B[k+1]);this.face(A[k],B[k+1],B[k]);}
    if(this.fine)for(const [p,r,s] of [[a,r0,-1],[b,r1,1]]){if(r<.012)continue;const o=u.map(v=>v*s),m=this.corner(joint,p,o,hex,tint),q=Array.from({length:sides+1},(_,k)=>{const t=k/sides*TAU;return this.corner(joint,p.map((v,i)=>v+(x[i]*Math.cos(t)+z[i]*Math.sin(t))*r),o,hex,tint);});for(let k=0;k<sides;k++)this.face(m,q[k],q[k+1]);}
    return this;
  }
  ball(joint,[x,y,z],[rx,ry,rz],hex,{n=8,m=5,tint=0}={}){
    const M=this.fine?m:3,rings=Array.from({length:M+1},(_,i)=>{const t=-PI/2+PI*i/M;return [t,Math.cos(t)];}),N=this.fine?n:5,row=rings.map(([t,c])=>Array.from({length:N+1},(_,k)=>{const a=k/N*TAU,s=Math.sin(a)*c,q=-Math.cos(a)*c,h=Math.sin(t);return this.corner(joint,[x+rx*s,y+ry*h,z+rz*q],[s/rx,h/ry,q/rz],hex,tint);}));
    for(let i=1;i<=M;i++)for(let k=0;k<N;k++){this.face(row[i-1][k],row[i-1][k+1],row[i][k+1]);this.face(row[i-1][k],row[i][k+1],row[i][k]);}
    return this;
  }
  // turn: about x, then y, then z, round the box's own middle.
  box(joint,[x,y,z],[w,h,d],hex,{turn=[0,0,0],tint=0}={}){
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
function head(f,{skin,hair,hairHex,woman,glasses,mask,beard}){
  f.tube(J.head,[[1.4,.052,.052,0,.012],[1.5,.05,.05,0,.008]],shade(skin,.9),{n:7});
  f.tube(J.head,[[1.468,.0,.0,0,-.03],[1.476,.045,.05,0,-.03],[1.515,woman?.08:.088,.096,0,-.012],[1.59,.101,.118],[1.66,.102,.12],[1.72,.08,.095],[1.752,0,0]],skin,{n:10});
  if(f.fine){
    f.ball(J.head,[0,1.578,-.122],[.014,.024,.018],shade(skin,.95),{n:5,m:3});
    for(const s of [-1,1]){f.box(J.head,[.04*s,1.612,-.111],[.026,.018,.012],0x1d1a1c);f.box(J.head,[.041*s,1.64,-.112],[.034,.007,.01],shade(hairHex,.8));f.ball(J.head,[.102*s,1.6,.012],[.013,.028,.018],shade(skin,.93),{n:5,m:3});}
    if(mask)f.tube(J.head,[[1.485,.06,.075,0,-.03],[1.53,.092,.108,0,-.012],[1.585,.1,.128,0,-.006]],mask,{n:10,from:-.2,to:.2});else f.box(J.head,[0,1.534,-.107],[.044,.009,.014],0xa8584f);
    if(glasses){for(const s of [-1,1]){f.box(J.head,[.042*s,1.612,-.128],[.056,.04,.004],0xbfd3dc);f.box(J.head,[.042*s,1.634,-.129],[.062,.007,.007],glasses);f.box(J.head,[.102*s,1.622,-.06],[.005,.008,.13],glasses);}f.box(J.head,[0,1.622,-.13],[.024,.006,.006],glasses);}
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
const HATS={
  cap(f,hex,{brim=hex,flip=false,badge}={}){const s=flip?-1:1;f.tube(J.head,[[1.635,.116,.135,0,.004],[1.71,.112,.13,0,.004],[1.77,.074,.086,0,.004],[1.79,0,0,0,.004]],hex,{n:10});f.box(J.head,[0,1.645,-.175*s],[.17,.014,.125],brim,{turn:[.14*s,0,0]});if(badge&&f.fine)f.box(J.head,[0,1.7,-.132*s],[.05,.045,.012],badge);},
  cone(f,hex){f.tube(J.head,[[1.62,.29,.29],[1.7,.17,.17],[1.84,0,0]],hex,{n:12});f.tube(J.head,[[1.62,.29,.29],[1.68,.1,.1]],shade(hex,.62),{n:12});if(f.fine)for(const s of [-1,1])f.rod(J.head,[.1*s,1.66,0],[.03*s,1.47,-.04],.004,.004,0xb23a34,{n:3});},
  hard(f,hex){f.tube(J.head,[[1.65,.13,.148],[1.72,.126,.144],[1.785,.08,.095],[1.805,0,0]],hex,{n:11});f.tube(J.head,[[1.645,.148,.185,0,-.012],[1.655,.13,.148]],shade(hex,.9),{n:11});if(f.fine)f.box(J.head,[0,1.775,0],[.03,.05,.2],shade(hex,1.06));},
  helmet(f,hex,{tint=0,open=true}={}){f.tube(J.head,[[1.53,.12,.12,0,.03],[1.62,.142,.155,0,.01],[1.71,.132,.148,0,.01],[1.78,.08,.095,0,.01],[1.805,0,0,0,.01]],hex,{n:11,from:open?.17:0,to:open?.83:1,tint});f.tube(J.head,[[1.67,.142,.158,0,.006],[1.73,.126,.142,0,.008],[1.79,.068,.08,0,.01],[1.805,0,0,0,.01]],hex,{n:11,tint});if(f.fine)f.tube(J.head,[[1.585,.128,.156],[1.68,.142,.166,0,.006]],0x2a3942,{n:11,from:-.19,to:.19});},
  chef(f,hex){f.tube(J.head,[[1.65,.116,.133],[1.73,.116,.133],[1.76,.15,.165],[1.84,.15,.165],[1.88,.08,.09],[1.885,0,0]],hex,{n:10});},
  sun(f,hex,{band=0x7a4a35}={}){f.tube(J.head,[[1.645,.25,.27],[1.66,.12,.137],[1.72,.112,.128],[1.775,.076,.09],[1.785,0,0]],hex,{n:12});f.tube(J.head,[[1.645,.25,.27],[1.655,.1,.12]],shade(hex,.7),{n:12});if(f.fine)f.tube(J.head,[[1.662,.122,.139],[1.69,.119,.136]],band,{n:12});},
  band(f,hex){f.tube(J.head,[[1.655,.113,.133,0,.004],[1.69,.109,.129,0,.004]],hex,{n:10});},
  visor(f,hex){f.tube(J.head,[[1.65,.116,.135,0,.004],[1.685,.114,.132,0,.004]],hex,{n:10});f.box(J.head,[0,1.655,-.18],[.19,.012,.13],hex,{turn:[.18,0,0]});},
  beanie(f,hex){f.tube(J.head,[[1.63,.118,.137,0,.004],[1.67,.12,.138,0,.004],[1.74,.1,.115,0,.006],[1.795,.03,.035,0,.01],[1.8,0,0,0,.01]],hex,{n:10});},
  phones(f,hex){f.tube(J.head,[[1.6,.122,.03],[1.7,.12,.028],[1.775,.07,.026],[1.8,0,.024]],hex,{n:8});for(const s of [-1,1])f.ball(J.head,[.118*s,1.6,.005],[.026,.045,.04],shade(hex,.8),{n:7,m:4});}
};
// ---- Clothes. The trunk as rings; whatever is worn over it follows the same rings, a little
// wider, so nothing pokes through.
const trunk=({woman:w,belly=0,loose:g=0,untucked})=>[[untucked?.78:.84,.19+g,.128+g+belly*.3],[.92,.186+g,.124+g+belly*.8,0,-belly*.3],[1.04,(w?.146:.164)+g,(w?.106:.11)+g+belly,0,-belly*.5],[1.2,(w?.156:.182)+g,.122+g+belly*.4+(w?.012:0),0,-.004-belly*.2-(w?.01:0)],[1.34,(w?.166:.196)+g,.108+g],[1.41,w?.134:.164,.086,0,.004],[1.455,.06,.058,0,.01]];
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
  strap(f,a){const p=[[-.16,1.4,.02],[-.06,1.33,-.12],[.08,1.14,-.13],[.17,.95,-.06]],q=[[-.16,1.4,.02],[-.04,1.3,.12],[.1,1.1,.12],[.17,.95,.06]];for(const l of [p,q])for(let i=1;i<l.length;i++)f.rod(J.upper,l[i-1],l[i],.012,.012,a,{n:3});},
  satchel(f,a,b){GEAR.strap(f,b??shade(a,.7));f.box(J.body,[.235,.86,.02],[.1,.24,.32],a);if(f.fine)f.box(J.body,[.289,.91,.02],[.012,.14,.33],shade(a,.86));},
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
  // Rain things: shown only while it rains.
  umbrella(f,a,b){f.rod(J.wet,[-.16,1.08,-.2],[-.12,2.06,-.05],.011,.011,0x54595d,{n:4});const n=f.fine?8:6,c=[-.12,2.12,-.05],y=1.84;f.tube(J.wet,[[y,.56,.56,c[0],c[2]],[1.98,.4,.4,c[0],c[2]],[2.09,.18,.18,c[0],c[2]],[2.12,0,0,c[0],c[2]]],a,{n:n/ (f.fine?1:.6)});f.tube(J.wet,[[y,.56,.56,c[0],c[2]],[2.05,.12,.12,c[0],c[2]]].map(r=>[r[0]-.006,...r.slice(1)]),shade(a,.6),{n:n/(f.fine?1:.6)});},
  poncho(f,a,b){f.tube(J.wet,[[.62,.29,.2,0,.01],[1.0,.27,.18,0,.01],[1.3,.245,.15],[1.43,.13,.1],[1.47,.085,.085]],a,{n:11});f.tube(J.wet,[[1.46,.1,.11,0,.012],[1.58,.128,.14,0,.02],[1.7,.125,.142,0,.012],[1.79,.07,.08,0,.01],[1.815,0,0]],a,{n:10,from:.17,to:.83});}
};
// Draws one person. look: what dress() and head() take, hat: [name, colour, options] and
// gear: [[name, ...colours], ...].
export function drawFigure(look,fine=true){
  const f=new Figure(fine);dress(f,look);head(f,look);if(look.hat)HATS[look.hat[0]](f,look.hat[1],look.hat[2]);for(const [name,...rest] of look.gear??[])GEAR[name](f,...rest);
  return f;
}
