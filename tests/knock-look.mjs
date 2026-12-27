import {chromium} from '@playwright/test';
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
const root=process.env.BASE_URL,want=(process.env.LOOK||'').split(',').filter(Boolean),has=n=>!want.length||want.includes(n);
const print=(name,buf)=>{const s=buf.toString('base64');console.log('@@BEGIN '+name);for(let i=0;i<s.length;i+=3000)console.log('@@'+s.slice(i,i+3000));console.log('@@END '+name);};
async function open(ctx,q=''){const p=await ctx.newPage();p.on('pageerror',e=>console.log('PAGEERROR',e.message,e.stack?.slice(0,500)));p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,1500));});
  await p.goto(root+'sanlu/?qa&time=morning&weather='+encodeURIComponent('晴')+q,{waitUntil:'networkidle'});await p.waitForFunction(()=>window.__CITY__&&document.getElementById('loading').hidden,null,{timeout:90000});
  await p.evaluate(()=>{
    const t=__CITY__,px=new Uint8Array(4),idle={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:false};t.freeze();t.scene.traverse(o=>{const m=o.material;if(o.isMesh&&m?.isMeshBasicMaterial&&(m.transparent&&/Cylinder|Ring/.test(o.geometry.type)||m.side===2&&m.vertexColors&&!m.name))m.colorWrite=false;});if(!t.car.nohud){const c=document.createElement('style');c.textContent='body>*:not(#view){visibility:hidden!important}#view,#view *{visibility:visible!important}';document.head.append(c);}
    window.drained=()=>{const g=t.renderer.getContext();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);};
    window.steps=(n,o={})=>{for(let i=0;i<n;i++){t.step({...idle,...o});if(i%3===2)t.city.loose.update(.05,{x:t.car.position.x,z:t.car.position.z,fx:0,fz:0});}};
    window.shoot=(eye=null,on=null)=>{for(let i=0;i<4;i++)t.render(1/60);for(const i of ['toast','prompt','arrive','banner'])if(document.getElementById(i))document.getElementById(i).style.opacity=0;if(eye){t.camera.position.set(on.x+eye[0],eye[1],on.z+eye[2]);t.camera.lookAt(on.x,on.y??.7,on.z);t.agents.update(t.camera.position,160);t.renderer.render(t.scene,t.camera);}drained();const i=t.renderer.info.render;return [i.calls,i.triangles];};
    // Set the player down behind something and send it off.
    window.aim=(o,speed,{gap=9,side=0,fx=o.fx,fz=o.fz}={})=>{const yaw=Math.atan2(-fx,-fz);t.place({x:o.x-fx*gap-fz*side,z:o.z-fz*gap+fx*side},yaw);t.car.velocity.x=fx*speed;t.car.velocity.z=fz*speed;};
    window.nearest=(list,ok)=>list.filter(o=>o.on&&ok(o)).map(o=>({o,d:Math.hypot(o.x-t.car.position.x,o.z-t.car.position.z)})).sort((a,b)=>a.d-b.d)[0]?.o;
    window.start=(at)=>{const p=at??t.places.find(q=>q.id==='real-south');t.place(p,0);t.life.restart({x:p.x,z:p.z,vx:0,vz:0,fx:0,fz:-1},1);steps(60);};
    window.roadEye=w=>{const l=w.path.line.points,d=Math.hypot(l[1].x-l[0].x,l[1].z-l[0].z),ux=(l[1].x-l[0].x)/d,uz=(l[1].z-l[0].z)/d,k=-w.path.side;return [-uz*k*3.6+ux*2.2,1.5,ux*k*3.6+uz*2.2];};
    // Clear daylight: a street wide enough, no house between eye and scene.
    window.eyeFor=(o,r=5,h=2)=>{let best=null;for(let a=0;a<6.28;a+=.26){const x=Math.sin(a)*r,z=Math.cos(a)*r;let room=0;for(let k=1;k<=r+2;k+=.5){if(t.life.free?.(o.x+Math.sin(a)*k,o.z+Math.cos(a)*k)||!t.layout.roadNear({x:o.x+Math.sin(a)*k,z:o.z+Math.cos(a)*k},.6))break;room=k;}if(!best||room>best.room)best={room,eye:[x,h,z]};}return best.eye;};
  });return p;}
const desk=await b.newContext({viewport:{width:960,height:600}}),p=await open(desk);
const snap=async(name,f,arg)=>{try{console.log(name,JSON.stringify(await p.evaluate(f,arg)));print(name+'.jpg',await p.screenshot({type:'jpeg',quality:86}));}catch(e){console.log('FAILED',name,e.message);}};
if(has('person')||has('sit'))for(const [n,speed,times] of [['person',13,[10,16,60]],['sit',2.4,[40]]].filter(x=>has(x[0]))){
  await p.evaluate(({speed})=>{const t=__CITY__;start(t.places.find(q=>q.id==='real-lanes'));const w=nearest(t.life.walkers,w=>w.mode==='walk'&&w.path.look!=='main'&&w.path.length>20&&w.s>8&&w.s<w.path.length-8);w.alert=99;window.W=w;const l=w.path.line.points,d=Math.hypot(l[1].x-l[0].x,l[1].z-l[0].z);aim({x:w.x,z:w.z,fx:(l[1].x-l[0].x)/d,fz:(l[1].z-l[0].z)/d},speed,{gap:speed>5?6:2.8,side:-w.path.side*.75});for(let i=0;i<150&&!w.fall;i++){if(speed<5){t.car.velocity.x=t.me.vx=(l[1].x-l[0].x)/d*speed;t.car.velocity.z=(l[1].z-l[0].z)/d*speed;}steps(1);}window.T=0;},{speed});
  for(const k of times)await snap(n+k,k=>{steps(k-T,{brakeOnly:true});T=k;return {fall:W.fall&&{...W.fall,pose:undefined,from:undefined},mode:W.mode,at:[W.x,W.z],r:shoot(roadEye(W).map((v,i)=>i===1?v:v*1.15),W)};},k);
}
for(const [n,ride,kind] of [['car','car','car'],['van','van','car'],['bus','car','bus']].filter(x=>has(x[0]))){
  await p.evaluate(({ride,kind})=>{const t=__CITY__;start();t.choose(ride);const v=nearest(t.life.cars,v=>v.kind===kind&&!v.link&&v.lane.path.length-v.s>25&&v.s>16);window.V=v;v.stun=99;window.O={x:v.x,z:v.z};aim(v,15,{gap:v.length/2+7,side:.5});for(let i=0;i<120&&!v.knock&&i<90;i++)steps(1);window.T=0;},{ride,kind});
  for(const k of [14,40])await snap(n+k,k=>{steps(k-T,{brakeOnly:true});T=k;const v=V;return {moved:Math.hypot(v.x-O.x,v.z-O.z),knock:v.knock?.stage,speed:Math.hypot(__CITY__.car.velocity.x,__CITY__.car.velocity.z),r:shoot(eyeFor(O,8,3),{x:(v.x+O.x)/2,z:(v.z+O.z)/2})};},k);
}
if(has('scooter')){
  await p.evaluate(()=>{const t=__CITY__;start();t.choose('car');const v=nearest(t.life.cars,v=>v.kind==='scooter'&&!v.link&&v.lane.path.length-v.s>25&&v.s>10);window.V=v;v.stun=99;aim(v,11,{gap:6});for(let i=0;i<90&&!v.knock;i++)steps(1);window.T=0;});
  for(const k of [8,20,60,400])await snap('scooter'+k,k=>{steps(k-T,{brakeOnly:true});T=k;const v=V;return {knock:v.knock&&{stage:v.knock.stage,down:v.knock.down,roll:v.knock.roll},rider:v.knock?.rider&&{f:v.knock.rider.fall?.stage,m:v.knock.rider.mode},r:shoot(eyeFor(v,5,2.2),v)};},k);
}
if(has('blob')){
  await p.evaluate(()=>{const t=__CITY__;start();t.choose('car');const v=nearest(t.life.cars,v=>v.kind==='scooter'&&!v.link&&v.lane.path.length-v.s>25&&v.s>10);window.V=v;v.stun=99;aim(v,11,{gap:6});for(let i=0;i<90&&!v.knock;i++)steps(1);steps(60,{brakeOnly:true});});
  await snap('blob',()=>shoot(eyeFor(V,5,2.2),V));
  console.log('OBJ',await p.evaluate(()=>{const t=__CITY__,g=t.renderer.getContext(),W=g.drawingBufferWidth,H=g.drawingBufferHeight,grab=()=>{t.renderer.render(t.scene,t.camera);const a=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,a);return a;};
    const base=grab(),out=[];t.scene.traverse(o=>{if(!(o.isMesh||o.isLine||o.isPoints||o.isSprite)||!o.visible)return;o.visible=false;const a=grab();o.visible=true;let n=0,x0=1e9,x1=-1,y0=1e9,y1=-1;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-base[i])+Math.abs(a[i+1]-base[i+1])+Math.abs(a[i+2]-base[i+2])>12){n++;const x=i/4%W,y=H-1-Math.floor(i/4/W);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}if(n)out.push([o.name||o.parent?.name||o.type,o.parent?.parent?.name??'',n,x0,x1,y0,y1].join(' '));});return '\n'+out.join('\n');}));
}
if(has('row')){
  await p.evaluate(()=>{const t=__CITY__;start();for(let i=0;i<60;i++)t.render(1/60);const list=[];for(const [k,c] of t.city.loose.cells)for(const q of c.scooters){const n=c.scooters.filter(o=>Math.abs(o.fx*q.fx+o.fz*q.fz)>.95&&Math.abs((o.x-q.x)*q.fx+(o.z-q.z)*q.fz)<.4&&Math.hypot(o.x-q.x,o.z-q.z)<6).length;list.push({n,q});}
    list.sort((a,b)=>b.n-a.n);window.tries=[];
    for(const {q} of list.filter((_,i)=>i%6===0).slice(0,25)){window.Q=q;const road=t.router.snap(q),fx=(road.at.x-q.x),fz=(road.at.z-q.z),l=Math.hypot(fx,fz);const ux=-fz/l,uz=fx/l;window.away=[fx/l,fz/l];const k=Math.min(l,2.35);
      t.life.restart({x:q.x,z:q.z,vx:0,vz:0,fx:0,fz:-1},0);const go=()=>{t.place({x:q.x+fx/l*k-ux*9,z:q.z+fz/l*k-uz*9},Math.atan2(-(ux-fx/l*.12),-(uz-fz/l*.12)));t.car.velocity.x=(ux-fx/l*.12)*9;t.car.velocity.z=(uz-fz/l*.12)*9;};
      go();const d0=t.city.loose.stats.down;let i=0;for(;i<70&&t.city.loose.stats.down===d0;i++)steps(1,{throttle:.3});tries.push([+l.toFixed(1),t.city.loose.stats.down-d0]);if(t.city.loose.stats.down>d0)break;}
    window.T=0;});console.log('TRIES',JSON.stringify(await p.evaluate(()=>tries)));
  for(const k of [25,110])await snap('row'+k,k=>{steps(k-T,{throttle:.3});T=k;const q=Q;return {s:__CITY__.city.loose.stats,q:[q.x,q.z,q.t],car:[__CITY__.car.position.x,__CITY__.car.position.z],r:shoot([away[0]*6,2.4,away[1]*6],q)};},k);
}
for(const [n,speed] of [['pole',12],['lean',24]].filter(x=>has(x[0]))){
  await p.evaluate(speed=>{const t=__CITY__;start();t.choose('car');const c=t.car.position,q=t.layout.poles.filter(p=>p.next&&p.span>7&&!t.layout.stands?.(p,1.2)).map(p=>({p,d:Math.hypot(p.x-c.x,p.z-c.z)})).sort((a,b)=>a.d-b.d)[0].p;window.Q=q;const l=Math.hypot(q.next.x-q.x,q.next.z-q.z),ux=(q.next.x-q.x)/l,uz=(q.next.z-q.z)/l,k=.22,m=Math.hypot(1,k);aim({x:q.x,z:q.z,fx:(ux+q.nx*k)/m,fz:(uz+q.nz*k)/m},speed,{gap:7});window.T=0;},speed);
  for(const k of [200])await snap(n+k,k=>{const t=__CITY__;steps(k-T,{});T=k;const q=Q,b=t.city.loose.bent.get(q);return {b,speed:Math.hypot(t.car.velocity.x,t.car.velocity.z),car:[t.car.position.x-q.x,t.car.position.z-q.z],r:shoot([-q.nx*9,2.2,-q.nz*9],{...q,y:3.4})};},k);
}
if(has('spill')){
  await p.evaluate(()=>{const t=__CITY__;start();t.choose('moto');const v=nearest(t.life.cars,v=>v.kind==='car'&&!v.link&&v.lane.path.length-v.s>25&&v.s>16);window.V=v;v.stun=99;aim(v,14,{gap:v.length/2+7,side:.4});for(let i=0;i<90&&!t.spill;i++)steps(1);window.T=0;});
  for(const k of [8,30,60,110])await snap('spill'+k,k=>{steps(k-T,{});T=k;const t=__CITY__,c=t.car.position;return {spill:t.spill,shown:t.rides.spill,r:shoot(eyeFor(c,4.4,1.8),{x:c.x,z:c.z})};},k);
}
if(has('rain')){
  await p.evaluate(()=>{const t=__CITY__;t.chooseWeather('豪雨');start();t.choose('scooter');const v=nearest(t.life.cars,v=>v.kind==='scooter'&&!v.link&&v.lane.path.length-v.s>25&&v.s>10);window.V=v;v.stun=99;aim(v,12,{gap:6});for(let i=0;i<90&&!v.knock;i++)steps(1);window.T=0;});
  for(const k of [20,90])await snap('rain'+k,k=>{steps(k-T,{brakeOnly:true});T=k;return {r:shoot(eyeFor(V,5,2.2),V)};},k);
}
if(has('phone')){const c=await b.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true}),q=await open(c);
  console.log('phone',JSON.stringify(await q.evaluate(()=>{const t=__CITY__;start(t.places.find(q=>q.id==='real-lanes'));const w=nearest(t.life.walkers,w=>w.mode==='walk'&&w.path.look!=='main'&&w.path.length>20&&w.s>8&&w.s<w.path.length-8);w.alert=99;const l=w.path.line.points,d=Math.hypot(l[1].x-l[0].x,l[1].z-l[0].z);aim({x:w.x,z:w.z,fx:(l[1].x-l[0].x)/d,fz:(l[1].z-l[0].z)/d},13,{gap:6,side:-w.path.side*.75});for(let i=0;i<240&&!w.fall;i++)steps(1);steps(30,{brakeOnly:true});const r=shoot();const time=f=>{drained();const t0=performance.now();for(let i=0;i<300;i++)f();return +((performance.now()-t0)/300).toFixed(2);};const pl={x:t.car.position.x,z:t.car.position.z,vx:0,vz:0,fx:0,fz:-1,yaw:0,width:1.9};return {fall:!!w.fall,r,all:time(()=>t.step({throttle:0,steer:0,brakeOnly:true})),life:time(()=>t.life.step(1/60,pl)),impact:time(()=>t.life.impact({...t.me,x:pl.x,z:pl.z,px:pl.x,pz:pl.z}))};})));print('phone.jpg',await q.screenshot({type:'jpeg',quality:86}));await c.close();}
await b.close();
