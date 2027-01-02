// Everybody at the wheel or the handlebar in town.js: which vehicle they have, what they are
// like, and how that shows on the road. The rules of the road are the same for all (signals,
// giving way, never into one another); a temperament only bends what is left to the driver:
// how fast, how close, how soon they honk, whether they change lanes, wake up at a green light,
// or remember to signal. No rendering and no page here, so it runs under node.
import {distance} from '../sanchong/courses.js';
import {temperOf} from './temper.js';
import {MODELS} from './models.js';
import {touch} from './knock.js';
import {inSight} from './borrow.js';

// culvert: buses, and models with a 0 of their own, are too tall to fit below 永安涵洞 (bank.js).
const APPEAL={car:{main:5,market:.5,street:1.2,lane:.3,culvert:3},truck:{main:4,market:.7,street:1.2,lane:.3,culvert:2},scooter:{main:3,market:2.2,street:1.6,lane:1,culvert:3},bus:{main:5,market:.001,street:.02,lane:.001,culvert:0}};
// What riders wear: jackets, and helmets.
const SHIRTS=[0xd9628a,0x3f6fb0,0xe8e2d5,0x4b4f57,0xd8a53a,0x5b9a8b,0xb0463b,0x8f7fb6,0xf0c9b8,0x6fa3c8,0x2b2d33,0x6a7f58],HELMETS=[0xe9e6dc,0xe9e6dc,0x24272c,0xc8322f,0x2f5fa8,0xf0a7b5,0xf2c12b,0x7a8288];
// What the half-helmet riders call out as they slip through on red.
const DARES=['黃燈啦，黃燈！','沒車沒車，走！','紅燈是參考用的','檳榔攤要關了啦','我只看到綠的','呸！趕時間啦'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,k)=>a+(b-a)*k;
// Signs of life while standing at the kerb: seconds between two errands, and how long one takes.
// park: double parking, just for a moment, with the hazard lights on.
const ERRANDS={park:[18,80,18,46],fare:[24,60,4,8],drop:[45,110,5,10],stop:[22,44,5,8],bins:[16,30,6,10],sell:[6,18,42,64],mail:[10,26,5,8]};

// A temperament read as a way of driving.
export function wayOf(t){
  return {
    name:t.name,heat:t.heat,nerve:t.nerve,heed:t.heed,haste:t.haste,
    speed:mix(.78,1.24,t.haste),pull:.78+t.haste*.45+t.heat*.25,brake:2+t.heat*2.4,
    // Seconds and metres kept to whoever is in front.
    headway:clamp(1.65-t.haste*.55-t.heat*.35,.7,1.65),space:mix(2.4,1.2,t.heat*.6+t.haste*.4),
    // Seconds before the horn, before going round a slow one, and before waking up at green.
    patience:mix(6.5,.9,t.heat),bored:mix(7,.7,t.haste),lag:clamp((.75-t.heed)*2.6,0,1.9),
    signals:t.heed>.3,sway:Math.max(0,t.haste+t.heat-1.05)*.42,drift:t.heed<.2?.2:0
  };
}
const CALM=wayOf(temperOf(1,{calm:1,timid:0,hot:0,hurried:0,slow:0,dreamy:0,nosy:0,cheerful:0}));

export function makeTraffic({cars,walkers,lanes,sample,signalState,rand,reach,time,pool,hazards,stepAside,closed=null,tell=()=>{},out=()=>true}){
  // ---- Who comes by next. Each kind has a shuffled pile of its models, so the rare ones do
  // turn up; whoever leaves the neighbourhood comes back as somebody else.
  let serial=0,seed=1,piles={},horn=0,sirens=[];
  const own=()=>{seed=Math.imul(seed^seed>>>15,0x2c1b3c6d)+0x9e3779b9|0;const h=Math.imul(seed^seed>>>13,0x297a2d39);return ((h^h>>>16)>>>0)/4294967296;};
  function draw(kind){
    const pile=piles[kind]??=[];
    if(!pile.length){for(const [id,m] of Object.entries(MODELS))if(m.kind===kind)for(let i=0;i<m.share;i++)pile.push(id);for(let i=pile.length-1;i>0;i--){const j=Math.floor(own()*(i+1));[pile[i],pile[j]]=[pile[j],pile[i]];}}
    return pile.pop();
  }
  function cast(v,as){
    const id=as??draw(v.kind),m=MODELS[id],way=wayOf(temperOf(++serial,m.odds)),base=v.base;
    Object.assign(v,{model:id,length:m.length,width:m.width,mass:m.mass,paint:m.paints[Math.floor(own()*m.paints.length)],way,call:null,open:false,away:false,siren:Boolean(m.siren&&(as||own()<m.siren)),quiet:Boolean(m.quiet),slim:Boolean(m.slim),shirt:(m.shirts??SHIRTS)[Math.floor(own()*(m.shirts??SHIRTS).length)],helmet:(m.helmets??HELMETS)[Math.floor(own()*(m.helmets??HELMETS).length)],wears:m.wears,dare:Boolean(m.dare)&&own()<m.dare,
      top:base.speed*m.top*way.speed*(.95+own()*.1),accel:base.accel*way.pull,errand:m.errand?ERRANDS[m.errand][0]*own()+3:Infinity,side:own(),beat:own()*6.28});
    // A fifth of the cars stop where it suits them; a fifth of the scooters take the short way, up the wrong side.
    const n=(serial*.618+.3)%1;v.chore=m.errand??(v.kind==='car'&&!v.siren&&n<.2?'park':'');if(!m.errand&&v.chore)v.errand=8+n*200;v.sly=v.kind==='scooter'&&!m.slim&&m.errand!=='mail'&&n<.2;v.wrong=0;v.cheat=false;v.rue=6;
    if(v.siren)v.top=base.speed*1.45;
  }
  function add(kind,base,id){cars.push({id,kind,base,...base,on:false,x:0,z:0,fx:0,fz:-1});}

  // ---- Room across the lane. lat is how far right of the lane's middle a vehicle drives.
  // Only wide streets have room for two abreast in one direction.
  const offOf=r=>r.half*(r.look==='main'?.44:.5),wide=l=>l.look==='main';
  function room(v,lane){
    const r=lane.road,off=offOf(r),w=v.width/2;
    if(wide(lane))return [Math.min(0,-off+w+.3+(r.median||0)),r.half-off-w-.3];
    // Bicycles ride right at the kerb, so that a car gets by.
    return v.solid?[-.12,.12]:v.slim?[.2,Math.max(.2,r.half-off-w-.15)]:[-.2,Math.max(0,r.half-off-w-1)];
  }
  const span=v=>{
    if(!v.link)return room(v,v.lane);const {from,to,turn}=v.link,[a,b]=room(v,wide(to)?from:to);
    // Not over the corner of the pavement when turning right.
    return turn<-.12?[a,Math.min(b,.5)]:[a,b];
  };
  // Where they like to be when nothing is in the way.
  function home(v,[a,b],lane=v.lane){
    if(v.slim)return b-.05-v.side*(wide(lane)?.25:.1);
    if(!wide(lane))return v.solid?0:clamp(.35*v.side,a,b);
    if(v.kind==='scooter')return v.way.heat>.7&&v.way.haste>.6?mix(a,b,.55):b-.2-v.side*.5;
    const slow=v.kind!=='car'||v.way.haste<.35||v.side>.72;return slow?Math.min(b,1.5):Math.max(a,-1.2+v.side*.3);
  }
  const apart=(v,o,lat=v.lat)=>Math.min(Math.abs(lat-o.lat),Math.abs(lat-(o.goal??o.lat)))>(v.width+o.width)/2+(v.siren&&v.call?.04:.22);
  const still=o=>o.knock&&o.knock.stage!=='back';
  // Distance along the road between two vehicles, bumper to bumper; null when not in the way.
  function between(v,o,left){
    const l=(o.length+v.length)/2;
    if(!v.link){
      if(!o.link&&o.lane===v.lane&&o.s>v.s)return o.s-v.s-l;
      if(o.link&&o.link.from===v.lane)return left+o.s-l;
      if(!o.link&&o.lane===v.plan.to)return left+v.plan.path.length+o.s-l;
    }else if(o.link===v.link&&o.s>v.s)return o.s-v.s-l;
    else if(!o.link&&o.lane===v.link.to)return left+o.s-l;
    return null;
  }
  // Is there room at another place across the lane, a bit behind and a bit ahead?
  function open(v,lat,back,front){
    const path=v.link?v.link.path:v.lane.path;
    for(const o of cars){
      if(o===v||!o.on||still(o)||(o.link??o.lane)!==(v.link??v.lane)||Math.abs(lat-o.lat)>(v.width+o.width)/2+.22&&Math.abs(lat-(o.goal??o.lat))>(v.width+o.width)/2+.22)continue;
      const d=o.s-v.s,l=(o.length+v.length)/2;if(d>=0?d-l<front&&o.v<v.v+1.5:-d-l<back+Math.max(0,o.v-v.v)*1.6)return false;
    }
    return path.length>0;
  }
  // The nearest place that clears something at `lat`, or null.
  function around(v,lat,width,[a,b]){
    const d=(v.width+width)/2+.36,list=[lat-d,lat+d].filter(q=>q>=a-.05&&q<=b+.05).sort((p,q)=>Math.abs(p-v.lat)-Math.abs(q-v.lat));
    for(const q of list)if(open(v,q,3,7))return clamp(q,a,b);
    return null;
  }

  // ---- Coming and going.
  // A junction is somebody's from the moment they can no longer stop for it until their tail is out.
  const leave=v=>{if(v.mine){v.mine.from.to.inside.delete(v);v.mine=null;}if(v.link){v.link.from.to.inside.delete(v);v.link=null;}};
  const take=(v,link)=>{if(v.mine&&v.mine!==link)v.mine.from.to.inside.delete(v);v.mine=link;link.from.to.inside.add(v);};
  // How much further back than the line to wait, so that whoever turns past has room.
  const holds=new Map();
  function holdOf(lane){
    let h=holds.get(lane);if(h!==undefined)return h;const c=lane.to,L=lane.path.length,at=L-(c.signal?2:-.3),near=c.links.filter(l=>l.from!==lane),p={};
    const clear=d=>{for(let b=0;b<4.5;b+=1.1){const s=at-d-b;if(s<0)break;sample(lane.path,Math.min(L,s),p);for(const k of [-.8,0,.8]){const x=p.x-p.fz*k,z=p.z+p.fx*k;if(near.some(l=>l.path.points.some(q=>Math.abs(q.x-x)<1.2&&Math.abs(q.z-z)<1.2&&Math.hypot(q.x-x,q.z-z)<1.15)))return false;}}return true;};
    h=0;while(h<7&&h<L*.4&&!clear(h))h+=.7;if(h>=7||h>=L*.4)h=0;holds.set(lane,h);return h;
  }
  // Side by side out of the same lane, and their ways cross.
  const cuts=(v,o,link)=>o.mine.from===link.from&&o.mine!==link&&(o.mine.turn-link.turn)*(o.lat-v.lat)>0&&Math.abs(o.mine.turn-link.turn)>.5;
  const likes=(v,look)=>MODELS[v.model]?.at[look]??APPEAL[v.kind][look];
  const laneFor=v=>{
    let total=0;const list=pool(),weights=list.map(l=>{const w=closed?.has(l)||l.path.length<(l.to.signal?20:9)?0:likes(v,l.look)*l.path.length*(l.dead||l.from.arms.length===1?.25:1);total+=w;return w;});
    let pick=rand()*total;for(let i=0;i<list.length;i++){pick-=weights[i];if(pick<=0)return list[i];}
    return list[0];
  };
  const chooseLink=(lane,v)=>{
    const known=v.call?.way.get(lane)??v.route?.get(lane);if(known)return known;
    const kind=v.kind??v,big=kind==='bus'&&lane.next.some(l=>l.to.look==='main');
    let total=0;const w=lane.next.map(l=>{const k=(big&&l.to.look!=='main'?0:v.length>6.5&&Math.abs(l.turn)>.6?.04:1)*(big&&l.to.look!=='main'?0:v.kind?likes(v,l.to.look):APPEAL[kind][l.to.look])*(Math.abs(l.turn)<.5?kind==='bus'?9:2.2:1)*(l.to.dead?.12:1)*(closed?.has(l.to)?1e-6:1);total+=k;return k;});
    let pick=rand()*total;for(let i=0;i<w.length;i++){pick-=w[i];if(pick<=0)return lane.next[i];}
    return lane.next[0];
  };
  // Somebody new: not a second of a rare one that is about, nor the same model in the same paint.
  function another(v){
    for(let n=0;n<4;n++){cast(v);const m=MODELS[v.model],twin=cars.some(o=>o!==v&&o.on&&o.model===v.model&&(m.share<=2||o.paint===v.paint));if(!twin)return;}
  }
  // Put a vehicle somewhere the player will not see it appear.
  function place(v,player,opening){
    leave(v);if(v.base&&(v.on||!v.model))another(v);
    for(let n=0;n<40;n++){
      const lane=laneFor(v),s=2+rand()*Math.max(0,lane.path.length-(lane.to.signal?16:4)),p=sample(lane.path,s,{}),dx=p.x-player.x,dz=p.z-player.z,d=Math.hypot(dx,dz);
      const front=d&&(dx*player.fx+dz*player.fz)/d;
      if(d>reach)continue;
      if(opening?(d<16||front>.8&&d<48):d<(front>.55?reach*.86:reach*.42))continue;
      if(cars.some(o=>o!==v&&o.on&&distance(o,p)<(o.length+v.length)/2+3.8))continue;
      return setDown(v,lane,s,p);
    }
    v.on=false;return false;
  }
  function setDown(v,lane,s,p){
    Object.assign(v,p,{on:true,lane,link:null,plan:chooseLink(lane,v),s,v:v.top*.7,stun:0,dodge:0,blocked:0,brake:false,missed:0,shift:0,hx:0,hz:0,passing:false,patience:0,knock:null,
      latV:0,bored:0,lag:0,waits:false,halt:null,served:null,route:null,towed:false,carried:false,lift:0,mood:null,signal:0,nod:0,yields:0,hushed:0,struck:false,past:undefined,wrong:0,cheat:false});
    v.lat=v.goal=home(v,room(v,lane));v.x-=v.fz*v.lat;v.z+=v.fx*v.lat;
    return true;
  }
  // On call: v becomes this model with its lights on, on this lane, and drives to call.lane, call.s.
  function send(v,model,lane,s,call){
    const p=sample(lane.path,s,{}),long=MODELS[model].length;if(cars.some(o=>o!==v&&o.on&&distance(o,p)<(o.length+long)/2+2.5))return false;
    leave(v);cast(v,model);v.knock=null;v.call=call;return setDown(v,lane,s,p);
  }

  // Past a parked player where a planted strip bars the other lanes: on the side with more room, if need
  // be with two wheels up on the pavement.
  function squeeze(v,player,[a,b]){
    const at=v.lat+v.other,need=(v.width+(player.width??1.86))/2+.3,free=q=>Math.abs(q-v.lat)<.5||open(v,q,3,6),off=q=>Math.max(0,a-q,q-b);
    return [at-need,at+need].filter((q,i)=>off(q)<(i?1.4:.25)&&free(q)).sort((p,q)=>off(p)-off(q)||Math.abs(p-v.lat)-Math.abs(q-v.lat))[0]??null;
  }

  // Who is on a crossing, and who stands or walks along the street; sorted once a step.
  const beside=[],crossing=[];
  // ---- What is in front: the distance to stop within, that thing's speed, and what it is.
  function ahead(v,player){
    let gap=60,lead=0,who=null;
    const way=v.way??CALM,see=(g,speed,o=null)=>{if(g<gap){gap=g;lead=speed;who=o;}},path=v.link?v.link.path:v.lane.path,left=path.length-v.s;
    for(const o of cars){
      if(o===v||!o.on||still(o)||o.carried)continue;
      // On call and on the other side of the road: past the queue, but not into whoever comes the other way.
      if(v.call&&v.shift>.5&&!v.link&&!o.link){if(o.lane===v.lane)continue;if(o.lane===v.lane.reverse){const a=(o.x-v.x)*v.fx+(o.z-v.z)*v.fz-(o.length+v.length)/2;if(a>-2&&a<30)see(Math.max(0,a),0,o);continue;}}
      if((o.wrong>.5)!==(v.wrong>.5)&&!o.link&&!v.link&&o.lane===v.lane&&Math.abs(o.lat-v.lat)>(o.width+v.width)/2)continue;
      const g=between(v,o,left);if(g===null||g>gap||apart(v,o))continue;see(g,o.v,o);
    }
    // Somebody coming up the wrong side, and what the one who does it meets there.
    if(!v.link&&v.lane.reverse)for(const o of cars){
      if(o===v||!o.on||o.link||o.lane!==v.lane.reverse||!(v.wrong>.15||o.wrong>.15))continue;const dx=o.x-v.x,dz=o.z-v.z,a=dx*v.fx+dz*v.fz-(o.length+v.length)/2,s=-dx*v.fz+dz*v.fx;
      if(a>-1&&a<22&&Math.abs(s)<(v.width+o.width)/2+.25)see(Math.max(0,a-.8),0,{lat:v.lat+s,width:o.width+.2,v:0,thing:true});
    }
    // The player's car, seen in this vehicle's own frame.
    const dx=player.x-v.x,dz=player.z-v.z,along=dx*v.fx+dz*v.fz,aside=-dx*v.fz+dz*v.fx,across=Math.abs(aside);
    v.held=false;
    // Beside the player already: no drifting back before it is past.
    if(Math.abs(along)<v.length/2+1.5&&across<(v.width+(player.width??1.86))/2+1)v.hold=Math.max(v.hold||0,.3);
    if(along>0&&along<22&&across<(v.width+(player.width??1.86))/2+.22&&(v.shift<.6||v.call)){const g=along-v.length/2-2.3;if(g<gap)v.held=true;see(g,Math.max(0,player.vx*v.fx+player.vz*v.fz),'player');v.other=aside;}
    // Whatever lies or slides on the road.
    for(const h of hazards()){
      const hx=h.x-v.x,hz=h.z-v.z,a=hx*v.fx+hz*v.fz;if(a<=0||a>26)continue;const s=-hx*v.fz+hz*v.fx,w=h.lane?Math.max(h.width/2,h.length*.3):.55;
      if(Math.abs(s)<v.width/2+w+.2)see(a-v.length/2-(h.lane?h.length/2:.9)-1,0,{lat:v.lat+s,width:w*2,v:0,thing:true});
    }
    // People at the edge of a street without a pavement, or spilling into it: round them, or behind them.
    v.keep=99;
    if(!v.link)for(const w of beside){
      const wx=w.x-v.x;if(wx>16||wx<-16)continue;const wz=w.z-v.z;if(wz>16||wz<-16)continue;
      const a=wx*v.fx+wz*v.fz,s=-wx*v.fz+wz*v.fx;if(a<-v.length/2||a>4+v.v*1.3+v.length/2||Math.abs(s)>v.width/2+.5)continue;
      if(s>-.2)v.keep=Math.min(v.keep,v.lat+s-v.width/2-.38);if(Math.abs(s)<v.width/2+.14&&a>v.length/2&&!(v.nudge>0))see(a-v.length/2-.5,0,w);
    }
    for(const w of crossing){
      const wx=w.x-v.x,wz=w.z-v.z,a=wx*v.fx+wz*v.fz;
      if(a>0&&a<(v.link?7+v.length/2:14)&&Math.abs(-wx*v.fz+wz*v.fx)<(v.link?1.5:2.2))see(a-v.length/2-1.2,0,w);
    }
    // People who have taken the road for themselves (icons.js): behind them at their own pace.
    for(const w of walkers)if(w.on&&w.road!==undefined&&!w.fall){
      const wx=w.x-v.x,wz=w.z-v.z,a=wx*v.fx+wz*v.fz;if(a>0&&a<24&&Math.abs(-wx*v.fz+wz*v.fx)<v.width/2+.42)see(a-v.length/2-1.3,Math.max(0,-w.road*(Math.sin(w.yaw)*v.fx+Math.cos(w.yaw)*v.fz)),w);
    }
    if(v.call&&!v.link&&v.lane===v.call.lane)see(Math.max(0,v.call.s-v.s),0);
    v.waits=false;v.jump=false;const bold=v.siren||v.dare;
    if(!v.link&&v.lane.to.junction){
      const c=v.lane.to,line=left-(v.kind==='scooter'?.2:c.signal?2.9:.6)-v.length/2+.9-holdOf(v.lane);let stop=false,red=false;
      if(c.signal){
        const {light,left:sec}=signalState(c,v.lane.arm.group,time());
        // The hurried still go when they can just make it; nobody goes on red.
        red=light==='red'||light==='yellow'&&line>Math.max(Math.min(v.v*v.v/7,v.v*sec*.95),way.haste>.7?v.v*sec*.62:0);stop=red&&!bold;if(red&&bold&&line<20){v.careful=true;v.jump=!v.siren;}
        if(red&&!bold&&v.v<.4&&line<9){v.waits=true;v.lag=way.lag;}
      }
      if(!stop&&v.lag>0&&line<9)stop=true;
      // Blue lights have the junction to themselves: nobody drives in who can still stop.
      if(!stop&&!v.siren&&line>v.v*v.v/9&&sirens.some(o=>o.call&&!o.halt&&(o.link?o.link.from.to===c:o.lane.to===c&&o.lane!==v.lane&&o.lane.path.length-o.s<45)))stop=true;
      if(!stop&&line<9){
        for(const o of c.inside)if(o!==v&&o.mine&&v.mine!==v.plan&&(v.plan.clash.has(o.mine)||cuts(v,o,v.plan)))stop=true;
        // Left turns give way to traffic still coming the other way.
        if(!stop&&c.signal&&(v.plan.turn>.6||red))stop=cars.some(o=>o.on&&!o.link&&o!==v&&o.lane.to===c&&(red?o.lane!==v.lane:o.lane.arm.group===v.lane.arm.group)&&v.plan.clash.has(o.plan)&&o.v>2&&o.lane.path.length-o.s<16);
        // Never enter a junction without room to clear it.
        if(!stop&&cars.some(o=>o.on&&!o.link&&o.lane===v.plan.to&&o.v<1&&o.s-o.length/2<v.length+1&&!(wide(o.lane)&&apart(v,o))))stop=true;
      }
      if(stop){if(line>-1.2){see(Math.max(0,line),0,red?'light':'corner');if(v.mine===v.plan&&v.v<1){c.inside.delete(v);v.mine=null;}}}
      else if(line<Math.max(.8,v.v*v.v/8))take(v,v.plan);
    }
    return {gap,lead,who,left};
  }
  const honk=(v,events,long=false)=>{if(horn>0)return false;horn=.45;events.push({type:'honk',x:v.x,z:v.z,big:v.kind==='bus'||v.mass>3000,small:v.kind==='scooter',long});return true;};

  // ---- Stopping at the kerb: a fare for the taxi, a parcel, a bus stop, the bins. Only on
  // streets wide enough for the rest to get by.
  // Buses that stop for passengers do so at the real stops (busstop.js marks lane.stop), nowhere else.
  function atStop(v,dt,left,b){
    const h=v.halt,at=v.link?undefined:v.lane.stop;
    if(!h){
      if(at===undefined||v.served===v.lane||v.s>at+1||at-v.s>32||v.call||v.yields>0)return 1;
      v.served=v.lane;v.halt={stage:'in',t:0,stay:5,at};return 1;
    }
    h.t+=dt;
    if(h.stage==='in'){
      if(wide(v.lane))v.goal=b;v.signal=2;if(v.link||h.t>16){v.halt=null;return 1;}
      const d=h.at-v.s;if(d<1.2){h.stage='stand';h.t=0;return 0;}return Math.max(.22,Math.min(.6,d/20));
    }
    if(h.stage==='stand'){if(wide(v.lane))v.goal=b;v.signal=3;if(h.t>h.stay){h.stage='out';h.t=0;}return 0;}
    v.signal=1;const to=home(v,room(v,v.lane));if(open(v,to,7,4)||h.t>7){v.halt=null;v.goal=to;}return h.t>.8&&v.halt===null?1:0;
  }
  function errand(v,dt,left,[edge,b]){
    const h=v.halt,bus=reach=>cars.some(o=>o.on&&o.kind==='bus'&&!o.link&&o.lane===v.lane&&o.s<v.s&&v.s-o.s<reach);
    if(v.kind==='bus'&&MODELS[v.model].errand==='stop')return atStop(v,dt,left,b);
    if(!h){
      const on=MODELS[v.model].anywhere;v.errand-=dt;if(v.chore==='park'&&cars.filter(o=>o.on&&o.halt&&o.chore==='park').length>(v.id%2?0:1))return 1;
      // Nobody double parks right in front of a bus.
      if(v.chore==='park'&&v.errand<=0&&bus(70))return 1;
      if(v.errand>0||v.link||!wide(v.lane)&&!on||v.s<(on?4:9)||left<(on?20:34+v.length)||v.mood||v.yields>0||v.siren)return 1;
      const [p,q,r,s]=ERRANDS[v.chore]??ERRANDS[MODELS[v.model].errand]??ERRANDS.park;
      // Whoever stays for long leaves room for a bus to get by.
      if(r>30&&b-edge<2.55){v.errand=4;return 1;}
      v.halt={stage:'in',t:0,stay:mix(r,s,own())};v.errand=mix(p,q,own());return 1;
    }
    h.t+=dt;if(v.chore==='park'&&h.stay>h.t+1.5&&bus(30))h.stay=h.t+1.5;
    if(h.stage==='in'){
      v.goal=b;v.signal=2;if(v.link||left<12||h.t>9){v.halt=null;return 1;}
      if(Math.abs(v.lat-b)<.16){h.stage='stand';h.t=0;}return .42;
    }
    if(h.stage==='stand'){v.goal=b;v.signal=3;if(h.t>h.stay){h.stage='out';h.t=0;}return 0;}
    v.signal=1;const to=home(v,room(v,v.lane));if(open(v,to,7,4)||h.t>7){v.halt=null;v.goal=to;}return h.t>.8&&v.halt===null?1:0;
  }

  const shape=(v,p=v,grow=0)=>({x:p.x,z:p.z,yaw:Math.atan2(-p.fx,-p.fz),hw:v.width/2+grow,hl:v.length/2+grow});
  // Whom this step takes v into, or further into.
  function into(v,was){
    let now=null,old=null;
    for(const o of cars){
      const dx=o.x-v.x,far=(v.length+o.length)*.75+1;if(dx>far||dx<-far)continue;const dz=o.z-v.z;if(Math.abs(dx)+Math.abs(dz)>far||o===v||!o.on||o.knock||o.carried||o.jamBy===v&&o.jam>0&&o.id>v.id||dx*v.fx+dz*v.fz<-v.length*.3)continue;
      const a=touch(now??=shape(v,v,.05),shape(o));if(!a)continue;const b=touch(old??=shape(v,was,.05),shape(o));if(!b||a.depth>b.depth+1e-4)return o;
    }
    return null;
  }
  function drive(v,dt,player,events){
    if(v.stun>0){v.stun-=dt;v.v=0;v.brake=true;return;}
    const way=v.way??=CALM;v.side??=.5;v.lat??=0;v.goal??=v.lat;v.careful=false;v.signal=0;
    if(v.hushed>0)v.hushed-=dt;if(v.yields>0)v.yields-=dt;if(v.mood&&(v.mood.t-=dt)<=0)v.mood=null;
    if(closed?.size&&!v.link&&!v.call&&closed.has(v.plan.to)&&v.lane.next.some(l=>!closed.has(l.to)))v.plan=chooseLink(v.lane,v);
    const {gap,lead,who,left}=ahead(v,player),mood=v.mood?.name,limits=span(v),narrow=!v.link&&!wide(v.plan.to)&&left<38;
    // Whoever keeps standing in the street is asked to move over (spacing.js) rather than waited for.
    if(v.nudge>0)v.nudge-=dt;else if(v.v<.3&&beside.includes(who)){if((v.behind=(v.behind??0)+dt)>(v.call?.8:3.5)){v.nudge=3;v.behind=0;}}else v.behind=0;
    const urgent=Boolean(v.siren&&v.call);let giving=false,push=v.halt||Number.isFinite(v.errand)?errand(v,dt,left,limits):1;if(v.siren&&v.halt&&v.halt.stage!=='stand')v.served=v.lane;
    // ---- Where across the lane.
    if(!v.halt){
      // Out of the way of blue lights, or of a horn that frightens: to the kerb, and all but stopped
      // once it is close. Whoever comes the other way slows and keeps right as well.
      const behind=!v.siren&&sirens.find(s=>s!==v&&(s.lane===v.lane&&!s.link&&!v.link&&s.s<v.s||s.plan?.to===v.lane||s.link?.to===v.lane)&&distance(s,v)<60);
      const meets=!v.siren&&!behind&&!v.link&&v.lane.reverse&&sirens.find(s=>s.lane===v.lane.reverse&&!s.link&&(s.x-v.x)*v.fx+(s.z-v.z)*v.fz>-4&&distance(s,v)<40);
      if(behind||meets||v.yields>0){
        // Right up to the kerb to leave the room.
        if(giving&&!v.link)limits[1]+=.3;v.goal=limits[1];if(way.signals)v.signal=2;
        // Still creeping while it pulls over, then at a stand until they are by.
        const aside=Math.abs(v.goal-v.lat)<.15,near=behind&&distance(behind,v)<30;giving=Boolean(behind||meets);
        push=Math.min(push,aside&&(near||meets)?0:near?.3:meets?.4:.55);
      }
      else if(v.link||narrow)v.goal=clamp(narrow&&v.solid?0:v.goal,...(narrow?room(v,v.plan.to).map((q,i)=>i?Math.min(q,limits[1]):Math.max(q,limits[0])):limits));
      // On call and somebody ahead: over to the middle of the road, they take the kerb.
      else if(urgent&&wide(v.lane)&&cars.some(o=>o!==v&&o.on&&!o.link&&o.lane===v.lane&&o.s>v.s-2&&o.s-v.s<40)){limits[0]-=.25;v.goal=limits[0];}
      else if(wide(v.lane)){
        const inner=v.plan.turn>.6,outer=v.plan.turn<-.12,near=left<34,obstacle=who==='player'?{lat:v.lat+v.other,width:player.width??1.86,v:lead}:who&&who.lat!==undefined?who:null;
        const slow=obstacle&&gap<9+v.v*1.4&&lead<v.top*(.55+way.haste*.35)&&(!obstacle.waits||v.dare);
        v.bored=slow?v.bored+dt*(lead<.4||obstacle.thing||obstacle.halt?2.5:1):Math.max(0,v.bored-dt);
        if(slow&&v.bored>way.bored*(v.kind==='scooter'?.35:1)&&left>(v.kind==='scooter'?5:18)){const q=around(v,obstacle.lat,obstacle.width,limits);if(q!==null){v.goal=q;v.bored=0;v.hold=2.5;}}
        else if(v.hold>0)v.hold-=dt;
        else{
          const to=near&&v.solid&&inner?Math.max(limits[0],-1.2):near&&outer?Math.min(limits[1],.7):home(v,limits);
          if(Math.abs(to-v.goal)>.1&&open(v,to,5,18))v.goal=to;
        }
      }else v.goal=home(v,limits);
    }
    if(v.keep<limits[1]){limits[1]=Math.max(v.solid?limits[0]:Math.min(limits[0],-.5),v.keep);limits[0]=Math.min(...limits);}
    v.goal=clamp(v.goal,...limits);
    // Beside somebody: wait until there is room to move over.
    const want=v.goal-v.lat;let blocked=false,ease=1;
    if(Math.abs(want)>.05)for(const o of cars){
      if(o===v||!o.on||still(o)||(o.link??o.lane)!==(v.link??v.lane))continue;const d=o.s-v.s;if(Math.abs(d)>(o.length+v.length)/2+.5)continue;
      const g=o.lat-v.lat;if(g*want>0&&Math.abs(g)-(v.width+o.width)/2<Math.min(.3,Math.abs(want))){blocked=true;if(d>0)ease=.6;}
    }
    // Giving way, even one at a stand shuffles over.
    const quick=(v.link||!wide(v.lane)?2.4:v.kind==='scooter'?1.9:1.15+way.haste*.5)*Math.min(1,giving||urgent?Math.max(.5,v.v/3.2):v.v/3.2),to=blocked?0:clamp(want*1.8,-quick,quick);
    v.latV+=(to-v.latV)*Math.min(1,dt*5);v.lat+=v.latV*dt;
    if(!v.halt&&!v.link&&Math.abs(want)>.7&&!blocked&&way.signals&&v.signal===0&&wide(v.lane))v.signal=want>0?2:1;
    if(v.signal===0&&way.signals&&(v.link??v.plan)&&(v.link||left<26)){const t=(v.link??v.plan).turn;v.signal=t>.6?1:t<-.6?2:0;}
    if(mood==='shaken')v.signal=3;

    // ---- How fast.
    const top=v.top*(v.link?.62:v.lane.look==='market'?.62:v.lane.look==='main'?1.25:.85)*(mood==='angry'?1.22:mood==='shaken'?.55:1)*(v.careful?.4:1)*ease*Math.max(push,.2);
    const headway=way.headway*(mood==='angry'?.65:mood==='shaken'?1.5:1),wish=way.space+v.v*headway+v.v*(v.v-lead)/(2*Math.sqrt(v.accel*(way.brake+1.2)));
    let a=v.accel*(1-Math.pow(v.v/top,4)-Math.pow(Math.max(0,wish)/Math.max(.05,gap),2));
    if(push===0)a=Math.min(a,-3.2);a=Math.max(-9,a);
    // Green again: some are off at once, some are still looking at something else.
    if(v.lag>0&&!v.waits)v.lag-=dt;
    // Pull round a parked player over the other lane once it is clear, where there is no room beside.
    if(v.held&&v.v<.5&&!v.link&&Math.hypot(player.vx,player.vz)<1.5){
      v.patience+=dt;
      if(v.lane.road.median&&wide(v.lane)){if(v.patience>2+way.bored*.4&&!v.passing){const to=squeeze(v,player,limits);if(to!==null){v.past=to;v.passing=true;}}}
      else if(v.patience>2+way.bored*.4&&!cars.some(o=>o.on&&o!==v&&o.lane===v.lane.reverse&&!o.link&&distance(o,v)<26))v.passing=true;
    }else if(!v.passing)v.patience=0;
    // An ambulance on its way goes round a queue as soon as the other side is free and no strip bars it, and back in where there is room.
    if(v.call&&!v.link&&!v.halt&&v.lane.reverse&&!v.lane.road.median){
      const mine=cars.filter(o=>o!==v&&o.on&&!o.link&&o.lane===v.lane),dx=player.x-v.x,dz=player.z-v.z,pa=dx*v.fx+dz*v.fz,beside=Math.abs(dx*v.fz-dz*v.fx)<6,room=(a,b)=>!(beside&&pa>-a-2.2&&pa<b+2.2)&&!mine.some(o=>o.s>v.s-a-o.length/2&&o.s<v.s+b+o.length/2);
      if(v.passing){if(room(v.length/2+1,v.length/2+9))v.passing=false;}
      else if(who&&who!=='player'&&who.lane===v.lane&&v.v<2.5&&(v.stuck=(v.stuck??0)+dt)>.8&&!cars.some(o=>o.on&&o!==v&&o.lane===v.lane.reverse&&!o.link&&(o.x-v.x)*v.fx+(o.z-v.z)*v.fz>-8&&distance(o,v)<34)){v.passing=true;v.stuck=0;}
    }else if(v.call&&v.link)v.passing=false;
    if(v.passing&&!v.call&&(player.x-v.x)*v.fx+(player.z-v.z)*v.fz<-v.length){v.passing=false;v.patience=0;}
    if(!v.passing&&v.shift<.02)v.past=undefined;
    v.shift+=((v.passing?1:0)-v.shift)*Math.min(1,dt*1.8);
    // The horn: cut up, stuck behind the player, or behind someone asleep at a green light.
    if(v.held&&a<-6&&v.v>4&&way.heat>.45&&v.hushed<=0&&honk(v,events,way.heat>.8))v.hushed=7;
    if(v.answer&&v.hushed<=0){v.answer=false;if(honk(v,events))v.hushed=4;}
    const asleep=who&&who.lat!==undefined&&!who.waits&&!who.thing&&who.v<.3&&who.lag>0;
    if(v.v<.5&&(v.held||asleep||who?.halt||who?.road===0)){v.blocked+=dt;if(v.blocked>(asleep?way.patience*.25:way.patience)&&v.hushed<=0&&honk(v,events)){v.hushed=2.4+way.patience;v.blocked=0;if(asleep)who.lag=Math.min(who.lag,.25);if(who?.road===0)who.play?.horn?.(v);}}else v.blocked=0;

    v.brake=a<-.8||v.v<.3;v.nod=(v.nod??0)+((v.v>.2||a>0?a:0)-(v.nod??0))*Math.min(1,dt*7);v.v=Math.max(0,v.v+a*dt);v.s+=v.v*dt;
    let path=v.link?v.link.path:v.lane.path;
    if(v.s>=path.length){
      const over=v.s-path.length;
      if(v.link){v.lane=v.link.to;v.link=null;v.plan=chooseLink(v.lane,v);}
      else{v.link=v.plan;take(v,v.link);v.lag=0;const m=MODELS[v.model];if(v.jump)tell(v,DARES[Math.floor(own()*DARES.length)]);if(m?.dare)v.dare=own()<m.dare;}
      v.s=over;path=v.link?v.link.path:v.lane.path;
    }
    if(v.mine&&!v.link&&v.mine!==v.plan&&v.s>v.length/2+.4){v.mine.from.to.inside.delete(v);v.mine=null;}
    const x=v.fx,z=v.fz,was={x:v.x,z:v.z,fx:x,fz:z,s:v.s-v.v*dt};sample(path,v.s,v);
    // Headings turn smoothly where two straight pieces meet.
    const k=Math.min(1,dt*9);v.fx=x+(v.fx-x)*k;v.fz=z+(v.fz-z)*k;const l=Math.hypot(v.fx,v.fz)||1;v.fx/=l;v.fz/=l;
    // Restless riders weave, the absent-minded wander a little.
    const swing=(v.kind==='scooter'?way.sway:0)||way.drift,sway=swing?Math.sin(time()*(way.drift?.7:1.7)+(v.beat??0))*swing*Math.min(1,v.v/5)*(v.link?.3:1):0;
    let side=v.lat+sway+v.shift*(v.past===undefined?-v.lane.road.half*.95:v.past-v.lat);
    // Up the wrong side, along the far kerb: over when nobody comes, and back well before the corner.
    if(v.sly){
      const o=v.lane.road,far=offOf(o)+o.half-.6,clear=q=>!cars.some(c=>c!==v&&c.on&&!c.link&&c.lane===q&&Math.abs((c.x-v.x)*v.fx+(c.z-v.z)*v.fz)<(q===v.lane?6:c.kind==='bus'?75:20)),meets=v.cheat&&v.lane.reverse&&cars.some(c=>{if(!c.on||c.kind!=='bus'||c.link||c.lane!==v.lane.reverse)return false;const a=(c.x-v.x)*v.fx+(c.z-v.z)*v.fz;return a>0&&a<55;});
      v.rue-=dt;const may=!v.link&&!v.halt&&!v.mood&&!o.median&&v.lane.reverse&&v.lane.look!=='lane'&&left>42&&v.s>6;
      if(!v.cheat&&may&&v.rue<0&&v.v>3&&clear(v.lane.reverse))v.cheat=true;else if(v.cheat&&(meets||v.link||left<34||v.stall>2.5)&&(v.link||left<20||v.stall>8||clear(v.lane))){v.cheat=false;v.stall=0;v.rue=14+v.side*20;}
      // Nose to nose over there: after a while it squeezes back whether or not there is room.
      v.stall=v.cheat&&v.v<.3&&v.wrong>.9?(v.stall??0)+dt:0;
      const to=v.cheat?1:0;v.wrong+=clamp(to-v.wrong,-dt*.62,dt*.62);if(v.link)v.wrong=Math.max(0,v.wrong-dt*2);const k=v.wrong*v.wrong*(3-2*v.wrong);side=side*(1-k)-far*k;
    }
    // Scooters swerve to the kerb when a fast car bears down on them.
    if(!v.solid){
      const dx=v.x-player.x,dz=v.z-player.z,sp=Math.hypot(player.vx,player.vz),d=Math.hypot(dx,dz);
      const ux=sp>1?player.vx/sp:player.fx,uz=sp>1?player.vz/sp:player.fz,along=dx*ux+dz*uz,across=-dx*uz+dz*ux;
      const close=d<18&&along>-2.5&&along<sp*(1.1-way.nerve*.5)+2.5&&Math.abs(across)<1.9&&sp>1.6||d<2.2,kerb=across*(v.fx*ux+v.fz*uz)>=-.6?1:-1;
      // Quick, but no quicker than a scooter can.
      // Bicycles are at the kerb already.
      const far=kerb>0?clamp(v.lane.road.half-offOf(v.lane.road)-v.lat+(v.slim?.3:.5),0,1.35):1.35;
      v.dodge+=clamp(((close?kerb*far:0)-v.dodge)*Math.min(1,dt*(close?11:1.5)),-3.4*dt,3.4*dt);side+=v.dodge;
    }
    // Two wheels up on the pavement at most.
    if(!v.solid&&!v.link)side=Math.min(side,v.lane.road.half-offOf(v.lane.road)+.45);
    if(side){v.x-=v.fz*side;v.z+=v.fx*side;}
    // Whatever the rules above let through: nobody drives on into somebody else. Two that stand in
    // one another's way sort it out after a moment.
    if(was.s>=0&&v.v>0&&!(v.jam>(v.call?1:4))){
      const o=into(v,was);if(o){Object.assign(v,was);v.v=0;v.brake=true;v.jam=(v.jam??0)+dt;v.jamBy=o;}else if(v.jam>0)v.jam=Math.max(0,v.jam-dt*.5);
    }else if(v.jam>(v.call?1:4)&&!into(v,was))v.jam=0;
  }
  // On foot, too: nobody steps out in front of blue lights, whoever is over the road hurries, and
  // whoever has taken the road for themselves is told to move.
  function people(){
    for(const w of walkers){
      if(!w.on)continue;w.held=false;if(!sirens.length||w.fall)continue;
      for(const v of sirens){
        if(v.halt)continue;const dx=w.x-v.x,dz=w.z-v.z,a=dx*v.fx+dz*v.fz;if(a<-3||a>45||dx*dx+dz*dz>2200||Math.abs(-dx*v.fz+dz*v.fx)>14)continue;
        if(w.mode==='wait')w.held=true;else if(w.mode==='cross'&&a<30)w.cross+=.03;
        else if(w.road!==undefined&&a<34&&w.play){w.play.siren=1.5;w.play.horn?.(v);}
        break;
      }
    }
  }
  // Back on the road after a knock: some fume, some creep on with the hazard lights going.
  function settle(v,events){
    v.struck=false;v.lat=v.goal=0;v.latV=0;const way=v.way??CALM;v.halt=null;
    if(way.heat>.55){v.mood={name:'angry',t:12};if(honk(v,events,true))v.hushed=3;}else if(way.nerve<.45)v.mood={name:'shaken',t:14};
  }

  return {
    add,leave,choose:chooseLink,place,cast,send,
    clear(){for(const v of cars)leave(v);cars.length=0;serial=0;seed=1;piles={};horn=0;sirens=[];},
    step(dt,player,events,knocks){
      beside.length=crossing.length=0;for(const w of walkers)if(w.on){if(w.mode==='cross')crossing.push(w);else if(w.road===undefined&&!w.fall)beside.push(w);}
      horn-=dt;sirens=cars.filter(v=>v.on&&v.siren&&!v.knock&&v.halt?.stage!=='stand');const now=time();
      people();
      for(const v of cars){
        // Two that hold each other in a junction stand there for good, and the queue behind them: whoever
        // has not moved in a long while is taken away as soon as nobody is looking.
        v.stood=v.on&&v.v<.3&&!v.halt&&!v.knock&&!v.call&&!v.towed?(v.stood??0)+dt:0;
        if(v.stood>45&&!inSight(v,player,reach)){v.stood=0;place(v,player,false);}
        // Not out at this hour (town.js): gone as soon as nobody is looking, and back the same way.
        if(v.kind!=='bus'&&!v.call&&!out(v.id)){if(v.on&&!v.knock&&!v.halt&&!v.towed&&!v.away&&!inSight(v,player,reach)){leave(v);v.on=false;}if(!v.on)continue;}
        if(!v.on||distance(v,player)>reach*1.12&&!v.call?.far){if((Math.floor(now*60)+v.id)%12===0||!v.on&&now<.1){if(v.knock)knocks.forget(v,player);else place(v,player,false);}if(!v.on)continue;}
        if(v.knock){v.struck=true;v.latV=0;v.lat=v.goal=0;v.nod=0;v.signal=v.knock.stage==='wait'?3:0;knocks.stepVehicle(v,dt,player);continue;}
        if(v.struck)settle(v,events);
        // Held where it is: a wreck, a car parked where it must not be, or one on the tow truck's back.
        if(v.towed){v.v=0;v.brake=true;v.signal=3;continue;}
        // A market has opened round them: whoever is far enough away was never there.
        if(closed?.size&&!v.link&&!v.call&&closed.has(v.lane)&&distance(v,player)>30){place(v,player,false);continue;}
        drive(v,dt,player,events);
        if(!v.solid)stepAside(v,dt,player,.45);
        if(v.missed>0)v.missed-=dt;
        // Passing close at speed without touching.
        const dx=v.x-player.x,dz=v.z-player.z,sp=Math.hypot(player.vx,player.vz);
        if(sp>11&&!(v.missed>0)&&Math.abs(dx)+Math.abs(dz)<9){
          const along=dx*player.fx+dz*player.fz,across=Math.abs(-dx*player.fz+dz*player.fx)-(v.width+(player.width??1.86))/2,rel=Math.hypot(player.vx-v.v*v.fx,player.vz-v.v*v.fz);
          if(Math.abs(along)<1.2&&across>-.05&&across<1&&rel>7){v.missed=6;events.push({type:'miss',x:v.x,z:v.z,gap:across});}
        }
      }
    },
    // The player's horn: the timid move over, the asleep wake up, the hot-headed answer.
    hoot(player){
      for(const v of cars){
        if(!v.on||v.knock||!v.way)continue;const dx=v.x-player.x,dz=v.z-player.z,d=Math.hypot(dx,dz);if(d>24)continue;const front=dx*player.fx+dz*player.fz>d*.6;
        if(front){v.lag=Math.min(v.lag,.2);if(v.way.nerve<.5&&v.way.heat<.6)v.yields=5;}
        if(v.way.heat>.7&&v.hushed<=.5){v.hushed=.7;v.answer=true;}
      }
    }
  };
}
