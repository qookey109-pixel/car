// Street life logic for the district pages: a lane graph from the road segments,
// signal phases, cars and scooters that queue and yield, and people on foot.
// No rendering or physics imports, so it runs directly under node.
import {distance,distanceToSegment,lerp} from '../sanchong/courses.js';
import {random} from '../sanchong/layout.js';
import {inSight} from './borrow.js';

export const PHASE=Object.freeze({green:9,yellow:2,clear:1.6});
const HALF_CYCLE=PHASE.green+PHASE.yellow+PHASE.clear,CYCLE=HALF_CYCLE*2;
export const KINDS=Object.freeze({
  car:{length:4.2,width:1.74,speed:8.2,accel:2.4,solid:true},
  truck:{length:4.6,width:1.72,speed:7,accel:1.8,solid:true},
  scooter:{length:1.9,width:.75,speed:9,accel:3.2,solid:false},
  bus:{length:9.8,width:2.36,speed:7.4,accel:1.5,solid:true}
});
const lookOf=r=>r.look??(r.cls==='main'?'main':'street');
const key=p=>p.x.toFixed(1)+':'+p.z.toFixed(1);
const angleOf=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));

function polyline(points){
  const at=[0];
  for(let i=1;i<points.length;i++)at.push(at[i-1]+distance(points[i-1],points[i]));
  return {points,at,length:at.at(-1)};
}
// Position and heading (car yaw, forward = local -Z) at arc length s.
function sample(path,s,out={}){
  const {points,at}=path;let i=1;
  while(i<points.length-1&&at[i]<s)i++;
  const a=points[i-1],b=points[i],d=at[i]-at[i-1]||1,t=Math.max(0,Math.min(1,(s-at[i-1])/d));
  out.x=a.x+(b.x-a.x)*t;out.z=a.z+(b.z-a.z)*t;out.fx=(b.x-a.x)/d;out.fz=(b.z-a.z)/d;
  return out;
}

// The same line shifted sideways (positive = right of travel), corners mitred.
function offsetLine(points,off){
  return points.map((p,i)=>{
    const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
    const n1=i?normal(a,p):null,n2=i<points.length-1?normal(p,b):null,x=((n1?.x??n2.x)+(n2?.x??n1.x))/2,z=((n1?.z??n2.z)+(n2?.z??n1.z))/2,l2=Math.max(.5,x*x+z*z);
    return {x:p.x+x/l2*off,z:p.z+z/l2*off};
  });
}
const normal=(a,b)=>{const d=distance(a,b)||1;return {x:-(b.z-a.z)/d,z:(b.x-a.x)/d};};
// Cut a length off each end.
function trimLine(points,s,e){
  const line=polyline(points),from=Math.min(s,line.length*.45),to=line.length-Math.min(e,line.length*.45),first=sample(line,from),last=sample(line,to);
  return [{x:first.x,z:first.z},...points.filter((p,i)=>line.at[i]>from+.05&&line.at[i]<to-.05),{x:last.x,z:last.z}];
}

// quiet: corners where only back lanes meet get no signal.
export function buildGraph(roads,{quiet=false,lights=null}={}){
  const nodes=new Map();
  for(const road of roads)for(const [p,q] of [[road.a,road.b],[road.b,road.a]]){
    const k=key(p),n=nodes.get(k)??{p,links:[],arms:[]};
    n.links.push({road,q});nodes.set(k,n);
  }
  // Bends are not junctions: join segments of one street into a single run.
  const same=(r,o)=>r.half===o.half&&lookOf(r)===lookOf(o)&&(r.median||0)===(o.median||0);
  const isEnd=n=>n.links.length!==2||!same(n.links[0].road,n.links[1].road);
  const runs=[],used=new Set();
  const follow=(start,link)=>{
    const points=[start.p];let road=link.road,n=nodes.get(key(link.q));
    used.add(road);points.push(n.p);
    while(!isEnd(n)&&n!==start){
      const next=n.links.find(l=>!used.has(l.road));if(!next)break;
      road=next.road;used.add(road);n=nodes.get(key(next.q));points.push(n.p);
    }
    const run={points,half:link.road.half,median:link.road.median||0,look:lookOf(link.road),name:link.road.minor?'':link.road.name,length:polyline(points).length,from:start,to:n};
    runs.push(run);
    start.arms.push({run,road:run,p:points[0],q:points[1]});n.arms.push({run,road:run,p:points.at(-1),q:points.at(-2)});
  };
  for(const n of nodes.values())if(isEnd(n))for(const l of n.links)if(!used.has(l.road))follow(n,l);
  // A ring with no junction at all still needs a place to start.
  for(const n of nodes.values())for(const l of n.links)if(!used.has(l.road))follow(n,l);

  // Corners a few metres apart behave as one junction.
  const ends=[...nodes.values()].filter(n=>n.arms.length),clusters=[];
  const parent=new Map(ends.map(n=>[n,n]));
  const find=n=>{while(parent.get(n)!==n)n=parent.get(n);return n;};
  const inner=new Set();
  for(const run of runs)if(run.length<13&&run.from!==run.to&&run.from.arms.length>2&&run.to.arms.length>2){parent.set(find(run.from),find(run.to));inner.add(run);}
  // Stubs too short to drive are scenery.
  for(const run of runs)if(run.length<17&&(run.from.arms.length===1||run.to.arms.length===1))inner.add(run);
  const byRoot=new Map();
  for(const n of ends){
    const r=find(n);
    if(!byRoot.has(r)){byRoot.set(r,{id:clusters.length,nodes:[],arms:[]});clusters.push(byRoot.get(r));}
    const c=byRoot.get(r);c.nodes.push(n);n.cluster=c;
    for(const arm of n.arms)if(!inner.has(arm.run))c.arms.push(arm);
  }
  for(const c of clusters){
    c.p={x:c.nodes.reduce((s,n)=>s+n.p.x,0)/c.nodes.length,z:c.nodes.reduce((s,n)=>s+n.p.z,0)/c.nodes.length};
    c.junction=c.arms.length>=3;c.half=Math.max(...c.arms.map(a=>a.run.half),3.5);
  }
  // Signals: junctions with lights on record first; then every junction on a wide road and the
  // busiest corners, kept apart. The record has gaps, so with one a made-up light still stands
  // where two big streets cross and no known light is near.
  const known=c=>Boolean(lights?.length)&&lights.some(q=>distance(q,c.p)<20+c.half),big=c=>new Set(c.arms.filter(a=>a.run.half>=5.5).map(a=>a.run.name||a.run)).size>1;
  if(lights?.length)for(const c of clusters)c.known=c.junction&&known(c);
  const wanted=clusters.filter(c=>c.junction&&(!quiet||c.arms.some(a=>a.run.look!=='lane'))).map(c=>({c,score:Math.max(...c.arms.map(a=>a.run.half))*2+c.arms.length+(new Set(c.arms.map(a=>a.run.name).filter(Boolean)).size>1?4:0)})).filter(({c})=>!lights?.length||c.known||big(c)).sort((p,q)=>Number(Boolean(q.c.known))-Number(Boolean(p.c.known))||q.score-p.score||p.c.id-q.c.id);
  const signals=[];
  for(const {c} of wanted){
    if(signals.some(s=>distance(s.p,c.p)<(c.known?34:s.known?100:66)))continue;
    c.signal=true;c.offset=signals.length*4.1;signals.push(c);
    const base=angleOf(c.arms[0].p,c.arms[0].q);
    for(const arm of c.arms){const d=Math.abs(wrapAngle(angleOf(arm.p,arm.q)-base));arm.group=d<Math.PI/4||d>Math.PI*3/4?0:1;}
    // A crossing whose arms all point one way still needs both turns.
    if(c.arms.every(a=>a.group===0))c.arms.at(-1).group=1;
  }

  // Two directed lanes for every run, trimmed back from its junctions.
  const lanes=[];
  for(const run of runs){
    if(inner.has(run))continue;
    const off=run.half*(run.look==='main'?.44:.5);
    const tips=[[run.from,0],[run.to,1]].map(([n,side])=>{
      const c=n.cluster,arm=c.arms.find(a=>a.run===run&&a.p===(side?run.points.at(-1):run.points[0]));
      const others=c.arms.filter(a=>a.run!==run).map(a=>a.run.half),back=others.length?Math.max(...others)+2.2:0;
      return {c,arm,back,trim:c.junction?(c.signal?back+2.5:back-1):c.arms.length===1?4+off:1};
    });
    run.tips=tips;
    const make=(points,s,e)=>{
      const path=polyline(trimLine(offsetLine(points,off),s.trim,e.trim)),q=path.points,n=q.length,a=distance(q[0],q[1])||1,b=distance(q[n-2],q[n-1])||1;
      const lane={id:lanes.length,road:run,look:run.look,from:s.c,to:e.c,arm:e.arm,path,next:[],dead:e.c.arms.length===1,
        out:{x:(q[1].x-q[0].x)/a,z:(q[1].z-q[0].z)/a},in:{x:(q[n-1].x-q[n-2].x)/b,z:(q[n-1].z-q[n-2].z)/b}};
      lanes.push(lane);return lane;
    };
    const ab=make(run.points,tips[0],tips[1]),ba=make([...run.points].reverse(),tips[1],tips[0]);
    ab.reverse=ba;ba.reverse=ab;
  }
  const bend=(a,b)=>{
    const p=a.path.points.at(-1),q=b.path.points[0],gap=distance(p,q);
    if(a.reverse===b){
      // Turning round at a closed end.
      const pts=[p];const cx=(p.x+q.x)/2,cz=(p.z+q.z)/2,r=gap/2;
      for(let k=1;k<8;k++){const t=k/8*Math.PI;pts.push({x:cx+(p.x-cx)*Math.cos(t)+a.in.x*r*Math.sin(t),z:cz+(p.z-cz)*Math.cos(t)+a.in.z*r*Math.sin(t)});}
      return polyline([...pts,q]);
    }
    const cross=a.in.x*b.out.z-a.in.z*b.out.x;
    let c=lerp(p,q,.5);
    if(Math.abs(cross)>.2){const t=((q.x-p.x)*b.out.z-(q.z-p.z)*b.out.x)/cross;if(t>0&&t<gap*1.5)c={x:p.x+a.in.x*t,z:p.z+a.in.z*t};}
    const pts=[];
    for(let k=0;k<=8;k++){const t=k/8;pts.push(lerp(lerp(p,c,t),lerp(c,q,t),t));}
    return polyline(pts);
  };
  const arriving=new Map(clusters.map(c=>[c,[]])),leaving=new Map(clusters.map(c=>[c,[]]));
  for(const l of lanes){arriving.get(l.to).push(l);leaving.get(l.from).push(l);}
  for(const c of clusters){
    const into=arriving.get(c),out=leaving.get(c);
    c.links=[];
    for(const a of into){
      const choices=out.filter(b=>b!==a.reverse);
      for(const b of choices.length?choices:out){
        const link={from:a,to:b,path:bend(a,b),turn:wrapAngle(Math.atan2(b.out.x,b.out.z)-Math.atan2(a.in.x,a.in.z)),clash:new Set()};
        a.next.push(link);c.links.push(link);
      }
    }
    // Links from different lanes that pass within a car's width of each other.
    for(const m of c.links)for(const n of c.links){
      if(m.from===n.from||m===n)continue;
      if(m.path.points.some(p=>n.path.points.some((q,i)=>i&&distanceToSegment(p,n.path.points[i-1],q)<2.3)))m.clash.add(n);
    }
    c.inside=new Set();
  }
  return {nodes,clusters,signals,lanes,runs:runs.filter(r=>r.tips)};
}

// Phase of one direction group: 'green' | 'yellow' | 'red', and seconds left in it.
export function signalState(cluster,group,time){
  const t=((time+cluster.offset+(group?HALF_CYCLE:0))%CYCLE+CYCLE)%CYCLE;
  if(t<PHASE.green)return {light:'green',left:PHASE.green-t};
  if(t<PHASE.green+PHASE.yellow)return {light:'yellow',left:PHASE.green+PHASE.yellow-t};
  return {light:'red',left:CYCLE-t};
}

// Without traffic.js nobody drives.
const EMPTY=()=>({clear(){},step(){},place(){},add(){},leave(){},choose(){},hoot(){}});
// Without knock.js nothing can be run into; everybody just goes about their business.
const PEACE=()=>({riders:[],hazards:[],clear(){},survey(){},stepPerson:()=>false,stepRiders(){},impact:me=>me,drain:()=>[]});

// traffic: makeTraffic of traffic.js, hits: makeKnocks of knock.js, world: the walls and poles it needs.
export function buildTown(layout,{seed=88,vehicles=30,people=44,buses=0,reach=120,stream=false,world=null,hits=null,traffic=null,cast=null,play=null,rescue=null,markets=null,works=[]}={}){
  const graph=buildGraph(layout.roads,{quiet:stream,lights:layout.lights}),{lanes,clusters}=graph;
  let rand=random(seed),chance=random(seed+1),time=0,share=1;
  // Who of the town is out, when only a share of it is: the same ones leave first each time.
  const out=id=>id*.618034%1<share;
  const gapOf=layout.walkOffset??(()=>-.45);
  // Footpaths on both sides of every street, with a crossing at each signal.
  const paths=[];
  for(const run of graph.runs){
    if(run.length<9)continue;
    const off=run.half+gapOf(run),pair=[1,-1].map(side=>{
      const line=polyline(trimLine(offsetLine(run.points,off*side),run.tips[0].back+.2,run.tips[1].back+.2));
      return {run,side,look:run.look,line,length:line.length,ends:run.tips,room:gapOf(run)>0?.25:1.25};
    });
    if(pair[0].length<4)continue;
    pair[0].twin=pair[1];pair[1].twin=pair[0];paths.push(...pair);
  }
  const tip=(path,end)=>end?path.line.points.at(-1):path.line.points[0];
  const spot={};

  const cars=[],walkers=[];
  // In a big city only the streets around the player are worth picking from.
  let pool=lanes,walks=paths,poolAt=null;
  const touches=(line,p,r)=>line.some((q,i)=>i&&distanceToSegment(p,line[i-1],q)<r);
  function gather(p){
    if(!stream||poolAt&&distance(poolAt,p)<24)return;
    poolAt={x:p.x,z:p.z};shutAt=-1;pool=lanes.filter(l=>touches(l.path.points,p,reach));walks=paths.filter(w=>touches(w.line.points,p,reach*.8));
    if(!pool.length)pool=lanes;if(!walks.length)walks=paths;
  }
  // An open market draws the crowd: half of those who come by go there.
  let shutAt=-1,busy=[];const closed=new Set();
  function market(player){
    if(!markets||shutAt===markets.version)return;shutAt=markets.version;closed.clear();busy=[];
    const near=lanes.filter(l=>touches(l.path.points,player,reach*1.3));for(const l of near)for(let s=1;s<l.path.length;s+=4)if(markets.shut(sample(l.path,s,spot))){closed.add(l);break;}
    // Nor into a street that leads nowhere else.
    if(closed.size)for(let n=0;n<4;n++)for(const l of near)if(l.next.every(q=>closed.has(q.to)||q.to===l.reverse&&closed.has(l.reverse)))closed.add(l);
    for(const w of walks)if([.2,.5,.8].some(k=>{const p=sample(w.line,w.length*k,spot);return markets.at(p.x,p.z);}))busy.push(w);
  }
  function placeWalker(w,player,opening){
    const fair=busy.length&&rand()<.62;
    for(let n=0;n<(cast?60:30);n++){
      const path=fair&&n<30?busy[Math.floor(rand()*busy.length)]:walks[Math.floor(rand()*walks.length)];
      if(!cast&&(w.still?path.look!=='market'&&rand()<.9:path.look==='market'&&rand()<.25))continue;
      const s=cast?.corner(w)?rand()<.5?.7:path.length-.7:rand()*path.length,p=sample(path.line,s,{}),d=distance(p,player);
      const ahead=d&&((p.x-player.x)*player.fx+(p.z-player.z)*player.fz)/d;
      if(d>reach*.8||!opening&&d<(ahead>.5?reach*.6:reach*.3)||cast&&n<26&&!(fair?markets.at(p.x,p.z):cast.suits(w,path,p)))continue;
      if(cast){w.path=path;w.beside=pickSide(w,s);if(w.beside===null)continue;p.x-=p.fz*path.side*w.beside;p.z+=p.fx*path.side*w.beside;// Where a footpath runs out into another street, nobody is put down to stand in the road.
        if(!fair&&layout.roadNear?.(p,-1)&&!markets?.at(p.x,p.z))continue;if(walkers.some(o=>o!==w&&o.on&&distance(o,p)<.9))continue;}
      Object.assign(w,{on:true,path,s,dir:rand()<.5?1:-1,x:p.x,z:p.z,side:0,push:0,mode:'walk',wait:0,run:false,hx:0,hz:0,fall:null,notice:0});
      w.yaw=w.still?Math.atan2(p.fz*path.side,-p.fx*path.side)+(rand()-.5)*1.4:0;if(cast){w.push=w.beside;w.look=0;cast.settle(w);}
      return true;
    }
    w.on=false;return false;
  }

  const shirts=[0xd9628a,0x3f6fb0,0xe8e2d5,0x4b4f57,0xd8a53a,0x5b9a8b,0xb0463b,0x8f7fb6,0xf0c9b8,0x6fa3c8];
  function populate(amount){
    drivers.clear();games?.clear();walkers.length=0;cast?.reset?.(Math.round(people*amount));
    for(let i=0;i<Math.round(vehicles*amount);i++){const kind=i%6===5?'truck':i%6===0||i%6===2?'car':'scooter';drivers.add(kind,KINDS[kind],i);}
    for(let i=0;i<Math.round(buses*amount);i++)drivers.add('bus',KINDS.bus,vehicles+i);
    for(let i=0;i<Math.round(people*amount);i++)walkers.push({id:i,on:false,still:i%5<2,alert:.1+(i*37%11)/11*.45,pace:.95+rand()*.55,phase:rand()*6.28,tint:shirts[Math.floor(rand()*shirts.length)],tall:.9+rand()*.18,x:0,z:0,yaw:0,...cast?.make(i)});
  }

  // Is there room on this footpath at s, so far to the side? Fronts of houses, posts and bins are not
  // where the map has the pavement, so people look a step ahead and walk round them.
  function roomy(path,s,side){
    const p=sample(path.line,s,spot),x=p.x-p.fz*path.side*side,z=p.z+p.fx*path.side*side;
    if(world?.poles?.(x,z,.3)?.some(o=>Math.hypot(o.x-x,o.z-z)<.35))return false;
    return !world?.near(x,z,.4).some(b=>{const c=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0),dx=x-b.x,dz=z-b.z;return Math.abs(dx*c-dz*n)<(b.hw??b.w/2)+.24&&Math.abs(dx*n+dz*c)<(b.hl??b.d/2)+.24;});
  }
  function pickSide(w,s){
    // Between the stalls people stroll in the street itself.
    if(busy.length&&busy.includes(w.path)){const p=sample(w.path.line,s,spot);if(markets.at(p.x,p.z)){const like=-1.15-w.lane*.75;for(const o of [0,-.4,.35,-.8,-1.2])if(roomy(w.path,s,like+o))return like+o;}}
    const paved=w.path.room<.5,like=paved?w.lane*1.05-.8:w.lane*.6;
    for(const o of paved?[0,-.5,.4,-1,-1.5,-2,-2.6,-3.2]:[0,-.3,.3,-.7])if(roomy(w.path,s,like+o))return like+o;
    return null;
  }
  // Turned to the street they want to cross.
  const toRoad=(w,path,k=1)=>{const p=sample(path.line,w.s,spot);w.yaw+=wrapAngle((w.face??Math.atan2(-p.fz*path.side,p.fx*path.side))-w.yaw)*Math.min(1,k);};
  // A step towards p; true once there.
  function stroll(w,p,far){const x=p.x-w.x+(w.hx??0),z=p.z-w.z+(w.hz??0),d=Math.hypot(x,z);if(d<far||d<.01){w.x=p.x;w.z=p.z;return true;}w.x+=x/d*far-(w.hx??0);w.z+=z/d*far-(w.hz??0);w.phase+=far*3.4;w.yaw+=wrapAngle(Math.atan2(-x,-z)-w.yaw)*.15;return false;}
  function stepWalker(w,dt,player){
    const path=w.path,speed=Math.hypot(player.vx,player.vz);
    // People see a fast car coming and hop back off the road.
    const dx=w.x-player.x,dz=w.z-player.z,d=Math.hypot(dx,dz);
    let danger=false;
    if(d<16&&speed>2.5){
      const ux=player.vx/speed,uz=player.vz/speed,along=dx*ux+dz*uz,across=Math.abs(-dx*uz+dz*ux);
      danger=along>-1.5&&along<(speed*.9+3)*(w.wary??1)&&across<2.1;
    }
    if(d<1.7)danger=true;
    // It takes a moment to notice, longer for some.
    w.notice=danger?w.notice+dt:0;if(w.notice<w.alert)danger=false;
    w.run=danger;
    if(w.mode==='walk'){
      const q=3.2*(w.quick??1)*dt;w.push+=Math.max(-q,Math.min(q,((danger?w.beside<-.9?-.4:path.room:w.beside??0)-w.push)*Math.min(1,dt*(danger?14:1.6))));
      if(!w.still){
        w.s+=w.dir*w.pace*(danger?1.8:w.go??1)*dt;w.phase+=w.pace*dt*5.2;
        if(cast&&(w.look+=dt)>.3){
          w.look=0;const s=Math.max(0,Math.min(path.length,w.s+w.dir*(.5+w.pace*.5)));
          if(!roomy(path,s,w.beside)){const side=pickSide(w,s);if(side===null)w.dir*=-1;else w.beside=side;}
        }
        const end=w.s<=0?0:w.s>=path.length?1:-1;
        if(end>=0){
          w.s=end?path.length:0;
          const {c,arm}=path.ends[end];
          if(c.signal&&rand()<.6&&(!knocks.corner||(w.spot=knocks.corner(w,path,end)))){w.mode='wait';w.end=end;w.arm=arm;w.c=c;w.wait=0;if(!w.spot)toRoad(w,path);return;}
          else w.dir*=-1;
        }
      }
      const p=sample(path.line,w.s,spot);w.x=p.x-p.fz*path.side*w.push;w.z=p.z+p.fx*path.side*w.push;
      if(w.face!==undefined)w.yaw+=wrapAngle(w.face-w.yaw)*Math.min(1,dt*6);else if(!w.still){const t=w.dir>0?Math.atan2(-p.fx,-p.fz):Math.atan2(p.fx,p.fz);w.yaw+=wrapAngle(t-w.yaw)*Math.min(1,dt*8);}
    }else if(w.mode==='wait'){
      w.wait+=dt;const p=w.spot??tip(path,w.end);if(!w.spot||stroll(w,p,1.5*dt))toRoad(w,path,dt*6);
      const width=distance(tip(path,w.end),tip(path.twin,w.end)),{light,left}=signalState(w.c,w.arm.group,time);
      // Cross only while this street's own traffic is held, with time to finish.
      const v=w.mind?Math.max(1.1,Math.min(2.6,w.pace)):1.45;
      if(light==='red'&&left>width/(v-.1)+1&&left<CYCLE-PHASE.green-PHASE.yellow-PHASE.clear*.6&&!danger&&!w.held){w.mode='cross';w.cross=0;w.from={x:w.x-(w.hx??0),z:w.z-(w.hz??0)};}
      if(w.wait>40){w.mode='walk';w.dir*=-1;w.spot=null;}
    }else{
      const from=w.spot?w.from:tip(path,w.end),to=w.spot?.to??tip(path.twin,w.end),width=distance(from,to);
      w.cross+=(danger?3.4:w.mind?Math.max(1.1,Math.min(2.6,w.pace))*w.go:1.45)*dt;w.phase+=dt*(danger?14:8);
      const t=Math.min(1,w.cross/width),p=lerp(from,to,t);w.x=p.x;w.z=p.z;
      w.yaw+=wrapAngle((w.face??Math.atan2(-(to.x-from.x),-(to.z-from.z)))-w.yaw)*Math.min(1,dt*10);
      if(t>=1){w.path=path.twin;w.s=w.spot?.s??(w.end?path.twin.length:0);w.dir=w.end?-1:1;w.mode='walk';w.push=w.spot?.push??0;w.spot=null;if(cast)w.beside=pickSide(w,w.s)??0;}
    }
  }

  // At walking pace people and scooters simply make room; anything faster can reach them
  // (knock.js), unless they jump clear in time.
  function stepAside(o,dt,player,width){
    const speed=Math.hypot(player.vx,player.vz),dx=o.x-player.x,dz=o.z-player.z;
    o.hx=o.hx??0;o.hz=o.hz??0;
    const along=dx*player.fx+dz*player.fz,across=-dx*player.fz+dz*player.fx,clear=(player.width??1.86)/2+width;
    if(speed<1.6&&along>-2.6&&along<2.6+speed*.42&&Math.abs(across+(-o.hx*player.fz+o.hz*player.fx))<clear){
      const need=(across<0?-1:1)*(clear+.12)-across,tx=-player.fz*need,tz=player.fx*need,k=along<3.4?1:Math.min(1,dt*13);
      o.hx+=(tx-o.hx)*k;o.hz+=(tz-o.hz)*k;
    }else{const k=Math.min(1,dt*1.4);o.hx-=o.hx*k;o.hz-=o.hz*k;}
    o.x+=o.hx;o.z+=o.hz;
  }

  const lanesNear=p=>lanes.filter(l=>touches(l.path.points,p,12));
  const drivers=(traffic??EMPTY)({cars,walkers,lanes,sample,signalState,rand:()=>rand(),reach,time:()=>time,pool:()=>pool,closed,hazards:()=>knocks.hazards,stepAside,tell:(v,text)=>cast?.shout(v,text),out:id=>out(id)});
  const bleeding=[];
  const knocks=(hits??PEACE)({cars,walkers,sample,world,lanesNear,leave:drivers.leave,choose:drivers.choose,rand:()=>chance(),
    replace:(v,player)=>drivers.place(v,player,false),replaceWalker:(w,player)=>{cast?.renew(w);placeWalker(w,player,false);},aside:cast&&pickSide,hurt:(w,force,dx,dz)=>{if(!cast?.spill)return;cast.harm(w,force>6.5?3:2);cast.spill(w,dx,dz,1+force*.3,1.1);if(force>5)bleeding.push({w,t:1});}});

  // What goes on in the parks: play.js, with whom it needs.
  const games=play&&cast?play({grounds:layout.grounds??[],layout,world,walkers,cast,reach,runs:graph.runs,cars,markets}):null;
  const help=rescue&&traffic&&hits?rescue({cars,walkers,lanes,sample,drivers,knocks,cast,reach,rand:()=>chance(),gone:(w,player)=>{if(w.play)return w.play.gone(w);cast?.renew(w);placeWalker(w,player,false);}}):null;
  // What is going on elsewhere in the street: snack trucks and the post (errands.js), a fire (fire.js).
  const jobs=cast&&traffic&&hits?works.map(make=>make({cars,walkers,lanes,sample,drivers,knocks,cast,world,layout,reach,stepAside,rand:()=>chance()})):[];
  return {
    jobs,help,graph,paths,cars,walkers,knocks,games,room:vehicles+buses,riders:knocks.riders,
    get time(){return time;},
    // 0..1 of the people and vehicles that are out just now; buses always run.
    get flow(){return share;},set flow(v){share=v;},
    // amount 0..1 scales how many vehicles and people there are.
    restart(player,amount=1){
      rand=random(seed);chance=random(seed+1);time=0;for(const j of jobs)j.clear();help?.clear();knocks.clear();bleeding.length=0;populate(amount);if(games)games.level=amount;poolAt=null;gather(player);market(player);
      for(const v of cars)if(v.kind==='bus'||out(v.id))drivers.place(v,player,true);
      for(const w of walkers)if(out(w.id))placeWalker(w,player,true);
    },
    // player: {x,z,vx,vz,fx,fz}. Returns events for sound and scoring.
    step(dt,player){
      const events=[];time+=dt;gather(player);market(player);knocks.survey();
      drivers.step(dt,player,events,knocks);
      cast?.begin(dt,walkers,knocks.riders);
      games?.step(dt,player,knocks);
      for(const w of walkers){
        if(w.play)continue;
        if(!out(w.id)){if(w.on&&!w.fall&&!inSight(w,player,reach))w.on=false;if(!w.on)continue;}
        if(!w.on||distance(w,player)>reach*.92){if((Math.floor(time*60)+w.id)%20===0){cast?.renew(w);placeWalker(w,player,false);}if(!w.on)continue;}
        cast?.step(w,dt,player,walkers,w.id);if(knocks.stepPerson(w,dt,player))continue;
        stepWalker(w,dt,player);stepAside(w,dt,player,.32);
      }
      help?.step(dt,player);if(help)events.push(...help.drain());for(const j of jobs){j.step(dt,player);events.push(...j.drain());}knocks.apart?.(dt,player);knocks.stepRiders(dt);events.push(...knocks.drain(),...games?.drain()??[]);
      // A pool under whoever was hit hard, once they lie still.
      for(let i=bleeding.length-1;i>=0;i--){const b=bleeding[i];if((b.t-=dt)>0)continue;bleeding.splice(i,1);if(b.w.fall)cast.gore.pool(b.w.x,b.w.z,.5);}return events;
    },
    // The player's horn: people crossing nearby hurry on.
    hoot(player){
      const told=new Set();for(const w of walkers)if(w.on){if(w.play?.horn){if(!told.has(w.play)&&distance(w,player)<18){told.add(w.play);w.play.horn(player);}}else if(cast)cast.hoot(w,player);else if(w.mode==='cross'&&distance(w,player)<22)w.cross+=.6;}
      drivers.hoot(player);
    },
    // The driven box after it has moved: see impact() in knock.js.
    impact(me){knocks.impact(me);return knocks.drain();},
    signal:(c,group)=>signalState(c,group,time)
  };
}
