// The markets of 三重 and 蘆洲, the places that cook till late, and the small workshops in the
// lanes: where they stand and when they are open. Which streets have a market is real: the list of
// street vendors' areas kept by New Taipei's market office (攤集區, 2022), 三和夜市 on 中央北路 and
// 長壽街 among them. It gives no hours for most, so the clock here is partly ours. Who sells what, and
// every name on a stall, is made up. Plain numbers only, so it runs under node.
import {distance,distanceToSegment} from '../sanchong/courses.js';
import {BLOCK,makeIndex} from './layout.js';
import {kindOf,supperOf} from './shops.js';
import {arcadeDepth} from './cover.js';
import {CLOCK} from './clock.js';

// Minutes of the day; past 1440 is after midnight.
export const HOURS=Object.freeze({morning:[320,790],dusk:[930,1190],night:[1005,1510],supper:[990,1560],works:[460,1070]});
export const openAt=(when,minute)=>{const [a,b]=HOURS[when],m=(minute%1440+1440)%1440;return m>=a&&m<b||m+1440<b;};
// What the clock reads when the player has pinned the time of day.
export const clockOf=(pinned,minute)=>pinned?{morning:550,evening:1060,night:1230}[pinned]:minute;
const box=(x0,z0,x1,z1)=>p=>p.x>x0&&p.x<x1&&p.z>z0&&p.z<z1;
// streets: names, and the stretch of them that is market. arch: has gates with its name on them.
export const MARKETS=Object.freeze([
  {name:'三和夜市',day:'三和早市',when:['morning','night'],arch:true,streets:/^(中央北路|長壽街)$/,in:box(1860,500,2260,1000)},
  {name:'三和夜市',day:'文化北路早市',when:['morning','night'],streets:/^文化北路$/,in:box(1830,590,2000,1020)},
  {name:'廟口夜市',day:'廟口早市',when:['morning','night'],arch:true,streets:/^(成功路|得勝街)$/,in:box(-960,-1140,-670,-590)},
  {name:'幸福市場',when:['morning'],arch:true,streets:/^三和路四段1(81|67)巷$/,in:box(400,-780,900,-560)},
  {name:'龍門市場',when:['morning'],arch:true,streets:/^(公園街|仁昌街|仁興街)$/,in:box(1900,-300,2110,60)},
  {name:'水流公市場',when:['morning'],arch:true,streets:/^(仁勇街|永安北路二段|重陽二街|重陽街)$/,in:box(170,-1260,540,-880)},
  {name:'仁政街市場',when:['morning'],streets:/^仁政街$/,in:box(1080,-750,1260,-470)},
  {name:'長壽西街市場',when:['morning'],streets:/^長壽西街$/,in:box(1480,640,1840,780)},
  {name:'大同南路市場',when:['morning'],streets:/^大同南路$/,in:box(1600,1300,1790,2000)},
  {name:'集美街市場',when:['morning'],streets:/^環河南路221巷$/,in:box(1080,2200,1330,2380)},
  {name:'永德街市場',when:['morning'],streets:/^永德街$/,in:box(820,60,990,190)},
  {name:'中央路市場',when:['morning'],streets:/^中央路$/,in:box(-820,-1250,-660,-890)},
  {name:'中華街黃昏市場',when:['dusk'],arch:true,streets:/^中華街$/,in:box(-1980,-900,-1640,-580)}
]);
// What is sold, by session: a pile the stalls of a street are dealt from, neighbours never alike.
const GOODS={
  morning:['veg','fruit','fish','veg','meat','flower','fruit','dumpling','clothes','veg','poultry','basin','egg','veg','shoes','fish','bread'],
  night:['cutlet','tofu','drink','sausage','clothes','balloon','corn','squid','fruit','oyster','toys','candied','potato','shoes','soup','ring','ice'],
  dusk:['veg','cutlet','fruit','poultry','dumpling','fish','bread','veg','sausage','meat','potato','flower']
};
const DEPTH=1.1;
const hash=(a,b=0)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v);};
const facing=(dx,dz)=>Math.atan2(-dx,-dz);

// layout: the town's. world: {near(x,z,r), poles(x,z,r)}, its walls and posts, as in knock.js.
export function makeMarkets({layout,world}){
  const stretches=[],byRoad=new Map(),streets=makeIndex(48),houses=makeIndex(48);
  for(const r of layout.roads){
    const m={x:(r.a.x+r.b.x)/2,z:(r.a.z+r.b.z)/2},k=MARKETS.findIndex(q=>q.streets.test(r.name)&&q.in(m)&&r.half<4.5);if(k<0)continue;
    const len=distance(r.a,r.b),s={id:stretches.length,market:MARKETS[k],road:r,len,x:m.x,z:m.z,ux:(r.b.x-r.a.x)/len,uz:(r.b.z-r.a.z)/len,stalls:null,open:'',gates:[]};
    stretches.push(s);byRoad.set(r,s);streets.addSegment({a:r.a,b:r.b,half:r.half,s},1);
  }
  // A gate where a market with a name of its own leaves for another street.
  const ends=new Map();for(const s of stretches)if(s.market.arch)for(const p of [s.road.a,s.road.b]){const k=p.x+':'+p.z;if(!ends.has(k))ends.set(k,[]);ends.get(k).push(s);}
  for(const list of ends.values())if(list.length===1){const [s]=list,p=s.road.a.x+':'+s.road.a.z===[...ends].find(([,l])=>l===list)[0]?s.road.a:s.road.b,d=p===s.road.a?1:-1;if(s.len>22)s.gates.push({at:d>0?9:s.len-9,d});}

  // ---- Stalls along both kerbs, where neither a junction, a post nor a parked scooter is in the way.
  const turned=(r,x,z)=>{const c=Math.cos(r.yaw),s=Math.sin(r.yaw);return {u:(x-r.x)*c-(z-r.z)*s,v:(x-r.x)*s+(z-r.z)*c};};
  function roomFor(r){
    const reach=(r.w+r.d)/2+1,c=Math.cos(r.yaw),s=Math.sin(r.yaw);
    for(const o of world.poles?.(r.x,r.z,reach)??[]){const q=turned(r,o.x,o.z);if(Math.abs(q.u)<r.w/2+.24&&Math.abs(q.v)<r.d/2+.24)return false;}
    const walls=world.near(r.x,r.z,reach).filter(b=>!b.booth),dots=[];for(const u of [-.5,-.17,.17,.5])for(const v of [-.5,0,.5])dots.push([r.x+u*r.w*c+v*r.d*s,r.z-u*r.w*s+v*r.d*c]);
    for(const b of walls){const k=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0);for(const [x,z] of dots){const dx=x-b.x,dz=z-b.z;if(Math.abs(dx*k-dz*n)<b.w/2+.05&&Math.abs(dx*n+dz*k)<b.d/2+.05)return false;}}
    return true;
  }
  // The middle of every other street stays free, and so does the way round the corner.
  const crossing=(p,own,room)=>layout.streets.near(p.x,p.z,room).some(o=>o!==own&&o.a!==own.a&&o.a!==own.b&&o.b!==own.a&&o.b!==own.b&&distanceToSegment(p,o.a,o.b)<o.half+room)||layout.streets.near(p.x,p.z,room).some(o=>{
    if(o===own)return false;const shared=o.a===own.a||o.a===own.b?o.a:o.b===own.a||o.b===own.b?o.b:null;if(!shared)return false;
    // Straight on is the same street; anything else is a corner to keep open.
    const q=o.a===shared?o.b:o.a,me=own.a===shared?own.b:own.a,d1=distance(shared,q)||1,d2=distance(shared,me)||1,along=((q.x-shared.x)*(me.x-shared.x)+(q.z-shared.z)*(me.z-shared.z))/d1/d2;
    return along>-.9&&(distanceToSegment(p,o.a,o.b)<o.half+room||distance(p,shared)<o.half+own.half*.6+room);
  });
  function settle(s){
    const {road:r,ux,uz,len}=s,out=[];
    for(const side of [1,-1]){
      const ox=-uz*side,oz=ux*side,yaw=facing(ox,oz);let t=.8;
      while(t<len-1.6){
        const pick=hash(s.id*17+side*3,t),w=1.9+Math.floor(pick*3)*.35;if(pick>.93){t+=1.6;continue;}
        let put=null;
        for(const off of [r.half-.2,r.half-.62]){const m=t+w/2,q={x:r.a.x+ux*m+ox*off,z:r.a.z+uz*m+oz*off,yaw,w,d:DEPTH};if(m+w/2<len&&!crossing(q,r,w/2+.5)&&roomFor(q)&&!out.some(o=>distance(o,q)<(o.w+w)/2+.2)&&layout.groundOf?.(q,['school','track'])===undefined){put={...q,off,t:m,side,tight:off<r.half-.4};break;}}
        if(!put){t+=.7;continue;}
        t+=w+(put.tight?.74:.28)+(pick<.12?.9:0);out.push(put);
      }
    }
    // Where the seller stands: behind the table or, with a wall there, in the gap beside it.
    for(const o of out){
      const c=Math.cos(o.yaw),n=Math.sin(o.yaw),at=(u,v)=>({x:o.x+u*c+v*n,z:o.z-u*n+v*c}),clear=([u,v])=>{const p=at(u,v);return !(world.poles?.(p.x,p.z,.4)??[]).some(q=>distance(q,p)<.36)&&!out.some(q=>{if(q===o)return false;if(q.man){const m=Math.cos(q.yaw),k=Math.sin(q.yaw),[a,b]=q.man;if(Math.hypot(q.x+a*m+b*k-p.x,q.z-a*k+b*m-p.z)<.5)return true;}const e=turned(q,p.x,p.z);return Math.abs(e.u)<q.w/2+.2&&Math.abs(e.v)<q.d/2+.2;});};
      const list=o.tight?[[o.w/2+.37,-.1],[-o.w/2-.37,-.1],[o.w/2+.37,.3]]:[[(hash(o.x,o.z)-.5)*o.w*.4,-.86],[-o.w*.3,-.86],[o.w*.3,-.86],[o.w/2+.37,-.2]];o.man=list.find(clear)??list[0];
    }
    // Who sells what.
    for(const when of s.market.when){const pile=GOODS[when];const last=[];out.forEach((o,i)=>{let k=Math.floor(hash(s.id*7+i,when.length)*pile.length);for(let n=0;n<pile.length&&last.includes(pile[k]);n++)k=(k+1)%pile.length;last.push((o.sells??={})[when]=pile[k]);if(last.length>3)last.shift();});}
    out.forEach((o,i)=>{o.id=2e6+s.id*200+i;o.stretch=s;o.h=1.9;o.booth=true;});
    s.gates=s.gates.filter(g=>{const p={x:r.a.x+ux*g.at,z:r.a.z+uz*g.at};g.x=p.x;g.z=p.z;g.yaw=Math.atan2(ux*-g.d,uz*-g.d);g.half=r.half+.35;return [-1,1].every(k=>!(world.poles?.(p.x-uz*k*g.half,p.z+ux*k*g.half,.5)??[]).some(o=>Math.hypot(o.x-p.x+uz*k*g.half,o.z-p.z-ux*k*g.half)<.45));});
    return out;
  }

  // ---- Late kitchens and workshops, house by house as the blocks fill. Both live in the arcade,
  // behind the kerb, where nothing drives.
  const suppers=[],workshops=[];
  const supperAt=makeIndex(48),workAt=makeIndex(48);
  const industrial=b=>Boolean(layout.groundOf?.(b,['industry']))||works.near(b.x,b.z,34).some(o=>distance(o,b)<34+Math.hypot(o.w,o.d)/3);
  const works=makeIndex(48),waiting=[];
  function addBlock(block){
    for(const p of block.props)if(p.use==='works')works.addRect(p);
    for(const b of block.buildings){houses.add(b,b.x,b.z,b.x,b.z);if(b.sign>=0&&supperOf(b.sign))open(b);else waiting.push(b);}
  }
  function open(b){
    const deep=arcadeDepth(b);if(!deep||b.w<3.6||b.mark)return;const s=Math.sin(b.yaw),c=Math.cos(b.yaw),lot=(z,x=0)=>({x:b.x+x*c+z*s,z:b.z-x*s+z*c});
    const supper=b.sign>=0&&!b.shutter&&supperOf(b.sign);
    if(supper){
      const n=Math.max(1,Math.min(3,Math.floor((b.w-.4)/2.15))),z=b.d/2-deep*.5,out=[];for(let i=0;i<n;i++)out.push({...lot(z,((i-(n-1)/2)*(b.w-.5))/n),yaw:b.yaw});
      // More tables on the pavement of a wide street, where nothing else stands there.
      const kerb=b.look==='main'&&b.apron>1.9&&['bare','none'].includes(b.strip);if(kerb)for(let i=0;i<n;i++)out.push({...lot(b.d/2+1.15,((i-(n-1)/2)*(b.w-.5))/n),yaw:b.yaw,kerb:true});
      const o={house:b,kind:supper,tables:out,x:lot(z).x,z:lot(z).z,yaw:b.yaw,w:b.w,deep,id:3e6+suppers.length};b.busy='supper';suppers.push(o);supperAt.add(o,o.x,o.z,o.x,o.z);return;
    }
    const trade=b.sign>=0?kindOf(b.sign):'',key=hash(Math.round(b.x*3),Math.round(b.z*5));
    if(b.look==='arcade'&&b.floors<7&&(trade==='firm'||!trade&&key<.34&&b.lane&&industrial(b))){
      const o={house:b,kind:['press','weld','lathe'][Math.floor(key*997)%3],x:lot(b.d/2-deep*.55).x,z:lot(b.d/2-deep*.55).z,yaw:b.yaw,w:b.w,deep,id:4e6+workshops.length,name:Math.floor(key*7919)%8};b.busy='works';workshops.push(o);workAt.add(o,o.x,o.z,o.x,o.z);
    }
  }

  // ---- Opening and closing. want: what the clock says; a stretch changes over while nobody looks,
  // or after a while in any case.
  let minute=0,version=0,clock=0;const listeners=[];
  const due=s=>s.kept?'':s.market.when.find(w=>openAt(w,minute))??'';
  const ready=s=>[s.road.a,s.road.b].every(p=>{for(const dx of [-60,60])for(const dz of [-60,60])if(!layout.filled(Math.floor((p.x+dx)/BLOCK),Math.floor((p.z+dz)/BLOCK)))return false;return true;});
  const gapTo=(s,p)=>distanceToSegment(p,s.road.a,s.road.b);
  function turn(s,to){if(s.open===to)return;s.open=to;s.wait=0;version++;for(const f of listeners)f(s);}
  return {
    stretches,suppers,workshops,addBlock,near:(p,r)=>stretches.filter(s=>gapTo(s,p)<r),
    onTurn(f){listeners.push(f);},
    // A race keeps the streets it runs through clear: path, or null once it is over.
    keep(path){for(const s of stretches)s.kept=Boolean(path)&&[.1,.3,.5,.7,.9].some(k=>{const p={x:s.road.a.x+s.ux*s.len*k,z:s.road.a.z+s.uz*s.len*k};return path.some((q,i)=>i&&distanceToSegment(p,path[i-1],q)<s.road.half+1);});},
    get version(){return version;},get minute(){return minute;},
    // p: the player, with where it looks; now: at once, as after a jump to another place or hour.
    step(dt,m,p,reach,now=false){
      minute=CLOCK.minute=m;clock+=dt;if(!now&&clock<.4)return;const passed=clock;clock=0;
      for(let i=waiting.length-1,n=0;i>=0&&n<(now?1e5:400);i--,n++)open(waiting.pop());
      for(const s of stretches){
        const d=gapTo(s,p);if(d>reach+40){if(s.open)turn(s,'');continue;}
        if(!s.stalls){if(!ready(s))continue;s.stalls=settle(s);}
        const to=due(s);if(to===s.open){s.wait=0;continue;}
        const ahead=(s.x-p.x)*p.fx+(s.z-p.z)*p.fz>-10;s.wait=(s.wait??0)+passed;
        // Never while somebody drives through it.
        if(now||d>95||d>s.road.half+5&&(!ahead&&d>18||s.wait>25))turn(s,to);
      }
    },
    // The open stretch this spot lies in, if any. road: of this street only.
    at(x,z,grow=0){for(const q of streets.near(x,z,1))if(q.s.open&&distanceToSegment({x,z},q.a,q.b)<q.half+.6+grow)return q.s;return null;},
    shut:p=>{for(const q of streets.near(p.x,p.z,1))if(q.s.open&&distanceToSegment(p,q.a,q.b)<q.half*.8)return true;return false;},
    late:(p,r)=>openAt('supper',minute)?supperAt.near(p.x,p.z,r).filter(o=>distance(o,p)<r):[],
    busy:(p,r)=>openAt('works',minute)?workAt.near(p.x,p.z,r).filter(o=>distance(o,p)<r):[],
    houses:{suppers:(p,r)=>supperAt.near(p.x,p.z,r).filter(o=>distance(o,p)<r),workshops:(p,r)=>workAt.near(p.x,p.z,r).filter(o=>distance(o,p)<r)}
  };
}
// One entry a market for the map: its name by day or night and the middle of it.
export function marketList(stretches){
  const out=[];for(const m of MARKETS){if(out.some(o=>o.name===m.name))continue;const mine=stretches.filter(s=>s.market.name===m.name);if(!mine.length)continue;const c={x:mine.reduce((t,s)=>t+s.x*s.len,0),z:mine.reduce((t,s)=>t+s.z*s.len,0)},l=mine.reduce((t,s)=>t+s.len,0),mid={x:c.x/l,z:c.z/l},best=mine.reduce((a,b)=>distance(a,mid)<distance(b,mid)?a:b);
    out.push({name:m.name,night:m.when.includes('night')||m.when.includes('dusk'),x:best.x,z:best.z,when:m.when});}
  return out;
}
