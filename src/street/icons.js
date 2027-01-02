// What people think of first when they think of 三重 and 蘆洲: gods three metres tall with somebody
// inside, swinging their arms down the street, lions two dancers deep, and three uncles who have
// stopped to talk right on the yellow line. Where they can go and what they do; play.js puts them
// on, figures.js draws them, traffic.js waits behind them. The gods, the lions and every name are
// our own, no temple's and no troupe's. Plain numbers only, so it runs under node.
import {distance} from '../sanchong/courses.js';
import {clearIn} from './turf.js';

const TAU=Math.PI*2,facing=(dx,dz)=>Math.atan2(-dx,-dz),mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// A line of points and how far along each of them is.
function measure(points){const at=[0];for(let i=1;i<points.length;i++)at.push(at[i-1]+distance(points[i-1],points[i]));return {points,at,length:at.at(-1)};}
// The spot s metres along, and the way it runs there.
export function along({points,at},s){let i=1;while(i<points.length-1&&at[i]<s)i++;const a=points[i-1],b=points[i],d=at[i]-at[i-1]||1,t=clamp((s-at[i-1])/d,0,1);return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),fx:(b.x-a.x)/d,fz:(b.z-a.z)/d};}

// ---- Places. runs: the town's streets between two junctions (town.js).
export function makeIcons({layout,world,runs=[]}){
  const clear=clearIn(world),quiet=r=>!r.median&&r.look!=='main'&&r.half>=2.6&&r.half<=6.2,temples=[...(layout.landmarks??[]).filter(l=>l.kind==='palace'||l.kind==='temple'),...(layout.marks??[]).filter(m=>m.kind==='temple').filter((_,i)=>i%3===0)];
  const used=new Set(),lines=new Map(),line=r=>{if(!lines.has(r))lines.set(r,measure(r.points));return lines.get(r);};
  const sites=[...temples.map((site,i)=>({site,i,kind:'march'})),
    ...runs.filter(r=>quiet(r)&&r.half>=2.9&&r.length>=34).filter((_,i)=>i*.618%1<.16).map((run,i)=>({site:along(line(run),run.length*(.36+i*.37%1*.28)),run,i,kind:'gossip'}))].map(o=>({...o,spots:null}));
  // Down one side of the street and back up the other, where nothing is parked in the way.
  function route(site){
    let best=null;
    for(const r of runs){
      if(!quiet(r)||used.has(r)||r.length<44||!r.points.some((p,i)=>i&&distance(p,site)<90+r.length/2))continue;
      const l=line(r),off=r.half*.48;let s0=0,d=1e9;for(let s=0;s<=l.length;s+=3){const q=distance(along(l,s),site);if(q<d){d=q;s0=s;}}if(d>70)continue;
      const side=(p,k)=>({x:p.x-p.fz*off*k,z:p.z+p.fx*off*k});let from=null,run=null;const done=s=>{if(from!==null&&s-from>=28&&(!run||s-from>run[1]-run[0]))run=[from,s];from=null;};
      for(let s=Math.max(11,s0-46);s<=Math.min(l.length-11,s0+46);s+=1){const p=along(l,s);if([-1,0,1].every(k=>{const q=side(p,k);return clear(q.x,q.z,.85);}))from??=s;else done(s-1);}done(Math.min(l.length-11,s0+46));
      if(run&&(!best||run[1]-run[0]-d*.5>best.score))best={score:run[1]-run[0]-d*.5,r,l,off,run};
    }
    if(!best)return null;
    const {r,l,off}=best;let [a,b]=best.run,points;
    const put=(s,k)=>{const p=along(l,s);points.push({x:p.x-p.fz*off*k,z:p.z+p.fx*off*k});},turn=(s,k)=>{const p=along(l,s);for(let i=1;i<7;i++){const t=i/7*Math.PI,c=Math.cos(t)*off*k,f=Math.sin(t)*off*k;points.push({x:p.x-p.fz*c+p.fx*f,z:p.z+p.fx*c+p.fz*f});}};
    // The turns reach over ground that was not looked at: shorter until all of it is free.
    for(;;a+=.5,b-=.5){if(b-a<26)return null;points=[];for(let s=a+off;s<=b-off;s+=1)put(s,1);turn(b-off,1);for(let s=b-off;s>=a+off;s-=1)put(s,-1);turn(a+off,-1);if(points.every(p=>clear(p.x,p.z,.75)))break;}
    points.push(points[0]);used.add(r);
    return {points,x:along(l,(a+b)/2).x,z:along(l,(a+b)/2).z,wide:b-a,half:r.half};
  }
  const all=[];
  function settle(o){
    if(o.kind==='march'){const p=route(o.site);if(p)o.spots.push({...p,kind:'march',what:o.i%2?'lions':'gods',id:930000+o.i,name:o.site.name,weight:-1,r:p.wide/2});}
    else if(!used.has(o.run)){const {site:p}=o;if(clear(p.x,p.z,1.2)&&!all.some(s=>distance(s,p)<(s.kind==='gossip'?60:0)))o.spots.push({x:p.x,z:p.z,yaw:Math.atan2(p.fx,p.fz),kind:'gossip',id:940000+o.i,weight:-.5,r:1.2,half:o.run.half});}
  }
  return {all,sites,near(p,reach,most=2){let n=0;for(const o of sites)if(!o.spots&&distance(o.site,p)<reach+30&&n++<most){o.spots=[];settle(o);all.push(...o.spots);}return all.filter(s=>distance(s,p)<reach+(s.wide??0)*.5);}};
}

// ---- What they look like: [robe, trim, sash], face, brows and beard, and what they wear on the head.
export const GODS=[{c:[0x1f5f6a,0xe6b93c,0xc8322f],face:0xc94a35,beard:0x1a1a1c,crown:0},{c:[0x8a2230,0xf0cf6a,0x1f6f5a],face:0xf3e6d2,beard:0,crown:1},{c:[0x3a2f7a,0xe6b93c,0xe8772e],face:0x2f8a6a,beard:0xe8e2d4,crown:0},{c:[0x24407a,0xe6b93c,0xd8742c],face:0xe2b04a,beard:0x1a1a1c,crown:1}];
export const LIONS=[[0xd8342c,0xf2c12b,0xfaf4e4],[0x1f8a86,0xf08a2c,0xf7f2e0]];
const CALLS={gods:['神明來囉，借過借過！','大步將軍，腳步放大！','笑眉將軍，手甩高一點！','左腳右手，走！','裡面好熱…','保庇大家平安賺大錢！'],lions:['獅來囉！','頭抬高，跳！','咬紅包，發財啦！','後面的腰撐住！','換你當獅頭啦','鏘鏘鏘！']},BLOCKED=['借過，神明過！','前面的，讓一下好嗎？','停一下，等車過'];
const TALK=['我跟你講，這個你不要說出去','里長說要鋪馬路，鋪三年了','昨天那支牌差一點點','你兒子娶老婆了沒？','以前這裡都是田啦','那間麵店收起來了','我膝蓋比氣象局還準','欸，那台車是誰的？','疏洪道那邊比較涼'];
const THREE=[['uncle','uncle','uncle'],['housewife','shopper','granny'],['chief','uncle','housewife']];
const HOOTED=['等一下啦，快講完了','叭什麼，繞過去就好','路這麼大條','少年仔，急什麼','好啦好啦，過啦','我在這裡站三十年了'];

const PERFORM=5.5,BEATS={gods:[[0,0],[.5,0],[1,0],[1.25,0],[1.5,2],[2,0],[2.5,1],[2.75,1],[3,2]],lions:[[0,0],[.25,1],[.5,0],[.75,2],[1,0],[1.25,0],[1.5,1],[1.75,2],[2,0],[2.25,1],[2.5,0],[2.625,0],[2.75,2],[3.25,2]]};
export const SCENES={
  // Down the street, round at the end and back up the other side. Everybody has a place in the line,
  // so many metres behind the flag. Now and then they stop and show what they can do.
  march(s,t){
    const way=measure(t.points),L=way.length,gods=t.what==='gods',list=[],crew=(back,move,{kind='troupe',side=0,wear=null,be={},...more}={})=>{const w=s.join(kind,{hands:0,drop:['phone','umbrella','towel'],wear,be:{nimble:true,...be}});w.road=0;const o={w,back,move,side,push:0,...more};list.push(o);return o;};
    const plain=(c,more={})=>({top:0xf2c12b,sleeve:'short',bottom:c,hat:['band',c],...more});
    crew(0,'pennon',{wear:plain(0xc8322f,{gear:[['pennant',gods?0xb5302c:0xf2c12b,gods?0xf2c12b:0xc8322f],['belt',0xc8322f]]})});
    let cart,end;
    if(gods){cart=2.6;for(let i=0;i<(s.small?2:4);i++)crew(6.4+i*2.5,'godwalk',{be:{tall:1.72,nimble:true},wear:{form:'god',...GODS[(t.id+i)%4],gear:[],hat:null,big:0},i});end=6.4+(s.small?1:3)*2.5+1;}
    else{
      crew(2.1,'tease',{wear:{top:0xe88fb0,sleeve:'long',untucked:1,loose:.03,belly:.03,bottom:0x2f8f63,hat:['smile',0xf0b49a],gear:[['fan',0xe8cf96],['belt',0xf2c12b]]}});
      for(let i=0;i<2;i++){const c=LIONS[(t.id+i)%2],front=crew(4.1+i*3.1,'lionhead',{wear:{form:'lionhead',c,gear:[],hat:null,big:0},lion:i});crew(front.back+.93,'lionback',{wear:{form:'lionback',c,gear:[],hat:null,big:0},lion:i,tail:true});}
      cart=10.2;end=11.6;
    }
    const drum=s.prop({prop:'bigdrum',with:[gods?0xb5302c:0xd8342c]});crew(cart+.95,'pound',{wear:plain(0xc8322f,{gear:[['sticks'],['belt',0xc8322f]]})});if(!s.small)for(const k of [-1,1])crew(cart+1.7,'crash',{side:.62*k,wear:plain(k<0?0x1d1f23:0xc8322f,{gear:[['cymbals'],['belt',0xc8322f]]})});
    let u=s.r()*L,pace=0,show=0,next=9+s.r()*6,say=2,held=0,beat=0;const at=back=>along(way,((u-back)%L+L)%L);
    // The way somebody looks follows the bend smoothly, or whoever walks beside the line would hop.
    const spot=back=>{const p=at(back),a=at(back-.9),b=at(back+.9),dx=a.x-b.x,dz=a.z-b.z,d=Math.hypot(dx,dz)||1;p.fx=dx/d;p.fz=dz/d;return p;};
    s.march={get u(){return u%L;},length:L,end,list,get show(){return show;},get held(){return held;}};
    // The horn: they have right of way and say so, once.
    s.horn=()=>{if(say>1.2){say=6;s.say(list[0].w,s.pick(BLOCKED));}};
    return dt=>{
      // Nobody walks into a car that stands there, or into the player.
      let stop=false;for(const d of [1,2.2,3.4]){const p=spot(-d);if(s.busy(p.x,p.z,1.15))stop=true;}
      for(const o of list)if(!stop&&s.player){const p=spot(o.back),dx=s.player.x-p.x,dz=s.player.z-p.z;if(Math.abs(dx*p.fz-dz*p.fx)<1.9&&dx*p.fx+dz*p.fz>0&&dx*p.fx+dz*p.fz<3.6)stop=true;}
      held=stop?held+dt:0;const late=list.some(o=>!o.w.on||distance(o.w,spot(o.back))>5);
      if(show>0)show-=dt;else if((next-=dt)<0&&!late){show=PERFORM;next=15+s.r()*9;}
      const siren=s.siren>0;if(siren)s.siren-=dt;const to=siren||stop||show>0?0:late?.15:.78;pace+=(to-pace)*Math.min(1,dt*3);u+=pace*dt;
      for(const o of list){
        const p=spot(o.back),sway=o.lion!==undefined?Math.sin((u-o.back)*.9+o.lion*2)*.34:0,side=o.side+sway;
        // Room for a vehicle that creeps along beside them.
        let want=0;if(s.player){const dx=s.player.x-o.w.x,dz=s.player.z-o.w.z,across=-dx*p.fz+dz*p.fx,d=Math.hypot(dx,dz);if(d<2.7)want=(across>0?-1:1)*(2.7-d)*.8;}if(siren)want=t.half?t.half*.42:2.2;o.push+=(want-o.push)*Math.min(1,dt*(siren?5:3));
        const q={x:p.x-p.fz*(side+o.push),z:p.z+p.fx*(side+o.push)},on=show>0?PERFORM-show:0;let move=o.move,y=0,yaw=facing(p.fx,p.fz);
        // On their hind legs, one lion after the other; the gods turn to the houses on both sides.
        if(on&&o.lion!==undefined){const k=on-.5-o.lion*.5,up=k>0&&k<3.4?Math.sin(Math.min(1,k/.5,(3.4-k)/.5)*Math.PI/2):0;if(o.tail)move=up>.05?'lionlift':'lionback';else{y=up*.52;if(up>.05)move='lionrear';}if(up>.05&&!o.tail){q.x-=p.fx*.42*up;q.z-=p.fz*.42*up;}}
        else if(on&&move==='godwalk'){move='godshow';yaw+=Math.sin(on/PERFORM*TAU)*.95*(o.i%2?-1:1);}
        o.w.road=pace;o.w.to={...q,y,yaw,rail:true,speed:2.5,move,clock:s.t+(o.i??o.lion??0)*.7,len:3};
      }
      {const p=spot(cart),b=spot(cart+.3);Object.assign(drum,{x:p.x,z:p.z,yaw:facing(p.fx+b.fx,p.fz+b.fz),y:0});}
      // Drum and gong, in a figure that comes round every four beats.
      const B=BEATS[t.what],T=gods?4*.62:4*.5,now=s.t/T%1*4;for(const [at,n] of B)if(beat<=now?at>beat&&at<=now:at>beat||at<=now)s.beat(drum,n);beat=now;
      if((say-=dt)<0){say=5+s.r()*6;s.say(s.pick(list.filter(o=>!o.tail)).w,s.pick(held>3?BLOCKED:CALLS[t.what]));}
    };
  },
  // Three uncles on the yellow line, or it may be the neighbours back from market. Horns are for other people.
  gossip(s,t){
    const c=Math.cos(t.yaw),n=Math.sin(t.yaw),at=(x,z)=>({x:t.x+x*c+z*n,z:t.z-x*n+z*c}),who=[[-.28,-.62],[.3,-.05],[-.22,.6]].map(([x,z],i)=>({x,z,off:i*3.7+s.r()*3,w:s.join(THREE[t.id%3][i],{drop:['phone','umbrella'],be:{pace:.55,calm:true},add:[[['cup',0xe9e6dc,0]],[['bags',0xd8443c,0xf2f0ea,0]],[]][i],wear:i===2&&!(t.id%3)?{hat:['sun',0xe2cf9a,{}]}:null})}));
    let next=1.5,turn=0,hooted=0,wait=0,aside=0,to=0,side=1;s.gossip={who,get aside(){return aside;}};
    // It takes a while to get through to them: first a look, then a word, then half a step.
    s.horn=from=>{hooted++;if(!(wait>0)&&!(to>0)){wait=hooted>2?1.1:2.4;const dx=(from?.x??t.x)-t.x,dz=(from?.z??t.z)-t.z;side=dx*c-dz*n>0?-1:1;}if(next>.9){next=3.4;s.say(s.pick(who).w,s.pick(HOOTED));}};
    return dt=>{
      if(wait>0&&(wait-=dt)<=0)to=7+s.r()*4;if(to>0&&(to-=dt)<=0)hooted=0;aside+=clamp((to>0?side:0)*Math.min(1.05,t.half*.3)-aside,-.34*dt,.34*dt);
      if((next-=dt)<0){next=3.2+s.r()*3.4;turn=(turn+1+Math.floor(s.r()*2))%3;s.say(who[turn].w,s.pick(TALK));}
      const mid=at(aside-.07,0);for(const [i,o] of who.entries()){const p=at(o.x+aside,o.z),k=(s.t+o.off)%16;o.w.road=0;o.w.to={...p,yaw:facing(mid.x-p.x,mid.z-p.z),speed:.55,move:wait>0?'look':turn===i?k<8?'tell':'point':k<5?'folded':k<9?'laugh':k<12?'nodding':'peek',clock:s.t+o.off};}
    };
  }
};
