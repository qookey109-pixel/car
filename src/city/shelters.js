// The small roofs that keep the rain off: shop awnings and hoods, market stalls, pavilions,
// bus shelters, temple gates and the crowns of trees. The big ones (decks, arcades, stations)
// are in cover.js. These come with the weather's own file, on the first wet day, so the page
// loads no slower for them. Each rectangle follows the geometry of whatever draws the thing.
import {frame} from '../sanchong/meshKit.js';
import {random} from '../sanchong/layout.js';
import {makeIndex} from './layout.js';
import {kindOf} from './shops.js';

// Where a crown's leaves stop the drops (radius, height) for a tree of size 1. A palm's fronds
// and the slim pine keep nothing off.
const CROWN={banyan:[2.35,4.2],camphor:[1.85,4.5],almond:[2,5]};

const hash=a=>{const v=Math.sin(a*91.7)*43758.5453;return v-Math.floor(v);};
// The same throw of the dice as trees.js, so a crown is the kind and size it is drawn. Copied, not
// imported: taking them from trees.js would put its file on its own in what loads first.
const wobble=(a,b)=>{const v=Math.sin(a*12.9898+b*78.233)*43758.5453;return v-Math.floor(v);};
export function speciesAt(x,z,school=false){
  const r=wobble(Math.floor(x/90),Math.floor(z/90)+3);
  return school?r<.5?'almond':r<.78?'palm':'pine':r<.34?'banyan':r<.8?'camphor':'almond';
}
// What a stall stands under while it is open, as marketScene.js draws it: the roof of a steel
// cart, a parasol (round is its radius) or a tarp. A hoop game has none.
export function stallRoof(o,when){
  const k=o.sells[when];
  if(k==='ring')return null;
  if(when!=='morning'&&!['clothes','shoes','toys','veg','fruit','fish','meat','flower'].includes(k))return {over:.1,back:-.55,front:.62,h:2.15};
  if(when==='morning'&&hash(o.id)<.62)return {round:Math.min(1.5,o.w*.62),z:-.09,h:2.3};
  return {over:.12,back:-.62,front:.78,h:2.2};
}
// add(owner, x, z, w, d, h): a rectangle w by d at (x,z) in the owner's own frame, its underside h.
function makeShelters(){
  const index=makeIndex(48);
  const add=(o,x,z,w,d,h,more)=>{const [px,,pz]=frame(o)(x,0,z);index.addRect({x:px,z:pz,yaw:o.yaw,w,d,h,...more});};
  // Three long rectangles turned a sixth of a circle apart make a round roof.
  const round=(o,x,z,r,h,more)=>{const [px,,pz]=frame(o)(x,0,z);for(let i=0;i<3;i++)index.addRect({x:px,z:pz,yaw:o.yaw+i*Math.PI/3,w:r*1.9,d:r*1.1,h,...more});};
  // Leaves keep the drops off whoever looks, but a car under them is still on a wet road.
  const tree=(x,z,k,{kind,school}={})=>{
    const c=CROWN[kind??speciesAt(x,z,school)];if(!c)return;const s=k*(.92+.16*wobble(x,z));
    round({x,z,yaw:wobble(z,x)*Math.PI},0,0,c[0]*s,c[1]*s,{leafy:true});
  };
  return {index,add,round,tree};
}

// The roofs of one block of the town, as it is filled.
function blockRoofs({add,tree},{buildings=[],props=[],corners=[],trees=[]}){
  for(const b of buildings){
    const face=b.d/2,w=b.w-.05,mark=b.mark?.kind;
    if(b.look==='tower'){if(b.use!=='works')add(b,0,face+.3,b.w,1,2.85);continue;}
    if(b.kind==='school'||b.look==='market'||b.look==='round')continue;
    // A temple on the ground floor has a tiled eave; a plain front in a lane, a sheet over the door.
    const temple=mark==='temple'||!b.mark&&b.sign>=0&&!b.shutter&&kindOf(b.sign)==='altar'&&w>3.4;
    if(temple)add(b,0,face+.5,b.w-.3,1.6,4.1);
    else if(b.look==='street'&&mark!=='public')add(b,0,face+.34,b.w-.16,1.18,2.8);
    if(b.look==='arcade'){
      if(b.awning>=0)add(b,0,face+.3,w,1.15,2.7);
      // A works in the arcade puts a roof of ribbed sheet over the kerb.
      if(b.floors<7)add(b,0,face+.3,b.w-.3,1.1,2.6,{live:()=>b.busy==='works'});
    }
    if(b.look==='main'&&b.strip==='tree'){const [x,,z]=frame(b)(0,0,face+1.6);tree(x,z,.82,{kind:'camphor'});}
  }
  for(const p of props)if(p.kind==='shrine')add(p,0,-.2,2*(p.w*.48+.7),2*(p.d*.31+.7),3.9);
  for(const c of corners)if(c.w>2.6)tree(c.x,c.z,Math.min(1,.55+c.w*.09),{kind:'camphor'});
  for(const t of trees)tree(t.x,t.z,t.size,{school:t.fir});
}

// What stands from the start: bus shelters, park things, landmarks and the trees of the medians.
function townRoofs({add,tree},{stops=[],grounds=[],landmarks=[],medians=[]}){
  for(const s of stops)if(s.kind==='shelter')add(s,-.5,-.12,s.w-.8,1.35,2.41);
  for(const g of grounds)for(const t of g.plan?.things??[]){
    if(t.thing==='shelter')add(t,0,0,5,4.2,2.45);
    else if(t.thing==='slide')add(t,0,0,2.1,2.1,2.9);
    else if(t.thing==='dugout')add(t,0,-.1,8.8,2.4,2.49);
  }
  for(const m of medians)m.trees.forEach((z,i)=>{const [x,,at]=frame(m)(0,0,z);tree(x,at,.92+(Math.abs(Math.round(m.x*3+m.z*7))+i*5)%9*.03,{kind:'almond'});});
  for(const l of landmarks){
    const {w,d}=l;
    if(l.kind==='palace'){
      add(l,0,d/2-2.1,22.8,4.4,5.2);add(l,0,8.8,2.6,2.3,3.7);add(l,0,-4.6,26,17.4,5.9);
      for(const e of [-1,1])add(l,e*13.3,1.4,5.8,5.8,7.2);
    }else if(l.kind==='temple')add(l,0,-.2,2*(w*.48+.7),2*(d*.31+.7),3.9);
    else if(l.kind==='hospital')add(l,0,d/2-5,14,6,3.2);
    else if(l.kind==='mrt')add(l,0,-.05,1.24*(w-2.45),d-.7,3.2);
    else if(l.kind==='night')for(const z of [d/2-4,-d/2+2])for(let x=-w/2+2;x<w/2-1;x+=2.9)add(l,x,z,2.6,1.4,2.6);
    else if(l.kind==='park'){
      if(l.ground){if(l.ground.area>=2600)add(l,w*.2+4,-9,5.6,5.6,2.8);}
      else{
        add(l,w*.28,d*.18,5.6,5.6,2.8);const rand=random(Math.round(l.x)+9000);
        for(let i=0;i<26;i++){const x=(rand()-.5)*(w-4),z=(rand()-.5)*(d-4);if(Math.abs(x)<2.6||Math.abs(z+d*.1)<2.4)continue;const [px,,pz]=frame(l)(x,0,z);tree(px,pz,.8+rand()*.6);}
      }
    }
  }
}

// Market stalls: under a parasol, a tarp or the roof of a cart, only while their market is open.
function stallRoofs({add,round},s){
  for(const when of s.market.when)for(const o of s.stalls){
    const r=stallRoof(o,when);if(!r)continue;const live={live:()=>s.open===when};
    if(r.round)round(o,0,r.z,r.round,r.h,live);else add(o,0,(r.back+r.front)/2,o.w+r.over*2,r.front-r.back,r.h,live);
  }
}

// Adds the small roofs to the cover of the town, from now on and for all that already stands.
export function addShelters(layout,{cover,light},markets){
  if(cover.sheltered)return;cover.sheltered=true;
  const shelters=makeShelters(),{index}=shelters,on=r=>!r.live||r.live();
  blockRoofs(shelters,layout);layout.onBlock(block=>blockRoofs(shelters,block));townRoofs(shelters,layout);
  const done=new Set(),stalls=s=>{if(s.stalls&&!done.has(s)){done.add(s);stallRoofs(shelters,s);}};
  markets?.stretches.forEach(stalls);markets?.onTurn(stalls);
  const near=cover.near,over=cover.over;
  // Height of the highest small roof above y at a spot, 0 for open sky. Leaves do not count here.
  const top=(x,z,y)=>{let h=0;for(const r of index.near(x,z))if(!r.leafy&&r.h>y&&r.h>h&&on(r)){const dx=x-r.x,dz=z-r.z,s=Math.sin(r.yaw),c=Math.cos(r.yaw);if(Math.abs(dx*c-dz*s)<=r.w/2&&Math.abs(dx*s+dz*c)<=r.d/2)h=r.h;}return h;};
  // The picture of the roofs from above, which the drops, splashes and wet ground read, gets them all.
  cover.near=(x,z,r)=>[...near(x,z,r),...index.near(x,z,r).filter(on)];
  cover.over=(x,z,lean={x:0,z:0},y=0)=>{
    const base=over(x,z,lean,y),h=top(x,z,y);if(h<=base)return base;
    const px=x-lean.x*(h-y),pz=z-lean.z*(h-y);return top(px,pz,y)||over(px,pz,undefined,y)?h:base;
  };
  light?.refresh();
}
