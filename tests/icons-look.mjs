import {chromium} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const root=process.env.BASE_URL,JOB=process.env.JOB,b=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
const print=(name,buf)=>{const s=buf.toString('base64');console.log('@@BEGIN '+name);for(let i=0;i<s.length;i+=3000)console.log('@@'+s.slice(i,i+3000));console.log('@@END '+name);};
const phone=JOB.includes('phone'),size=phone?{width:844,height:390}:{width:1120,height:630};
if(false){for(const [n,o] of [['desk',{viewport:{width:1000,height:620}}],['phone',{viewport:{width:844,height:390},isMobile:true,hasTouch:true}],['tall',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}]]){const p=await (await b.newContext(o)).newPage();await p.goto(root,{waitUntil:'networkidle'});console.log('STATE',n,JSON.stringify(await p.locator('#boot').boundingBox()));print('home-'+n+'.jpg',await p.screenshot({type:'jpeg',quality:85}));}await b.close();process.exit(0);}
const c=await b.newContext({viewport:size,...(phone?{isMobile:true,hasTouch:true}:{})}),p=await c.newPage();
p.on('pageerror',e=>console.log('PAGEERROR',e.message));p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall/.test(m.text()))console.log('CONSOLE',m.text().slice(0,600));});
await p.goto(root+'sanlu/?qa',{waitUntil:'networkidle'});await p.waitForFunction(()=>window.__CITY__&&document.getElementById('loading')?.hidden,null,{timeout:90000});
let frame=0;fs.mkdirSync('/tmp/f',{recursive:true});
const shoot=async()=>{const f=`/tmp/f/${String(frame++).padStart(4,'0')}.jpg`;await p.screenshot({path:f,type:'jpeg',quality:88,timeout:120000});return f;};
const film=(name,fps)=>{execFileSync('ffmpeg',['-loglevel','error','-y','-framerate',String(fps),'-i','/tmp/f/%04d.jpg','-c:v','libx264','-pix_fmt','yuv420p','-crf','31','-movflags','+faststart','/tmp/'+name]);print(name,fs.readFileSync('/tmp/'+name));};
await p.addScriptTag({content:`window.__d=${JOB==='gods'?6.5:4.6};window.__h=${JOB==='gods'?1.75:1.1};`});
await p.evaluate(phone=>{
  const t=__CITY__,px=new Uint8Array(4),g=t.renderer.getContext();window.dr=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);t.freeze();t.choice.time='morning';t.chooseWeather('晴');t.setSky(true);window.idle={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true};
  if(!phone)for(const id of ['hud','credit'])document.getElementById(id).style.display='none';
  window.eye=(from,to,fov=46)=>{const cam=t.camera;cam.position.set(from.x,from.y,from.z);cam.lookAt(to.x,to.y,to.z);cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();t.agents.update(cam,160,true);for(let i=0;i<2;i++)t.folk.update(cam,120,true,t.life.games.props);t.renderer.render(t.scene,cam);dr();};
  // Every place of a sort near a point, and from where it can be seen.
  window.find=(kind,at,n=0)=>{t.layout.work(at,460);const f=t.life.games.turf;for(let i=0;i<60;i++)f.near(at,420);return f.all.filter(s=>s.kind===kind).sort((a,b)=>Math.hypot(a.x-at.x,a.z-at.z)-Math.hypot(b.x-at.x,b.z-at.z))[n];};
  window.goTo=s=>{const r=t.router.snap(s).at,d=Math.hypot(r.x-s.x,r.z-s.z)||1,k=Math.max(1,(s.r+(phone?3.4:5))/d),q={x:s.x+(r.x-s.x)*k,z:s.z+(r.z-s.z)*k};const yaw=Math.atan2(-(s.x-q.x),-(s.z-q.z));t.place(q,yaw);t.life.restart({x:q.x,z:q.z,vx:0,vz:0,fx:-Math.sin(yaw),fz:-Math.cos(yaw)},1);for(let i=0;i<40;i++)t.render(1/30);window.spot=s;};
  window.view=(s,d=6,h=2)=>{let best=null;for(let k=0;k<32;k++){const a=k/32*Math.PI*2;let clear=0;for(let q=1;q<=d;q+=.5)if(!t.nearWalls(s.x+Math.sin(a)*q,s.z+Math.cos(a)*q,.5).some(w=>{const c=Math.cos(w.yaw??0),n=Math.sin(w.yaw??0),dx=s.x+Math.sin(a)*q-w.x,dz=s.z+Math.cos(a)*q-w.z;return Math.abs(dx*c-dz*n)<w.w/2+.3&&Math.abs(dx*n+dz*c)<w.d/2+.3;}))clear+=.5;else break;const sun=Math.cos(a-Math.atan2(t.car.position.x-s.x,t.car.position.z-s.z))*.4;if(!best||clear+sun>best.k)best={k:clear+sun,a,clear};}const q=Math.min(d,Math.max(3.2,best.clear));return {from:{x:s.x+Math.sin(best.a)*q,y:h,z:s.z+Math.cos(best.a)*q},a:best.a,clear:best.clear};};
  window.run=(sec)=>{for(let i=0;i<sec*60;i++)t.step(idle);};
  window.scene=()=>t.life.games.live.get(spot);
  window.JOB_D=__d;window.JOB_H=__h;window.load=()=>{t.render(1/30);dr();return {calls:t.renderer.info.render.calls,tri:t.renderer.info.render.triangles};};
},phone);
const shot=async name=>print(name,await p.screenshot({type:'jpeg',quality:88,timeout:120000}));
const START=await p.evaluate(()=>({x:__CITY__.car.position.x,z:__CITY__.car.position.z}));

const info=await p.evaluate(([job,phone])=>{const t=__CITY__,kind=job.replace('phone-','');window.K=kind;const ic=t.life.games.icons;let at={x:t.car.position.x,z:t.car.position.z};for(const q of [at,...t.layout.landmarks.filter(l=>l.kind==='palace'||l.kind==='temple')]){at={x:q.x,z:q.z};t.layout.work(at,300);for(let i=0;i<200;i++)ic.near(at,240,2);if(ic.all.some(s=>kind==='gossip'||kind==='melon'||s.kind==='march'&&s.what===(kind==='lions'?'lions':'gods')))break;}
  const want=s=>kind==='gossip'?s.kind==='gossip'&&s.half<4.6:s.kind==='march'&&s.what===(kind==='lions'?'lions':'gods');const list=ic.all.filter(want).sort((a,b)=>Math.hypot(a.x-at.x,a.z-at.z)-Math.hypot(b.x-at.x,b.z-at.z));
  window.near=list;return {all:ic.all.map(s=>[s.kind,s.what,s.name,Math.round(Math.hypot(s.x-at.x,s.z-at.z)),t.router.snap(s).road.name]).sort((a,b)=>a[3]-b[3]).slice(0,14)};},[JOB,phone]);console.log('STATE',JSON.stringify(info));
const put=(back,which=0)=>p.evaluate(([back,which])=>{const t=__CITY__,s=near[which];window.spot=s;const r=t.router.snap(s).road,l=Math.hypot(r.b.x-r.a.x,r.b.z-r.a.z),u=s.points?{x:s.points[6].x-s.points[2].x,z:s.points[6].z-s.points[2].z}:{x:Math.sin(s.yaw),z:Math.cos(s.yaw)},k=Math.hypot(u.x,u.z),f={x:u.x/k,z:u.z/k},a=s.points?s.points[2]:{x:s.x-f.z*s.half*.48,z:s.z+f.x*s.half*.48},q={x:a.x-f.x*back,z:a.z-f.z*back};
  const yaw=Math.atan2(-f.x,-f.z);t.place(q,yaw);t.life.restart({x:q.x,z:q.z,vx:0,vz:0,fx:f.x,fz:f.z},1);for(let i=0;i<30;i++){t.render(1/30);dr();}run(.7);return {q,name:t.router.snap(s).road.name,temple:s.name,live:Boolean(t.life.games.live.get(s)),ride:t.rides?.id};},[back,which]);
await p.evaluate(()=>{window.sim=sec=>{const t=__CITY__,c=t.car.position,me={x:c.x,z:c.z,vx:0,vz:0,fx:0,fz:-1,yaw:0,width:1.86};for(let i=0;i<sec*60;i++)t.life.step(1/60,me);};window.scene=()=>__CITY__.life.games.live.get(spot);
  // A camera ahead of somebody in the line, on the side with more room, looking back at them.
  window.ahead=(o,d,side,h,fov,aim=1.3)=>{const w=o.w??o,f={x:-Math.sin(w.yaw),z:-Math.cos(w.yaw)};window.F=window.F?{x:F.x*.93+f.x*.07,z:F.z*.93+f.z*.07}:f;const k=Math.hypot(F.x,F.z);eye({x:w.x+F.x/k*d-F.z/k*side,y:h,z:w.z+F.z/k*d+F.x/k*side},{x:w.x,y:aim,z:w.z},fov);};});
if(phone){
  const kind=JOB.replace('phone-','');console.log('STATE',JSON.stringify(await put(kind==='gossip'?8:16)));
  if(kind==='gossip'){await p.evaluate(()=>{run(3);for(let i=0;i<6;i++){__CITY__.render(1/60);dr();}});await shot('phone-gossip-0.jpg');await p.evaluate(()=>{__CITY__.life.hoot({x:__CITY__.car.position.x,z:__CITY__.car.position.z,fx:0,fz:1});run(1);for(let i=0;i<6;i++){__CITY__.render(1/60);dr();}});await shot('phone-gossip-1.jpg');}
  else{let m={calls:0,tri:0};console.log('STATE',JSON.stringify(await p.evaluate(()=>{const t=__CITY__;let n=0;const far=()=>{const w=scene()?.march.list[0].w,c=t.car.position;return w?Math.hypot(w.x-c.x,w.z-c.z):99;};const ahead=()=>{const c=t.car.position,q=c,f=t.chase;return true;};while(far()>17&&n++<150)run(1);return {far:far(),n};})));
    for(let i=0;i<6;i++){const l=await p.evaluate(()=>{const t=__CITY__,w=scene()?.march.list.at(-1).w;if(w){const f={x:-Math.sin(w.yaw),z:-Math.cos(w.yaw)};t.place({x:w.x-f.x*6.5,z:w.z-f.z*6.5},w.yaw);}run(1);for(let i=0;i<4;i++){__CITY__.render(1/60);dr();}return load();});m.calls=Math.max(m.calls,l.calls);m.tri=Math.max(m.tri,l.tri);await shot(JOB+'-'+i+'.jpg');}console.log('STATE load',JSON.stringify(m));}
}else if(JOB==='melon'){
  console.log('STATE',JSON.stringify(await p.evaluate(()=>{const t=__CITY__;run(2);return t.life.cars.filter(v=>v.on&&v.model==='melon').length;})));
  const close=async(name,d,side,h,fov,test)=>{const r=await p.evaluate(([d,side,h,fov,test])=>{const t=__CITY__;let v=null,n=0;while(!(v=t.life.cars.find(v=>v.on&&v.model==='melon'&&!v.knock&&(test==='jump'?v.link&&t.cast.words.some(o=>o.w===v):v.v>1&&Math.hypot(v.x-t.car.position.x,v.z-t.car.position.z)<90)))&&n++<(test==='jump'?3200:300))sim(.2);if(!v)return null;window.F=null;v.yaw=Math.atan2(-v.fx,-v.fz);for(let i=0;i<4;i++)ahead(v,d,side,h,fov,test==='jump'?1.6:1.15);return {n,v:v.v};},[d,side,h,fov,test]);console.log('STATE',name,JSON.stringify(r));if(r)await shot(name);await p.evaluate(()=>run(3));};
  await close('melon-0.jpg',2.6,1.5,1.7,40,'');await close('melon-1.jpg',2.4,-1.6,1.6,40,'');await close('melon-jump-0.jpg',6.5,3,2.4,46,'jump');await close('melon-jump-1.jpg',7.5,-3,2.6,46,'jump');
}else if(JOB==='gossip'){
  for(const n of [0,1]){console.log('STATE',JSON.stringify(await put(30,n)));await p.evaluate(()=>{run(4);window.S=scene();for(let i=0;i<4;i++){const c=Math.cos(spot.yaw),q=Math.sin(spot.yaw);eye({x:spot.x+2.6*c+5*q,y:1.9,z:spot.z-2.6*q+5*c},{x:spot.x,y:1.2,z:spot.z},46);}});await shot('gossip-'+n+'.jpg');
    await p.evaluate(()=>{let n=0;while(!__CITY__.life.cars.some(v=>v.on&&Math.hypot(v.x-spot.x,v.z-spot.z)<6)&&n++<400)run(.1);S.horn({x:spot.x+3,z:spot.z});run(1);for(let i=0;i<4;i++){const c=Math.cos(spot.yaw),q=Math.sin(spot.yaw);eye({x:spot.x-3*c-7*q,y:2.6,z:spot.z+3*q-7*c},{x:spot.x,y:1.1,z:spot.z},50);}});await shot('gossip-honk-'+n+'.jpg');}
}else{
  console.log('STATE',JSON.stringify(await put(34)));const lead=JOB==='gods'?'godwalk':'lionhead';
  await p.evaluate(lead=>{run(8);window.who=()=>scene().march.list.filter(o=>o.move===lead);window.F=null;},lead);
  for(const i of [0,1]){await p.evaluate(i=>{run(2.3);window.F=null;const o=who()[i]??who()[0];for(let k=0;k<4;k++)ahead(o,JOB_D,-2.3-i*.5,2.1,46,JOB_H);},i).catch(e=>console.log('STATE err',e.message.slice(0,200)));await shot(JOB+'-'+i+'.jpg');}
  await p.evaluate(()=>{window.F=null;});
  for(let i=0;i<84;i++){await p.evaluate(([i,g])=>{for(let k=0;k<5;k++)__CITY__.step(idle);const l=scene().march.list;ahead(l[g?3:2],g?8.5:5.4,g?-2.4:-2.8,g?2.3:1.9,52,g?1.5:1.05);},[i,JOB==='gods']);await shoot();}
  film(JOB+'.mp4',12);for(const i of [10,35,60,82])print(JOB+'-film-'+i+'.jpg',fs.readFileSync(`/tmp/f/${String(i).padStart(4,'0')}.jpg`));
  console.log('STATE',JSON.stringify(await p.evaluate(()=>{let n=0;while(!(scene().march.show>0)&&n++<200)run(.2);run(1.9);window.F=null;const o=scene().march.list[2];for(let k=0;k<4;k++)ahead(o,7,-2.6,2.1,50,1.5);return n;})));await shot(JOB+'-show.jpg');
}
await b.close();
