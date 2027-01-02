// The 8+9 of the neighbourhood: where they hang out in front of temples and on car parks, carry
// a god's chair round with drums, and settle things with one another. A quarrel goes the same way
// every time: two groups, words, a brawl with whatever is at hand, somebody shouts that the police
// are coming, and everybody is back on their own side with plasters on. Grown-ups only; whoever
// walks by keeps away. Groups and temples' troupes are made up. The scenes are played by play.js.
// Plain numbers only, so it runs under node.
import {distance} from '../sanchong/courses.js';

const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),facing=(dx,dz)=>Math.atan2(-dx,-dz),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const CREW=['bro','slipper','troupe','boss','inked','sis'];
const frameOf=t=>{const c=Math.cos(t.yaw),s=Math.sin(t.yaw);return (x,z)=>({x:t.x+x*c+z*s,z:t.z-x*s+z*c});};

// ---- Places. Looked for once somebody comes near, when the houses around already stand.
// layout: the town's; world: its walls and poles, as in knock.js; kids: where children play.
const CLOSED=['school','yard','track','pitch','water','ball','park','works','depot','farm','industry'];
// Is there room for something round: no wall, no pole, still inside the town?
export const clearIn=world=>(x,z,r)=>{
  if(world.inside&&!world.inside({x,z})||world.poles?.(x,z,r)?.some(o=>Math.hypot(o.x-x,o.z-z)<r))return false;
  return !world.near(x,z,r).some(b=>{const c=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0),dx=x-b.x,dz=z-b.z;return Math.hypot(Math.max(0,Math.abs(dx*c-dz*n)-(b.hw??b.w/2)),Math.max(0,Math.abs(dx*n+dz*c)-(b.hl??b.d/2)))<r;});
};
export function makeTurf({layout,world,kids=[]}){
  // Besides temples and car parks, a street corner every so often.
  const corners=[],o=layout.outline;if(o?.length){const X=o.map(p=>p.x),Z=o.map(p=>p.z);for(let x=Math.min(...X)+70;x<Math.max(...X);x+=150)for(let z=Math.min(...Z)+70;z<Math.max(...Z);z+=150)if(!world.inside||world.inside({x,z}))corners.push({x,z,name:'',kind:'corner'});}
  const sites=[...(layout.marks??[]).filter(m=>m.kind==='temple'),...(layout.landmarks??[]).filter(l=>l.kind==='palace'||l.kind==='temple'),...(layout.grounds??[]).filter(g=>g.kind==='parking'&&g.area>260),...corners].map((site,i)=>({site,i,spots:null}));
  const clear=clearIn(world);
  // Off the road but in sight of it, and not on ground that belongs to children or behind a fence.
  const good=(x,z,r)=>{const p={x,z};return layout.roadNear(p,r+9)&&!layout.roadNear(p,r-.25)&&!layout.groundOf?.(p,CLOSED)&&clear(x,z,r)&&!trees.some(t=>Math.hypot(t.x-x,t.z-z)<r+.5)&&!kerbs.some(b=>{
    const c=Math.cos(b.yaw),n=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z,u=Math.abs(dx*c-dz*n)-b.w/2,v=Math.abs(dx*n+dz*c-b.d/2-b.at)-b.deep;return Math.max(u,v)<r;});};
  // What stands at the kerb in front of the houses (houses.js) is not a wall: rows of scooters, railings.
  let trees=[],kerbs=[];
  function look(p){const by=q=>Math.abs(q.x-p.x)<48&&Math.abs(q.z-p.z)<48;trees=(layout.trees??[]).filter(by);kerbs=(layout.buildings??[]).filter(by).flatMap(b=>b.look==='main'&&b.strip&&b.strip!=='none'?[{...b,at:1.4,deep:b.strip==='scooters'?.95:.2}]:b.curb?[{...b,at:.5,deep:.45}]:[]);}
  const lineFrom=(x,z,yaw)=>{const ux=Math.sin(yaw),uz=Math.cos(yaw),ends=[-1,1].map(k=>{let d=0;while(d<12&&good(x+ux*k*(d+1),z+uz*k*(d+1),1.15))d++;return d;});return {ux,uz,from:-ends[0],to:ends[1]};};
  function settle(o,taken){
    look(o.site);const {site,i}=o,out=[],want=site.kind==='parking'?i%2?'brawl':'hangout':site.kind==='palace'?'brawl':((l=site.kind==='corner'?['brawl','hangout','hangout','brawl','hangout']:['hangout','parade','brawl','parade','hangout'])=>l[Math.floor(i*.618%1*l.length)])();
    const find=(r,test=()=>true)=>{for(let d=0;d<=26;d+=1.3)for(let k=0,n=d?Math.ceil(d*3)+3:1;k<n;k++){const a=k/n*TAU+i,x=site.x+Math.sin(a)*d,z=site.z+Math.cos(a)*d;if(good(x,z,r)&&!taken.some(s=>distance(s,{x,z})<s.r+r+5)){const q=test(x,z);if(q)return {x,z,...q};}}return null;};
    const put=(kind,p,more)=>{const s={...p,kind,id:900000+i*40+out.length,name:site.name,weight:1,...more};out.push(s);taken.push(s);};
    // No fights within sight of a playground.
    let p=null,R=2.9;const calm=(x,z)=>kids.some(k=>distance(k,{x,z})<34)?null:{};
    if(want==='parade')p=find(1.15,(x,z)=>{for(let k=0;k<6;k++){const l=lineFrom(x,z,k*Math.PI/6);if(l.to-l.from>=9)return {line:l};}return null;});
    if(p)put('parade',p,{r:1.2,yaw:0});
    else if(want==='brawl'&&(p=find(R,calm)??find(R=2.45,calm)))put('brawl',p,{r:R,yaw:i*1.3%TAU,weight:0});
    else if(p=find(1.75)){const c=distance(p,site)>.5?Math.atan2(p.x-site.x,p.z-site.z):i;put('hangout',p,{r:1.75,yaw:c});}
    return out;
  }
  const all=[];
  return {
    all,sites,
    // Everything found near here. New places are worked out as they come into reach, a few at a time.
    near(p,reach,most=2){let n=0;for(const o of sites)if(!o.spots&&distance(o.site,p)<reach+30&&n++<most){o.spots=settle(o,all.filter(s=>distance(s,o.site)<60));all.push(...o.spots);}return all.filter(s=>distance(s,p)<reach);}
  };
}

// ---- What goes on there.
const SMALL_TALK=['兄弟，吃飽沒？','今晚廟口集合','我車剛改好，聽聲音','檳榔要不要？','神轎你扛前面','昨天繞境腳快斷了','等一下去唱歌','排氣管換新的啦','大哥說幾點？','阿嬤叫我回家吃飯'];
const WORDS=['看三小！','你混哪裡的？','再說一次試試看！','我烙人喔！','輸贏啦！','你是在大聲什麼？','來啊！怕你喔！','幹，你踩到我拖鞋！'];
const HITS=['哎喲！','幹！','我的臉！','你來真的？','痛痛痛！'],OVER=['警察來了！快跑！','條子來了，閃！','大哥說好了啦，散！'],AFTER=['拖鞋掉了一隻…','去給人家看一下啦','明天再輸贏','我媽會罵死我','這個要縫幾針？'];
// reach: how near one has to be; harm: what a hit takes; cut: how much it bleeds.
export const ARMS=Object.freeze({blade:{reach:1.15,harm:2.4,cut:3,move:'slash'},bat:{reach:1.2,harm:2.1,cut:1.5,move:'smash'},pole:{reach:1.35,harm:1.5,cut:1,move:'smash'},lid:{reach:.95,harm:1.5,cut:1.3,move:'slash'},slipper:{reach:.9,harm:.5,cut:.3,move:'slash'},'':{reach:.85,harm:1,cut:.8,move:'jab'}});
const strollers=['handbag','bags','phone','umbrella','clutch','cup'];
const ride=(s,at,x,z,yaw,i)=>{const p=s.prop({prop:'ride',with:[[0xd01f6a,0x1f9ad6,0x2fb05a,0xe8a21c][i%4],[0x39f0ff,0xff3fd0,0x9dff3f][i%3]]}),q=at(x,z);return Object.assign(p,q,{yaw,tips:true});};
export const SCENES={
  // Squatting by their scooters, talking, showing off.
  hangout(s,t){
    const at=frameOf(t),n=s.small?3:4,who=Array.from({length:n},(_,i)=>{const a=(i-(n-1)/2)*.72,p=at(Math.sin(a)*1.35,.9-Math.cos(a)*1.35);return {p,w:s.join(CREW[(t.id+i*5+(i>>1))%CREW.length],{drop:strollers}),off:i*4.1+s.r()*3,low:i%2===0};}),mid=at(0,.55);
    for(let i=0;i<(s.small?1:2);i++)ride(s,at,(i?-1:1)*1.35,-1.25+i*.2,t.yaw+(i?.5:-.4)+Math.PI,t.id+i);let next=2;
    return ()=>{
      if(s.t>next){next=s.t+5+s.r()*6;s.say(s.pick(who).w,s.pick(SMALL_TALK));}
      for(const [i,o] of who.entries()){const c=(s.t+o.off)%19,talk=Math.floor(s.t/5)%who.length===i;o.w.to={...o.p,yaw:facing(mid.x-o.p.x,mid.z-o.p.z),speed:1.2,move:o.low?(c<15?'squat':'stretch'):talk?'tell':c<7?'phone':c<11?'laugh':c<15?'folded':'callout',clock:s.t+o.off};}
    };
  },
  // The god's chair, rocked along by four, with a flag in front, a drum and friends behind.
  parade(s,t){
    const {ux,uz,from,to}=t.line,chair=s.prop({prop:'chair',with:[0xc8322f]}),turnAt=[from+1.6,to-1.6];let u=(from+to)/2,dir=1,yaw=facing(ux,uz),wait=0,say=3;
    const spots=[[-.42,-.95],[.42,-.95],[-.42,.95],[.42,.95]],carry=spots.map(([x,z],i)=>({x,z,w:s.join(['troupe','inked','slipper','troupe'][i],{drop:strollers})})),others=[[0,-2.1,'troupe','banner'],[0,2.1,'drummer','beat'],...(s.small?[]:[[-.5,2.9,'bro','cheer'],[.5,2.9,'sis','film']])].map(([x,z,k,move])=>({x,z,move,w:s.join(k,{drop:strollers,add:move==='banner'?[['flag',0xc8322f,0xf2c12b]]:[]})}));
    return dt=>{
      const ready=carry.every(o=>o.w.here),clearly=ready&&!s.fright;
      if(wait>0)wait-=dt;else if(clearly){u+=dir*.62*dt;if(u>turnAt[1]&&dir>0||u<turnAt[0]&&dir<0){u=clamp(u,...turnAt);dir=-dir;wait=4.2;}}
      const aim=facing(ux*dir,uz*dir);yaw+=clamp(wrap(aim-yaw),-.9*dt,.9*dt);const c=Math.cos(yaw),q=Math.sin(yaw),X=t.x+ux*u,Z=t.z+uz*u,put=(x,z)=>({x:X+x*c+z*q,z:Z-x*q+z*c}),b=s.t*3.4;
      Object.assign(chair,{x:X,z:Z,yaw,y:ready?Math.abs(Math.sin(b))*.07:-.72,tilt:ready?Math.sin(b*.5)*.07:0,roll:ready?Math.sin(b)*.1:0});
      for(const o of carry)o.w.to={...put(o.x,o.z),yaw,speed:1.7,move:ready?'shoulder':'',clock:s.t};
      for(const o of others)o.w.to={...put(o.x,o.z),yaw,speed:1.7,move:o.move,clock:s.t+o.x};
      if(s.t>say){say=s.t+6+s.r()*6;s.say(s.pick([...carry,...others]).w,s.pick(['進喔！','發喔！','神明保庇！','左邊左邊！','借過，神轎過！','腳步踩齊！']));}
    };
  },
  brawl(s,t){
    const at=frameOf(t),n=s.small?3:4,R=t.r,all=[0,1].flatMap(side=>Array.from({length:n},(_,i)=>{const k=side?1:-1,home=at((i-(n-1)/2)*.95,k*(R-.45)),line=at((i-(n-1)/2)*.9,k*.85);
      return {side,i,home,line,w:s.join(CREW[(t.id*3+side*3+i*(side?2:1))%CREW.length],{drop:strollers}),arm:'',x:home.x,z:home.z,hp:5,act:'',at:0,cool:0,foe:null,hit:null,out:false,spin:s.r()<.5?1:-1,off:s.r()*9};}));
    ride(s,at,R-.2,-R+.5,t.yaw+2,t.id);if(!s.small)ride(s,at,-R+.2,R-.5,t.yaw-1,t.id+1);
    let phase='gather',T=0,len=5+s.r()*7,said=0,round=0;const go=(p,l)=>{phase=p;T=0;len=l;said=0;};const rows=[['blade','bat','','pole'],['bat','','blade','lid'],['pole','slipper','bat','']];
    // hold: the police are on their way, so it goes on. raid(from, took): everybody not taken runs from there.
    s.brawl={get phase(){return phase;},all,hold:false,raid(from,took=[]){
      if(phase==='flee')return;s.called=true;this.hold=false;
      for(const o of all){o.taken=took.includes(o.w);const dx=o.w.x-from.x,dz=o.w.z-from.z,d=Math.hypot(dx,dz)||1,a=Math.atan2(dx/d,dz/d)+(s.r()-.5)*1.6,far=18+s.r()*16;o.far={x:o.w.x+Math.sin(a)*far,z:o.w.z+Math.cos(a)*far};o.act='';o.w.here=false;o.w.moves=null;}
      go('flee',8);
    }};
    const upright=o=>o.w.on&&o.w.here&&!o.w.fall&&!o.out,play=(o,act,l)=>{o.act=act;o.at=0;o.len=l;};
    function land(o,foe){
      const a=ARMS[o.arm],dx=foe.x-o.x,dz=foe.z-o.z,d=Math.hypot(dx,dz)||1,ux=dx/d,uz=dz/d;if(d>a.reach+.4||!upright(foe))return;
      if(s.r()<(foe.act?.16:.3)){play(foe,'guardup',.5);foe.cool=Math.max(foe.cool,.35);s.sound(foe,1.6);return;}
      foe.hp-=a.harm;foe.hit=null;play(foe,'reel',.5);foe.cool=.55+s.r()*.4;foe.push={x:ux*1.1,z:uz*1.1,t:.28};s.sound(foe,2+a.harm);
      s.spill(foe.w,ux,uz,a.cut);s.harm(foe.w,foe.hp>3?1:foe.hp>.8?2:3,o.arm==='blade');if(s.r()<.35)s.say(foe.w,s.pick(HITS));
      if(foe.hp<=0){foe.out=true;s.fall(foe.w,4.3,ux,uz);s.spill(foe.w,ux,uz,a.cut+1);s.bleed(foe.w);if(!s.fetched){s.fetched=foe.w;foe.w.fetch=true;}}
      else if(s.r()<.17)s.fall(foe.w,2.2,ux,uz);
    }
    function fight(o,dt){
      const w=o.w;if(o.out||!w.on||w.fall||!w.here){o.x=w.x;o.z=w.z;o.act='';o.hit=null;if(o.out)w.to={...o.home,yaw:facing(t.x-o.home.x,t.z-o.home.z),speed:1,move:'pant',clock:s.t};else if(!w.fall&&w.on)w.to={...at((o.i-(n-1)/2)*.5,(o.side?1:-1)*.6),yaw:0,speed:3};return;}
      o.cool-=dt;if(!o.foe||!upright(o.foe)||s.r()<dt*.25){o.foe=null;let b=99;for(const q of all)if(q.side!==o.side&&upright(q)){const d=distance(o,q)+all.filter(p=>p!==o&&p.foe===q).length*.8;if(d<b){b=d;o.foe=q;}}}
      const foe=o.foe,a=ARMS[o.arm];let vx=0,vz=0;
      if(foe){
        const dx=foe.x-o.x,dz=foe.z-o.z,d=Math.hypot(dx,dz)||1,gap=d-a.reach*.92,busy=o.act&&o.act!=='guardup';
        if(!busy){const k=clamp(gap*3,-1.4,2.3);vx=dx/d*k-dz/d*.45*o.spin;vz=dz/d*k+dx/d*.45*o.spin;}
        o.yaw=facing(dx,dz);if(!busy&&o.cool<=0&&gap<.25){const move=s.r()<.22?'kick':a.move;play(o,move,move==='kick'?.75:.62);o.hit=.5;o.cool=.75+s.r()*1.1;}
        if(o.hit!==null&&o.at>=o.hit*o.len){o.hit=null;land(o,foe);}
      }
      for(const q of all)if(q!==o&&upright(q)){const dx=o.x-q.x,dz=o.z-q.z,d=Math.hypot(dx,dz)||.01;if(d<.62){vx+=dx/d*(.62-d)*9;vz+=dz/d*(.62-d)*9;}}
      if(o.push){vx+=o.push.x;vz+=o.push.z;if((o.push.t-=dt)<0)o.push=null;}
      const v=Math.hypot(vx,vz),m=Math.min(1,2.9/(v||1));o.x+=vx*m*dt;o.z+=vz*m*dt;const d=distance(o,t),L=R-.3;if(d>L){const k=1-Math.min(d-L,3.4*dt)/d;o.x=t.x+(o.x-t.x)*k;o.z=t.z+(o.z-t.z)*k;if(!o.out)o.spin=d>L+.05?o.spin:-o.spin;}
      o.at+=dt;if(o.act&&o.at>=o.len)o.act='';w.to={x:o.x,z:o.z,yaw:o.yaw??0,rail:true,move:o.act||'guardup',clock:o.act?o.at:s.t+o.off,len:o.act?o.len:3};
    }
    return dt=>{
      T+=dt;s.trouble=phase==='words'||phase==='fight';
      if(phase==='flee'){
        // Every man for himself, and not back for a good while.
        for(const o of all){if(o.taken||!o.w.on||o.w.fall)continue;o.w.to={...o.far,yaw:facing(o.far.x-o.w.x,o.far.z-o.w.z),speed:4.6,face:false,hold:true};if(T>len-.2||distance(o.w,o.far)<1.5){s.gone(o.w);o.w.away=45+s.r()*35;}}
        if(T>len){for(const o of all)if(!o.taken&&o.w.on&&!o.w.fall){s.gone(o.w);o.w.away=45+s.r()*35;}go('gather',50+s.r()*40);}
      }else if(phase==='gather'){
        for(const o of all){if(o.w.mind.arm&&!o.w.fall)s.wear(o.w,{arm:'',patch:true});const c=(s.t+o.off)%17;o.w.to={...o.home,yaw:facing(t.x-o.home.x,t.z-o.home.z),speed:1.25,move:o.i%2?(c<12?'squat':'folded'):c<6?'tell':c<10?'phone':c<13?'laugh':'callout',clock:s.t+o.off};}
        if(T>said+5){said=T;s.say(s.pick(all).w,s.pick(round&&T<11?AFTER:SMALL_TALK));}
        // Not while somebody is still on the way back, and only with people about to see it.
        if(T>len&&all.filter(o=>o.w.on&&o.w.here&&!o.w.fall).length>=n*2-1){round++;s.called=false;s.fetched=null;const arms=rows[(t.id+round)%rows.length];for(const o of all){o.hp=5;o.out=!o.w.on;o.arm=arms[(o.i+o.side)%4];o.foe=null;o.act='';o.w.fetch=false;s.wear(o.w,{arm:o.arm,harm:0});}go('words',5.5);}
      }else if(phase==='words'){
        for(const o of all)if(o.w.on)o.w.to={...o.line,yaw:t.yaw+(o.side?0:Math.PI),speed:1.6,move:['callout','scold','brag','fist'][(o.i+o.side+Math.floor((T+o.off)/2.2))%4],clock:s.t+o.off};
        if(T>said+1.3){said=T;s.say(s.pick(all.filter(o=>o.side===Math.floor(T/1.3)%2)).w,s.pick(WORDS));}
        if(T>len){for(const o of all){o.x=o.w.x;o.z=o.w.z;}go('fight',18+s.r()*9);}
      }else if(phase==='fight'){
        for(const o of all)fight(o,dt);
        const left=[0,1].map(k=>all.filter(o=>o.side===k&&!o.out).length);if(T>len&&!s.brawl.hold||T>50||!left[0]||!left[1]){s.won=left[0]===left[1]?-1:left[0]>left[1]?0:1;const up=all.filter(upright);if(up.length)s.say(s.pick(up).w,s.pick(OVER));go('scatter',4.5);}
      }else{
        for(const o of all)if(o.w.on&&!o.w.fall)o.w.to=T<1.6&&o.side===s.won&&!o.out?{x:o.x,z:o.z,yaw:o.yaw??0,speed:1,move:'brag',clock:s.t}:{...o.home,yaw:facing(t.x-o.home.x,t.z-o.home.z),speed:o.out?1.1:3.4,move:o.hp<3?'pant':''};
        if(T>len){for(const o of all)if(o.w.on&&!o.w.fall)s.wear(o.w,{arm:'',patch:true});go('gather',40+s.r()*30);}
      }
    };
  }
};
