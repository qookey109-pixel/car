// Something burns, now and then: a flat above the street, or a scooter at the kerb. The smoke is
// seen from streets away, people stop at a distance and film it, somebody calls, and only then does
// the fire engine set out: lights going, everybody making way. Its crew run out a hose and put the
// fire out, roll it up again and drive off with the lights out. Nobody is ever hurt in it, the soot
// fades, and nothing burns near a temple, a school, a hospital or any place that goes by a real
// name. Drawn by fireScene.js. Plain numbers only, so it runs under node.
import {distance} from '../sanchong/courses.js';
import {facing,inSight,makeBorrow} from './borrow.js';
import {makeRoutes,touching} from './rescue.js';

export const FIRE=Object.freeze({first:[55,110],every:[170,300],call:5,grow:9,out:9,alone:130,clear:9,far:340});
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),FLOOR=3,GROUND=3.4;
const CREW=[{skin:0xdca680,hair:'crop',hairHex:0x1d1816},{skin:0xe8b693,hair:'crop',hairHex:0x241c1a},{woman:true,skin:0xe6b48f,hair:'bun',hairHex:0x241c1a}].map((o,i)=>({top:0x2b2f3a,bottom:0x2b2f3a,sleeve:'long',loose:.014,untucked:1,shoe:0x17181b,sole:0x17181b,gloves:0xd8a03a,hat:['hard',i===2?0xf4f3ee:0xe8b92c],gear:[['vest',0x2b2f3a,0xe6e04a],['belt',0xc8a23a],...(i<2?[['tank',0xe8b92c]]:[]),...(i===0?[['nozzle',0xc8322f]]:[])],...o}));
const CALLS=['喂，一一九嗎？這裡失火了！','失火了！快打一一九！','消防隊嗎？快點來！'],WORK=['水來！','瞄準火點，沖！','再往左一點！','火勢控制住了！'],DONE=['火滅了，大家可以放心','收水帶，準備歸隊','沒有人受傷，任務完成！'];

export function makeFires({cars,walkers,lanes,sample,drivers,knocks,cast,world,layout,reach,rand,stepAside,small=false}){
  const people=makeBorrow({walkers,knocks,cast,stepAside}),props=[],pick=l=>l[Math.floor(rand()*l.length)],between=([a,b])=>a+(b-a)*rand();
  const routes=makeRoutes(lanes,sample,l=>l.look==='main'||l.look==='street');
  let now=null,wait=between(FIRE.first),events=[],time=0;
  const solid=(x,z,r)=>{if(world?.poles?.(x,z,r)?.some(o=>Math.hypot(o.x-x,o.z-z)<r))return true;return Boolean(world?.near(x,z,r+.2).some(b=>{const c=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0),dx=x-b.x,dz=z-b.z;return Math.abs(dx*c-dz*n)<(b.hw??b.w/2)+r&&Math.abs(dx*n+dz*c)<(b.hl??b.d/2)+r;}));};
  const inCar=(x,z,r)=>cars.some(v=>{if(!v.on)return false;const dx=x-v.x,dz=z-v.z;return Math.abs(dx*v.fx+dz*v.fz)<v.length/2+r&&Math.abs(dz*v.fx-dx*v.fz)<v.width/2+r;});
  // ---- Where. Never close to a place people know by name.
  const shy=[...(layout.landmarks??[]).map(l=>({x:l.at?.x??l.x,z:l.at?.z??l.z,r:45+Math.max(l.w??0,l.d??0)/2})),...(layout.marks??[]).map(m=>({x:m.x,z:m.z,r:26})),...(layout.grounds??[]).filter(g=>['school','yard','park'].includes(g.kind)).map(g=>({x:g.x,z:g.z,r:24+Math.sqrt(g.area??0)*.6})),...(layout.stations??[]).map(s=>({x:s.x??s.at?.x,z:s.z??s.at?.z,r:55})).filter(s=>Number.isFinite(s.x+s.z))];
  const fine=p=>!shy.some(s=>Math.hypot(s.x-p.x,s.z-p.z)<s.r)&&!(world?.inside&&!world.inside(p));
  const good=(p,player,force)=>{const d=distance(p,player),ahead=d&&((p.x-player.x)*player.fx+(p.z-player.z)*player.fz)/d;return d>(force?14:small?34:38)&&d<(force?70:small?76:98)&&(force||ahead>.3);};
  function flat(player,force){
    const list=[];for(const b of layout.buildings??[]){
      if(Math.abs(b.x-player.x)>110||Math.abs(b.z-player.z)>110||b.mark||b.use&&b.use!=='house'||b.sign>=0||b.shops?.length||(b.floors??1)<3||b.floors>9||b.w<3.6||b.look==='market')continue;
      const ox=Math.sin(b.yaw),oz=Math.cos(b.yaw),foot={x:b.x+ox*(b.d/2+.3),z:b.z+oz*(b.d/2+.3)};if(!good(foot,player,force)||!fine(foot))continue;
      // In sight of a street a fire engine gets into, nothing between.
      const r=layout.roadNear?[6,9,12].find(k=>layout.roadNear({x:foot.x+ox*k*.5,z:foot.z+oz*k*.5},.5)):6;if(!r)continue;list.push({kind:'flat',...foot,ox,oz,y:GROUND+FLOOR*(b.floors>3&&rand()<.5?1:0)+1.25,wide:Math.min(1.7,b.w*.3),shade:b.id});
    }
    return list;
  }
  function kerb(player,force){
    const list=[];for(const l of lanes){if(l.look==='lane'||l.look==='market'||l.path.length<34)continue;const half=l.road.half-l.road.half*(l.look==='main'?.44:.5)+.75;
      for(let s=13;s<l.path.length-13;s+=6){const q=sample(l.path,s,{}),p={x:q.x-q.fz*half,z:q.z+q.fx*half};if(!good(p,player,force)||!fine(p)||solid(p.x,p.z,.75)||inCar(p.x,p.z,.8))continue;list.push({kind:'ride',...p,ox:q.fz,oz:-q.fx,y:.55,wide:.8,yaw:facing(q.fx,q.fz)+.15});}}
    return list;
  }
  function light(player,{kind=null,force=false}={}){
    const want=kind??(rand()<.62?'flat':'ride');let list=want==='flat'?flat(player,force):kerb(player,force);if(!list.length&&!kind)list=want==='flat'?kerb(player,force):flat(player,force);
    for(let n=0;n<6&&list.length;n++){
      const at=list.splice(Math.floor(rand()*list.length),1)[0];if(!routes(at).length)continue;
      now={...at,t:0,age:0,heat:.02,smoke:0,soot:0,spray:0,stage:'burn',v:null,call:null,crew:[],hose:null,tries:0,slow:0,asked:false,line:0,from:null};
      if(at.kind==='ride'){now.thing={on:true,x:at.x,z:at.z,y:0,yaw:at.yaw,tilt:0,wears:{prop:'ride',with:[0x2f6fb3,0x24282b]}};props.push(now.thing);}
      return now;
    }
    return null;
  }

  // ---- The fire engine.
  function send(f,player){
    // Rather not where the player's car stands in the way, nor where it got stuck before.
    const shut=new Set(lanes.filter(l=>l===f.bad||touching(l.path.points,player)<2.4)),all=routes(f),spots=[];for(const r of all)for(const [lane,D] of r.far)for(let s=lane===r.lane?r.stop-30:lane.path.length-9;s>5;s-=10){
      const p=sample(lane.path,s,{}),left=D-s;if(left<38||left>FIRE.far||distance(p,player)>reach*1.05||inSight(p,player,reach))continue;let bad=shut.has(lane),l=lane;for(let n=0;n<40&&!bad&&l!==r.lane&&r.way.has(l);n++){l=r.way.get(l).to;bad=shut.has(l);}spots.push({r,lane,s,left:left+(bad?400:0)+(r.lane.road.median&&r!==all[0]?120:0)});
    }
    spots.sort((a,b)=>a.left-b.left);
    const spare=cars.filter(v=>(v.kind==='truck'||v.kind==='car')&&!v.knock&&!v.call&&!v.siren&&!v.open&&(!v.on||!inSight(v,player,reach))).sort((a,b)=>(a.kind==='car')-(b.kind==='car')||a.on-b.on||distance(b,player)-distance(a,player))[0];
    if(!spare)return false;
    for(const {r,lane,s} of spots)if(drivers.send(spare,'fire',lane,s,{way:r.way,lane:r.lane,s:Math.max(Math.min(r.stop,7),r.stop-(f.kind==='ride'?14:11))})){f.v=spare;f.call=spare.call;f.slow=0;return true;}
    return false;
  }
  // A car in the way of the water.
  const barred=(x,z,f)=>{for(let k=.1;k<.95;k+=.08)if(inCar(x+(f.x-x)*k,z+(f.z-z)*k,.15))return true;return false;};
  const beside=(v,back,out)=>({x:v.x-v.fx*back-v.fz*out,z:v.z-v.fz*back+v.fx*out});
  // On which side of the engine the fire is.
  const sideOf=(v,f)=>-(f.x-v.x)*v.fz+(f.z-v.z)*v.fx>0?1:-1;
  function deploy(f){
    const {v}=f,k=sideOf(v,f);f.side=k;let best=null;
    for(let i=0;i<9;i++)for(const d of [5.4,6.6,4.4,7.8]){
      const a=(i%2?1:-1)*Math.ceil(i/2)*.24,c=Math.cos(a),s=Math.sin(a),x=f.x+(f.ox*c+f.oz*s)*d,z=f.z+(f.oz*c-f.ox*s)*d;if(solid(x,z,.4)||inCar(x,z,.55))continue;
      const cost=Math.hypot(x-v.x,z-v.z)+Math.abs(d-5.4)*2+i*.3+(barred(x,z,f)?25:0);if(!best||cost<best.cost)best={x,z,cost};
    }
    best??={x:f.x+f.ox*4,z:f.z+f.oz*4};f.stand=best;
    const ux=best.x-f.x,uz=best.z-f.z,l=Math.hypot(ux,uz)||1,behind={x:best.x+ux/l*1.05,z:best.z+uz/l*1.05};
    f.posts=[best,inCar(behind.x,behind.z,.2)||solid(behind.x,behind.z,.3)?{x:best.x-uz/l*.8,z:best.z+ux/l*.8}:behind,beside(v,v.length/2+2.2,0)];
    f.crew=CREW.slice(0,small?2:3).map((wears,i)=>{const p=beside(v,-1.4+i*.9,k*(v.width/2+.5));return {rider:true,crew:true,on:true,...p,yaw:facing(v.fx,v.fz),wears,tint:0xffffff,tall:[1.02,1,.95][i],phase:i,pace:1.5,mode:'crew',still:false,fall:null,mind:{}};});
    knocks.riders.push(...f.crew);f.port=()=>beside(v,1.2,k*(v.width/2+.08));
  }
  function go(c,to,dt,pace){
    const d=distance(c,to);if(d<.14)return true;const x=c.x,z=c.z;knocks.walk(c,to.x,to.z,dt,pace);const s=Math.hypot(c.x-x,c.z-z);
    // walk() counts steps for a stroll.
    c.phase+=s*3.6-dt*6.4;c.moves=null;if(s<pace*dt*.2&&(c.stuck=(c.stuck??0)+dt)>1.5){c.x+=(to.x-c.x)/d*pace*dt;c.z+=(to.z-c.z)/d*pace*dt;}return false;
  }
  // From the engine in a loose bend along the ground to the hands of whoever holds the nozzle.
  function lay(f){
    const a=f.port(),c=f.crew[0],h=f.crew[1]??c,dx=h.x-a.x,dz=h.z-a.z,l=Math.hypot(dx,dz)||1,n=small?12:18,out=[{x:a.x,y:.95,z:a.z}],fx=-Math.sin(c.yaw),fz=-Math.cos(c.yaw);
    for(let i=1;i<n;i++){const t=i/n,b=Math.sin(t*TAU)*Math.min(1.1,l*.16);out.push({x:a.x+dx*t-dz/l*b,y:.05+.9*Math.max(0,1-t*n/2.2),z:a.z+dz*t+dx/l*b});}
    const right=w=>({x:w.x+Math.cos(w.yaw)*.17,z:w.z-Math.sin(w.yaw)*.17}),p=right(h),q=right(c);if(h!==c)out.push({...p,y:.86});out.push({x:q.x-fx*.2,y:.98,z:q.z-fz*.2},{x:q.x+fx*.3,y:1.12,z:q.z+fz*.3});f.hose=out;
  }
  function away(f){for(const c of f.crew){c.on=false;const i=knocks.riders.indexOf(c);if(i>=0)knocks.riders.splice(i,1);}f.crew=[];f.hose=null;f.spray=0;}
  // Off it drives like anybody else, lights out.
  function dismiss(f){away(f);const {v}=f;if(v&&v.call===f.call&&f.call){v.call=null;v.siren=false;v.top*=.62;if(v.halt)Object.assign(v.halt,{stage:'out',t:0});}f.v=null;f.call=null;}
  function end(f){dismiss(f);people.clear();if(f.thing){const i=props.indexOf(f.thing);if(i>=0)props.splice(i,1);}now=null;wait=between(FIRE.every);}

  // ---- Who looks on. Everybody keeps away from the heat; some stop and film it.
  function crowd(f,dt){
    f.line-=dt;
    for(const w of walkers){
      if(!w.on||w.play||w.fall||w.mode!=='walk')continue;const dx=w.x-f.x,dz=w.z-f.z,d=Math.hypot(dx,dz);if(d>30)continue;
      if(d<8&&f.heat>.1){if(w.still){w.still=false;w.mind.idle='';}const fx=-Math.sin(w.yaw),fz=-Math.cos(w.yaw);if(fx*-dx+fz*-dz>0&&!(w.turned>time)){w.turned=time+5;w.dir*=-1;if(w.mind.act)w.mind.act=null;w.mind.rush=1.9;w.mind.dash=time+1e-3;w.go=1.9;cast.say(w,'fire',.5);}continue;}
      if(f.stage==='spent'||people.list.length>=(small?3:7)||f.line>0||w.seenFire===f||!people.able(w)||w.mind.kind==='kid')continue;
      w.seenFire=f;if(rand()<.35)continue;f.line=.7+rand();
      const k=clamp(d,9.5,13)/d;let p={x:f.x+dx*k,z:f.z+dz*k};if(solid(p.x,p.z,.3)||layout.roadNear?.(p,-.2))p={x:w.x,z:w.z};if(distance(p,f)<9)continue;
      people.take(w);w.watch={...p,how:['film','point','gasp','film','folded'][Math.floor(rand()*5)],off:rand()*5};
    }
    for(const w of people.list){const q=w.watch;if(!q)continue;w.to={x:q.x,z:q.z,yaw:facing(f.x-w.x,f.z-w.z),speed:1.7,move:f.stage==='pack'||f.stage==='spent'?(q.off<2.5?'clap':'cheer'):w===f.caller&&f.age<FIRE.call+4?'phone':q.how,clock:f.age+q.off,len:3};if(w.to.move==='phone')w.to.move='cram';
      if(rand()<dt*.07)cast.say(w,f.stage==='pack'||f.stage==='spent'?'saved':'fire');}
  }

  function step(f,dt,player){
    f.age+=dt;f.t+=dt;const {v}=f;
    if(distance(f,player)>reach*1.2)return end(f);
    if(['burn','drive','deploy'].includes(f.stage))f.heat=Math.min(1,f.heat+dt/FIRE.grow);f.smoke+=clamp((f.stage==='spent'?0:Math.max(f.heat,f.spray*.55))-f.smoke,-dt*.14,dt*.22);f.soot=f.stage==='spent'&&f.t>16?Math.max(0,f.soot-dt/40):Math.max(f.soot,Math.min(1,f.age/22));
    if(f.thing&&f.age>10&&f.thing.wears.prop==='ride')f.thing.wears={prop:'wreck',with:[]};
    crowd(f,dt);
    // Nobody gets through: it burns itself out.
    if(f.stage==='burn'||f.stage==='drive'){if(f.age>FIRE.alone){f.heat-=dt*1.35/FIRE.grow;if(f.heat<=.02){dismiss(f);f.heat=0;f.stage='spent';f.t=0;}return;}}
    if(f.stage==='burn'){
      if(!f.asked&&f.age>FIRE.call-2){f.asked=true;f.caller=people.list[0]??walkers.filter(w=>w.on&&!w.fall&&!w.play).sort((a,b)=>distance(a,f)-distance(b,f))[0];if(f.caller)cast.tell(f.caller,pick(CALLS));}
      if(f.age<FIRE.call||f.tries>6||f.t<1.2)return;f.t=0;
      if(send(f,player)){f.stage='drive';if(!f.told){f.told=true;events.push({type:'fire',x:f.x,z:f.z});}}else f.tries++;
      return;
    }
    if(f.stage==='drive'){
      if(v.call!==f.call||!v.on){f.v=null;f.call=null;f.stage='burn';f.t=0;f.tries++;return;}
      const d=distance(v,f);f.slow=v.v<.4&&!v.knock?f.slow+dt:0;
      if(!v.link&&!v.knock&&f.slow>(d<15?.3:d<22?2.2:5)&&d<34){v.halt={stage:'stand',t:0,stay:1e9};deploy(f);f.stage='deploy';f.t=0;}
      // Stuck on the way: another one comes from elsewhere.
      else if(f.slow>(inSight(v,player,reach)?24:10)){f.bad=v.lane;dismiss(f);f.stage='burn';f.t=0;f.tries++;}
      return;
    }
    if(f.stage==='spent'){if(f.t>4&&people.list.length&&rand()<dt*.6)people.free(people.list[0]);if(f.t>FIRE.clear&&people.list.length)people.clear();if(f.soot<=0||f.t>40&&!inSight(f,player,reach))end(f);return;}
    // The engine is there. Knocked about meanwhile, it stays where it ended up.
    if(v.call!==f.call||!v.on){away(f);f.v=null;f.call=null;if(f.heat>.05){f.stage='burn';f.t=0;f.tries++;}else{f.stage='spent';f.t=0;}return;}
    if(!v.knock&&!v.halt)v.halt={stage:'stand',t:0,stay:1e9};
    const [a,b,c]=f.crew,look=w=>{w.yaw+=wrap(facing(f.x-w.x,f.z-w.z)-w.yaw)*Math.min(1,dt*8);};
    if(c&&f.stage!=='pack'){if(go(c,f.posts[2],dt,2.6)){c.yaw+=wrap(facing(-v.fx,-v.fz)-c.yaw)*Math.min(1,dt*7);c.moves={name:'direct',t:f.age,len:3};}}
    if(f.stage==='deploy'){
      const there=go(a,f.posts[0],dt,2.7),too=go(b,f.posts[1],dt,2.5);if(there){look(a);a.moves={name:'hosing',t:f.age,len:3};}if(too){look(b);b.moves={name:'hosehold',t:f.age,len:3};}lay(f);
      if(there&&too&&f.t>2||f.t>16){f.stage='spray';f.t=0;cast.tell(a,WORK[0]);}
    }else if(f.stage==='spray'){
      look(a);look(b);a.moves={name:'hosing',t:f.age,len:3};b.moves={name:'hosehold',t:f.age,len:3};lay(f);f.spray=clamp(f.t/.8,0,1);
      if(f.t>1.2)f.heat=Math.max(0,f.heat-dt/FIRE.out);const n=Math.floor(f.t/3.4);if(n!==f.said){f.said=n;if(n)cast.tell(pick(f.crew),WORK[Math.min(3,n)]);}
      // A little longer, to be sure.
      if(f.heat<=0&&(f.sure=(f.sure??0)+dt)>2.6){f.stage='mop';f.t=0;}
    }else if(f.stage==='mop'){f.spray=Math.max(0,1-f.t/.7);lay(f);if(f.t>1.4){f.stage='pack';f.t=0;cast.tell(a,pick(DONE));}}
    else if(f.stage==='pack'){
      f.spray=0;const home=f.crew.map((w,i)=>go(w,beside(v,-1.4+i*.9,f.side*(v.width/2+.5)),dt,1.9));lay(f);if(home.every(Boolean)&&f.t>1||f.t>18){dismiss(f);f.stage='spent';f.t=0;}
    }
    // Where the water leaves and where it lands.
    if(a&&f.crew.length)f.from={x:a.x-Math.sin(a.yaw)*.62+Math.cos(a.yaw)*.17,y:1.34,z:a.z-Math.cos(a.yaw)*.62-Math.sin(a.yaw)*.17};
  }
  return {
    props,people,FIRE,get now(){return now;},light,get wait(){return wait;},set wait(v){wait=v;},
    clear(){if(now)end(now);people.clear();props.length=0;events=[];wait=between(FIRE.first);},
    step(dt,player){
      time+=dt;if(now)step(now,dt,player);else if(!cast.rain&&(wait-=dt)<0&&!light(player))wait=12;
      people.step(dt,player);
    },
    drain(){const out=events;events=[];return out;}
  };
}
