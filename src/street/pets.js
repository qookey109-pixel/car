// The animals of the street and what goes on in their heads: dogs asleep at the corner of a
// lane, dogs that cannot let a scooter pass, cats on roofs of cars, on eaves and on the seats
// of parked scooters, the dog and the cat of a shop, pets out with their people on a lead, in a
// pram or between somebody's feet on a scooter, caged birds under the arcades, sparrows, and
// the night heron on the lawn. Nobody here is ever run over: they see a car coming, each in
// its own way, and whatever a car does it never touches one.
// Plain numbers only, so it runs under node. Shapes: petShapes.js, movement: petPose.js.
import {insideOutline,makeIndex} from '../city/layout.js';
import {arcadeDepth} from '../city/cover.js';
import {onPaving} from '../city/parks.js';
import {kindOf} from '../city/shops.js';
import {during} from '../city/clock.js';
import {BUILDS} from './petShapes.js';
import {LOW} from './petPose.js';

const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,turn=a=>Math.atan2(Math.sin(a),Math.cos(a)),facing=(dx,dz)=>Math.atan2(-dx,-dz),gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const dice=n=>{let a=Math.imul((n|0)+11,0x6d2b79f5)>>>0;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};};
// The same spot of town always gets the same animal.
const spotSeed=(x,z,k=0)=>Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663)^k*83492791;

// ---- Who there is. [build, coat]; street dogs are mostly 土狗 and their mixes.
const STREET_DOGS=[['tugou','yellow'],['tugou','black'],['tugou','tiger'],['tugou','patch'],['tugou','yellow'],['mutt','cocoa'],['mutt','black'],['tugou','white'],['mutt','patch'],['tugou','tan'],['mutt','ginger'],['pup','yellow'],['tugou','ginger']];
const HOME_DOGS=[['shiba','shiba'],['teddy','teddy'],['corgi','corgi'],['golden','golden'],['pom','pom'],['maltese','snow'],['frenchie','frenchie'],['dachs','dachs'],['chihua','fawn'],['teddy','teddy'],['mutt','tan'],['tugou','black'],['shiba','tan'],['golden','snow'],['tugou','tiger'],['mutt','cocoa']];
const LAP_DOGS=[['pom','pom'],['maltese','snow'],['chihua','fawn'],['teddy','teddy'],['frenchie','frenchie']],RIDERS=[['shiba','shiba'],['tugou','yellow'],['corgi','corgi'],['tugou','black'],['golden','golden'],['mutt','patch'],['shiba','tan'],['teddy','teddy'],['tugou','tiger']];
const CATS=[['cat','orange'],['cat','tabby'],['cat','tuxedo'],['cat','ink'],['cat','calico'],['fatcat','orange'],['cat','cow'],['cat','tortie'],['longcat','silver'],['cat','tabby'],['kitten','tabby'],['cat','pale'],['fatcat','cow'],['kitten','orange']];
const COLLARS=[0xc8322f,0x2f62b8,0xe8a92c,0x2f8a5a,0xb04a8a,0x24272c],VESTS=[0xc8433a,0x3f6fb0,0xe0a83a,0x5f8a6a,0xd87f9a];
// nerve: how close a car may come before it bothers; drive: how long it stays put; bold: who
// goes after whom; warm: how glad it is to see people.
export const TEMPERS=Object.freeze({
  lazy:{nerve:.9,drive:.1,bold:.05,warm:.5},brave:{nerve:.8,drive:.7,bold:1,warm:.4},timid:{nerve:.05,drive:.5,bold:0,warm:.1},friendly:{nerve:.5,drive:.6,bold:.15,warm:1},curious:{nerve:.45,drive:.9,bold:.3,warm:.6},grumpy:{nerve:.75,drive:.3,bold:.6,warm:0}
});
const NAMES=Object.keys(TEMPERS);
// Shops that like to keep one, and what; the rest now and then.
const KEEPS={pet:1,moto:.5,car:.45,hardware:.45,grocer:.35,store:.4,altar:.4,firm:.35,hair:.25,flower:.35,laundry:.3,books:.35,breakfast:.15,drink:.12,food:.15,coffee:.3,print:.25,electric:.25,cram:.05},NEVER=new Set(['clinic','dentist','bank','pharmacy','parking','hotel']);
// Who may have a dog with them: hands free, nowhere to hurry to.
const WALKS={passer:.3,ol:.2,college:.2,uncle:.34,elder:.2,chief:.2,skater:.15,stylist:.22,bro:.18,sis:.22,runner:.24,painter:0};

export function makePets({life,layout,world,small=false,perches=null}){
  const list=[],homes=makeIndex(48),range=small?46:80,all_=small?20:48,chance=dice(4711),one=l=>l[Math.floor(chance()*l.length)],between=(a,b)=>a+chance()*(b-a);
  let amount=1,most=all_,seenAt=null,time=0,serial=0,scan=0,sky={rain:false,dark:false};const active=new Map(),rested=new Map(),owned=new WeakMap(),aboard=new WeakMap();

  // ---- Where they live.
  const home=(x,z,kind,more={})=>{const h={x,z,kind,seed:spotSeed(x,z,kind.length),y:0,...more};homes.add(h,x,z,x,z);return h;};
  function settle(b){
    if(b.look===undefined||b.look==='tower'&&!b.sides)return;const r=dice(spotSeed(b.x,b.z)),s=Math.sin(b.yaw),c=Math.cos(b.yaw),face=b.d/2,at=(u,v)=>({x:b.x+c*u+s*v,z:b.z-s*u+c*v}),deep=b.look==='tower'?0:arcadeDepth(b),open=b.sign>=0&&!b.shutter,roll=r();
    const put=(u,v,kind,more)=>{const p=at(u,v);return home(p.x,p.z,kind,{yaw:b.yaw,out:{x:s,z:c},roof:deep>0&&v<face,...more});},side=(r()<.5?-1:1)*b.w*(.16+r()*.14),v=deep?face-deep*(.3+r()*.25):face+.66;
    if(b.look==='market'){if(roll<.1)put(side,face+.3,r()<.7?'cat':'dog',{shop:true});return;}
    if(open){
      const kind=kindOf(b.sign),odds=NEVER.has(kind)?0:(KEEPS[kind]??.2)*(b.look==='main'?.75:1);
      if(roll<odds)put(side,v,kind==='moto'||kind==='car'||kind==='firm'||r()<.45?'dog':'cat',{shop:true,owned:true});if(kind==='pet')put(-side,v,'dog',{shop:true,owned:true,puppy:true});
      if(roll>.9&&deep)put(-side,face-.55,'cage',{y:CAGE,count:1});return;
    }
    if(deep&&roll<.07){const n=1+Math.floor(r()*3);for(let i=0;i<n;i++)put(side*.4+(i-(n-1)/2)*.62,face-.62,'cage',{y:CAGE-(i%2)*.06});return;}
    if(roll<.24)put(side,v,r()<.28?'dog':'cat',{owned:r()<.5});
    // On the sheet over the door, or on the awning of an arcade.
    else if(roll<.34&&!deep&&b.look!=='tower')put(side,face+.42,'cat',{y:2.79,high:true});
    else if(roll<.42&&b.look==='arcade'&&b.awning>=0)put(side,face+.36,'cat',{y:2.71,high:true});
  }
  for(const b of layout.buildings)settle(b);layout.onBlock(block=>{for(const b of block.buildings)settle(b);});
  // The corner of a lane belongs to somebody too.
  const paths=life.paths,ends=new Map();
  for(const p of paths)for(const e of [0,1]){const c=p.ends[e].c;if(!ends.has(c))ends.set(c,[]);ends.get(c).push([p,e]);}
  const along=(path,s,off,o={})=>{const {points,at}=path.line;let i=1;while(i<points.length-1&&at[i]<s)i++;const a=points[i-1],b=points[i],d=at[i]-at[i-1]||1,t=clamp((s-at[i-1])/d);o.fx=(b.x-a.x)/d;o.fz=(b.z-a.z)/d;o.x=mix(a.x,b.x,t)-o.fz*path.side*off;o.z=mix(a.z,b.z,t)+o.fx*path.side*off;return o;};
  const toRoad=(p,s,d)=>{const a=along(p,s,d),b=along(p,s,-d);for(const g of [-1.6,-1,-.5,-.1]){const A=layout.roadNear(a,g),B=layout.roadNear(b,g);if(A!==B)return A?d:-d;}return d;};
  for(const [c,l] of ends)if(c.junction){const r=dice(spotSeed(c.p.x,c.p.z,3));if(r()>.35)continue;const lanes=l.filter(([p])=>p.look==='lane'&&p.length>9);if(!lanes.length)continue;const [p,e]=lanes[Math.floor(r()*lanes.length)],out=r()<.45,s0=out?3+r()*5:1.6+r()*3,s=Math.min(s0,p.length*.8),q=along(p,e?p.length-s:s,out?toRoad(p,e?p.length-s:s,1.1+r()*.5):.18);
    // Nearly half of them lie in the lane itself, as they do.
    home(q.x,q.z,out||r()<.8?'dog':'cat',{yaw:facing(q.fx,q.fz)+(out?Math.PI/2+(r()-.5):0)+(r()<.5?Math.PI:0),out:null,corner:true});}
  // Lawns: a heron, sparrows, somebody's favourite cat.
  for(const g of layout.grounds)if(g.kind==='park'&&g.area>500){
    const r=dice(g.id*97+5),[x0,z0,x1,z1]=g.box,spot=()=>{for(let n=0;n<24;n++){const p={x:mix(x0,x1,r()),z:mix(z0,z1,r())};if(insideOutline(p,g.line)&&!layout.inPool(p)&&!onPaving(g.plan,p,.5)&&!layout.groundOf(p,['pitch','track','water'])&&!layout.roadNear(p,2.5)&&!layout.stands(p,.6))return p;}return null;};
    for(const [k,n] of [['heron',g.area>1600?1+(g.area>9000?1:0):0],['sparrows',1+Math.min(3,Math.floor(g.area/3000))],['cat',g.area>2500?1:0],['dog',g.area>6000?1:0]])for(let i=0;i<n;i++){const p=spot();if(p)home(p.x,p.z,k,{yaw:r()*TAU,lawn:true});}
  }

  // ---- Getting about.
  // A market stall stands there now.
  const inStall=p=>world.near(p.x,p.z,.3).some(b=>b.booth&&Math.abs((p.x-b.x)*Math.cos(b.yaw)-(p.z-b.z)*Math.sin(b.yaw))<b.w/2+.25&&Math.abs((p.x-b.x)*Math.sin(b.yaw)+(p.z-b.z)*Math.cos(b.yaw))<b.d/2+.25);
  const blocked=(x,z,r=.16)=>{
    if(world.poles?.(x,z,.3)?.some(o=>Math.hypot(o.x-x,o.z-z)<r+.14))return true;
    return world.near(x,z,.5).some(b=>{const c=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0),dx=x-b.x,dz=z-b.z;return Math.abs(dx*c-dz*n)<(b.hw??b.w/2)+r&&Math.abs(dx*n+dz*c)<(b.hl??b.d/2)+r;});
  };
  const tone=(a,name,len=0)=>{if(a.pose!==name){a.pose=name;a.poseT=0;}a.until=len?time+len:Infinity;};
  const stop=(a,dt)=>{a.v=Math.max(0,a.v-9*dt);};
  // One step towards a point: turns first, then goes, round whatever stands in the way.
  // free: its own doorstep, where the map knows nothing but wall.
  function go(a,x,z,fast,dt,{free=false,keen=4.5}={}){
    const dx=x-a.x,dz=z-a.z,d=Math.hypot(dx,dz);if(d<.06){stop(a,dt);return true;}
    let want=facing(dx,dz);
    if(!free){const look=Math.min(d,.35+a.v*.16),hit=w=>blocked(a.x-Math.sin(w)*look,a.z-Math.cos(w)*look);if(hit(want)){let best=null;for(const e of [.5,-.5,1,-1,1.6,-1.6,2.3,-2.3])if(!hit(want+e*(a.lefty?-1:1))){best=want+e*(a.lefty?-1:1);break;}if(best===null){stop(a,dt);a.stuck=(a.stuck??0)+dt;return false;}want=best;a.stuck=(a.stuck??0)+dt*.5;}else a.stuck=0;}
    const off=turn(want-a.yaw),rate=(keen+a.v*.7)*dt;a.yaw=turn(a.yaw+clamp(off,-rate,rate));
    const aim=Math.min(fast,Math.sqrt(2*6*d)+.1)*clamp(1.35-Math.abs(off)*.95,.12,1);a.v+=clamp(aim-a.v,-14*dt,(fast>4?13:5)*dt);
    a.x-=Math.sin(a.yaw)*a.v*dt;a.z-=Math.cos(a.yaw)*a.v*dt;return d<.14;
  }

  // ---- Cars. What is coming, and is it coming here?
  const movers=[];
  function survey(player){
    movers.length=0;const v=Math.hypot(player.vx,player.vz),f=v>2?{x:player.vx/v,z:player.vz/v}:{x:player.fx,z:player.fz};
    movers.push({me:true,x:player.x,z:player.z,v,f,hw:(player.width??1.86)/2,hl:(player.length??4.5)/2,box:{x:player.fx,z:player.fz},two:(player.width??1.86)<1.1});
    for(const c of life.cars)if(c.on&&gap(c,player)<range+30)movers.push({car:c,x:c.x,z:c.z,v:c.v,f:{x:c.fx,z:c.fz},hw:c.width/2,hl:c.length/2,box:{x:c.fx,z:c.fz},two:c.kind==='scooter'});
  }
  // The worst of them for this one: seconds until it is here, and how far aside it would pass.
  function threat(a){
    let best=null;const see=1.15+(1-a.temper.nerve)*1.1;
    for(const m of movers){
      if(m===a.prey||m.car&&m.car===a.prey?.car)continue;const dx=a.x-m.x,dz=a.z-m.z;if(Math.abs(dx)+Math.abs(dz)>60)continue;
      const u=dx*m.f.x+dz*m.f.z,w=-dx*m.f.z+dz*m.f.x,clear=Math.abs(w)-m.hw;
      if(m.v<.8){if(Math.abs(u)<m.hl+.45&&clear<.45&&!best)best={m,t:.5,w,clear,slow:true};continue;}
      if(u<-m.hl-.6||u>m.hl+m.v*see+.8||clear>.62+Math.min(.5,m.v*.02)*(1-a.temper.nerve))continue;
      const t=Math.max(0,(u-m.hl)/m.v);if(!best||t<best.t)best={m,t,w,clear};
    }
    return best;
  }
  // Out of the way, whichever side is nearer and open. Straight across, no turning about first.
  function leap(a,q,dt){
    const {m}=q;if(a.dodge?.m!==m){const side=q.w===0?(a.lefty?-1:1):Math.sign(q.w),nx=-m.f.z,nz=m.f.x,room=s=>{const need=s*q.w>0?m.hw+.8-Math.abs(q.w):m.hw+.8+Math.abs(q.w);for(let d=.3;d<=need+.01;d+=.3)if(blocked(a.x+nx*s*d,a.z+nz*s*d,.1))return d-.3;return 99;};const A=room(side),B=room(-side);a.dodge={m,side:A>=99||A>=B||q.t<.55?side:-side,x:nx,z:nz};if(a.state!=='led'&&a.state!=='chase')a.was??=a.state;}
    const s=a.dodge.side,w=(a.x-m.x)*a.dodge.x+(a.z-m.z)*a.dodge.z,need=m.hw+.85-w*s;
    if(need>0){const v=clamp(need/Math.max(.09,q.t-.12),q.slow?1.4:3.2,13);a.v=mix(a.v,v,1-Math.exp(-16*dt));const k=Math.min(need,a.v*dt),x=a.x+a.dodge.x*s*k,z=a.z+a.dodge.z*s*k;if(a.free||!blocked(x,z,.08)||q.t<.3){a.x=x;a.z=z;}
      a.yaw=turn(a.yaw+clamp(turn(facing(a.dodge.x*s+m.f.x*.35,a.dodge.z*s+m.f.z*.35)-a.yaw),-15*dt,15*dt));if(a.cat||v>6)a.hop=Math.max(a.hop,.02);tone(a,'');a.tuck=a.temper.nerve<.3;a.shy=Math.max(a.shy,1.2);}
    else stop(a,dt);
    a.scare=m;return need>0;
  }
  // The last word: nothing with wheels ever overlaps an animal.
  function apart(a,r=.2){
    if(a.y>.5||a.high||a.state==='jump')return;let held=0;const x0=a.x,z0=a.z;
    for(const m of movers){const dx=a.x-m.x,dz=a.z-m.z;if(Math.abs(dx)+Math.abs(dz)>9)continue;const u=dx*m.box.x+dz*m.box.z,w=-dx*m.box.z+dz*m.box.x,U=m.hl+r-Math.abs(u),W=m.hw+r-Math.abs(w);if(U<=0||W<=0)continue;
      if(W<U||m.v>1.5){const s=w<0?-1:1;a.x+=-m.box.z*s*W;a.z+=m.box.x*s*W;}else{const s=u<0?-1:1;a.x+=m.box.x*s*U;a.z+=m.box.z*s*U;}a.shoved=(a.shoved??0)+1;held++;}
    // Caught between two of them: over the bonnet and away.
    if(held>1&&a.state!=='led'&&(a.kind==='dog'||a.kind==='cat')){const clear=(x,z)=>!blocked(x,z,.2)&&!movers.some(m=>{const dx=x-m.x-m.f.x*m.v*.5,dz=z-m.z-m.f.z*m.v*.5;return Math.abs(dx*m.box.x+dz*m.box.z)<m.hl+1+m.v*.25&&Math.abs(-dx*m.box.z+dz*m.box.x)<m.hw+.5;});
      for(let n=0;n<32;n++){const g=(a.id+n*5)*TAU/16,d=n<16?2.8:4.4,tx=x0+Math.sin(g)*d,tz=z0+Math.cos(g)*d;if(!clear(tx,tz))continue;a.x=x0;a.z=z0;Object.assign(a,{state:'jump',dodge:null,hide:null,leader:null,prey:null,fall:{t:0,x:x0,y:a.y,z:z0,tx,tz,up:1.75,len:.62}});tone(a,'');break;}}
  }

  // ---- New ones.
  function animal(kind,pick,more={}){
    const r=dice(more.seed??Math.imul(serial+7,7919)),[build,coat]=pick,dog=!BUILDS[build]?.cat,names=more.temper?[more.temper]:dog?NAMES:['lazy','timid','curious','grumpy','friendly','lazy'],temper=TEMPERS[names[Math.floor(r()*names.length)]];
    const look={build,coat,k:Math.floor(r()*8),...(more.owned?{collar:COLLARS[Math.floor(r()*COLLARS.length)]}:{}),...(more.leash?{leash:COLLARS[Math.floor(r()*COLLARS.length)]}:{}),...(more.owned&&BUILDS[build].size<.32&&dog&&r()<.3?{vest:VESTS[Math.floor(r()*VESTS.length)]}:{}),...(!dog&&!more.owned&&r()<.5?{clip:1}:{})};
    return {id:serial++,kind,cat:!dog,look,temper,x:0,y:0,z:0,yaw:0,v:0,hop:0,clock:r()*40,pose:'',poseT:0,until:0,happy:0,gaze:0,shy:0,wait:0,lefty:r()<.5,state:'',size:BUILDS[build].size,...more};
  }
  const add=a=>{list.push(a);return a;},drop=a=>{const i=list.indexOf(a);if(i>=0)list.splice(i,1);if(a.home)active.delete(a.home);};
  function wake(h){
    const r=dice(h.seed);let a;
    if(h.kind==='cage')a={id:serial++,kind:'cage',look:{build:'cage',k:Math.floor(r()*12),show:.5},x:h.x,y:h.y,z:h.z,yaw:h.yaw+r()-.5,clock:r()*40,high:true,side:r()<.5?-1:1,hopAt:0,turn:r()*6,next:1};
    else if(h.kind==='heron')a={id:serial++,kind:'heron',look:{build:'heron',show:.45},x:h.x,y:0,z:h.z,yaw:h.yaw,clock:r()*40,still:true,next:6+r()*9,temper:TEMPERS.timid,v:0,hop:0,alert:0};
    else if(h.kind==='sparrows')a=flock(h.x,h.z,r);
    else{
      const dog=h.kind==='dog',pool=dog?(h.owned?HOME_DOGS:STREET_DOGS):CATS;a=animal(h.kind,h.puppy?['pup','ginger']:pool[Math.floor(r()*pool.length)],{seed:h.seed,owned:h.owned&&(dog||r()<.5)});
      Object.assign(a,{state:'home',x:h.x,z:h.z,y:h.y,yaw:h.corner?h.yaw:h.yaw+Math.PI+(r()-.5)*2.4+(h.high?Math.PI/2*(r()<.5?-1:1):0),high:h.high,free:!h.corner&&!h.lawn,show:1});rest(a,true);
    }
    a.home=h;active.set(h,a);return add(a);
  }
  const flock=(x,z,r=chance)=>({id:serial++,kind:'sparrows',look:{build:'sparrows',show:.34},x,y:0,z,yaw:0,clock:r()*40,fly:0,birds:Array.from({length:5},()=>({x:x+(r()-.5)*1.6,y:0,z:z+(r()-.5)*1.6,yaw:r()*6.3,peck:0,next:r()*2,look:0,hop:0,ox:(r()-.5)*1.8,oz:(r()-.5)*1.8}))});

  // ---- What one does with an idle moment, by kind and temper.
  const DOZE={dog:['flat','flat','lie','doze','doze'],cat:['ball','lie','lie','doze']},FUSS={dog:['scratch','sit','look','bow','shake','sit'],cat:['wash','wash','sit','bow','scratch','look']};
  const LAST={flat:[18,60],lie:[10,30],doze:[14,40],ball:[20,70],scratch:[2,3.6],sit:[6,16],look:[2,5],bow:[1.5,1.9],shake:[1.3,1.3],wash:[7,15],wee:[3,3],sniff:[1.6,4.2],eat:[5,9],howl:[3,4],bark:[1.3,2.6],up:[1.5,3],cower:[2,5]};
  const does=(a,name)=>tone(a,name,between(...(LAST[name]??[2,4])));
  function rest(a,first=false){
    const t=a.temper,k=a.cat?'cat':'dog',low=LOW.has(a.pose);
    if(first||chance()<(low?.35:.5)+(1-t.drive)*.35)does(a,one(DOZE[k]));else does(a,one(FUSS[k]));
    if(first){a.poseT=5;a.until=time+chance()*a.until;if(a.until===Infinity)a.until=time+between(5,30);}
  }
  const near=(a,r)=>{let best=null,d=r;for(const w of life.walkers)if(w.on&&!w.fall){const e=gap(w,a);if(e<d){d=e;best=w;}}return best;};
  const gazeAt=(a,p,dt)=>{a.gaze+=(clamp(turn(facing(p.x-a.x,p.z-a.z)-a.yaw),-1.9,1.9)-a.gaze)*Math.min(1,dt*6);};

  // Dogs that cannot let wheels go by.
  function prey(a){
    if(a.cat||a.temper.bold<.5||a.rested>time||sky.rain)return null;
    for(const m of movers){if(!m.two||m.v<3.2||m.v>17)continue;const dx=m.x-a.x,dz=m.z-a.z,d=Math.hypot(dx,dz);if(d<12&&d>2&&-(dx*m.f.x+dz*m.f.z)>-3)return m;}
    return null;
  }
  const current=m=>m.me?movers[0]:movers.find(o=>o.car===m.car);
  function chase(a,dt){
    const m=a.prey=current(a.prey)??null,far=Math.hypot(a.x-a.from.x,a.z-a.from.z);
    if(!m||time>a.give||far>46||gap(m,a)>17){a.prey=null;a.state=a.back;a.rested=time+between(18,45);a.happy=.5;does(a,m?'bark':'look');a.shy=0;return;}
    if(m.v<1.1&&gap(m,a)<5){stop(a,dt);a.yaw=turn(a.yaw+clamp(turn(facing(m.x-a.x,m.z-a.z)-a.yaw),-5*dt,5*dt));if(a.pose!=='bark')does(a,'bark');a.happy=.35;if(time>a.until)a.give=Math.min(a.give,time+1.5);return;}
    const s=a.lefty?-1:1,bx=m.x-m.f.x*(m.hl+1.1)-m.f.z*s*(m.hw+.75),bz=m.z-m.f.z*(m.hl+1.1)+m.f.x*s*(m.hw+.75);a.until=Infinity;tone(a,(time*1.3+a.id)%2.2<1?'bark':'');a.until=Infinity;a.happy=.2;go(a,bx,bz,Math.min(11.5,m.v+3.2)*(a.size<.3?.8:1),dt,{keen:8});
  }

  // Going somewhere along the footpaths, in no hurry.
  function roam(a,dt){
    const p=a.path;if(a.hideT>time&&a.hide){if(go(a,a.hide.x,a.hide.z,a.cat?7:5,dt,{keen:9})||a.stuck>.5){a.hide=null;does(a,a.cat?'up':'look');}return;}
    if(time<a.until&&a.pose){stop(a,dt);return;}
    if(a.pose&&a.pose!=='sniff'&&a.pose!=='stalk'){a.pose='';a.poseT=0;}
    if(a.leader){// The rest of a pack: behind, at their own pace.
      const l=a.leader;if(!list.includes(l)||l.state!=='roam'&&l.state!=='chase'){a.leader=null;}
      else{const d=gap(l,a),s=a.lefty?-1:1,c=Math.cos(l.yaw),n=Math.sin(l.yaw);if(d>1.5||l.v>.4)go(a,l.x+n*(1+a.size)+c*s*.6,l.z+c*(1+a.size)-n*s*.6,clamp(l.v+(d-1.4)*1.2,.5,7),dt);else{stop(a,dt);if(chance()<dt*.5)does(a,one(['sniff','scratch','sit','look']));}if(d<18)return;a.leader=null;}
    }
    a.s+=a.dir*a.pace*dt*(a.stuck>0?.2:1);
    if(a.stuck>1.2){a.stuck=0;a.off=a.off>.1?-.25:.35;if(chance()<.4)a.dir*=-1;}
    if(a.s<=0||a.s>=p.length){// At the corner: over the street, round it, or back.
      const e=a.s<=0?0:1,all=(ends.get(p.ends[e].c)??[]).filter(([q])=>q!==p),next=all.length&&chance()<.85?one(all):null;a.s=clamp(a.s,0,p.length);
      if(next){const [q,f]=next;a.path=q;a.s=f?q.length:0;a.dir=f?-1:1;a.off=between(-.15,.35)*(q.room<.5?0:1);}else a.dir*=-1;
      if(chance()<.35){does(a,one(a.cat?['sit','look','wash']:['sniff','look','sit','scratch']));return;}
    }
    const q=along(a.path,a.s,a.off,a.to??={}),d=gap(a,q);go(a,q.x,q.z,d>2.5?a.pace*2:a.pace*(d>.9?1.35:1),dt);
    if(d>6)a.s-=a.dir*a.pace*dt;
    if((a.think-=dt)<0){
      a.think=between(2,6);if(d>1.5)return;if(a.astray){a.astray=false;a.off=between(-.15,.35)*(p.room<.5?0:1);return;}
      // Across the lines for a bit, because that is where it is going.
      if(chance()<(a.cat?.05:.16)){a.off=toRoad(p,a.s,between(1.4,3.4));a.astray=true;a.think=between(3,7);return;}const t=a.temper,pole=!a.cat&&world.poles?.(a.x,a.z,2)?.find(o=>gap(o,a)<1.6);
      if(pole&&chance()<.5){a.v=0;a.yaw=turn(facing(pole.x-a.x,pole.z-a.z)+Math.PI/2);does(a,'wee');}
      else if(chance()<.45)does(a,one(a.cat?['sit','wash','look','up','scratch']:['sniff','sniff','sniff','scratch','look','sit']));
      else if(chance()<(1-t.drive)*.2&&a.path.look==='lane')does(a,one(DOZE[a.cat?'cat':'dog']));
    }
  }
  function place(a,player,opening){
    for(let n=0;n<50;n++){
      const p=one(nearby.length?nearby:paths);if(p.look==='main'&&chance()<(a.cat?.85:.12)||p.length<7)continue;const s=chance()*p.length,q=along(p,s,0),d=gap(q,player),ahead=d&&((q.x-player.x)*player.fx+(q.z-player.z)*player.fz)/d;
      if(!opening&&ahead<.2&&n<30||d>range*.96||!opening&&d<(ahead>.35?range*.72:range*.35)||opening&&d<5||blocked(q.x,q.z))continue;
      Object.assign(a,{path:p,s,dir:chance()<.5?1:-1,off:0,x:q.x,z:q.z,yaw:facing(q.fx,q.fz),v:0,state:'roam',think:between(1,5),pace:a.cat?between(.75,1.15):between(1.25,2.3)*(a.size<.35?.8:1),pose:'',until:0,shy:0,hide:null});return true;
    }
    return false;
  }
  let nearby=[],gathered=null;
  const gather=p=>{if(gathered&&gap(gathered,p)<20)return;gathered={x:p.x,z:p.z};nearby=paths.filter(w=>w.line.points.some((q,i)=>{if(!i)return false;const a=w.line.points[i-1],dx=q.x-a.x,dz=q.z-a.z,t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1));return Math.hypot(a.x+dx*t-p.x,a.z+dz*t-p.z)<range;}));};

  // ---- Out with somebody. The hand that holds the lead, as poses.js bends it.
  const hand=w=>{const k=w.tall??1,c=Math.cos(w.yaw),s=Math.sin(w.yaw),x=-.235*k,z=-.243*k;return [w.x+x*c+z*s,(w.y??0)+.908*k,w.z-x*s+z*c];};
  function takeOut(w){
    const m=w.mind;if(!m||w.still||w.nimble||owned.get(w)===m)return;owned.set(w,m);const r=dice(Math.imul(w.id+3,31)^Math.round((m.off??0)*1e5)),gear=(w.wears.gear??[]),had=gear.some(([n])=>n==='dog');
    if(m.kind==='parent'&&gear.some(([n])=>n==='stroller')&&r()<.34){
      w.wears={...w.wears,gear:gear.filter(([n])=>n!=='stroller')};const a=add({id:serial++,kind:'pram',look:{build:'pram',k:Math.floor(r()*4),show:.9},x:w.x,y:0,z:w.z,yaw:w.yaw,clock:0,owner:w,mind:m,high:false}),d=add(animal('dog',LAP_DOGS[Math.floor(r()*LAP_DOGS.length)],{owned:true,temper:'friendly',state:'pram'}));d.in=a;a.rider=d;return;
    }
    // Walked mostly in the morning and after supper.
    const odds=had?1:m.carry||w.seat||w.play&&w.play.what?0:(WALKS[m.kind]??0)*(during(360,540)||during(1020,1320)?1:.3);if(r()>=odds||list.length>most+8)return;
    if(had){w.wears={...w.wears,gear:gear.filter(([n])=>n!=='dog')};if(m.bare)m.bare=w.wears.gear;}m.carry='leash';
    const a=add(animal('dog',HOME_DOGS[Math.floor(r()*HOME_DOGS.length)],{owned:true,leash:true,state:'led',owner:w,mind:m}));a.side=r()<.75?-1:1;a.ahead=between(-.2,1.1);Object.assign(a,{x:w.x-Math.sin(w.yaw)*.8,z:w.z-Math.cos(w.yaw)*.8,yaw:w.yaw,until:0,think:between(3,8)});
    // A few have two.
    if(r()<.12){const b=add(animal('dog',LAP_DOGS[Math.floor(r()*LAP_DOGS.length)],{owned:true,leash:true,state:'led',owner:w,mind:m}));Object.assign(b,{side:-a.side*.6,ahead:a.ahead-.4,x:a.x+.4,z:a.z,yaw:w.yaw,until:0,think:5});}
  }
  function led(a,dt){
    const w=a.owner,d=gap(w,a);
    if(!w.on||w.mind!==a.mind||d>9){// Its person is gone: it waits where it is, and will not be there next time.
      a.hand=null;a.owner=null;a.state='lost';does(a,'sit');return;}
    if(w.fall){a.hand=null;if(d>1.1)go(a,w.x,w.z,3,dt);else{stop(a,dt);gazeAt(a,w,dt);if(time>a.until)does(a,one(['sniff','bark','sit','cower']));}a.tuck=true;return;}
    a.tuck=false;a.hand=hand(w);const c=Math.cos(w.yaw),s=Math.sin(w.yaw),sp=Math.hypot(w.x-(a.wx??w.x),w.z-(a.wz??w.z))/Math.max(dt,1e-3);a.wx=w.x;a.wz=w.z;a.pull=(a.pull??0)+(Math.min(4,sp)-(a.pull??0))*Math.min(1,dt*4);
    const moving=a.pull>.25,tx=a.ahead+Math.sin(time*.31+a.id)*.35,at=(f,o)=>({x:w.x-s*f+c*o,z:w.z-c*f-s*o});let q=at(tx,a.side*.55);if(blocked(q.x,q.z))q=at(tx,-a.side*.4);if(blocked(q.x,q.z))q=at(.75,0);if(blocked(q.x,q.z))q=at(-.7,0);
    if(time<a.until&&a.pose&&(d<1.45||!moving)){stop(a,dt);if(a.pose==='sit'||a.pose==='lie')gazeAt(a,w,dt);}
    else if(!moving&&gap(a,q)<.9){stop(a,dt);does(a,one(['sit','sit','sniff','look','scratch','lie']));}
    else{if(a.pose){a.pose='';a.poseT=0;}go(a,q.x,q.z,clamp(a.pull+gap(a,q)*1.7,.6,6.5),dt,{keen:6});if((a.think-=dt)<0){a.think=between(5,14);const pole=world.poles?.(a.x,a.z,2)?.find(o=>gap(o,a)<1.5);if(pole&&chance()<.6){a.v=0;a.yaw=turn(facing(pole.x-a.x,pole.z-a.z)+Math.PI/2);does(a,'wee');}else if(chance()<.6)does(a,'sniff');}}
    // The lead is as long as it is.
    const e=gap(a,w),L=1.75;if(e>L){const k=Math.min(e-L,8*dt)/e;a.x+=(w.x-a.x)*k;a.z+=(w.z-a.z)*k;}
    const other=list.find(o=>o!==a&&(o.kind==='dog'||o.kind==='cat')&&o.owner!==w&&o.y<1&&gap(o,a)<4.5);if(other){gazeAt(a,other,dt);a.happy=Math.max(a.happy,a.temper.warm*.9);if(a.temper.bold>.5&&time>(a.quiet??0)&&!a.pose){a.quiet=time+between(9,20);does(a,'bark');}}else if(!a.pose)a.gaze*=1-Math.min(1,dt*3);
  }
  // Dogs between somebody's feet on a scooter.
  const FLOOR=new Set(['scooter','retro','escooter']);
  function ride(c){
    if(aboard.get(c)===c.model+c.paint)return;aboard.set(c,c.model+c.paint);if(!FLOOR.has(c.model)||chance()>.12||list.length>most+10||list.filter(a=>a.state==='ride').length>=(small?1:4))return;
    const a=add(animal('dog',one(RIDERS),{owned:true,temper:'friendly',state:'ride'}));a.car=c;a.key=c.model+c.paint;a.y=.35;tone(a,a.size>.4?'ride':'ride');carry(a);
  }
  // It stands across the floorboard with its head out at one side, where the wind is.
  function carry(a){const c=a.car,yaw=facing(c.fx,c.fz),l=c.lean??0,s=a.lefty?-1:1,k=.27+a.size*.06,o=s*(.05+a.size*.2);a.yaw=yaw-s*.72;a.lean=l;a.x=c.x+c.fx*k+Math.cos(yaw)*(o-Math.sin(l)*.35);a.z=c.z+c.fz*k-Math.sin(yaw)*(o-Math.sin(l)*.35);a.y=.36;a.v=0;a.high=true;a.pant=true;a.nose=0;}

  // ---- One animal, one step.
  function animalStep(a,dt,player){
    a.clock+=dt;a.poseT+=dt;a.hop=Math.max(0,a.hop-dt*.5);a.happy=Math.max(0,a.happy-dt*.35);a.shy=Math.max(0,a.shy-dt);a.pant=a.v>3||a.hot>time;if(a.v>4.5)a.hot=time+9;
    if(a.state==='ride'){const c=a.car;if(!c.on||c.model+c.paint!==a.key){drop(a);return;}if(c.knock){// Off it jumps before the scooter is down.
      Object.assign(a,{state:'jump',high:false,lean:0,car:null,pant:false,fall:{t:0,x:a.x,y:a.y,z:a.z,tx:c.x-c.fz*1.3,tz:c.z+c.fx*1.3}});tone(a,'');return;}carry(a);return;}
    if(a.state==='pram'){const p=a.in,w=p.owner;a.x=p.x-Math.sin(p.yaw)*.04;a.z=p.z-Math.cos(p.yaw)*.04;a.y=.51;a.yaw=p.yaw;a.high=true;if(a.pose!=='ride')tone(a,'ride');const q=near(a,4);if(q&&q!==w)gazeAt(a,q,dt);else a.gaze*=1-Math.min(1,dt*2);a.happy=.25;if(!list.includes(p))drop(a);return;}
    if(a.high){// On a roof, a seat or an eave cars are none of its business, but it looks.
      if(a.perch&&a.perch.t!==null&&a.perch.t!==undefined||a.roof&&gap(a,player)<2.6&&movers[0].v>1.2){// What it sat on is hit: down and away.
        const s=chance()<.5?-1:1,d=a.roof?1.5:.9,c=Math.cos(a.yaw),n=Math.sin(a.yaw);a.fall={t:0,x:a.x,y:a.y,z:a.z,tx:a.x+c*s*d,tz:a.z-n*s*d};a.high=false;a.state='jump';tone(a,'');return;}
      if(time>a.until)does(a,one(a.y>2?['ball','lie','lie','doze','sit','wash','look']:['ball','lie','wash','sit','doze','look']));
      if(gap(a,player)<11&&movers[0].v>2&&!['ball','wash','scratch'].includes(a.pose))gazeAt(a,player,dt);else a.gaze*=1-Math.min(1,dt*2);return;
    }
    if(a.state==='jump'){const f=a.fall,u=clamp((f.t+=dt)/(f.len??.42));a.x=mix(f.x,f.tx,u);a.z=mix(f.z,f.tz,u);a.y=f.y*(1-u*u)+(f.up??.25)*Math.sin(u*Math.PI);a.v=3;a.yaw=turn(a.yaw+clamp(turn(facing(f.tx-f.x,f.tz-f.z)-a.yaw),-12*dt,12*dt));if(u>=1){a.y=0;a.state='lost';a.home&&active.delete(a.home);a.home=null;bolt(a);}return;}

    const q=a.state==='chase'&&a.temper.nerve>.9?null:threat(a);
    // In its own doorway no car can reach it: it looks up, no more.
    if(q&&!(a.free&&!blockedFree(a)))return void(leap(a,q,dt),a.stood=0);
    if(a.dodge){const m=a.dodge.m;a.dodge=null;a.tuck=false;a.scare=null;
      if(a.state==='led'){if(a.temper.bold>.3)does(a,'bark');}
      else if(a.cat)bolt(a);
      else if(a.temper.bold>.4){a.until=0;does(a,'bark');a.yaw=turn(a.yaw);a.face=m;}else if(a.temper.nerve<.3)bolt(a);else does(a,'look');
      if(a.state==='home'&&gap(a,a.home)>.4)a.away=time+between(3,6);}
    if(a.face){const m=current(a.face);if(m&&time<a.until){a.yaw=turn(a.yaw+clamp(turn(facing(m.x-a.x,m.z-a.z)-a.yaw),-6*dt,6*dt));stop(a,dt);return;}a.face=null;}

    if(a.state==='chase')return chase(a,dt);
    if(a.state==='led')return led(a,dt);
    if((a.state==='home'||a.state==='roam')&&(a.hunt=(a.hunt??chance())-dt)<0){a.hunt=.3;const m=prey(a);if(m&&chance()<.5){if(LOW.has(a.pose))a.until=0;Object.assign(a,{back:a.state,state:'chase',prey:m,from:{x:a.x,z:a.z},give:time+between(3.5,7.5),pose:'',leader:null});return;}if(m)a.rested=time+6;
      // Dog sees cat, cat sees dog.
      if(!a.cat&&a.temper.bold>.25&&a.state==='roam'&&!(a.pose&&LOW.has(a.pose))){const c=list.find(o=>o.cat&&!o.high&&o.y<.3&&o.state!=='jump'&&gap(o,a)<4.5);if(c&&c.shy<=0){c.shy=4;does(c,'arch');c.until=time+1.1;c.yaw=facing(a.x-c.x,a.z-c.z);c.then='bolt';does(a,'bark');a.yaw=facing(c.x-a.x,c.z-a.z);}}
      if(!a.cat&&!a.pose&&time>(a.met??0)){const o=list.find(o=>o!==a&&o.kind==='dog'&&!o.high&&o.leader!==a&&a.leader!==o&&gap(o,a)<1.9);if(o){a.met=time+40;if(o.state!=='led')a.yaw=facing(o.x-a.x,o.z-a.z);does(a,'sniff');a.happy=.8;if(!o.pose&&o.state==='roam'){o.met=time+40;does(o,'sniff');o.yaw=facing(a.x-o.x,a.z-o.z);o.happy=.8;}}}}
    if(a.then==='bolt'&&time>a.until){a.then=null;bolt(a);}

    if(a.state==='home'){
      const h=a.home,d=gap(a,h),idle=a.pose&&time<a.until;
      if(a.hide){if(go(a,a.hide.x,a.hide.z,a.cat?6.5:4.5,dt,{keen:9})||a.stuck>.4||time>a.hideT){a.hide=null;does(a,a.cat?'up':'look');a.away=time+between(4,9);}return;}
      // Come rain, whoever lies in the open gets up and looks for a roof.
      if(sky.rain&&!h.roof&&!h.lawn&&!a.sheltered){a.sheltered=true;const r=homes.near(a.x,a.z,26).filter(o=>o.roof&&(o.kind==='dog'||o.kind==='cat')&&!active.has(o)).sort((p,q)=>gap(p,a)-gap(q,a))[0];does(a,'shake');if(r)a.goal=r;}
      if(!sky.rain)a.sheltered=false;
      if(idle&&!(a.away<time&&d>.5)){stop(a,dt);}
      else if(a.goal){if(a.pose){a.pose='';a.poseT=0;}if(go(a,a.goal.x,a.goal.z,2.6,dt,{free:gap(a,a.goal)<1.8})||a.stuck>2){active.delete(h);a.home=a.goal;active.set(a.goal,a);a.free=!a.goal.lawn&&!a.goal.corner;a.goal=null;rest(a);}return;}
      else if(d>.35&&!(a.away>time)){if(a.pose){a.pose='';a.poseT=0;}if(go(a,h.x,h.z,d>3?1.9:.9,dt,{free:a.free&&d<2.2})||a.stuck>3){a.stuck=0;rest(a);}return;}
      else{stop(a,dt);// A look round the doorstep, or down again.
        if(!h.corner&&!h.lawn&&!LOW.has(a.pose)&&chance()<a.temper.drive*.4&&!a.stroll){a.stroll=true;}
        a.stroll=false;rest(a);if(!LOW.has(a.pose))a.yaw=turn(a.yaw+(chance()-.5)*1.2);}
      const w=(a.pose==='flat'||a.pose==='ball')?null:near(a,3.2);if(w){gazeAt(a,w,dt);if(!a.cat&&gap(w,a)<2.6)a.happy=Math.max(a.happy,a.temper.warm);}else if(gap(a,player)<9&&movers[0].v>1&&a.pose!=='flat'&&a.pose!=='ball')gazeAt(a,player,dt);else a.gaze*=1-Math.min(1,dt*2);
      return;
    }
    if(a.state==='lost'){if(a.hide){if(go(a,a.hide.x,a.hide.z,a.cat?7:5,dt,{keen:9})||a.stuck>.4||time>a.hideT){a.hide=null;does(a,'up');}return;}stop(a,dt);if(time>a.until)rest(a);return;}
    if(a.state==='roam'){roam(a,dt);if(a.v>.3)a.gaze*=1-Math.min(1,dt*4);else if(a.pose==='sit'||a.pose==='look'){const w=near(a,4);if(w)gazeAt(a,w,dt);}}
  }
  // Is its spot one that the wheels cannot get to?
  const blockedFree=a=>!a.home||gap(a,a.home)>1.6||!blocked(a.home.x,a.home.z,.05);
  function bolt(a){
    let best=null;const from=a.scare??movers[0];for(let i=0;i<9;i++){const g=chance()*TAU,d=between(3.5,8),p={x:a.x+Math.sin(g)*d,z:a.z+Math.cos(g)*d};if(blocked(p.x,p.z,.25)||blocked(mix(a.x,p.x,.5),mix(a.z,p.z,.5),.2))continue;const k=gap(p,from)-(layout.roadNear(p,-1)?4:0);if(!best||k>best.k)best={...p,k};}
    if(best){a.hide=best;a.hideT=time+3.5;a.stuck=0;a.pose='';a.until=0;}else does(a,'cower');
  }
  function birdStep(a,dt,player){
    a.clock+=dt;const near_=(x,z,r)=>movers.some(m=>m.v>.7&&Math.hypot(m.x-x-Math.min(8,m.v*.5)*-m.f.x*0,m.z-z)<r+Math.min(7,m.v*.45))||life.walkers.some(w=>w.on&&Math.hypot(w.x-x,w.z-z)<1.7);
    if(a.fly>0){a.fly-=dt;const u=1-a.fly/a.len;for(const [i,b] of a.birds.entries()){const k=clamp(u*1.12-i*.03),e=k*k*(3-2*k);b.x=mix(b.fx,a.tx+b.ox,e);b.z=mix(b.fz,a.tz+b.oz,e);b.y=Math.sin(k*Math.PI)*(3.2+i*.35);b.fly=k>0&&k<1;b.yaw=facing(a.tx-b.fx,a.tz-b.fz);b.peck=0;}a.x=a.birds[2].x;a.z=a.birds[2].z;if(a.fly<=0){for(const b of a.birds){b.y=0;b.fly=false;}a.x=a.tx;a.z=a.tz;}return;}
    for(const b of a.birds){
      b.next-=dt;b.look+=(b.want??0-b.look)*Math.min(1,dt*9);if(b.hop>0){b.hop-=dt;const u=1-b.hop/.16;b.x+=b.vx*dt;b.z+=b.vz*dt;b.y=Math.max(0,Math.sin(u*Math.PI)*.05);if(b.hop<=0)b.y=0;}
      else if(b.next<0){b.next=between(.15,1.3);const r=chance();if(r<.5){b.pecks=3;}else if(r<.8){const back=Math.hypot(b.x-a.x,b.z-a.z)>1.1,g=back?facing(a.x-b.x,a.z-b.z):b.yaw+(chance()-.5)*2;b.yaw=g;b.vx=-Math.sin(g)*.9;b.vz=-Math.cos(g)*.9;b.hop=.16;}else b.want=(chance()-.5)*1.6;}
      b.pecks=Math.max(0,(b.pecks??0)-dt*3.3);b.peck=b.pecks>0?Math.max(0,Math.sin(b.pecks*TAU)):0;
    }
    if(near_(a.x,a.z,2.6)){for(let n=0;n<14;n++){const g=chance()*TAU,d=between(13,24),x=a.x+Math.sin(g)*d,z=a.z+Math.cos(g)*d;if(n<13&&(blocked(x,z,.4)||near_(x,z,4)||gap({x,z},player)<8))continue;a.tx=x;a.tz=z;break;}a.len=a.fly=between(1.7,2.5);for(const b of a.birds){b.fx=b.x;b.fz=b.z;b.ox=(chance()-.5)*1.8;b.oz=(chance()-.5)*1.8;}}
  }
  function heronStep(a,dt,player){
    a.clock+=dt;const w=near(a,6),car=movers.find(m=>m.v>.7&&gap(m,a)<6+m.v*.6),q=car??w;a.alert+=((q?1:0)-a.alert)*Math.min(1,dt*2);a.gaze=q?clamp(turn(facing(q.x-a.x,q.z-a.z)-a.yaw),-1,1):Math.sin(a.clock*.13)*.6;
    const shy=q&&gap(q,a)<(car?4+car.v*.5:1.9);a.still=!shy&&a.walk!==true;if(shy){const g=facing(a.x-q.x,a.z-q.z),v=car?3.4:1.1;a.yaw=turn(a.yaw+clamp(turn(g-a.yaw),-5*dt,5*dt));const x=a.x-Math.sin(g)*v*dt,z=a.z-Math.cos(g)*v*dt;if(!blocked(x,z,.1)){a.x=x;a.z=z;}a.clock+=dt*v*2;}
    a.next-=dt;if(a.next<0){a.next=between(7,18);a.pecks=1;}a.pecks=Math.max(0,(a.pecks??0)-dt*1.2);a.peck=Math.sin(Math.min(1,a.pecks*1.4)*Math.PI)*.8;
  }
  function cageStep(a,dt){a.clock+=dt;if(sky.dark)return;a.next-=dt;if(a.next<0){a.next=between(.5,3);const r=chance();if(r<.55){a.from=a.side;a.goal=a.side>0?-between(.3,1):between(.3,1);a.j=.28;}else if(r<.8)a.turn+=2.6*(chance()<.5?-1:1);a.sing=r>.8;}if(a.j>0){a.j-=dt;const u=clamp(1-a.j/.28);a.hopAt=u;a.side=mix(a.from,a.goal,u);}else a.hopAt=0;}
  function pramStep(a,dt){
    const w=a.owner;a.clock+=dt;if(!w?.on||w.mind!==a.mind||gap(w,a)>7){a.owner=null;if(gap(a,movers[0])>range*.8||!list.includes(a.rider)){drop(a);if(a.rider)drop(a.rider);}return;}
    if(w.fall)return;a.x=w.x-Math.sin(w.yaw)*.8;a.z=w.z-Math.cos(w.yaw)*.8;a.yaw=w.yaw;
  }

  // ---- Who is about: looked through twice a second.
  const away=(a,player)=>{const dx=a.x-player.x,dz=a.z-player.z,d=Math.hypot(dx,dz);return d>range+10||d>14&&(dx*player.fx+dz*player.fz)/d<-.3&&d>range*.4;};
  function muster(player,opening){
    if(!amount){for(const a of [...list])drop(a);return;}
    gather(player);
    for(const a of [...list]){
      const d=gap(a,player);
      if(a.home&&d>range+12||a.state==='lost'&&away(a,player)||a.kind==='pram'&&!a.owner&&d>20||(a.state==='roam'||a.state==='chase')&&d>range+12||a.kind==='sparrows'&&(d>range+12||sky.dark||sky.rain&&d>25))drop(a);
    }
    for(const w of life.walkers)if(w.on&&gap(w,player)<range&&(opening||gap(w,player)>9||owned.get(w)===undefined))takeOut(w);
    for(const c of life.cars)if(c.on&&c.kind==='scooter'&&gap(c,player)<range+20)ride(c);
    const room=()=>list.length<most-(small?4:10),here=homes.near(player.x,player.z,range).filter(h=>!active.has(h)&&!inStall(h)&&!(rested.get(h)>time)).map(h=>[h,gap(h,player)]).filter(([,d])=>d<range&&(opening||d>range*.45)).sort((p,q)=>p[1]-q[1]);
    const count=k=>list.filter(a=>a.kind===k).length,cap={cage:small?2:5,sparrows:small?1:4,heron:2,cat:small?5:15,dog:small?5:8};
    for(const [h] of here){if(!room())break;if(count(h.kind)>=(cap[h.kind]??9)||h.kind==='sparrows'&&(sky.dark||sky.rain)||sky.rain&&!h.roof&&!h.high&&h.kind!=='heron'&&spotSeed(h.x,h.z,9)%3)continue;if(h.y>1&&sky.rain&&h.high)continue;wake(h);}
    // Cats on the roofs of parked cars and on the seats of parked scooters.
    const sat=()=>list.filter(a=>a.roof||a.perch).length,top=small?2:7;
    if(sat()<top&&!sky.rain){
      const open=[];for(const w of world.near(player.x,player.z,range*.8))if(w.park===1&&((spotSeed(w.x,w.z,5)>>>3)%100)<14)open.push({x:w.x,z:w.z,y:1.43,yaw:(w.yaw??0)+Math.PI/2,key:w,roof:true});
      for(const s of perches?.(player,range*.7)??[])if(s.t===null&&((spotSeed(s.x,s.z,6)>>>3)%100)<2.4)open.push({x:s.x-s.fx*.42,z:s.z-s.fz*.42,y:.88,yaw:facing(s.fx,s.fz),key:s,perch:s});
      for(const s of open){if(sat()>=top||list.length>=most+3)break;if(list.some(a=>a.key===s.key)||!opening&&gap(s,player)<range*.4||gap(s,player)<3)continue;const r=dice(spotSeed(s.x,s.z)),a=add(animal('cat',CATS[Math.floor(r()*CATS.length)],{seed:spotSeed(s.x,s.z)}));Object.assign(a,{x:s.x,y:s.y,z:s.z,yaw:s.yaw+(s.perch?0:(r()-.5)),high:true,key:s.key,perch:s.perch,roof:s.roof,state:'up'});rest(a,true);}
    }
    for(const a of [...list])if(a.state==='up'&&gap(a,player)>range+10||(a.state==='roam'||a.state==='home')&&!a.high&&inStall(a))drop(a);
    const roamers=()=>list.filter(a=>a.state==='roam'||a.state==='chase'&&a.back==='roam').length,many=Math.round((small?5:9)*amount*(sky.rain?.45:1));
    while(roamers()<many&&list.length<most+4){
      const cat=chance()<(sky.dark?.6:.4),a=animal(cat?'cat':'dog',one(cat?CATS:STREET_DOGS),{});if(!place(a,player,opening))break;add(a);
      // Dogs like company.
      if(!cat&&chance()<.3)for(let i=0,n=1+(chance()<.4?1:0);i<n&&roamers()<many+2;i++){const b=animal('dog',one(STREET_DOGS),{});Object.assign(b,{...pathOf(a),state:'roam',leader:a,x:a.x+(i+1)*.5*Math.sin(a.yaw),z:a.z+(i+1)*.5*Math.cos(a.yaw),yaw:a.yaw,think:between(1,5)});add(b);}
    }
    if(!sky.dark&&!sky.rain&&count('sparrows')<(small?1:3)){for(let n=0;n<12;n++){const p=one(nearby.length?nearby:paths);if(p.look==='main')continue;const q=along(p,chance()*p.length,-.2),d=gap(q,player);if(d>range*.9||d<(opening?10:range*.45)||blocked(q.x,q.z,.3))continue;add(flock(q.x,q.z));break;}}
  }
  const pathOf=a=>({path:a.path,s:a.s,dir:a.dir,off:a.off,pace:a.pace});
  return {
    list,homes,range,most:all_,get time(){return time;},
    // 0..1 along with the traffic setting: how many of them are about.
    get amount(){return amount;},set amount(v){amount=v;most=Math.round(all_*v);},
    weather(rain,dark){if(sky.rain&&!rain)for(const a of list)if((a.kind==='dog'||a.kind==='cat')&&!a.high&&!a.home?.roof&&a.v<.3&&!LOW.has(a.pose))does(a,'shake');sky={rain,dark};},
    restart(player){for(const a of [...list])drop(a);active.clear();gathered=null;survey(player);muster(player,true);},
    // player: {x,z,vx,vz,fx,fz,width,length}.
    step(dt,player){
      time+=dt;survey(player);
      if(!seenAt||gap(seenAt,player)>25){seenAt={x:player.x,z:player.z};for(const a of [...list])drop(a);active.clear();gathered=null;muster(player,true);scan=.5;}
      else if((scan-=dt)<0){scan=.5;muster(player,false);}
      seenAt.x=player.x;seenAt.z=player.z;
      for(const a of [...list]){
        if(a.kind==='cage')cageStep(a,dt);else if(a.kind==='sparrows')birdStep(a,dt,player);else if(a.kind==='heron'){heronStep(a,dt,player);apart(a);}else if(a.kind==='pram'){pramStep(a,dt);if(!a.owner||a.owner.fall)apart(a,.42);}
        else{animalStep(a,dt,player);if(a.state!=='ride'&&a.state!=='pram')apart(a);}
      }
    },
    // A horn: sleepers look up, the nervous are off, the bold answer.
    hoot(player){for(const a of list){if(a.kind!=='dog'&&a.kind!=='cat'||a.state==='ride'||a.state==='pram')continue;const d=gap(a,player);if(d>18)continue;if(a.high){does(a,'up');a.gaze=0;continue;}if(a.state==='chase')continue;if(a.temper.nerve<.3&&a.state!=='led'&&d<11){a.scare=movers[0];bolt(a);}else if(a.temper.bold>.5)does(a,'bark');else does(a,a.pose==='flat'||a.pose==='ball'||a.pose==='lie'||a.pose==='doze'?'lie':'up');}}
  };
}
const CAGE=1.98;

