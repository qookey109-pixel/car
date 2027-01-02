// Draws the markets, the red tables of the late kitchens and the small workshops (markets.js says
// where and when). Everything near the player is put together into two meshes, one lit like the
// street and one that shines by itself with the boards and bulbs, and one cloud of points for
// steam, sparks and the haze round the bulbs: three draw calls at most, none away from it all.
// Every shape, name and price is our own.
import * as THREE from 'three';
import {Buffer,SURF,blob,box,flat,frame,front} from '../sanchong/meshKit.js';
import {openAt} from './markets.js';

const FONT='"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
const ARCHES=['三和夜市','三和早市','廟口夜市','廟口早市','幸福市場','龍門市場','水流公市場','中華街黃昏市場'];
// kind: [what the board says, its ground, its letters]
const BOARDS={
  cutlet:['巨無霸雞排','#d8261c','#ffe24a'],tofu:['臭得很香 臭豆腐','#1f5a33','#ffe9a8'],drink:['古早味甘蔗汁','#3a8a2f','#ffffff'],sausage:['大腸包小腸','#a81c16','#ffffff'],clothes:['出清 一件99','#f2c318','#c0140f'],balloon:['射氣球 有獎','#1d57b0','#ffe24a'],corn:['碳烤玉米','#e2931b','#4a1705'],squid:['現烤大魷魚','#142c4a','#ffb52e'],fruit:['現切水果','#e8487c','#ffffff'],oyster:['阿水蚵仔煎','#0f6a78','#fff2c0'],toys:['玩具大出清','#7b2fa8','#ffffff'],candied:['脆皮糖葫蘆','#c4142c','#ffffff'],potato:['QQ地瓜球','#e07a1a','#ffffff'],shoes:['好走鞋 199起','#2b2f36','#ffe24a'],soup:['四神湯 肉粽','#7a1d12','#ffe9a8'],ring:['套圈圈 50元','#0f7a5a','#ffffff'],ice:['芒果剉冰','#2a9fd0','#ffffff'],
  poultry:['甘蔗燻雞','#8a2c12','#ffe24a'],dumpling:['手工水餃','#f4f0e4','#b3140f'],bread:['現烤麵包','#8a5524','#fff2c0'],veg:['自己種的菜','#2c7a34','#ffffff'],fish:['今早的魚','#15507a','#ffffff'],meat:['溫體豬肉','#b0241c','#ffffff'],flower:['拜拜用花','#c2407e','#ffffff'],egg:['土雞蛋 放山雞','#d99a1c','#4a1705'],basin:['五金百貨','#1d57b0','#ffffff']
};
const SHOPS=['阿德鐵工廠','順手沖壓','金剛車床','發財五金加工','老鐵焊接','旺來模具','好厝邊彈簧','歪腰螺絲'];
const PRICES=['3把50','1斤40','1包100','買1送1','甜','俗','20元','5顆100','半價','70元','大份80','現撈'];
const W=1024,H=1152,cells=new Map();
// The sheet with every board: name of a cell to [x, y, w, h] in pixels.
{let i=0;for(const a of ARCHES){cells.set('a'+a,[i%2*512,Math.floor(i/2)*96,512,96]);i++;}i=0;for(const k of [...Object.keys(BOARDS),...SHOPS.map((_,n)=>'s'+n)]){cells.set(k,[i%4*256,384+Math.floor(i/4)*72,256,72]);i++;}const y=384+Math.ceil(i/4)*72;PRICES.forEach((_,n)=>cells.set('p'+n,[n*72,y,72,56]));cells.set('white',[PRICES.length*72+12,y+12,24,24]);if(y+56>H)throw new Error('Market boards do not fit');}
const uvOf=k=>{const [x,y,w,h]=cells.get(k),m=2;return [[(x+m)/W,1-(y+h-m)/H],[(x+w-m)/W,1-(y+h-m)/H],[(x+w-m)/W,1-(y+m)/H],[(x+m)/W,1-(y+m)/H]];};
function sheet(){
  const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,W,H);g.textAlign='center';g.textBaseline='middle';
  const write=(k,text,back,ink,size,rim)=>{const [x,y,w,h]=cells.get(k);g.fillStyle=back;g.fillRect(x,y,w,h);if(rim){g.strokeStyle=rim;g.lineWidth=4;g.strokeRect(x+5,y+5,w-10,h-10);}g.fillStyle=ink;g.font=`900 ${size}px ${FONT}`;g.fillText(text,x+w/2,y+h/2+size*.05,w-20);};
  for(const a of ARCHES)write('a'+a,[...a].join(' '),/早|市場/.test(a)&&!/夜|黃昏/.test(a)?'#14532d':'#b3140f','#fff3c4',66,'#f2c14a');
  for(const [k,[text,back,ink]] of Object.entries(BOARDS))write(k,text,back,ink,44);
  SHOPS.forEach((t,i)=>write('s'+i,t,['#e9e6da','#f2d22e','#e9e6da','#20508a'][i%4],['#1d3f7a','#a3140f','#a3140f','#ffffff'][i%4],44,i%2?'':'#7d8386'));
  PRICES.forEach((t,i)=>write('p'+i,t,i%3?'#fffbe8':'#ffe14a','#c4140f',t.length>3?21:28));
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
const hash=(a,b=0)=>{const v=Math.sin(a*91.7+b*47.3)*43758.5453;return v-Math.floor(v);};
const dim=(hex,k)=>[16,8,0].reduce((s,b)=>s|Math.min(255,Math.round((hex>>b&255)*k))<<b,0);
const CLOTH=[0xd9628a,0x3f6fb0,0xe8e2d5,0x2f3238,0xd8a53a,0x5b9a8b,0xb0463b,0x7c5aa0],TARPS=[0x2f6fb8,0xc9473b,0x2f8f62,0xe0a92e,0x3b9aa8],STEEL=0xb9c0c2,DARK=0x2b2f31,WOOD=0x9a7648;
const PILE={veg:[0x4f9a3a,0x86b84a,0xe6e9d8,0x3d7f36,0xe2732c],fruit:[0xd8452e,0xe8a13a,0x9cc04a,0xe6cf4a,0xc23b5a],fish:[0xaebcc4,0x8b9da8,0xd98a72],meat:[0xc4524c,0xd98a80,0xa83a36],flower:[0xd9628a,0xe8c04a,0xf3ecf0,0xb03a78],egg:[0xe2bf96,0xf0e4d2],bread:[0xc98a42,0xe0ae62],poultry:[0xd9a05c,0xc4863f],dumpling:[0xf0eadb,0xe8dcc0]};

// What a stall stands under while it is open, for drawing it and for keeping the rain off:
// the roof of a steel cart, a parasol (round is its radius) or a tarp. A hoop game has none.
export function stallRoof(o,when){
  const k=o.sells[when];
  if(k==='ring')return null;
  if(when!=='morning'&&!['clothes','shoes','toys','veg','fruit','fish','meat','flower'].includes(k))return {cart:true,over:.1,back:-.55,front:.62,h:2.15};
  if(when==='morning'&&hash(o.id)<.62)return {round:Math.min(1.5,o.w*.62),z:-.09,h:2.3};
  return {over:.12,back:-.62,front:.78,h:2.2};
}
export function makeMarketScene(scene,{markets,materials,touch=false}){
  const shine=new THREE.MeshBasicMaterial({map:sheet(),vertexColors:true}),WHITE=uvOf('white');
  // Something round lying there: a dome rx wide and rz deep.
  const tri=(b,p,hex)=>{const n=b.position.length;b.quad([p[0],p[1],p[2],p[2]],hex);b.position.length=n+9;b.normal.length=(n/3+3)*4;b.color.length=(n/3+3)*4;};
  const dome=(b,at,x,y,z,rx,rz,h,hex,n=touch?5:6)=>{const ring=(k,u)=>Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2+x*9;return at(x+Math.cos(a)*rx*k,y+h*u,z-Math.sin(a)*rz*k);}),low=ring(1,.12),mid=ring(.74,.72),top=at(x,y+h,z);for(let i=0;i<n;i++){const j=(i+1)%n;b.quad([low[i],low[j],mid[j],mid[i]],dim(hex,.84));tri(b,[mid[i],mid[j],top],hex);}};
  // A drum or a gas bottle: upright, n-sided.
  const drum=(b,at,x,y,z,r,h,hex,n=8)=>{const ring=q=>Array.from({length:n},(_,i)=>{const a=(i+.5)/n*Math.PI*2;return at(x+Math.cos(a)*r,q,z-Math.sin(a)*r);}),low=ring(y),high=ring(y+h),top=at(x,y+h,z);for(let i=0;i<n;i++){const j=(i+1)%n;b.quad([low[i],low[j],high[j],high[i]],hex);tri(b,[high[i],high[j],top],dim(hex,1.15));}};
  const glowing=(b,p,hex)=>b.quad(p,hex,WHITE),lamp=(b,at,x,y,z,r,hex)=>{for(const [dx,dz] of [[r,0],[0,r]]){const a=at(x-dx,y,z-dz),c=at(x+dx,y,z+dz);glowing(b,[a,c,at(x+dx,y+r*1.5,z+dz),at(x-dx,y+r*1.5,z-dz)],hex);glowing(b,[c,a,at(x-dx,y+r*1.5,z-dz),at(x+dx,y+r*1.5,z+dz)],hex);}};
  const sign=(b,at,k,x0,x1,y0,y1,z,both)=>{front(b,at,x0,x1,y0,y1,z,0xffffff,uvOf(k));if(both)b.quad([at(x1,y0,z-.03),at(x0,y0,z-.03),at(x0,y1,z-.03),at(x1,y1,z-.03)],0xffffff,uvOf(k));};
  const sheetTop=(b,at,x0,x1,z0,y0,z1,y1,hex)=>{b.surf=SURF.canvas;b.quad([at(x0,y0,z0),at(x1,y0,z0),at(x1,y1,z1),at(x0,y1,z1)],hex);b.quad([at(x0,y1,z1),at(x1,y1,z1),at(x1,y0,z0),at(x0,y0,z0)],dim(hex,.62));b.surf=0;};
  const post=(b,at,x,z,h,hex=0x9aa1a4,w=.045)=>box(b,at,x,h/2,z,w,h,w,hex,{top:false});

  // ---- A stall from afar: what it stands under, its table or cart, its board.
  function stallFar(o,when,S,G,P){
    const at=frame(o),k=o.sells[when],r=hash(o.id),w=o.w,lit=when!=='morning',T=TARPS[Math.floor(r*997)%TARPS.length];
    if(k==='ring'){S.surf=SURF.canvas;box(S,at,0,.12,0,w,.24,1.05,0x2f6fb8,{back:false});S.surf=0;for(const s of [-1,1])post(S,at,s*(w/2-.05),-.5,2.2);sign(G,at,k,-w/2,w/2,1.75,2.25,-.48,false);return;}
    const roof=stallRoof(o,when);
    if(roof.cart){
      // A steel cart with a roof of its own, the board along its edge.
      const body=dim(Number('0x'+BOARDS[k][1].slice(1)),.9);box(S,at,0,.56,0,w-.1,.72,.84,body);box(S,at,0,.95,0,w,.07,.98,STEEL,{back:true});front(S,at,-w/2+.12,w/2-.12,.3,.82,.43,dim(body,1.25));
      for(const s of [-1,1]){post(S,at,s*(w/2-.06),.42,2.15,STEEL);post(S,at,s*(w/2-.06),-.4,2.15,STEEL);box(S,at,s*(w/2-.35),.2,.1,.1,.4,.4,0x1e2022,{top:false});}
      sheetTop(S,at,-w/2-.1,w/2+.1,.62,2.12,-.55,2.4,T);sign(G,at,k,-w/2-.05,w/2+.05,2.12,2.12+Math.min(.62,w*.27),.64,false);
      glowing(G,[at(w*.36,2.0,.06),at(w*.36,2.0,.14),at(-w*.36,2.0,.14),at(-w*.36,2.0,.06)],0xfff6df);glowing(G,[at(-w*.36,2.0,.14),at(w*.36,2.0,.14),at(w*.36,2.07,.14),at(-w*.36,2.07,.14)],0xfff6df);
      P.push({...at3(at(0,1.95,.2)),hex:0xffd9a0,size:2.4,a:.3});return;
    }
    // A board on trestles with a cloth; by day under a parasol, in the evening under a tarp and tubes.
    const cloth=[0xd8d2c2,0x3f6fb0,0xc9473b,0x3f8a5c,0xe0d9c8][Math.floor(r*83)%5];S.surf=SURF.canvas;box(S,at,0,.36,0,w-.06,.72,1,cloth,{top:false});S.surf=0;box(S,at,0,.74,0,w,.05,1.08,k==='fish'||k==='meat'?0xcfd6d8:WOOD,{back:true});
    if(roof.round){
      const R=roof.round,n=touch?6:8,y=2.18,pole=-.34;post(S,at,0,pole,2.6,0xc9ccc8,.05);S.surf=0;const two=r<.3;
      for(let i=0;i<n;i++){const a=i/n*Math.PI*2+.3,c=a+Math.PI*2/n,p=at(Math.cos(a)*R,y,pole+.25-Math.sin(a)*R),q=at(Math.cos(c)*R,y,pole+.25-Math.sin(c)*R),top=at(0,y+.52,pole+.25),hex=two?(i%2?0xf0ece0:T):dim(T,i%2?1.08:.95);S.quad([p,q,top,top],hex);S.quad([q,p,top,top],dim(hex,.55));}
    }else{
      for(const s of [-1,1]){post(S,at,s*(w/2-.04),.5,2.1);post(S,at,s*(w/2-.04),-.5,2.35);}sheetTop(S,at,-w/2-.12,w/2+.12,.78,2.08,-.62,2.42,T);
    }
    // From farther off the goods are only their colours.
    if(PILE[k])for(let i=0,n=4;i<n;i++)S.quad([at(-w/2+.06+i*w/n,.78,.5),at(-w/2+w/n+i*w/n-.03,.78,.5),at(-w/2+w/n+i*w/n-.03,.96,-.44),at(-w/2+.06+i*w/n,.96,-.44)],dim(PILE[k][(i+Math.floor(r*50))%PILE[k].length],.82));
    if(lit){sign(G,at,k,-w/2,w/2,2.1,2.1+Math.min(.5,w*.25),.8,false);glowing(G,[at(-w*.4,2.02,.3),at(w*.4,2.02,.3),at(w*.4,2.09,.3),at(-w*.4,2.09,.3)],0xf4fbff);glowing(G,[at(-w*.4,2.02,.22),at(-w*.4,2.02,.3),at(w*.4,2.02,.3),at(w*.4,2.02,.22)].reverse(),0xf4fbff);P.push({...at3(at(0,1.95,.4)),hex:0xffeccc,size:2.4,a:.24});}
    else if(r>.45&&BOARDS[k])sign(G,at,k,-w*.34,w*.34,.16,.16+w*.17,.56,false);
  }
  const at3=p=>({x:p[0],y:p[1],z:p[2]});
  // ---- And close by: the goods.
  function stallNear(o,when,S,G,P){
    const at=frame(o),k=o.sells[when],r=i=>hash(o.id,i),w=o.w,cart=when!=='morning'&&!['clothes','shoes','toys','veg','fruit','fish','meat','flower','ring'].includes(k),y=cart?.985:.765;
    const price=(x,z,i,h=.28)=>{const n=Math.floor(r(i+40)*PRICES.length);sign(G,at,'p'+n,x-.13,x+.13,y+h,y+h+.2,z,false);box(S,at,x,y+h/2,z-.01,.015,h,.015,0xe8e2d0,{back:false,top:false});};
    const pot=(x,z,q=.22,h=.3,hex=0xaab2b5,inside=0x8a4a1c)=>{blob(S,at,x,y+h*.5,z,q,h*.9,hex,7,false);const n=6,c=at(x,y+h*.92,z);for(let i=0;i<n;i+=2){const p=a=>at(x+Math.cos(a)*q*.8,y+h*.92,z-Math.sin(a)*q*.8);S.quad([c,p(i/n*6.283),p((i+1)/n*6.283),p((i+2)/n*6.283)],inside);}P.push({...at3(at(x,y+h,z)),steam:1,seed:r(7+x*9)});};
    if(PILE[k]&&!cart||k==='veg'){
      // Trays leaning to the customer, each with one kind of thing heaped on it.
      const n=Math.max(3,Math.round(w/.5)),step=(w-.1)/n,list=PILE[k]??PILE.veg,flatly=!['veg','fruit','flower'].includes(k),many=touch?3:5;
      for(let row=0;row<(flatly?1:2);row++)for(let i=0;i<n;i++){
        const x=-w/2+.05+step*(i+.5),z=row?-.24:.26,lift=row?.2:.04,hex=list[Math.floor(r(i*3+row*17)*list.length)],d=flatly?.8:.44;
        if(flatly){
          // Ice, steel trays or basketwork, and what lies on it in rows.
          S.quad([at(x-step*.46,y+.05,z+.24),at(x+step*.46,y+.05,z+.24),at(x+step*.46,y+.24,-.46),at(x-step*.46,y+.24,-.46)],{fish:0xe6f0f4,meat:0xf0ece4,egg:0x8a8f86,bread:0xb98a52,dumpling:0xc9a876,poultry:0xc4cacc}[k]);front(S,at,x-step*.46,x+step*.46,y,y+.05,z+.24,0x9aa1a4);
          const rows=k==='egg'||k==='dumpling'?(touch?3:5):touch?3:4,cols=k==='egg'||k==='dumpling'?(touch?2:3):k==='poultry'?1:2;
          for(let a=0;a<rows;a++)for(let c=0;c<cols;c++){const px=x+((c+.5)/cols-.5)*step*.86,pz=.36-a*.74/(rows-.5),py=y+.06+(.44-pz)*.2,tone=dim(list[(i+a*c)%list.length],.92+r(a*5+c+i*3)*.16),wide=step*.86/cols/2;
            if(k==='meat')box(S,at,px,py+.04,pz,wide*1.7,.09,.15,tone,{back:false});else if(k==='fish'){dome(S,at,px,py,pz,wide*.5,.16,.07,tone,5);tri(S,[at(px-.045,py+.03,pz-.2),at(px+.045,py+.03,pz-.2),at(px,py+.04,pz-.12)],dim(tone,.8));}else if(k==='poultry'){dome(S,at,px,py,pz,wide*.72,.11,.15,tone);for(const e of [-1,1])box(S,at,px+e*wide*.3,py+.05,pz+.11,.035,.04,.1,dim(tone,.85),{back:false});}else dome(S,at,px,py,pz,wide*(k==='bread'?.9:.82),k==='bread'?.075:.06,k==='bread'?.09:.075,tone,5);}
          continue;
        }
        box(S,at,x,y+lift/2+.03,z,step*.92,lift+.06,d,[0xc4453a,0x3f6fb0,0x7c6a4c,0xe0ddd2][Math.floor(r(i+60)*4)],{back:false});
        for(let j=0;j<many;j++){const px=x+(j<4?(j%2-.5)*step*.44:0),pz=z+(j<4?(j<2?.1:-.1):0);if(k==='veg'&&(i+row)%3===0){for(const e of [-.05,0,.05])box(S,at,px+e,y+lift+.1,pz,.03,.07,.3,e?hex:0xe6e9d8,{back:false});}else if(k==='flower'){box(S,at,px,y+lift+.16,pz,.05,.26,.05,0x3d7f36,{back:false,top:false});dome(S,at,px,y+lift+.26,pz,.1,.1,.13,hex,5);}else dome(S,at,px,y+lift+(j<4?.05:.13),pz,step*.235,step*.23,.16+r(i+j)*.03,dim(hex,.9+j*.05));}
      }
      price(-w*.25,.3,1);price(w*.28,.1,2,.42);if(k==='meat')for(let i=0;i<3;i++)box(S,at,-w*.3+i*w*.28,1.62,-.3,.16,.5,.08,i%2?0xc4524c:0xe0b0a0,{top:false});
      // Crates and a stool beside it.
      box(S,at,-w*.28,.2,-.8,.5,.4,.36,0x3f6fb0);return;
    }
    if(k==='clothes'){
      for(let i=0,x=-w/2+.1;x<w/2-.05;i++,x+=.16)box(S,at,x,1.55,-.2,.05,.72,.46,CLOTH[Math.floor(r(i)*8)],{top:true});box(S,at,0,1.93,-.2,w,.03,.03,STEEL);
      for(let i=0;i<6;i++)box(S,at,-w*.38+i*w*.15,y+.06+r(i)*.05,.28,w*.14,.12+r(i)*.08,.34,CLOTH[Math.floor(r(i+9)*8)],{back:false});price(0,.48,3,.2);return;
    }
    if(k==='shoes'){for(let j=0;j<3;j++)for(let i=0;i<6;i++){const x=-w/2+.18+i*(w-.3)/5,hex=CLOTH[Math.floor(r(i+j*7)*8)];box(S,at,x,y+.05+j*.1,.32-j*.32,.09,.08,.24,hex,{back:false});box(S,at,x+.1,y+.05+j*.1,.32-j*.32,.08,.08,.24,hex,{back:false});}price(w*.3,.45,4);return;}
    if(k==='basin'){for(let i=0;i<5;i++)for(let j=0;j<3;j++)box(S,at,-w/2+.25+i*(w-.4)/4,y+.07+j*.13,(i%2)*.3-.1,.3-j*.03,.12,.3-j*.03,[0xe0584a,0x3f8fd0,0xf0ece0,0x4fa060,0xe8b83a][(i+j)%5],{back:false});for(let i=0;i<5;i++)box(S,at,-w*.4+i*.2,1.3,-.46,.04,1.1,.04,[0xb98a52,0x3f6fb0][i%2],{top:false});return;}
    if(k==='toys'){for(let i=0;i<(touch?8:16);i++)blob(S,at,-w/2+.2+i%8*(w-.35)/7,y+.13+Math.floor(i/8)*.24,.25-Math.floor(i/8)*.4,.11,.24,[0xe8487c,0xf2c318,0x3f8fd0,0xf0ece0,0x8a5ac0,0x4fb070][Math.floor(r(i)*6)],5,false);price(0,.5,2,.1);return;}
    if(k==='ring'){for(let i=0;i<(touch?8:18);i++)box(S,at,-w*.4+i%6*w*.16,.37,.35-Math.floor(i/6)*.34,.09,.26,.09,[0x2f7a3a,0xc4453a,0xe8b83a,0xe0ddd2][i%4],{back:false});return;}
    if(k==='balloon'){
      // A board of balloons at the back, toy guns on the counter.
      box(S,at,0,1.5,-.36,w-.14,1.0,.05,0x1d3f7a);for(let j=0;j<(touch?3:4);j++)for(let i=0;i<7;i++)dome(S,(x,q,z)=>at(x,1.15+j*.22-z,-.32+q),-w*.38+i*w*.127,0,0,.085,.1,.14,[0xe8487c,0xf2c318,0x3f8fd0,0x4fb070,0xf08030][(i*2+j)%5]);for(const s of [-1,1])box(S,at,s*w*.2,y+.05,.3,.05,.06,.5,DARK,{back:false});return;
    }
    // ---- Things cooked on the spot.
    if(k==='soup'||k==='tofu'||k==='oyster'||k==='dumpling'&&cart){pot(-w*.28,-.1,.26,.34);pot(w*.02,-.1,.22,.3,0x8d9698,0xc9a05a);for(let i=0;i<4;i++)box(S,at,w*.3,y+.05+i*.06,.1,.2,.05,.2,[0xf0ece0,0xe0584a][i%2],{back:false});}
    else if(k==='cutlet'||k==='potato'||k==='bread'||k==='poultry'||k==='egg'){
      box(S,at,-w*.24,y+.14,-.12,w*.38,.28,.5,0x9aa3a6);S.quad([at(-w*.4,y+.285,.1),at(-w*.08,y+.285,.1),at(-w*.08,y+.285,-.34),at(-w*.4,y+.285,-.34)],0x6a3a12);P.push({...at3(at(-w*.24,y+.35,-.1)),steam:1,seed:r(3)});
      for(let i=0;i<(touch?5:10);i++)dome(S,at,w*.08+i%5*w*.085,y+.02+Math.floor(i/5)*.05,.28-Math.floor(i/5)*.22,w*.046,.085,.1,dim(0xd9932f,.85+r(i)*.3));box(S,at,w*.26,y+.01,.14,w*.44,.03,.6,0xe8e4d8,{back:false});
    }else if(k==='sausage'||k==='corn'||k==='squid'){
      box(S,at,0,y+.07,.05,w*.8,.14,.46,0x3a3330);glowing(G,[at(-w*.38,y+.15,.24),at(w*.38,y+.15,.24),at(w*.38,y+.15,-.14),at(-w*.38,y+.15,-.14)],0xd8480f);const hex={sausage:0xa83a26,corn:0xe8b83a,squid:0xd98a62}[k];
      for(let i=0;i<8;i++)box(S,at,-w*.34+i*w*.097,y+.19,.05,.055+(k==='squid'?.05:0),.05,.4,dim(hex,.85+r(i)*.3),{back:false});P.push({...at3(at(-w*.2,y+.3,0)),steam:1.3,seed:r(1)},{...at3(at(w*.2,y+.3,0)),steam:1.3,seed:r(2)});
    }else if(k==='drink'||k==='ice'){for(let i=0;i<(touch?5:9);i++){const x=-w*.4+i%5*w*.2,z=.24-Math.floor(i/5)*.3;if(k==='ice'){box(S,at,x,y+.03,z,.2,.06,.2,0xf0f4f4,{back:false});dome(S,at,x,y+.05,z,.11,.11,.17,0xf6f2e6);dome(S,at,x,y+.14,z+.02,.075,.075,.1,[0xf2b02a,0xd8452e,0x8a5a3a][i%3],5);}else{box(S,at,x,y+.09,z,.085,.18,.085,[0xc8b45a,0x9a7a3a,0xd8c88a][i%3],{back:false});box(S,at,x,y+.19,z,.1,.02,.1,0xf4f4f0,{back:false});}}if(k==='drink')for(let i=0;i<5;i++)box(S,at,-w*.42+i*.07,1.2,-.56,.045,1.7,.045,[0x6a8a3a,0x8a5a3a][i%2],{top:true});}
    else if(k==='candied'){for(let i=0;i<9;i++){const x=-w*.4+i*w*.1,z=i%2*.14;box(S,at,x,y+.2,z,.02,.4,.02,0xe0d0a0,{back:false,top:false});for(let j=0;j<3;j++)dome(S,at,x,y+.2+j*.1,z,.045,.045,.09,0xc8182c,5);}}
    // Gas bottle and a bin at the back; a strip of bulbs under the roof's edge.
    if(r(8)<.7){drum(S,at,w/2-.25,.02,-.72,.14,.6,0x5f8a9a,7);}box(S,at,-w/2+.25,.25,-.72,.34,.5,.3,0x3a6a4a);
    for(let i=0;i<(touch?4:7);i++)lamp(G,at,-w/2+.1+i*(w-.2)/(touch?3:6),2.0,.6,.035,0xffe2a0);price(w*.36,.44,5,.06);
  }
  // ---- Lights across the street and the gate with the market's name.
  function overhead(s,S,G,P){
    const lit=s.open!=='morning',{road:r,ux,uz}=s;
    if(s.market.when.length>1||lit)for(let m=7;m<s.len-4;m+=touch?12:9){
      const mid={x:r.a.x+ux*m,z:r.a.z+uz*m},half=r.half+1.1,n=touch?6:9;let last=null;
      for(let i=0;i<=n;i++){const t=i/n*2-1,y=4.9-.55*(1-t*t),p=cross(mid,ux,uz,t*half,y);if(last)S.quad([last,p,[p[0],p[1]+.025,p[2]],[last[0],last[1]+.025,last[2]]],0x23272b),S.quad([p,last,[last[0],last[1]+.025,last[2]],[p[0],p[1]+.025,p[2]]],0x23272b);last=p;
        if(i&&i<n){const f=frame({x:p[0],z:p[2],yaw:Math.atan2(ux,uz)}),hex=lit?[0xffd9a0,0xff7a4a,0xffe7c0][(i+Math.round(m))%3]:0xd8d4c6;if(i%3===1)blob({quad:(q,h)=>glowing(G,q,h)},f,0,y-.2,0,.15,.3,lit?0xff4a26:0xb02a1c,6);else lamp(G,f,0,y-.11,0,.05,hex);if(lit&&i%3===1)P.push({x:p[0],y:p[1]-.2,z:p[2],hex:0xff7a44,size:2.1,a:.6});}}
    }
    for(const g of s.gates){
      const at=frame(g),h=g.half;for(const e of [-1,1]){box(S,at,e*h,2.9,0,.26,5.8,.26,0xb3261d);box(S,at,e*h,.25,0,.42,.5,.42,0x8d8a82);}
      box(S,at,0,5.15,0,h*2+.5,1.05,.2,0x8f1a14,{bottom:true});box(S,at,0,5.82,0,h*2+1,.16,.5,0xe0ab35,{bottom:true});const name=s.open==='morning'&&s.market.day?s.market.day:s.market.name,key='a'+name,l=Math.min(h-.1,2.6);
      sign(G,at,key,-l,l,4.72,4.72+l*.375,.13,false);sign(G,(x,y,z)=>at(-x,y,-z),key,-l,l,4.72,4.72+l*.375,.13,false);
      if(lit){for(let i=0;i<=8;i++)for(const z of [.28,-.28])lamp(G,at,-h+i*h/4,5.9,z,.05,i%2?0xffd24a:0xff5a3a);P.push({...at3(at(0,5.2,.6)),hex:0xffb060,size:3.4,a:.16},{...at3(at(0,5.2,-.6)),hex:0xffb060,size:3.4,a:.16});}
    }
  }
  const cross=(p,ux,uz,off,y)=>[p.x-uz*off,y,p.z+ux*off];

  // ---- Red tables, stools, beer and a stove on each.
  function supper(o,S,G,P){
    const r=i=>hash(o.id,i),duck=o.kind==='duck';
    for(const [n,q] of o.tables.entries()){
      const at=frame(q),hex=0xb8281e;const ring=(y,R)=>Array.from({length:8},(_,i)=>at(Math.cos(i*Math.PI/4)*R,y,-Math.sin(i*Math.PI/4)*R)),a=ring(.72,.46),b=ring(.66,.46),c=at(0,.72,0);
      for(let i=0;i<8;i+=2)S.quad([c,a[i],a[i+1],a[(i+2)%8]],hex);for(let i=0;i<8;i++)S.quad([b[i],b[(i+1)%8],a[(i+1)%8],a[i]],dim(hex,.7));for(const e of [-1,1])box(S,at,e*.16,.34,0,.05,.66,.36,0x8d9698,{top:false});
      for(let i=0;i<4;i++){const t=i*Math.PI/2+(r(n)*.0);box(S,at,Math.sin(t)*.8,.21,Math.cos(t)*.8,.27,.42,.27,i%2?0xc4342b:0x2f62b0);}
      if(touch&&n>1)continue;
      // A little stove with the pot, or dishes; green bottles, glasses, a dish of peanuts.
      if(duck||r(n+5)<.35){box(S,at,0,.78,0,.26,.12,.26,0x3a3d3f);blob(S,at,0,.9,0,.2,.24,duck?0x6a4a34:0xaab2b5,8,false);const t=at(0,.965,0);S.quad([at(-.14,.965,.14),at(.14,.965,.14),at(.14,.965,-.14),at(-.14,.965,-.14)],duck?0x5a2a10:0xc86a2a);glowing(G,[at(-.1,.735,.14),at(.1,.735,.14),at(.1,.765,.14),at(-.1,.765,.14)],0x58a0ff);P.push({x:t[0],y:t[1]+.05,z:t[2],steam:1.5,seed:r(n+2)});}
      else for(let i=0;i<4;i++){const x=Math.sin(i*1.57+.5)*.2,z=Math.cos(i*1.57+.5)*.2;box(S,at,x,.735,z,.2,.03,.2,0xf0ece0,{back:true});dome(S,at,x,.75,z,.085,.085,.07,[0x4f9a3a,0xc86a2a,0xd8a53a,0xa83a26][Math.floor(r(i+n*5)*4)]);}
      const m=2+Math.floor(r(n+20)*3);for(let i=0;i<m;i++){const x=Math.sin(i*1.4+n)*.36,z=Math.cos(i*1.4+n)*.36;box(S,at,x,.84,z,.06,.24,.06,0x2c6a34);box(S,at,x,1,z,.028,.1,.028,0x2c6a34,{top:true});}
      if(r(n+30)<.6)for(let i=0;i<3;i++)box(S,at,.62+i*.08,.13,-.5+i*.03,.07,.26,.07,0x2c6a34);
    }
    // Lanterns under the arcade, the open kitchen by the door, crates of empties.
    const at=frame(o),face=o.deep/2,n=Math.max(2,Math.round(o.w/1.5));for(let i=0;i<n;i++){const x=-o.w/2+.5+i*(o.w-1)/(n-1);blob({quad:(q,h)=>glowing(G,q,h)},at,x,2.55,face+.12,.17,.36,0xff3a20,7);P.push({...at3(at(x,2.5,face+.2)),hex:0xff6a3a,size:1.4,a:.26});}
    const x=-o.w/2+.75,z=-face+.42;box(S,at,x,.43,z,1.15,.86,.6,STEEL);blob(S,at,x-.15,.92,z,.27,.2,0x2b2d2e,8,false);glowing(G,[at(x-.4,.8,z+.31),at(x+.1,.8,z+.31),at(x+.1,.86,z+.31),at(x-.4,.86,z+.31)],0xff9a30);P.push({...at3(at(x-.15,1.05,z)),steam:2,seed:r(40)});
    for(let i=0;i<3;i++)box(S,at,o.w/2-.35,.16+i*.3,z+.05,.42,.28,.32,[0xd8a53a,0x2f7a3a][i%2]);P.push({...at3(at(0,2.6,0)),hex:0xffdba8,size:2.2,a:.14});
  }
  // ---- A works in a lane: the shutter up, machines and steel by day, shut at night.
  function workshop(o,open,S,G,P){
    const at=frame(o),w=o.w-.3,back=-o.deep*.45+.05,face=o.deep*.55,r=i=>hash(o.id,i);
    if(!o.house.sign||o.house.sign<0){box(S,at,0,3.2,face+.07,Math.min(w,4.4)+.1,1.0,.06,0x7d8386,{back:false});const l=Math.min(w,4.4)/2,h=Math.min(.95,l*.5625);sign(G,at,'s'+o.name,-l,l,3.2-h/2,3.2+h/2,face+.11,false);}
    // A roof of ribbed sheet over the kerb.
    S.surf=SURF.sheet;const hue=[0x4b8068,0x5f7fa6,0xa7ada8][Math.floor(r(1)*3)];S.quad([at(-w/2,2.52,face+.75),at(w/2,2.52,face+.75),at(w/2,2.68,face),at(-w/2,2.68,face)],hue);S.quad([at(-w/2,2.68,face),at(w/2,2.68,face),at(w/2,2.52,face+.75),at(-w/2,2.52,face+.75)],dim(hue,.55));
    if(!open){S.surf=SURF.shutter;front(S,at,-w/2,w/2,0,2.62,back,[0x6f8078,0x4f6b86,0x8f8a7c][Math.floor(r(2)*3)]);S.surf=0;}
    else{
      S.surf=SURF.sheet;front(S,at,-w/2,w/2,0,2.5,back,0x59605f);S.surf=SURF.shutter;front(S,at,-w/2,w/2,2.3,2.66,back+.16,0x8f9694);S.surf=0;flat(S,...xz(at(0,0,(back+face)/2)),o.yaw,w,face-back,.062,0x45474a);
      glowing(G,[at(-w*.3,2.28,back+.3),at(w*.3,2.28,back+.3),at(w*.3,2.34,back+.3),at(-w*.3,2.34,back+.3)],0xeaf6ff);
      // Tools on the wall, drums.
      for(let i=0;i<5;i++)box(S,at,-w*.1+i*.2,1.6+r(i)*.25,back+.05,.05,.34,.04,[0xc2452f,STEEL,0xe0a92e][i%3]);
      const x=-w*.22,z=back+.62;
      if(o.kind==='press'){box(S,at,x,.45,z,.9,.9,.6,0x3f7a5c);box(S,at,x,1.45,z-.12,.9,1.1,.34,0x3f7a5c);box(S,at,x,1.75,z+.12,.5,.5,.3,0xe0a92e,{bottom:true});box(S,at,x,1.3,z+.12,.14,.5,.14,STEEL);blob(S,(u,v,q)=>at(x+.5+q*.3,1.55+u,z-.1+(v)),0,0,0,.34,.5,0x2c5a44,8);}
      else if(o.kind==='lathe'){box(S,at,x,.42,z,1.7,.84,.5,0x4a6a7a);box(S,at,x-.58,1.05,z,.5,.5,.46,0x4a6a7a);box(S,at,x+.1,1.05,z,.95,.1,.1,STEEL);box(S,at,x+.62,1,z,.26,.34,.3,0x3a5260);lamp(G,at,x-.05,1.45,z+.1,.05,0xfff0c0);}
      else{box(S,at,x,.55,z,1.2,.08,.7,0x55585a,{bottom:true});for(const e of [-1,1])box(S,at,x+e*.5,.26,z,.07,.52,.6,0x55585a);box(S,at,x,.7,z,.5,.2,.1,0x8a8f92);box(S,at,x-.85,.35,z,.34,.62,.5,0xc2452f);}
      P.push({...at3(at(x+(o.kind==='weld'?.05:.2),o.kind==='weld'?.8:1.05,z+.15)),spark:o.kind==='weld'?1:o.kind==='lathe'?.35:0,seed:r(4)});
      for(let i=0;i<2;i++)drum(S,at,w/2-.35-i*.5,.06,back+.35,.23,.8,[0x2f62b0,0xc2452f][i]);
    }
    // Bars, plates and finished parts out by the kerb, day and night.
    for(let i=0;i<5;i++)box(S,at,w/2-.3+(i%2)*.07,.1+Math.floor(i/2)*.07,face*.35,.06,.06,1.5,[0x8a8f92,0x7a5a44][i%2]);
    box(S,at,w*.12,.09,face*.5,.9,.14,.7,WOOD);for(let i=0;i<(touch?4:8);i++)box(S,at,w*.12-.3+i%4*.2,.25+Math.floor(i/4)*.16,face*.5,.17,.15,.5,0x9aa3a6,{back:false});
  }
  const xz=p=>[p[0],p[2]];

  // ---- Parts, built once and kept while near; joined into the two meshes when the set changes.
  const parts=new Map(),vapour=[];let shown='',solid=null,glow=null,points=0,tris=0;
  function make(draw){
    const S=new Buffer(),G=new Buffer(true,{linear:true}),P=[];draw(S,G,P);
    return {P,S:{p:new Float32Array(S.position),n:new Int8Array(S.normal),c:new Uint8Array(S.color)},G:{p:new Float32Array(G.position),n:new Int8Array(G.normal),c:new Uint8Array(G.color),u:new Float32Array(G.uv)}};
  }
  const sum=(list,f)=>list.reduce((t,o)=>t+f(o),0),join=(list,Type,f)=>{const out=new Type(sum(list,o=>f(o).length));let i=0;for(const o of list){out.set(f(o),i);i+=f(o).length;}return out;};
  function mesh(old,list,material,pick){
    if(old){scene.remove(old);old.geometry.dispose();}const use=list.map(pick),n=sum(use,u=>u.p.length/3);if(!n)return null;
    const g=new THREE.BufferGeometry(),b=new THREE.InterleavedBuffer(join(use,Int8Array,u=>u.n),4);g.setAttribute('position',new THREE.BufferAttribute(join(use,Float32Array,u=>u.p),3));g.setAttribute('normal',new THREE.InterleavedBufferAttribute(b,3,0,true));
    if(use[0].u)g.setAttribute('uv',new THREE.BufferAttribute(join(use,Float32Array,u=>u.u),2));else g.setAttribute('across',new THREE.InterleavedBufferAttribute(b,1,3,true));
    g.setAttribute('color',new THREE.BufferAttribute(join(use,Uint8Array,u=>u.c),4,true));g.computeBoundingSphere();const m=new THREE.Mesh(g,material);m.matrixAutoUpdate=false;m.name='markets';scene.add(m);tris+=n/3;return m;
  }

  // ---- Steam, sparks and haze.
  const MOST=touch?150:420,geometry=new THREE.BufferGeometry(),pos=new Float32Array(MOST*3),col=new Float32Array(MOST*4),size=new Float32Array(MOST);
  for(const [name,a,n] of [['position',pos,3],['tint',col,4],['size',size,1]]){const b=new THREE.BufferAttribute(a,n);b.setUsage(THREE.DynamicDrawUsage);geometry.setAttribute(name,b);}
  const air=new THREE.Points(geometry,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uHigh:{value:600}},
    vertexShader:'attribute vec4 tint;attribute float size;varying vec4 vTint;uniform float uHigh;void main(){vTint=tint;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(240.,size*uHigh*projectionMatrix[1][1]*.5/max(.1,-p.z));}',
    fragmentShader:'varying vec4 vTint;void main(){float d=length(gl_PointCoord-.5)*2.;float a=1.-smoothstep(0.,1.,d);gl_FragColor=vec4(vTint.rgb,vTint.a*a*a);}'}));
  air.frustumCulled=false;air.visible=false;air.name='market air';air.renderOrder=8;scene.add(air);const tone=new THREE.Color();
  function breathe(t,eye,dark,high){
    let n=0;const put=(x,y,z,r,g,b,a,s)=>{if(n>=MOST||a<.01)return;pos.set([x,y,z],n*3);col.set([r,g,b,a],n*4);size[n++]=s;},far=touch?38:70;
    for(const q of vapour){
      const d=Math.hypot(q.x-eye.x,q.z-eye.z);if(d>far)continue;const near=Math.min(1,(far-d)/10);
      if(q.size){if(dark>.1){tone.setHex(q.hex);put(q.x,q.y,q.z,tone.r,tone.g,tone.b,q.a*near*Math.min(1,dark*1.3),q.size);}continue;}
      if(q.steam){const m=d<16?4:2;for(let i=0;i<m;i++){const k=(t*.42+q.seed+i/m)%1,w=Math.sin(t*1.3+i*2.1+q.seed*9)*.1*k,c=.62+.3*(1-dark);put(q.x+w+k*.1,q.y+k*1.05*q.steam**.4,q.z+w*.6,c,c,c,(1-k)*Math.min(1,k*6)*.5*near,(.2+k*.55)*q.steam);}continue;}
      // Welding comes in bursts: a hard blue-white point with sparks falling from it.
      if(q.spark){const on=(t*.31+q.seed)%1<.62&&Math.sin(t*37+q.seed*50)>-.55;if(!on)continue;if(q.spark===1)put(q.x,q.y,q.z,.75,.9,1,.95*near,.55+.25*Math.sin(t*61));for(let i=0;i<(touch?4:9);i++){const k=(t*2.1+i*.137+q.seed)%1,a=i*2.4+Math.floor(t*2.1+i*.137)*1.7;put(q.x+Math.cos(a)*k*.55,q.y+.25*k-1.2*k*k*.6,q.z+Math.sin(a)*k*.55,1,.72-.3*k,.3,(1-k)*near*q.spark**.5,.045);}}
    }
    points=n;geometry.setDrawRange(0,n);air.visible=n>0;air.material.uniforms.uHigh.value=high;if(n)for(const k of ['position','tint','size'])geometry.attributes[k].needsUpdate=true;
  }

  const wide=touch?78:135,close=touch?22:36,late=touch?40:70;let clock=0,built=0;
  // Nothing wholly behind the one who looks: what: its middle and how far it reaches from there.
  function wanted(p,facing){
    const away=list=>Math.min(...list.map(o=>Math.hypot(o.x-p.x,o.z-p.z))),seen=(x,z,r)=>!facing||(x-p.x)*facing.fx+(z-p.z)*facing.fz>-9-r,piece=list=>{const a=list[0],b=list.at(-1);return seen((a.x+b.x)/2,(a.z+b.z)/2,Math.hypot(a.x-b.x,a.z-b.z)/2+1.5);};
    const out=[],lights=markets.minute,late_=openAt('supper',lights);
    for(const s of markets.near(p,wide))if(s.open&&s.stalls){
      if(seen(s.x,s.z,s.len/2+3))out.push(['o'+s.id+s.open,(S,G,P)=>overhead(s,S,G,P),Math.hypot(s.x-p.x,s.z-p.z)*.5]);
      // The stalls come in pieces of eight, near ones with their goods.
      for(let i=0;i<s.stalls.length;i+=8){const some=s.stalls.slice(i,i+8);if(!piece(some))continue;out.push(['f'+s.id+':'+i+s.open,(S,G,P)=>{for(const o of some)stallFar(o,s.open,S,G,P);},away(some)*.5]);if(away(some)<close)out.push(['n'+s.id+':'+i+s.open,(S,G,P)=>{for(const o of some)stallNear(o,s.open,S,G,P);},away(some)]);}
    }
    if(late_)for(const o of markets.houses.suppers(p,late))if(seen(o.x,o.z,5))out.push(['s'+o.id,(S,G,P)=>supper(o,S,G,P),away([o])*.6]);
    const open=openAt('works',lights);for(const o of markets.houses.workshops(p,late))if(seen(o.x,o.z,5))out.push(['w'+o.id+open,(S,G,P)=>workshop(o,open,S,G,P),away([o])*.8]);
    return out.sort((a,b)=>a[2]-b[2]);
  }
  return {
    get stats(){return {parts:parts.size,tris,points};},
    // now: everything at once, behind a loading screen.
    update(dt,p,{dark=0,high=600,now=false,facing=null}={}){
      clock+=dt;if(now||(built+=dt)>.16||!shown){
        built=0;const want=wanted(p,facing),keys=new Set(want.map(w=>w[0]));let fresh=now?1e9:touch?3:5;
        // What matters most first, until the allowance is used up; the rest isn't even built.
        let room=touch?11500:44000;const list=[];
        for(const [k,draw] of want){
          if(room<400)break;if(!parts.has(k)){if(fresh--<=0)continue;parts.set(k,make(draw));}
          const o=parts.get(k),n=(o.S.p.length+o.G.p.length)/9;if(n<=room){room-=n;list.push(k);}
        }
        const id=list.join();
        if(id!==shown){shown=id;tris=0;vapour.length=0;const use=list.map(k=>parts.get(k));for(const o of use)vapour.push(...o.P);solid=mesh(solid,use,materials.solid,o=>o.S);glow=mesh(glow,use,shine,o=>o.G);}
        if(parts.size>want.length+(touch?24:60))for(const k of parts.keys())if(!keys.has(k))parts.delete(k);
      }
      breathe(clock,p,dark,high);shine.color.setScalar(dark>.5?1:dark>.1?.95:.86);
    },
    // Pools of light for the street's own map of lamps (light.js).
    lamps(p,r){
      const out=[],m=markets.minute;for(const s of markets.near(p,r))if(s.open&&s.open!=='morning'&&s.stalls)for(let i=0;i<s.stalls.length;i+=2){const o=s.stalls[i];out.push({x:o.x,z:o.z,r:5.4,hex:'255,208,150',a:.44});}
      if(openAt('supper',m))for(const o of markets.houses.suppers(p,r))out.push({x:o.x+Math.sin(o.yaw),z:o.z+Math.cos(o.yaw),r:5,hex:'255,150,84',a:.16});return out;
    }
  };
}
