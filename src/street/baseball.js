// A game of baseball on the real field: pitches, swings, fly balls, grounders, throws to first,
// runners, strikes and outs. The ball flies by the laws of motion, and what comes of a hit is up
// to who gets to it first. Called by play.js for the scene; plain numbers only.
const G=9.8,BASE=19.4,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
// f metres toward centre field, s metres to the right as the batter's side sees it.
export const BASES=Object.freeze([[0,0],[BASE,BASE],[BASE*2,0],[BASE,-BASE]]);
const MOUND=[18.4,0],POST=[MOUND,[-1.55,0],[21.5,16.5],[31,10.5],[31.5,-11],[22.5,-17],[60,-30],[70,0],[60,30]];
const RUN=6.4,THROW=27;

export function makeBaseball(s,t){
  const cu=Math.sin(t.yaw),cv=Math.cos(t.yaw),W=(f,q)=>({x:t.x+cu*f-cv*q,z:t.z+cv*f+cu*q}),L=p=>{const x=p.x-t.x,z=p.z-t.z;return [x*cu+z*cv,z*cu-x*cv];};
  const inside=(f,q)=>{const p=W(f,q);let c=false;const l=t.line;for(let i=0,j=l.length-1;i<l.length;j=i++)if(l[i].z>p.z!==l[j].z>p.z&&p.x<(l[j].x-l[i].x)*(p.z-l[i].z)/(l[j].z-l[i].z)+l[i].x)c=!c;return c;};
  const look=(a,b)=>Math.atan2(-(b.x-a.x),-(b.z-a.z)),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  // Outfielders stand as deep as the ground allows.
  const post=POST.map(([f,q],i)=>{let k=1;while(i>5&&k>.5&&!inside(f*k*1.12,q*k*1.12))k-=.05;return [f*k,q*k];});
  const RED={cap:0xb5302c,top:0xf4f3ee},BLUE={cap:0x1f4f9a,top:0xe3e8ee};
  const player=(c,i,bat)=>{const w=s.join('baseball',{hands:0,gear:g=>g!==(bat?'mitt':'bat')&&g!=='umbrella'}),o=w.wears;o.top=c.top;o.bottom=c.top;o.sleeves=c.cap;o.socks=c.cap;o.hat=['cap',c.cap,{badge:0xf4f3ee}];if(bat)o.hat=['helmet',c.cap];o.gear=o.gear.map(g=>['pinstripes','number'].includes(g[0])?[g[0],c.cap,...(g[0]==='number'?[i+1]:[])]:g);if(!bat&&i===1)o.gear.push(['guards',0x24303c]);
    // Whoever is not up to bat leaves the bat in the rack.
    w.kit=[o,{...o,gear:o.gear.filter(g=>g[0]!=='bat')}];return w;};
  const field=post.map((_,i)=>player(RED,i,false)),bats=Array.from({length:s.small?4:7},(_,i)=>player(BLUE,i+10,true)),umpire=s.join('guide',{hands:0,gear:g=>g==='nothing',wear:{top:0x2a2d33,bottom:0x8a8f93,hat:['cap',0x2a2d33],gloves:0}}),coach=s.small?null:s.join('coach'),fans=Array.from({length:s.small?0:5},()=>s.join(s.pick(['passer','parent','kid','balloons','uncle','student'])));
  const ball=s.prop({prop:'ball',with:[.085,0xfaf8f0,0xc8322f]});
  const spot=field.map((_,i)=>({at:[...post[i]],go:null,move:'',v:5,clock:0,len:1})),bench=i=>[-1.5+i*1.05,-11.5];
  let up=0,balls=0,strikes=0,outs=0,runs=0,state='set',clock=1.5,plan=null,b={p:[...MOUND,1.2],v:[0,0,0]},held=0,from=null,runners=[],landed=false,swung=0,called=null,note='';
  const shout=(w,...l)=>s.say(w,s.pick(l)),hot=()=>bats[up];
  const near=(w,p,d)=>Math.hypot(w.x-p.x,w.z-p.z)<d;
  const holdAt=i=>{held=i;from=null;};
  // The ball travels from hand to hand, as flat as the distance allows.
  const toss=(i,to,then)=>{const a=spot[i].at,e=to.i!==undefined?spot[to.i].at:to.at,d=dist(a,e),T=Math.max(.35,d/THROW);spot[i].move='hurl';spot[i].clock=0;spot[i].len=.7;held=-1;from={a:[...a,1.7],e,h:to.h??1.4,T,u:-.32/T,i,then,to};};
  const call=(w,move)=>{called={w,move,t:0};};
  function next(){balls=strikes=0;up=(up+1)%bats.length;for(let n=0;n<bats.length&&runners.some(r=>r.w===bats[up]);n++)up=(up+1)%bats.length;}
  function out(text){outs++;call(umpire,'out');shout(umpire,text??'出局！','Out！');note='out';if(outs>=3){outs=0;runners=[];state='rest';clock=6;shout(field[0],'換我們打！','守住了！');next();return true;}return false;}
  function bat(){
    // How it leaves the bat: angle from the middle, how steep, how fast.
    const k=s.r(),foul=s.r()<.2,a=foul?(s.r()<.5?-1:1)*(.95+s.r()*.5):(s.r()-.5)*1.4,kind=k<.42?[.02+s.r()*.07,17+s.r()*13]:k<.62?[.16+s.r()*.14,23+s.r()*9]:k<.93?[.5+s.r()*.4,19+s.r()*11]:[.52+s.r()*.16,37+s.r()*4];
    const v=kind[1];b={p:[.4,0,.95],v:[Math.cos(a)*Math.cos(kind[0])*v,Math.sin(a)*Math.cos(kind[0])*v,Math.sin(kind[0])*v]};held=-1;from=null;landed=false;state='live';clock=0;plan={foul,chaser:-1,look:0,fly:false,far:k>=.93};
    if(foul){if(strikes<2)strikes++;}else{runners.push({w:hot(),base:0,u:0,goal:1,wait:.45,home:false,batter:true});for(const r of runners)if(!r.batter){const forced=[1,2,3].slice(0,r.base).every(n=>runners.some(o=>o.base===n||o.batter));if(forced)r.goal=r.base+1;}}
    for(const w of [...bats,...fans,coach])if(w&&w!==hot()&&s.r()<.7)w.cheer=2.5;
    if(plan.far)shout(coach??umpire,'要出去了！要出去了！');else if(!foul&&s.r()<.5)shout(bats[(up+1)%bats.length],'跑！快跑！','打得好！','衝啊！');
  }
  // Where the ball will be in t seconds, near enough to run to.
  function ahead(T){let [f,q,h]=b.p,[vf,vq,vh]=b.v;const n=12,dt=T/n;for(let i=0;i<n;i++){vh-=G*dt;f+=vf*dt;q+=vq*dt;h+=vh*dt;if(h<0){h=0;vh=-vh*.42;const k=.72;vf*=k;vq*=k;}if(h<.1)for(let j=0;j<1;j++){const l=Math.hypot(vf,vq)||1,m=Math.max(0,l-4.6*dt)/l;vf*=m;vq*=m;}}return [f,q,h];}
  function flight(dt){
    b.v[2]-=G*dt;const drag=1-.012*dt*Math.hypot(...b.v);for(let i=0;i<3;i++){b.v[i]*=i<2?drag:1;b.p[i]+=b.v[i]*dt;}
    if(b.p[2]<.085){b.p[2]=.085;if(b.v[2]<-1.2){b.v[2]*=-.42;b.v[0]*=.74;b.v[1]*=.74;}else b.v[2]=0;const l=Math.hypot(b.v[0],b.v[1]),k=l?Math.max(0,l-4.6*dt)/l:0;b.v[0]*=k;b.v[1]*=k;landed=true;}
    if(!inside(b.p[0],b.p[1])&&b.p[0]>8){if(b.p[2]<2.4){b.v[0]*=-.3;b.v[1]*=-.3;b.p[0]+=b.v[0]*dt*3;b.p[1]+=b.v[1]*dt*3;}else if(!plan.foul&&!landed&&!plan.gone){plan.gone=true;for(const r of runners)r.goal=4;shout(umpire,'全壘打！！');for(const w of [...bats,...fans,coach])if(w)w.cheer=6;}}
  }
  function chase(dt){
    // Whoever can be under it first goes; the others cover the bases.
    if((plan.look-=dt)<0){plan.look=.25;let best=9;plan.chaser=-1;
      for(let T=.3;T<5&&plan.chaser<0;T+=.25){const p=ahead(T);if(p[2]>2.2)continue;for(let i=0;i<9;i++){if(i===1&&p[0]>9||!field[i].here)continue;const n=dist(spot[i].at,p)/RUN;if(n<T+.1&&n<best){best=n;plan.chaser=i;plan.at=p;}}}
      if(plan.chaser<0){const p=ahead(3);let d=1e9;for(let i=0;i<9;i++){const n=dist(spot[i].at,p);if(field[i].here&&n<d){d=n;plan.chaser=i;plan.at=p;}}}}
    spot.forEach((o,i)=>{if(i===plan.chaser){o.go=plan.at;o.v=RUN;}else{const cover={2:BASES[1],3:b.p[1]<0?BASES[2]:null,4:b.p[1]>=0?BASES[2]:null,5:BASES[3],0:[13,2]}[i];if(cover){o.go=cover;o.v=5.6;}}});
    const c=plan.chaser;if(c<0||!field[c].here)return;const d=dist(spot[c].at,b.p);
    if(!landed&&b.p[2]<3&&d<2.4){spot[c].move='reach';}
    if(d<1.15&&b.p[2]<2.35){
      if(!landed){plan.fly=true;holdAt(c);shout(field[c],'接到了！','我的我的！','漂亮！');if(plan.foul||!plan.gone){const i=runners.findIndex(r=>r.batter);if(i>=0)runners.splice(i,1);for(const r of runners)r.goal=r.base+(r.u>.5?1:0);if(plan.foul){strikes=Math.max(0,strikes-1);}state='after';clock=2.4;if(!out('接殺，出局！'))next();}}
      else{holdAt(c);spot[c].move='grab';spot[c].clock=0;spot[c].len=.55;clock=0;state='field';}
    }
  }
  const settleRunners=dt=>{
    for(const r of runners){
      const goal=Math.min(4,r.goal);if(r.wait>0){r.wait-=dt;continue;}
      if(r.base+r.u<goal){const v=RUN*(r.w.here?1:0)*dt/27.4;r.u+=v;if(r.u>=1){r.base++;r.u=0;if(r.base>=4){r.home=true;runs++;shout(r.w,'得分！','回來了！');for(const w of bats)w.cheer=2.5;}
        // One more, while the ball is still far out.
        else if(state==='live'&&r.goal===r.base&&!plan.fly&&(b.p[0]>46||Math.hypot(...b.p)>60)&&!runners.some(o=>o!==r&&o.base===r.base+1&&o.goal===o.base))r.goal=r.base+1;}}
    }
    for(let i=runners.length-1;i>=0;i--)if(runners[i].home)runners.splice(i,1);
  };
  const still=()=>runners.every(r=>r.u===0&&r.goal<=r.base);
  const homeward=()=>{spot.forEach((o,i)=>{o.go=post[i];o.v=3.4;if(o.clock>o.len)o.move='';});};

  return dt=>{
    clock+=0;s.busy=state;for(const o of spot)o.clock+=dt;if(called&&(called.t+=dt)>1.5)called=null;swung-=dt;
    const all=[field[0],field[1],hot()].every(w=>w.here||w.stray<.1);
    if(state==='set'){
      homeward();clock-=dt;if(held!==0&&held>=0&&!from)toss(held,{i:0});
      if(clock<0&&all&&held===0&&dist(spot[0].at,MOUND)<.4&&near(hot(),W(.05,-.95),.5)){state='windup';clock=0;Object.assign(spot[0],{move:'pitch',clock:0,len:1.9});const z=s.r();plan={call:z<.5?'hit':z<.64?'miss':z<.8?'strike':'ball'};}
    }else if(state==='windup'){
      if((clock+=dt)>1.18){state='pitch';clock=0;held=-1;const wide=plan.call==='ball'?(s.r()<.5?-.5:.5):(s.r()-.5)*.3;from={a:[16.9,.15,1.95],e:plan.call==='hit'?[.4,0]:[-1.1,wide*1.2],h:plan.call==='ball'&&s.r()<.5?1.5:.95,T:.68,u:0,pitch:true};}
    }else if(state==='pitch'){
      clock+=dt;if((plan.call==='hit'||plan.call==='miss')&&clock>.4&&swung<-1){swung=.85;}
    }else if(state==='live'){
      clock+=dt;flight(dt);if(!plan.gone)chase(dt);settleRunners(dt);
      if(plan.foul&&(landed||clock>5)){state='after';clock=1.6;shout(umpire,'界外！');holdAt(1);}
      else if(plan.gone&&still()&&clock>6||clock>16){state='after';clock=2;next();holdAt(0);}
    }else if(state==='field'){
      // Pick it up, then the throw: to first if the runner can still be beaten, else to second.
      clock+=dt;settleRunners(dt);homeward();for(const i of [2,3,4,5]){spot[i].go={2:BASES[1],3:BASES[2],4:[BASE*1.7,-6],5:BASES[3]}[i];spot[i].v=5.6;}
      if(clock>.5&&held>=0&&!from&&!plan.thrown){plan.thrown=true;const i=held,r=runners.find(r=>r.batter),first=r&&r.base===0,to=first?2:3;
        if(i===to&&dist(spot[i].at,BASES[first?1:2])<1.4)judge(first);else toss(i===to?0:i,i===to?{at:BASES[first?1:2]}:{i:to,at:BASES[first?1:2]},()=>{holdAt(to);judge(first);});if(i===to)from&&(from.then=()=>{holdAt(to);judge(first);},from.i=i);}
      if(plan.judged&&still()||clock>9){state='after';clock=1.8;for(const r of runners)r.batter=false;next();}
    }else if(state==='after'||state==='rest'){
      homeward();settleRunners(dt);if((clock-=dt)<0){state='set';clock=.8+s.r()*1.4;for(const r of runners)r.batter=false;}
    }
    function judge(first){
      plan.judged=true;const r=runners.find(r=>r.batter);if(first&&r&&r.base===0){runners.splice(runners.indexOf(r),1);out('一壘，出局！');if(state==='rest')return;}
      else if(r){call(umpire,'safe');shout(r.w,'安全上壘！','安打！');}
      for(const o of runners)o.goal=o.u>0?o.base+1:o.base;
    }
    // The ball on its way between two people.
    if(from){
      from.u+=dt/from.T;const k=clamp(from.u,0,1),e=from.to?.i!==undefined?spot[from.to.i].at:from.e;b.p=from.u<0?[spot[from.i].at[0],spot[from.i].at[1],1.75]:[mix(from.a[0],e[0],k),mix(from.a[1],e[1],k),mix(from.a[2],from.h,k)+4*k*(1-k)*G*from.T*from.T/8*(from.pitch?.5:1)];
      if(from.u>=1){const o=from;from=null;
        if(o.pitch){
          if(plan.call==='hit')bat();
          else{holdAt(1);state='after';clock=1.7;if(plan.call==='ball'){balls++;if(s.r()<.5)shout(umpire,'壞球');if(balls>3){shout(umpire,'四壞，保送！');for(const base of [3,2,1])if([1,2,3].slice(0,base).every(n=>runners.some(r=>r.base===n)))for(const r of runners)if(r.base===base)r.goal=base+1;runners.push({w:hot(),base:0,u:0,goal:1,wait:0,batter:false});next();}}
            else{strikes++;call(umpire,'out');shout(umpire,'好球！');if(plan.call==='miss'&&s.r()<.4)shout(hot(),'可惡！','再來！');if(strikes>2){if(!out('三振，出局！'))next();}}}
        }else if(o.then)o.then();else holdAt(o.to.i??0);
      }
    }else if(held>=0){const a=spot[held].at;b.p=[a[0]+.25,a[1]-.18,spot[held].move==='pitch'?1.3:held===1?.75:1.05];}
    // ---- Everybody to their places.
    const plate=W(0,0),eye=W(b.p[0],b.p[1]);
    field.forEach((w,i)=>{
      const o=spot[i];if(o.go){const d=dist(o.at,o.go),v=Math.min(d,o.v*dt*(w.here?1:0));if(d>.02){o.at[0]+=(o.go[0]-o.at[0])/d*v;o.at[1]+=(o.go[1]-o.at[1])/d*v;}}
      const p=W(...o.at),far=o.go?dist(o.at,o.go):0,busy=o.move&&(o.move==='reach'?state==='live':o.clock<o.len),rest=i===1&&far<.5&&state!=='live'?'crouch':state==='windup'||state==='pitch'||state==='live'?'ready':state==='set'&&i?'ready':'';
      if(o.move&&!busy)o.move='';w.to={...p,yaw:look(p,state==='live'||from&&!from.pitch?eye:plate),rail:w.here,face:far<.6,move:busy?o.move:far<.6?rest:'',clock:busy?o.clock:s.t+i,len:o.len};if(far>.6&&!busy)w.to.yaw=look(p,W(...o.go));
    });
    let sat=0;bats.forEach((w,i)=>{
      const r=runners.find(r=>r.w===w);w.cheer=Math.max(0,(w.cheer??0)-dt);
      if(r){const a=BASES[r.base%4],e=BASES[(r.base+1)%4],off=r.base===0?Math.max(0,1-r.u*6)*.95:0,f=mix(a[0],e[0],r.u),q=mix(a[1],e[1],r.u)-off,p=W(f,q),go=r.u>0||r.goal>r.base,to=W(...(go?e:BASES[(r.base+1)%4]));w.to={...p,yaw:look(p,go?to:plate),rail:w.here&&near(w,p,1),speed:RUN,face:!go,move:go?'':'ready',clock:s.t+i};w.wears=w.kit[1];if(r.batter&&r.wait>0){w.wears=w.kit[0];w.to.move='hit';w.to.clock=.85-swung;w.to.len=.8;w.to.yaw=look(p,W(.05,5));}return;}
      w.wears=w.kit[w===hot()||w===bats[(up+1)%bats.length]?0:1];
      if(w===hot()&&state!=='rest'){const p=W(.05,-.95),q=W(.05,5);w.to={...p,yaw:look(p,q),speed:3,face:true,move:swung>0?'hit':'bats',clock:swung>0?.85-swung:s.t,len:.8};return;}
      const p=W(...bench(sat++));w.to={...p,yaw:look(p,plate),speed:2.6,move:w.cheer?'cheer':(i+Math.floor(s.t/7))%3?'look':'clap',clock:s.t+i};
    });
    {const p=W(-2.75,.35);umpire.to={...p,yaw:look(p,W(...MOUND)),speed:2,face:true,move:called?.w===umpire?called.move:state==='windup'||state==='pitch'?'call':'',clock:called?.t??s.t,len:1.5};}
    if(coach){coach.cheer=Math.max(0,(coach.cheer??0)-dt);const p=W(BASE-3,-BASE-3.5);coach.to={...p,yaw:look(p,plate),speed:2,move:coach.cheer?'arms':s.t%11<4?'clap':'tell'};}
    fans.forEach((w,i)=>{w.cheer=Math.max(0,(w.cheer??0)-dt);const p=W(-4.5+i*1.3,10.5+i%2*.8);w.to={...p,yaw:look(p,W(...MOUND)),speed:1.4,move:w.cheer?'cheer':i%3?'look':'film',clock:s.t+i};});
    const p=W(b.p[0],b.p[1]);Object.assign(ball,p,{y:b.p[2]});s.game={state,balls,strikes,outs,runs,runners:runners.map(r=>r.base+r.u),ball:b.p,held};
  };
}
