// Finer houses for 中 and 高: what stands out from the wall gets a real thickness. Casings and sills
// round the windows, round fans on the air conditioners, pipes and cables, piers with a foot,
// copings, steel tanks on legs, racks and dishes on the roofs. Houses stand, and are as wide and as
// high, as on 低: nothing here reaches further than what hung on the wall before.
import {SURF,box,front} from '../sanchong/meshKit.js';

const shade=(hex,k)=>[16,8,0].reduce((s,b)=>s|Math.min(255,Math.round((hex>>b&255)*k))<<b,0);
// Chance for one house, without touching the numbers the house itself is drawn with.
const roll=(a,b)=>{const v=Math.sin(a*12.9898+b*78.233)*43758.5453;return v-Math.floor(v);};
const point=(buffer,p,n,hex)=>{buffer.position.push(...p);buffer.normal.push(n[0]*127,n[1]*127,n[2]*127,0);buffer.color.push(hex>>16&255,hex>>8&255,hex&255,buffer.surf);};
const turned=(at,x,y,z)=>{const o=at(0,0,0),p=at(x,y,z);return [p[0]-o[0],y,p[2]-o[2]];};
// An upright round thing, smooth all round; top: how high its dome rises, half: only the side away from the wall.
function drum(buffer,at,x,y0,y1,z,r,hex,n,{top=0,half=false}={}){
  const from=half?-.1:0,turn=(half?Math.PI*1.2/Math.PI:2)*Math.PI,ring=(y,k,up)=>Array.from({length:n+1},(_,i)=>{const a=from*Math.PI+turn*i/n,c=Math.cos(a),s=Math.sin(a),l=Math.hypot(1,up);return {p:at(x+c*r*k,y,z+s*r*k),n:turned(at,c/l,up/l,s/l)};});
  const rows=[ring(y0,1,0),ring(y1,1,0)];if(top)rows.push(ring(y1,1,.6),ring(y1+top*.75,.6,1.4));
  for(let j=1;j<rows.length;j++){if(j===2)continue;const a=rows[j-1],b=rows[j];for(let i=0;i<n;i++)for(const v of [a[i+1],a[i],b[i],a[i+1],b[i],b[i+1]])point(buffer,v.p,v.n,hex);}
  if(top){const a=rows[3],c=at(x,y1+top,z);for(let i=0;i<n;i++){point(buffer,a[i+1].p,a[i+1].n,hex);point(buffer,a[i].p,a[i].n,hex);point(buffer,c,[0,1,0],hex);}}
}
// A flat round face toward the street.
function face_(buffer,at,x,y,z,r,hex,n){for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2,o=turned(at,0,0,1);point(buffer,at(x,y,z),o,hex);point(buffer,at(x+Math.cos(a)*r,y+Math.sin(a)*r,z),o,hex);point(buffer,at(x+Math.cos(b)*r,y+Math.sin(b)*r,z),o,hex);}}
// A bar along the wall. Its underside takes light from the street, as the wall below it does.
function lip(buffer,at,x0,x1,y0,y1,z0,z1,hex,{bottom=false,...options}={}){
  box(buffer,at,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,x1-x0,y1-y0,z1-z0,hex,{back:false,...options});if(!bottom)return;
  const n=turned(at,0,-.4,.9),dim=shade(hex,.72),q=[at(x0,y0,z0),at(x1,y0,z0),at(x1,y0,z1),at(x0,y0,z1)];for(const i of [0,1,2,0,2,3])point(buffer,q[i],n,dim);
}

// full: 1 for 中 and phones, 2 for everything.
export const fineHouses=full=>({
  window(d,at,x0,x1,y0,y1,z,hex){
    const edge=shade(hex,1.08);
    lip(d,at,x0-.11,x1+.11,y0-.1,y0,z,z+.15,0xaaa498,{bottom:true});
    if(full<2){front(d,at,x0-.06,x1+.06,y1-.01,y1+.07,z+.07,edge);d.quad([at(x0-.06,y1-.01,z),at(x1+.06,y1-.01,z),at(x1+.06,y1-.01,z+.07),at(x0-.06,y1-.01,z+.07)],shade(edge,.6));return;}
    lip(d,at,x0-.07,x1+.07,y1-.01,y1+.07,z,z+.1,edge,{bottom:true});
    for(const x of [x0,x1])lip(d,at,x-.035,x+.035,y0,y1,z,z+.1,edge,{top:false});
    const m=(x0+x1)/2;lip(d,at,m-.022,m+.022,y0,y1,z,z+.06,edge,{top:false});
  },
  unit(d,at,x,y,z){
    box(d,at,x,y,z,.78,.54,.3,0xdedfd9,{bottom:true,back:false});
    const n=full>1?14:8,f=z+.152;face_(d,at,x-.1,y,f,.225,0xb9bcb6,n);face_(d,at,x-.1,y,f+.004,.2,0x34393d,n);
    if(full>1){for(const k of [-.13,-.065,0,.065,.13]){const l=Math.sqrt(.04-k*k);front(d,at,x-.1-l,x-.1+l,y+k-.007,y+k+.007,f+.012,0xa6aaa6);}face_(d,at,x-.1,y,f+.016,.045,0x8d9290,6);for(let i=0;i<4;i++)front(d,at,x+.17,x+.34,y-.14+i*.07,y-.115+i*.07,f+.003,0x8f9490);}
    for(const s of [-1,1])lip(d,at,x+s*.27-.018,x+s*.27+.018,y-.31,y-.27,z-.16,z+.16,0x6d7376,{bottom:true});
    // The pipes in their white sleeve.
    lip(d,at,x+.4,x+.45,y-.62,y+.1,z-.15,z-.09,0xd9d6cb);
  },
  tank(solid,at,x,y,z){
    const n=full>1?14:10,steel=0xcdd5d9;for(const [a,b] of [[-.42,-.42],[.42,-.42],[-.42,.42],[.42,.42]])lip(solid,at,x+a-.035,x+a+.035,y,y+.72,z+b-.035,z+b+.035,0x70777a,{back:true,top:false});
    box(solid,at,x,y+.7,z,1.02,.07,1.02,0x7b8285,{bottom:true});drum(solid,at,x,y+.74,y+2.02,z,.56,steel,n,{top:.3});
    for(const h of full>1?[1.02,1.4,1.78]:[1.4])drum(solid,at,x,y+h-.03,y+h+.03,z,.585,0xe6ebee,n);
    if(full>1){drum(solid,at,x,y+2.28,y+2.4,z,.13,0xb4bcc0,8,{top:.03});lip(solid,at,x+.56,x+.61,y+.1,y+1.9,z-.03,z+.03,0x9aa1a4);}
  },
  // Bars of a cage with a side to them, a shelf and what people keep on it.
  cage(d,at,x0,x1,y0,y1,z,deep,iron,seed){
    const f=z+deep;if(full>1){const n=Math.max(4,Math.round((x1-x0)/.36));for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n;for(const s of [-1,1]){const q=[at(x+s*.018,y0,f),at(x+s*.018,y0,f-.03),at(x+s*.018,y1,f-.03),at(x+s*.018,y1,f)];d.quad(s>0?q:[q[1],q[0],q[3],q[2]],shade(iron,.75));}}
      for(const s of [-1,1])for(const t of [.25,.8]){const x=s<0?x0:x1;lip(d,at,x-.014,x+.014,y0,y1,z+deep*t-.014,z+deep*t+.014,iron,{top:false});}}
    const k=roll(seed,x0);if(k<.55)for(let i=0;i<(full>1?3:1);i++){const x=x0+.2+(x1-x0-.4)*roll(seed+i,x1),h=.16+.1*roll(i,seed);lip(d,at,x-.1,x+.1,y0+.04,y0+.04+h,f-.3,f-.12,[0xa8603e,0x6f7f86,0xd8d2c2,0x3f6d86][Math.floor(roll(x,seed)*4)]);}
  },
  balcony(d,at,x0,x1,y,face,z,wall,closed){
    lip(d,at,x0-.05,x1+.05,y+.93,y+1.02,z-.16,z+.06,0xb9b3a6,{bottom:true});lip(d,at,x0-.03,x1+.03,y-.09,y+.05,face,z+.035,shade(wall,.82),{bottom:true,top:true});
    const a=x0+.18;lip(d,at,a-.03,a+.03,y+.03,y+.08,z,z+.16,0x8e9494,{bottom:true});
    if(full<2)return;
    if(closed){const n=Math.max(2,Math.round((x1-x0)/1.1));for(let i=0;i<=n;i++){const x=x0+.06+(x1-x0-.12)*i/n;lip(d,at,x-.025,x+.025,y+1.02,y+2.62,z-.08,z-.02,0xb4bab8,{top:false});}lip(d,at,x0+.04,x1-.04,y+2.5,y+2.62,z-.08,z,0xb4bab8);}
    else for(const x of [x0+.03,x1-.03])lip(d,at,x-.03,x+.03,y+1.02,y+2.9,z-.12,z-.06,0x9ba19f,{top:false});
  },
  // A name board is a box on the wall, on some of them lamps lean out from above.
  board(d,at,x0,x1,y0,y1,z,seed){
    lip(d,at,x0-.05,x1+.05,y0-.05,y1+.05,z-.24,z-.012,0xa9adab,{bottom:true});
    lip(d,at,x0-.05,x1+.05,y1+.005,y1+.05,z-.02,z+.035,0xd5d8d5,{bottom:true});lip(d,at,x0-.05,x1+.05,y0-.05,y0-.005,z-.02,z+.035,0xd5d8d5,{bottom:true});
    if(roll(seed,5)>.45)return;const n=Math.max(2,Math.round((x1-x0)/(full>1?1.5:2.6)));
    for(let i=0;i<n;i++){const x=x0+(x1-x0)*(i+.5)/n;lip(d,at,x-.014,x+.014,y1+.16,y1+.19,z-.2,z+.3,0x3c4144,{bottom:true});lip(d,at,x-.08,x+.08,y1+.08,y1+.19,z+.26,z+.4,0x3c4144,{bottom:true});}
  },
  // Everything that runs along or up the whole front.
  house(d,at,b,{w,d:long,face,inner,deep,floors,top,rim,index}){
    const k=n=>roll(index+b.w*3.1,n),band=shade(b.wall,.84);
    if(floors>0){
      for(let f=1;f<Math.min(floors,full>1?8:5);f++){const y=3.4+f*3;lip(d,at,-w/2,w/2,y-.11,y+.07,face,face+.075,band,{bottom:true});}
      lip(d,at,-w/2,w/2,rim-.05,rim+.09,face-.24,face+.1,0xbab4a7,{bottom:true});
      if(k(1)<.6){d.surf=b.surf;for(const s of [-1,1])lip(d,at,s*(w/2-.13)-.13,s*(w/2-.13)+.13,3.42,rim-.05,face,face+.1,shade(b.wall,1.07),{top:false});d.surf=SURF.plain;}
      // Rain pipe with its clips, and the cables that came later.
      const x=(index%2?-1:1)*(w/2-.1);drum(d,at,x,.1,rim-.1,face+.09,.07,k(2)<.5?0x9aa09c:0xb9b4a6,full>1?6:4,{half:true});
      for(let y=2;y<rim-.4;y+=full>1?1.6:3.2)lip(d,at,x-.1,x+.1,y,y+.05,face,face+.18,0x7d8380,{bottom:true});
      const y=3.62+k(3)*.2;lip(d,at,-w/2,w/2,y,y+.03,face+.08,face+.11,0x45494a,{bottom:true});
      if(full>1){lip(d,at,-w/2,w/2,y-.06,y-.042,face+.08,face+.1,0x55595a,{bottom:true});const v=-x*(.3+.5*k(4));lip(d,at,v-.011,v+.011,y,Math.min(rim-.3,y+3+k(5)*5),face+.01,face+.035,0x4a4e50);}
      if(k(6)<.5){const m=w/2-.5;lip(d,at,-x/Math.abs(x)*m-.17,-x/Math.abs(x)*m+.17,y+.1,y+.5,face,face+.16,0xa7adab,{bottom:true});}
    }
    if(deep&&b.mark?.kind!=='temple'){
      // Piers stand on a foot of stone, and carry a beam each.
      const piers=w>8?3:2;for(let i=0;i<piers;i++){const x=-w/2+.24+(w-.48)*i/(piers-1);lip(d,at,x-.28,x+.28,.02,.42,face-.55,face+.035,0x8b857b);lip(d,at,x-.27,x+.27,2.72,2.86,face-.54,face+.03,shade(b.wall,.8),{bottom:true});
        if(full>1)lip(d,at,x-.16,x+.16,3.06,3.36,inner+.05,face-.5,0x86817a,{bottom:true,top:false});}
    }else if(!deep){
      // Lane side: a plinth, and the meters for water, gas and power by the door.
      const n=2+Math.floor(k(7)*3),x=w/2-1.75;if(w>4)for(let i=0;i<n;i++){const u=x-i*.3;lip(d,at,u-.11,u+.11,1.35,1.7,inner+.02,inner+.16,0x9da3a2,{bottom:true});if(full>1)front(d,at,u-.07,u+.07,1.5,1.62,inner+.166,0x2f3638);}
      if(w>4)lip(d,at,x-n*.3+.1,x+.16,1.78,1.81,inner+.03,inner+.08,0xc8b458,{bottom:true});
    }
    // The roof, seen from the street and from the freeway.
    if(floors>0&&full>1||floors>0&&k(8)<.4){
      const y=rim+.09,z=face-.1;if(k(9)<.45){for(const h of [.28,.56])lip(d,at,-w/2+.1,w/2-.1,y+h-.02,y+h+.02,z-.02,z+.02,0x9fa6a4,{bottom:true});for(let x=-w/2+.12;x<w/2;x+=Math.max(.9,(w-.24)/5))lip(d,at,x-.02,x+.02,y,y+.58,z-.02,z+.02,0x9fa6a4);}
      if(!b.shed&&k(10)<.6){const x=(k(11)-.5)*w*.5,u=top+1.55;drum(d,at,x,top,u,face-1.1,.035,0xa4aaac,4);
        // A dish looking at the southern sky, whatever way the house faces.
        const n=full>1?12:8,tip=at(x,u+.1,face-1.1),r=.42,dir=[.1,.62,.78],side=[.992,0,-.127],high=[-side[2]*dir[1],side[2]*dir[0]-side[0]*dir[2],side[0]*dir[1]].map(v=>-v);
        for(let i=0;i<n;i++){const e=j=>{const a=j/n*Math.PI*2;return [0,1,2].map(q=>tip[q]+(side[q]*Math.cos(a)+high[q]*Math.sin(a))*r+dir[q]*.13);},p=e(i),q=e(i+1);for(const [list,s] of [[[tip,p,q],1],[[tip,q,p],-1]])for(const v of list)point(d,v,dir.map(m=>m*s),s>0?0xe4e6e4:0xb4b8b6);}
      }
    }
  }
});
