// What goes on in the parks and on the sports grounds near the player: children on the swings and
// the slide, neighbours dancing or doing tai chi together, chess in the shelter, people on the
// benches, joggers on the path, basketball, laps on the school track and a game of baseball
// (baseball.js). Everybody here is one of the town's walkers with `play` set: town.js leaves
// where they go to the scene they belong to, while falls, fright and what they shout at a horn
// work as for anyone else. Plain numbers only, so it runs under node.
import {distance} from '../sanchong/courses.js';
import {knockDown} from './knock.js';
import {makeBaseball} from './baseball.js';
import {during,onHolidays} from '../city/clock.js';
import {SCENES as TURF,makeTurf} from './turf.js';
import {SCENES as STALLS,stallSpots} from './stalls.js';
import {SCENES as ICONS,makeIcons} from './icons.js';

const TAU=Math.PI*2,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
export const dice=id=>{let a=Math.imul(id+11,0x6d2b79f5)>>>0;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};};
// The way somebody faces to look along (dx, dz).
export const facing=(dx,dz)=>Math.atan2(-dx,-dz);
// A thing's own frame, as meshKit draws it: +x along it, +z out of its front.
const frameOf=t=>{const c=Math.cos(t.yaw),s=Math.sin(t.yaw);return (x,z)=>({x:t.x+x*c+z*s,z:t.z-x*s+z*c});};

// ---- The scenes. Each gets a stage s: s.t seconds since it began, s.r a die of its own,
// s.join(kind, options) somebody new, s.prop(look) a thing; it returns what to do every step.
// Whoever has joined goes where `to` says: {x, z, yaw, y, speed, move, rail}; on rails they are
// simply there, otherwise they walk or run over.
const PARENT=['passer','ol','uncle','shopper','college'];
const SCENES={
  swing(s,t){
    const at=frameOf(t),front=t.yaw+Math.PI,L=2.3,out=[];
    for(const [i,x] of [-.9,.9].entries()){
      const p=at(x,0),seat=s.prop({prop:'swing',with:[[0xe0483a,0x2f6fb3,0xf2c12b][(t.id+i)%3]]});Object.assign(seat,p,{y:L,yaw:front});
      const child=s.dark||s.r()<.22?null:s.join(s.r()<.6?'kid':'pupil',{seat:1}),push=child&&s.r()<.55?s.join(s.pick(PARENT),{hands:0}):null;out.push({p,seat,child,push,big:.34+s.r()*.36,off:s.r()*2.72,behind:at(x,-1.45-.2),side:i?1:-1});
    }
    return ()=>{for(const o of out){
      const there=o.child?.here,w=TAU/2.72,c=(s.t+o.off)*w,A=there?Math.min(1,o.child.since/14)*(o.push?.here?o.big+.12:o.big):.03,a=-A*Math.cos(c),fast=Math.sin(c);o.seat.tilt=a;
      if(o.child){
        const low=L-(.5-.86*o.child.tall)+.03;
        o.child.to=there?{x:o.p.x-Math.sin(front)*low*Math.sin(a),z:o.p.z-Math.cos(front)*low*Math.sin(a),y:L-low*Math.cos(a),yaw:front,tilt:a,rail:true,move:'swing'}:{...o.p,yaw:front,speed:2.4};
        // Legs out on the way forward, tucked under on the way back.
        o.child.bend=there?q=>{q[0]=0;q[10]=q[11]=.75-.75*fast;q[8]=q[9]=1.45+.12*fast;q[3]=-.18*fast;}:null;
      }
      if(o.push)o.push.to={...o.behind,yaw:front,speed:1.3,move:there?'shove':'look',clock:s.t+o.off};
    }};
  },
  slide(s,t){
    if(s.dark)return null;const at=frameOf(t),n=2+Math.floor(s.r()*2),T=5.2*n,kids=Array.from({length:n},()=>s.join(s.r()<.65?'kid':'pupil')),watch=s.r()<.7?s.join(s.pick(PARENT)):null,q=at(-2.9,2.2);
    // Up the steps, across, down, and round the side to the back again. [seconds, x, y, z]
    const Q=(T-8)/5.2*.55,way=[[0,0,0,-2.35],[1.7,0,1.42,-.85],[2.4,0,1.42,.35],[2.9,0,1.42,.72],[4.1,0,.22,3.3],[4.7,0,0,3.75],[5.7,-1.9,0,2.4],[7,-1.9,0,-1.6],[7.7,-.6,0,-2.9-Q],[8,0,0,-2.35-Q],[T,0,0,-2.35]];
    return ()=>{
      kids.forEach((w,i)=>{
        const c=(s.t+i*T/n)%T;let k=1;while(k<way.length-1&&way[k][0]<c)k++;const a=way[k-1],b=way[k],u=clamp((c-a[0])/(b[0]-a[0]),0,1),p=at(mix(a[1],b[1],u),mix(a[3],b[3],u)),d=at(b[1]+(b[1]-a[1])*.001,b[3]),e=at(a[1],a[3]);
        const down=c>2.7&&c<4.15,up=c<1.7,wait=c>8,turn=wait?t.yaw+Math.PI:facing(d.x-e.x,d.z-e.z);
        if(!w.here&&!wait){w.to={...at(-1.2-i*.5,-3),yaw:turn,speed:2.6,hold:true};return;}
        w.to={...p,y:mix(a[2],b[2],u)+(down?.32-.86*w.tall+.05:0),yaw:turn,rail:true,move:down?'slide':up?'climb':wait?(i%2?'cheer':'look'):'',clock:s.t};
      });
      if(watch)watch.to={...q,yaw:facing(t.x-q.x,t.z-q.z),speed:1.2,move:s.t%17<6?'film':s.t%17<9?'clap':'nodding'};
    };
  },
  bench(s,t){
    const f=t.yaw+Math.PI,at=frameOf(t),two=s.r()<.45,a=s.join(s.pick(['uncle','granny','elder','student','ol','passer','tourist','office','college']),{seat:1}),b=two?s.join(s.pick(['granny','uncle','shopper','student','passer','pupil']),{seat:1}):null,does=two?'sitchat':s.pick(['sitphone','nap','read','feed','sit','sitphone']);
    const birds=does==='feed'?Array.from({length:s.small?3:6},()=>({...s.prop({prop:'bird'}),a:s.r()*TAU,d:.4+s.r()*1.1,hop:s.r()*3})):[];
    const flock=birds.map(b=>s.props.find(p=>p.key===b.key)),mid=at(0,1.7);
    return ()=>{
      const sit=(w,x,move)=>{const p=at(x,.06);w.to=w.here?{...p,yaw:f,seat:.47,rail:true,move,clock:s.t+x*3}:{...at(x,.55),yaw:f,speed:1.1};};
      sit(a,two?-.4:0,does);if(b)sit(b,.4,s.t%9<5?'sit':'sitchat');
      if(b&&a.to.rail&&b.to.rail)b.bend=q=>{q[5]=-Math.abs(q[5])-.3;};
      // Pigeons peck about and hop; a car close by sends them up.
      flock.forEach((p,i)=>{const o=birds[i],k=(s.t+o.hop)%2.6;if(k<.02)o.a+=1.3;const up=s.fright?s.fright*(2+i*.3):0;p.x=mid.x+Math.sin(o.a+k*.25)*(o.d+up*2);p.z=mid.z+Math.cos(o.a+k*.25)*(o.d+up*2);p.y=k>2.3?Math.sin((k-2.3)/.3*Math.PI)*.12+up*2:up*2;p.yaw=o.a*3;p.tilt=k<1.4?-.45*Math.max(0,Math.sin(k*9)):0;});
    };
  },
  shelter(s,t){
    const at=frameOf(t),seats=[[-.9,0],[.9,0]].map(([x,z])=>({p:at(x,z),yaw:facing(t.x-at(x,z).x,t.z-at(x,z).z),w:s.join(s.pick(['uncle','elder','uncle','angler']),{seat:1})})),look=Array.from({length:s.small?1:3},(_,i)=>{const p=at([.15,-.75,.8][i],[1.55,-1.5,-1.45][i]);return {p,w:s.join(s.pick(['uncle','granny','passer','chief']))};});
    // Under a roof nobody puts an umbrella up.
    for(const o of [...seats,...look])o.w.mind.prepared=false;
    return ()=>{for(const [i,o] of seats.entries())o.w.to=o.w.here?{...o.p,yaw:o.yaw,seat:.46,rail:true,move:'chess',clock:s.t+i*3.5}:{...o.p,yaw:o.yaw,speed:1.1};
      for(const [i,o] of look.entries())o.w.to={...o.p,yaw:facing(t.x-o.p.x,t.z-o.p.z),speed:1.1,move:(s.t+i*4)%13<8?'peek':'tell'};};
  },
  gym(s,t){
    const at=frameOf(t),list=[[-1.3,'waist'],[.2,'stride'],[1.5,'wheel']].filter(()=>s.r()<.72).map(([x,move])=>({p:at(x,.78),move,w:s.join(s.pick(['granny','uncle','elder','runner','muscle','passer']),{hands:0})}));
    return ()=>{for(const o of list)o.w.to={...o.p,yaw:t.yaw,speed:1.1,move:o.move,clock:s.t};};
  },
  // Round and round the park on its path.
  ring(s,t){
    const at=[0],P=t.points;for(let i=1;i<P.length;i++)at.push(at[i-1]+distance(P[i-1],P[i]));const L=at.at(-1),place=(u,side)=>{let i=1;while(i<P.length-1&&at[i]<u)i++;const a=P[i-1],b=P[i],d=at[i]-at[i-1]||1,k=clamp((u-at[i-1])/d,0,1),fx=(b.x-a.x)/d,fz=(b.z-a.z)/d;return {x:mix(a.x,b.x,k)-fz*side,z:mix(a.z,b.z,k)+fx*side,fx,fz};};
    const who=Array.from({length:s.small?2:Math.min(6,2+Math.floor(L/45))},(_,i)=>{const kind=['runner','dogwalker','parent','runner','elder','scout'][(i+t.id)%6];return {w:s.join(kind),u:s.r()*L,dir:s.r()<.6?1:-1,v:kind==='runner'?2.5+s.r()*.6:kind==='elder'?.55:.95+s.r()*.25};});
    return dt=>{for(const o of who){
      if(o.w.here&&!o.w.shy)o.u+=o.dir*o.v*dt;if(t.closed)o.u=(o.u%L+L)%L;else if(o.u<0||o.u>L){o.u=clamp(o.u,0,L);o.dir*=-1;}
      const p=place(o.u,.45*o.dir);o.w.to={x:p.x,z:p.z,yaw:facing(p.fx*o.dir,p.fz*o.dir),speed:o.v*1.3+.2};
    }};
  },
  // Somebody flies a kite from the path, a child looking on; the kite itself is in city/aloft.js.
  kite(s,t){
    if(s.dark)return null;const w=s.join(s.pick(['uncle','parent','college','elder']),{hands:0}),kid=s.r()<.7?s.join(s.r()<.5?'kid':'pupil'):null,yaw=facing(.62,.5);
    return ()=>{w.to={x:t.x+Math.sin(s.t*.23)*.5,z:t.z+Math.cos(s.t*.19)*.5,yaw,speed:1,face:true,move:'strum'};if(kid)kid.to={x:t.x+1.1,z:t.z-.9,yaw,speed:1.6,move:s.t%15<5?'cheer':'look'};};
  },
  plaza(s,t){return PLAZA[t.what](s,t);},
  // Children and students run laps behind the school railing.
  track(s,t){
    const lap=[t.line.at(-1),...t.line].map(p=>({x:t.x+(p.x-t.x)*.9,z:t.z+(p.z-t.z)*.86})),who=Array.from({length:s.small?3:7},(_,i)=>({w:s.join(['student','pupil','runner','striker','pupil','student','coach'][i],{gear:g=>!['pack','bigpack'].includes(g)}),v:2.4+s.r()*1.1,off:i*4+s.r()*6}));
    const at=[0];for(let i=1;i<lap.length;i++)at.push(at[i-1]+distance(lap[i-1],lap[i]));const L=at.at(-1);
    return dt=>{for(const [n,o] of who.entries()){o.off+=(o.w.here&&!o.w.shy?o.v:0)*dt;const u=o.off%L;let i=1;while(i<lap.length-1&&at[i]<u)i++;const a=lap[i-1],b=lap[i],k=clamp((u-at[i-1])/(at[i]-at[i-1]||1),0,1),m=1-n%3*.05,x=mix(a.x,b.x,k),z=mix(a.z,b.z,k);o.w.to={x:t.x+(x-t.x)*m,z:t.z+(z-t.z)*m,yaw:facing(b.x-a.x,b.z-a.z),speed:o.v*1.3+.2};}};
  },
  hoops:basketball,ball:makeBaseball,...TURF,...STALLS,...ICONS
};
const rows=(n,wide,gap)=>Array.from({length:n},(_,i)=>[(i%wide-(Math.min(n,wide)-1)/2)*gap,Math.floor(i/wide)*gap]);
// A group doing the same thing at the same time behind whoever shows how.
const together=(kinds,move,n,{gap=1.6,speaker=false,wide=3}={})=>(s,t)=>{
  const at=frameOf(t),size=s.small?Math.min(n,5):n,who=[[0,1.9],...rows(size-1,wide,gap).map(([x,z])=>[x,-z])].map(([x,z],i)=>({p:at(x,z+(t.r>6?1:.4)),w:s.join(s.pick(kinds),{hands:0}),late:i?s.r()*.12:0,lead:!i})),box=speaker?s.prop({prop:'speaker'}):null;
  if(box)Object.assign(box,at(1.5,2.4+(t.r>6?1:.4)),{yaw:t.yaw+Math.PI});
  return ()=>{for(const o of who)o.w.to={...o.p,yaw:o.lead?t.yaw:t.yaw+Math.PI,speed:1.3,move,clock:s.t-o.late};};
};
const crowdRound=(s,t,at,n,r,front)=>Array.from({length:n},(_,i)=>{const a=(i+.5)/n*2.2-1.1,p=at(Math.sin(a)*r,front+Math.cos(a)*r);return {p,w:s.join(s.pick(['passer','student','tourist','ol','shopper','kid','college','streamer','pupil','granny']))};});
const PLAZA={
  dance:together(['shopper','granny','ol','passer','chief'],'steps',9,{speaker:true}),taichi:together(['taichi'],'taichi',7),yoga:together(['yogi'],'yoga',6,{gap:1.9}),
  tag(s,t){
    // It runs after the nearest; touched, that one is it.
    const n=s.small?4:6,R=t.r-.8,who=Array.from({length:n},(_,i)=>({x:t.x+Math.sin(i)*R*.6,z:t.z+Math.cos(i)*R*.6,a:s.r()*TAU,w:s.join(s.r()<.5?'kid':'pupil',{gear:g=>g!=='pack'})}));let it=0,rest=2;
    return dt=>{
      rest=Math.max(0,rest-dt);const c=who[it];let prey=null,best=99;for(const o of who)if(o!==c){const d=distance(o,c);if(d<best){best=d;prey=o;}}
      for(const o of who){
        let dx,dz,v;const ox=(t.x-o.x)/R,oz=(t.z-o.z)/R,out=Math.hypot(ox,oz);
        if(o===c){dx=prey.x-o.x;dz=prey.z-o.z;v=rest?0:3.15;}
        else{const d=distance(o,c),near=clamp(1.6-d/4,0,1);o.a+=(s.r()-.5)*dt*9;dx=(o.x-c.x)/(d||1)*near*2+Math.sin(o.a);dz=(o.z-c.z)/(d||1)*near*2+Math.cos(o.a);if(out>.65){const k=(out-.65)*7;dx+=ox*k-oz*k*.8;dz+=oz*k+ox*k*.8;}v=near>.2?2.95:1.2;}
        const l=Math.hypot(dx,dz)||1;if(o.w.here&&!o.w.shy){o.x+=dx/l*v*dt;o.z+=dz/l*v*dt;const d=distance(o,t);if(d>R){o.x=t.x+(o.x-t.x)*R/d;o.z=t.z+(o.z-t.z)*R/d;}}
        o.yaw=v?facing(dx,dz):o.yaw??0;o.w.to={x:o.x,z:o.z,yaw:o.yaw,speed:3.4,rail:o.w.here,move:rest&&o===c?'pant':rest&&best<6&&v<2?'laugh':''};
      }
      if(!rest&&best<.75&&c.w.here&&prey.w.here){it=who.indexOf(prey);rest=1.6;s.say(prey.w,s.pick(['換你當鬼！','抓到了！','不算不算！','再來一次！']));}
    };
  },
  hacky(s,t){
    const n=s.small?3:5,r=1.7,who=Array.from({length:n},(_,i)=>{const a=i/n*TAU;return {p:{x:t.x+Math.sin(a)*r,z:t.z+Math.cos(a)*r},yaw:a,w:s.join(s.pick(['student','uncle','college','striker','passer','pupil']),{gear:g=>!['pack','trolley','handbag'].includes(g)}),kick:0};}),bird=s.prop({prop:'shuttle'});let from=0,to=1,u=0;
    return dt=>{
      u+=dt/.95;if(u>=1){u=0;from=to;to=(to+1+Math.floor(s.r()*(n-1)))%n;who[from].kick=.45;if(s.r()<.05)s.say(who[to].w,s.pick(['接好！','漂亮！','哎唷！']));}
      const a=who[from],b=who[to],foot=o=>({x:o.p.x+(t.x-o.p.x)*.28,z:o.p.z+(t.z-o.p.z)*.28}),A=foot(a),B=foot(b);Object.assign(bird,{x:mix(A.x,B.x,u),z:mix(A.z,B.z,u),y:.45+4*u*(1-u)*1.55,yaw:u*6});
      for(const o of who){o.kick-=dt;o.w.to={...o.p,yaw:o.yaw,speed:1.4,move:o.kick>0?'kick':o===b&&u>.45?'ready':'',clock:.45-o.kick,len:.8};}
    };
  },
  busker(s,t){
    const at=frameOf(t),p=at(0,-1.4),w=s.join('busker'),all=crowdRound(s,t,at,s.small?4:8,2.9,-1.4),box=s.prop({prop:'speaker'});Object.assign(box,at(-1.1,-1.7),{yaw:t.yaw+Math.PI});
    return ()=>{w.to={...p,yaw:t.yaw+Math.PI,speed:1,move:'strum'};const c=s.t%46;for(const [i,o] of all.entries())o.w.to={...o.p,yaw:facing(p.x-o.p.x,p.z-o.p.z),speed:1.2,move:c>40?'clap':i%4===1?'film':i%4===2?'nodding':i%4===3?'listen':'look',clock:s.t+i};if(c>40&&c<40.02)s.say(all[0].w,'安可！安可！');};
  },
  troupe(s,t){
    // The temple's dancing princes with their drums.
    const at=frameOf(t),n=s.small?2:3,p=Array.from({length:n},(_,i)=>({p:at((i-(n-1)/2)*2,0),w:s.join('prince')})),d=Array.from({length:s.small?1:3},(_,i)=>({p:at((i-1)*1.5,-2.2),w:s.join('drummer')})),all=crowdRound(s,t,at,s.small?3:7,3.6,0);
    return ()=>{for(const o of p)o.w.to={x:o.p.x+Math.sin(s.t*.6)*.8*Math.cos(t.yaw),z:o.p.z-Math.sin(s.t*.6)*.8*Math.sin(t.yaw),yaw:t.yaw+Math.PI+Math.sin(s.t*.9)*.6,speed:1.4,move:'dance',clock:s.t};for(const o of d)o.w.to={...o.p,yaw:t.yaw+Math.PI,speed:1,move:'beat',clock:s.t};
      for(const [i,o] of all.entries())o.w.to={...o.p,yaw:facing(t.x-o.p.x,t.z-o.p.z),speed:1.2,move:i%3===0?'film':i%3===1?'clap':'cheer',clock:s.t+i*.4};};
  }
};
export const PLAZAS=Object.freeze(['dance','tag','taichi','hacky','busker','yoga','troupe']);

// ---- Half a basketball court: two small teams, passes, shots, rebounds.
function basketball(s,t){
  const at=frameOf(t),hoop=at(0,1.2),n=s.small?2:3,shirts=[0xd9532f,0x3f6fb0],team=k=>Array.from({length:n},()=>s.join('hooper',{gear:g=>g!=='ball',wear:{top:shirts[k],bottom:shirts[k]}})),sides=[team(0),team(1)],ball=s.prop({prop:'ball',with:[.13,0xd8742c,0x33241c]}),deep=Math.min(8.5,t.long*.42),wide=Math.min(5,t.wide*.42);
  let has=0,holder=0,mode='play',u=0,A={},B={},T=1,left=3,good=false;const spots=Array.from({length:n},(_,i)=>({x:(i-(n-1)/2)*wide*.9,z:deep*.8,gx:0,gz:0,next:0})),me=()=>sides[has][holder];
  const fly=(from,to,sec,h)=>{A=from;B=to;T=sec;u=0;B.h=h;};
  return dt=>{
    const attack=sides[has],guard=sides[1-has],ready=[...attack,...guard].every(w=>w.here||w.shy);
    spots.forEach((p,i)=>{if((p.next-=dt)<0){p.next=1.2+s.r()*2;p.gx=(i-(n-1)/2)*wide*.85+(s.r()-.5)*2.4;p.gz=3+s.r()*(deep-3);}const d=Math.hypot(p.gx-p.x,p.gz-p.z),v=Math.min(d,(i===holder?2.3:3)*dt);if(d>.01&&!(mode==='shot'&&i===holder)){p.x+=(p.gx-p.x)/d*v;p.z+=(p.gz-p.z)/d*v;}});
    attack.forEach((w,i)=>{const p=at(spots[i].x,spots[i].z),mine=i===holder&&mode==='play';w.to={...p,yaw:facing(hoop.x-p.x,hoop.z-p.z),speed:3.6,face:mine||mode!=='play',move:i===holder&&mode==='shot'?'dunk':mine?'dribble':i===holder&&mode==='pass'?'pass':'guard',clock:mode==='shot'||mode==='pass'?u*T:s.t,len:.8};});
    guard.forEach((w,i)=>{const o=spots[i],p=at(mix(o.x,0,.26),mix(o.z,1.2,.26)),q=at(o.x,o.z);w.to={...p,yaw:facing(q.x-p.x,q.z-p.z),speed:3.3,face:true,move:i===holder&&mode==='shot'?'reach':'guard'};});
    if(!ready){ball.y=.13;return;}
    if(mode==='play'){
      const w=me(),b=Math.abs(Math.cos((s.t)*5.2)),c=Math.cos(w.yaw),q=Math.sin(w.yaw);Object.assign(ball,{x:w.x+.3*c-.42*q,z:w.z-.3*q-.42*c,y:.13+.66*b});
      if((left-=dt)<0){const o=spots[holder];
        if(n>1&&s.r()<.5){const next=(holder+1+Math.floor(s.r()*(n-1)))%n,to=sides[has][next];mode='pass';fly({x:ball.x,z:ball.z,y:1.2},{w:to,y:1.2},.55,.35);u=0;left=next;}
        else{good=s.r()<.5;mode='shot';const rim=at(0,1.2);fly({x:w.x-.2*q,z:w.z-.2*c,y:2.1},{x:rim.x+(good?0:.22),z:rim.z,y:3.08},.35+Math.hypot(o.x,o.z-1.2)*.09,1.5);u=-.3/T;}}
    }else{
      u+=dt/T;const e=B.w??B,k=clamp(u,0,1);if(u<0){const w=me();Object.assign(ball,{x:w.x,z:w.z,y:1.4+(u+.3/T)*T*2.2});}else Object.assign(ball,{x:mix(A.x,e.x,k),z:mix(A.z,e.z,k),y:mix(A.y,B.y,k)+4*k*(1-k)*B.h});
      if(u>=1){
        if(mode==='pass'){holder=left;mode='play';left=1.5+s.r()*2.5;}
        else if(mode==='shot'){if(good){s.say(me(),s.pick(['進啦！','空心！','好球！']));}else if(s.r()<.4)s.say(me(),'差一點！');const p=at((s.r()-.5)*2.5,good?1.4:2.6+s.r()*1.5);mode='drop';fly({x:ball.x,z:ball.z,y:3},{...p,y:.13},.75,good?0:.5);}
        else{// Whoever is nearest takes it; the other side attacks after a basket.
          let best=9e9,k=0,i=0;for(const a of [0,1])sides[a].forEach((w,j)=>{const d=distance(w,ball)+(good&&a===has?9:0);if(d<best){best=d;k=a;i=j;}});if(k!==has){has=k;const from=sides[k];spots.forEach((p,j)=>{const w=from[j],c=Math.cos(t.yaw),q=Math.sin(t.yaw),dx=w.x-t.x,dz=w.z-t.z;p.x=dx*c-dz*q;p.z=dx*q+dz*c;p.next=0;});}
          holder=i;mode='catch';fly({x:ball.x,z:ball.z,y:.13},{w:sides[has][i],y:.8},.5,.6);left=2+s.r()*3;if(good)good=false;}
        if(mode==='catch'&&u>=1){mode='play';}
      }
    }
  };
}

// ---- Where something can go on. layout: the town's grounds.
export function playSpots(grounds){
  const spots=[];
  for(const g of grounds){
    if(g.kind==='park'&&g.plan?.things.length){
      for(const t of g.plan.things)if(['swing','slide','shelter','gym'].includes(t.thing)||t.thing==='bench'&&(g.id*7+t.id*5)%5<2)spots.push({...t,kind:t.thing,id:g.id*40+t.id,weight:{swing:0,slide:1,shelter:3,gym:4,bench:6}[t.thing]});
      const {plaza,ring}=g.plan;if(ring&&ring.points.length>8&&g.area>2600&&g.id%3!==1)spots.push({...ring.points[Math.floor(ring.points.length*.3)],kind:'kite',id:g.id*40+37,weight:3});if(plaza&&plaza.r>2.6)spots.push({...plaza,yaw:(g.id*1.7)%TAU,kind:'plaza',what:PLAZAS[g.id%PLAZAS.length],id:g.id*40+38,weight:2});
      if(ring&&ring.points.length>8)spots.push({x:g.x,z:g.z,points:ring.points,closed:ring.closed,kind:'ring',id:g.id*40+39,weight:5,wide:Math.sqrt(g.area)*.4});
    }
    if(g.kind==='track'&&g.area>900)spots.push({x:g.x,z:g.z,line:g.line,kind:'track',id:g.id*40,weight:3,wide:Math.sqrt(g.area)*.5});
    if(g.kind==='pitch'){const h=hoopsOf(g);if(h)spots.push({...h,kind:'hoops',id:g.id*40,weight:1,wide:h.wide});}
    if(g.kind==='ball'&&g.field)spots.push({...g.field,kind:'ball',id:g.id*40,line:g.line,weight:-1,wide:30});
  }
  return spots;
}
// Where a court has its hoops: along its longest side, if it is the size for it (campus.js draws them).
export function hoopsOf(g){
  let best=null;g.line.forEach((p,i)=>{const q=g.line[(i+1)%g.line.length],l=distance(p,q);if(!best||l>best.l)best={l,p,q};});if(!best||best.l<17||best.l>36||g.area/best.l<9)return null;
  const ux=(best.q.x-best.p.x)/best.l,uz=(best.q.z-best.p.z)/best.l,e=g.id%2?1:-1;return {x:g.x+ux*e*(best.l/2-.7),z:g.z+uz*e*(best.l/2-.7),yaw:Math.atan2(ux,uz)+(e>0?Math.PI:0),long:best.l,wide:g.area/best.l};
}

// What is not to be seen everywhere: one of each at a time. god: a god out and about, talk: the three
// who stand in the road, gang: the 8+9. rest: seconds before the next, once one is left behind.
export const ONE={march:'god',parade:'god',gossip:'talk',brawl:'gang',hangout:'gang'},REST={god:150,talk:100,gang:0};
// Processions only on days off, in the afternoon; the talkers in the morning and around supper; the
// 8+9 from the afternoon into the night; the dancing and the slow exercises early and after supper.
export const hours=(kind,what)=>ONE[kind]==='god'?onHolidays()&&during(840,1080):ONE[kind]==='talk'?during(360,660)||during(960,1260):ONE[kind]==='gang'?during(900,180):!['dance','taichi','yoga'].includes(what)||during(300,600)||during(1140,1260);

// walkers: the town's own list, joined by whoever plays. most: how many at once.
export function makePlay({grounds,walkers,cast,reach,layout=null,world=null,markets=null,runs=[],cars=[],most=60,small=false,one=ONE}){
  const spots=playSpots(grounds),ready={},stalls=markets&&stallSpots(markets),turf=layout?.marks&&layout.roadNear&&world?makeTurf({layout,world,kids:spots.filter(s=>['swing','slide','track'].includes(s.kind)||s.what==='tag')}):null,icons=turf?makeIcons({layout,world,runs}):null,events=[],live=new Map(),props=[];let key=0,time=0,near=[],looked=-1,level=1,dark=false,knocks=null;
  function open(spot){
    const r=dice(spot.id),s={t:0,r,small,dark,spot,cast:[],props:[],fright:0,pick:l=>l[Math.floor(r()*l.length)],say:(w,text)=>{
        if((spot.kind==='gossip'||spot.kind==='hangout')&&w.on&&!w.fall)events.push({type:'murmur',x:w.x,z:w.z,who:w.id});
        return cast.tell(w,text);
      },fall:(w,v,dx,dz)=>{if(w.nimble)return;w.mind.tumble=true;knockDown(w,v,dx,dz,r);},
      wear:cast.wear,harm:cast.harm,spill:cast.spill,bleed:w=>{s.pools.push({w,t:1.1});},pools:[],sound:(p,force)=>events.push({type:'whack',x:p.x,z:p.z,force}),beat:(p,n)=>events.push({type:'drum',x:p.x,z:p.z,n,troupe:spot.what}),player:null,
      // Does a vehicle of the town stand here?
      busy:(x,z,r)=>cars.some(v=>{if(!v.on)return false;const dx=x-v.x,dz=z-v.z;return Math.abs(dx*v.fx+dz*v.fz)<v.length/2+r&&Math.abs(dz*v.fx-dx*v.fz)<v.width/2+r;}),
      // Taken away by the ambulance: back after a while, seen to.
      gone(w){w.on=false;w.fetch=false;w.away=32+r()*12;},
      join(kind,{seat=0,hands=1,gear=null,wear=null,drop=null,add=null,be=null}={}){
        const person=cast.make(50000+spot.id*31+s.cast.length*7+s.round*3,kind),m=person.mind;if(!hands){m.carry='';m.hands=false;}if(!hands||seat)person.wears.gear=person.wears.gear.filter(([n])=>!['trolley','briefcase','handbag','bags','cane','dumbbells','umbrella','scrap','stroller','suitcase','books','board','papers','letters','folder','groceries','boombox','tote','placard','pipe'].includes(n));
        if(drop){person.wears.gear=person.wears.gear.filter(([n])=>!drop.includes(n));m.carry='';}if(add)person.wears.gear=[...person.wears.gear,...add];if(seat)m.carry='';if(gear){person.wears.gear=person.wears.gear.filter(([n])=>gear(n));m.carry='';}if(wear)Object.assign(person.wears,wear);if(be)Object.assign(person,be);
        const w={id:9000+key++,on:true,play:s,x:spot.x,z:spot.z,yaw:0,y:0,side:0,push:0,mode:'play',wait:0,run:false,hx:0,hz:0,fall:null,notice:0,phase:0,tint:0xffffff,...person,still:true,idleKind:m.idle,here:true,since:9,shy:0,to:null};
        m.idle='';s.cast.push(w);return w;
      },
      prop(look){const p={on:true,x:spot.x,z:spot.z,y:0,yaw:0,tilt:0,wears:look,key:key++};s.props.push(p);return p;}};
    s.round=Math.floor(time/600);s.run=SCENES[spot.kind](s,spot);if(!s.run)s.run=()=>{};
    for(const w of s.cast){cast.settle(w);w.mind.idle='';}
    s.run(0);for(const w of s.cast)if(w.to){w.x=w.to.x;w.z=w.to.z;w.yaw=w.to.yaw??0;}s.run(0);for(const w of s.cast)w.since=9+r()*9;
    walkers.push(...s.cast);props.push(...s.props);live.set(spot,s);return s;
  }
  function close(spot){const s=live.get(spot);if(!s)return;live.delete(spot);s.dead=true;const g=one[spot.kind];if(g)ready[g]=time+REST[g];for(const w of s.cast){w.on=false;const i=walkers.indexOf(w);if(i>=0)walkers.splice(i,1);}for(const p of s.props){p.on=false;const i=props.indexOf(p);if(i>=0)props.splice(i,1);}}
  // The nearest scenes first; swings and slides before benches at the same distance.
  function choose(player){
    const far=p=>Math.max(0,distance(p,player)-(p.wide??0)*.5);near=[...spots,...turf?.near(player,reach,looked<0?99:2)??[],...icons?.near(player,reach,looked<0?99:1)??[],...stalls?.(player,reach*.62)??[]].filter(p=>distance(p,player)<reach+(p.wide??0)&&(!cast.rain||p.kind==='shelter'||p.roof)&&(live.has(p)||hours(p.kind,p.what))).sort((a,b)=>far(a)+a.weight*(small?7:5)-far(b)-b.weight*(small?7:5));
    let room=Math.round(most*Math.min(1,level));const keep=new Set(),taken=new Set([...live.keys()].filter(p=>near.includes(p)).map(p=>one[p.kind]));for(const p of near){const g=one[p.kind],s=live.get(p);if(g){if(!s&&(taken.has(g)||time<(ready[g]??0)))continue;taken.add(g);}const n=s?s.cast.length:p.n?p.n:p.kind==='ball'?small?15:24:p.kind==='bench'?1:p.kind==='march'?small?7:10:p.kind==='gossip'?3:p.kind==='brawl'||p.kind==='parade'?small?6:8:4;if(n>room)continue;room-=n;keep.add(p);}
    for(const p of [...live.keys()])if(!keep.has(p)&&(cast.rain&&!p.roof||!near.includes(p)||distance(p,player)>20))close(p);
    // One new scene at a time, except on arrival.
    let made=0;for(const p of keep)if(!live.has(p)&&walkers.filter(w=>w.play).length<most+6){open(p);if(looked>=0&&++made>1)break;}
  }
  function move(s,w,dt,player){
    if(!w.on){if(w.away&&(w.away-=dt)<0){const a=Math.atan2(s.spot.x-player.x,s.spot.z-player.z);Object.assign(w,{on:true,away:0,x:s.spot.x+Math.sin(a)*9,z:s.spot.z+Math.cos(a)*9,here:false,stray:0,y:0});cast.settle(w);w.mind.idle='';cast.patch(w);}return;}
    const to=w.to,speed=Math.hypot(player.vx,player.vz),dx=w.x-player.x,dz=w.z-player.z,d=Math.hypot(dx,dz);
    cast.step(w,dt,player,walkers,w.id);
    if(w.fall){w.y=0;w.seat=undefined;w.tilt=0;w.snap=false;w.here=false;w.bend=null;w.moves=null;knocks.stepPerson(w,dt,player);return;}
    // A vehicle bearing down on them: out of its way, and back when it has gone.
    let danger=false;if(d<15&&speed>2.5){const ux=player.vx/speed,uz=player.vz/speed,along=dx*ux+dz*uz,across=-dx*uz+dz*ux;danger=along>-1.5&&along<(speed*1.05+3)*(w.calm?.6:1)&&Math.abs(across)<2.5;if(danger&&!w.shy){const k=across<0?-1:1;w.flee={x:w.x-uz*k*4.5,z:w.z+ux*k*4.5};}}
    if(danger)w.shy=1.6;else w.shy=Math.max(0,w.shy-dt);w.run=w.shy>.9;
    if(w.shy){w.here=false;w.seat=undefined;w.y=0;w.tilt=0;w.snap=false;w.bend=null;w.moves=null;if(danger||w.shy>1)knocks.walk(w,w.flee.x,w.flee.z,dt,4.6);else w.yaw+=wrap(facing(-dx,-dz)-w.yaw)*Math.min(1,dt*6);return;}
    if(!to)return;
    if(to.rail&&w.here){
      w.x=to.x;w.z=to.z;w.y=to.y??0;w.tilt=to.tilt??0;w.seat=to.seat;w.snap=Boolean(to.tilt!==undefined);w.since+=dt;w.yaw+=wrap(to.yaw-w.yaw)*Math.min(1,dt*(to.tilt!==undefined?60:9));
    }else{
      w.y=0;w.tilt=0;w.seat=undefined;w.snap=false;const gap=distance(to,w),v=Math.min(to.speed??1.3,gap/dt*.5+.2);
      if(gap>.06){const step=Math.min(gap,v*dt),x=w.x+(to.x-w.x)/gap*step,z=w.z+(to.z-w.z)/gap*step;if(w.here)Object.assign(w,{x,z});else if(knocks.walk(w,to.x,to.z,dt,Math.max(v,1.2))>30){}
        if(gap>.35&&!to.face)w.yaw+=wrap(facing(to.x-w.x,to.z-w.z)-w.yaw)*Math.min(1,dt*9);else w.yaw+=wrap((to.yaw??w.yaw)-w.yaw)*Math.min(1,dt*8);
      }else w.yaw+=wrap((to.yaw??w.yaw)-w.yaw)*Math.min(1,dt*8);
      if(!w.here&&gap<.45&&!to.hold){w.here=true;w.since=0;}else if(!w.here&&(w.stray=(w.stray??0)+dt)>14&&d>25){w.x=to.x;w.z=to.z;w.here=true;w.since=0;}
      if(w.here)w.stray=0;
    }
    const busy=to.move&&(w.here||to.face)&&(distance(to,w)<.6||to.rail||to.face);w.moves=busy?{name:to.move,t:to.clock??s.t+w.mind.off,len:to.len??3}:null;
  }
  let roll=5;const r01=()=>(roll=roll*48271%2147483647)/2147483647;
  // A scooter at the kerb goes over when somebody drives into it, and is shoved along.
  function tip(p,dt,player){
    const dx=p.x-player.x,dz=p.z-player.z,v=Math.hypot(player.vx,player.vz),near=Math.hypot(dx,dz)<1.9;
    if(near&&v>1){if(!p.down){p.down=Math.cos(p.yaw)*dx-Math.sin(p.yaw)*dz>0?-1:1;events.push({type:'whack',x:p.x,z:p.z,force:Math.min(9,2+v*.5)});}const d=Math.hypot(dx,dz)||1;p.x+=dx/d*Math.max(0,1.9-d);p.z+=dz/d*Math.max(0,1.9-d);}
    if(p.down){p.roll=(p.roll??0)+(p.down*1.38-(p.roll??0))*Math.min(1,dt*9);p.y=.16*Math.abs(Math.sin(p.roll));}
  }
  return {
    turf,icons,props,live,spots,drain(){return events.splice(0);},get level(){return level;},set level(v){if(v!==level){level=v;looked=Math.min(looked,0);}},set dark(v){if(v!==dark){dark=v;for(const [p] of live)if(['swing','slide'].includes(p.kind))close(p);}},
    clear(){for(const p of [...live.keys()])close(p);for(const g in ready)delete ready[g];looked=-1;near=[];},
    step(dt,player,k){
      knocks=k;time+=dt;cast.trouble.length=0;if(looked<0||time-looked>.5){choose(player);looked=time;}
      for(const s of live.values()){const d=distance(s.spot,player),v=Math.hypot(player.vx,player.vz);s.t+=dt;s.player=player;s.fright=clamp(s.fright+(d<9&&v>3?dt*1.4:-dt*.5),0,1);s.run(dt);for(const w of s.cast)move(s,w,dt,player);if(s.trouble)cast.trouble.push({x:s.spot.x,z:s.spot.z,r:s.spot.r});
        for(let i=s.pools.length-1;i>=0;i--){const q=s.pools[i];if((q.t-=dt)<0){s.pools.splice(i,1);if(q.w.fall)cast.gore.pool(q.w.x-Math.sin(q.w.yaw)*.5,q.w.z-Math.cos(q.w.yaw)*.5,.34+r01()*.2);}}
        for(const p of s.props)if(p.tips)tip(p,dt,player);}
    }
  };
}
