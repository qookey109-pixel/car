import {chromium} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const root=process.env.BASE_URL,JOB=process.env.JOB,b=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
const print=(name,buf)=>{const s=buf.toString('base64');console.log('@@BEGIN '+name);for(let i=0;i<s.length;i+=3000)console.log('@@'+s.slice(i,i+3000));console.log('@@END '+name);};
const phone=JOB.startsWith('phone'),size=phone?{width:844,height:390}:{width:1120,height:630};
const c=await b.newContext({viewport:size,...(phone?{isMobile:true,hasTouch:true}:{})}),p=await c.newPage();
p.on('pageerror',e=>console.log('PAGEERROR',e.message));p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall/.test(m.text()))console.log('CONSOLE',m.text().slice(0,600));});
await p.goto(root+'sanlu/?qa',{waitUntil:'networkidle'});await p.waitForFunction(()=>window.__CITY__&&document.getElementById('loading')?.hidden,null,{timeout:90000});
let frame=0;fs.mkdirSync('/tmp/f',{recursive:true});
const shoot=async()=>{await p.screenshot({path:`/tmp/f/${String(frame++).padStart(4,'0')}.jpg`,type:'jpeg',quality:88,timeout:120000});};
const film=(name,fps)=>{execFileSync('ffmpeg',['-loglevel','error','-y','-framerate',String(fps),'-i','/tmp/f/%04d.jpg','-c:v','libx264','-pix_fmt','yuv420p','-crf','29','-movflags','+faststart','/tmp/'+name]);print(name,fs.readFileSync('/tmp/'+name));fs.rmSync('/tmp/f',{recursive:true});fs.mkdirSync('/tmp/f');frame=0;};
const shot=async name=>print(name,await p.screenshot({type:'jpeg',quality:88,timeout:120000}));
await p.evaluate(phone=>{
  const t=__CITY__,px=new Uint8Array(4),g=t.renderer.getContext();window.dr=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);t.freeze();
  if(!phone)for(const id of ['hud','credit'])document.getElementById(id).style.display='none';
  window.sky=(time,w)=>{t.choice.time=time;t.minute={morning:600,evening:1020,night:1230}[time];t.chooseWeather(w);t.setSky(true);};
  window.me=()=>{const q=t.car.quaternion,fx=-2*(q.x*q.z+q.w*q.y),fz=-(1-2*(q.x*q.x+q.y*q.y)),l=Math.hypot(fx,fz);return {x:t.car.position.x,z:t.car.position.z,fx:fx/l,fz:fz/l,minute:600};};
  window.go=(sec,dt=1/15)=>{for(let i=0;i<sec/dt;i++)t.render(dt);dr();};
  // Only the sky things move on, without drawing the town each time.
  window.pass=sec=>{for(let i=0;i<sec*20;i++)t.aloft.aloft.step(.05,me(),{minute:t.minute,mode:t.mode,weather:t.weatherNow()});};
  window.find=kind=>{let o=null;const e=t.camera.position;t.aloft.aloft.draw(e,(k,q)=>{if(k===kind&&q.a>.05&&(!o||Math.hypot(q.x-e.x,q.z-e.z)<Math.hypot(o.x-e.x,o.z-e.z)))o={...q};},()=>{},()=>{},false);return o;};
  // Through a long lens from the street, at the nearest one of a kind.
  window.lens=(kind,wide)=>{const o=find(kind);if(!o)return null;const cam=t.camera;cam.position.y=Math.max(cam.position.y,3);const d=cam.position.distanceTo(o);cam.lookAt(o.x,o.y,o.z);cam.fov=Math.atan(wide/2/d)*114.6;cam.updateProjectionMatrix();cam.updateMatrixWorld();t.aloft.update(0,cam,me(),{minute:t.minute,mode:t.mode,weather:t.weatherNow()});for(const m of t.scene.children)if(m.isMesh||m.isGroup){m.userData.was=m.visible;if(!Object.values(t.aloft.batches).includes(m)&&m.renderOrder!==9)m.visible=false;}t.renderer.render(t.scene,cam);dr();for(const m of t.scene.children)if('was' in m.userData)m.visible=m.userData.was;return {kind,d:Math.round(d),y:Math.round(o.y)};};
  window.load=()=>{t.render(1/30);dr();return {calls:t.renderer.info.render.calls,tri:t.renderer.info.render.triangles};};
  window.along=()=>{const n=t.network.roads.filter(r=>r.half>7&&!/三和路/.test(r.name)&&Math.hypot(r.a.x-r.b.x,r.a.z-r.b.z)>90);return n;};
},phone);
const ev=(f,a)=>p.evaluate(f,a),log=async(n,f,a)=>console.log('STATE',n,JSON.stringify(await ev(f,a)));
if(JOB==='models'){
  await ev(()=>{sky('morning','晴');go(.5);const A=__CITY__.aloft.aloft,m=me();for(const k of ['heli','egret','drone','ufo'])A.call[k](m);pass(5);});
  for(const [k,w] of [['heli',16],['egret',9],['drone',1.6],['ufo',17],['pigeon',16]]){await log(k,([k,w])=>lens(k,w),[k,w]);await shot('m-'+k+'.jpg');}
  await ev(()=>{const A=__CITY__.aloft.aloft;A.jets.length=0;A.call.jet(me(),5600);A.call.jet(me(),4700);A.jets[0].prop=false;A.jets[1].prop=true;});
  for(const [k,w] of [['jet',48],['prop',36]]){await log(k,([k,w])=>lens(k,w),[k,w]);await shot('m-'+k+'.jpg');}
  await ev(()=>{sky('night','晴');go(.2);});for(const [k,w] of [['jet',48],['prop',36]]){await log(k,([k,w])=>lens(k,w),[k,w]);await shot('m-night-'+k+'.jpg');}
}
if(JOB==='day'||JOB==='phone-day'){
  const T=phone?'phone-':'';
  await ev(()=>{sky('morning','晴');go(1);});
  await log('roads',()=>{const s=__CITY__.life.games.spots.filter(q=>q.kind==='kite');return [s.length,s.slice(0,3)];});
  await ev(()=>{const A=__CITY__.aloft.aloft,m=me();A.jets.length=0;const ang=0;A.call.heli(m);A.call.egret(m);A.call.drone(m);});
  for(let i=0;i<4;i++){await ev(()=>{pass(1.4);go(1.6);});await log('day'+i,()=>['heli','egret','drone','pigeon','jet'].map(k=>{const o=find(k),c=__CITY__.camera;if(!o)return [k,0];const v=c.position.clone().set(o.x,o.y,o.z).project(c);return [k,+v.x.toFixed(2),+v.y.toFixed(2),+v.z.toFixed(2)];}));await shot(T+'day-'+i+'.jpg');}
  // Facing the line the aircraft come down.
  await ev(()=>{const t=__CITY__,r=along().map(r=>({r,yaw:Math.atan2(r.a.x-r.b.x,r.a.z-r.b.z),d:Math.abs((r.a.z+r.b.z)/2-150)})).filter(q=>Math.abs(Math.sin(q.yaw))>.85).sort((a,b)=>a.d-b.d)[0],yaw=Math.sin(r.yaw)>0?r.yaw:r.yaw+Math.PI,m={x:(r.r.a.x+r.r.b.x)/2,z:(r.r.a.z+r.r.b.z)/2};t.place(m,yaw);go(1);const A=t.aloft.aloft;A.jets.length=0;A.call.jet(me(),5997-m.x+(-me().x+m.x)+1100);A.jets[0].prop=false;});
  for(let i=0;i<4;i++){await ev(()=>{pass(.5);go(1.6);});await shot(T+'landing-'+i+'.jpg');}
  await ev(()=>{const t=__CITY__,at=t.car.position,s=t.life.games.spots.filter(q=>q.kind==='kite').sort((a,b)=>Math.hypot(a.x-at.x,a.z-at.z)-Math.hypot(b.x-at.x,b.z-at.z));window.K=s;const q=s[0],n=t.router.snap(q);const yaw=Math.atan2(-(q.x+20-n.at.x),-(q.z+16-n.at.z));t.place(n.at,yaw);t.life.restart({...me(),vx:0,vz:0},1);go(4);for(let i=0;i<120;i++)t.step({throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true});go(3);});
  await log('kite',()=>({k:find('kite'),d:Math.hypot(K[0].x-__CITY__.car.position.x,K[0].z-__CITY__.car.position.z),live:__CITY__.life.games.live.has(K[0])}));await shot(T+'kite-0.jpg');
  if(!phone){await ev(()=>{const t=__CITY__,q=K[0],c=t.camera,o=find('kite');c.position.set(q.x-16,2,q.z-11);c.lookAt(q.x+14,13,q.z+11);c.fov=70;c.updateProjectionMatrix();c.updateMatrixWorld();t.agents.update(c,160,true);t.folk.update(c,120,true,t.life.games.props);t.aloft.update(0,c,me(),{minute:600,mode:t.mode,weather:t.weatherNow()});t.renderer.render(t.scene,c);dr();});await shot('kite-1.jpg');}
  await log('load',()=>load());
}
if(JOB==='fire'){
  await ev(()=>{sky('night','晴');__CITY__.aloft.aloft.jets.length=0;go(1);__CITY__.aloft.aloft.call.fire(me());});
  for(let i=0;i<110;i++){await ev(()=>go(.1,.1));await shoot();}for(const i of [20,30,45,55,65,75,90,105])print('fire-'+i+'.jpg',fs.readFileSync(`/tmp/f/${String(i).padStart(4,'0')}.jpg`));film('fire.mp4',10);
}
if(JOB==='ufo'){
  await ev(()=>{sky('evening','晴');go(1);__CITY__.aloft.aloft.call.ufo(me());});
  for(let i=0;i<120;i++){await ev(()=>go(.1,.1));await shoot();}for(const i of [8,14,40,60,80])print('ufo-'+i+'.jpg',fs.readFileSync(`/tmp/f/${String(i).padStart(4,'0')}.jpg`));film('ufo.mp4',10);
  await ev(()=>{sky('night','晴');go(1);__CITY__.aloft.aloft.call.ufo(me());pass(6);go(.1);});await shot('ufo-night.jpg');
}
if(JOB==='star'){
  await ev(()=>{sky('night','晴');go(1);});for(let i=0;i<3;i++){await ev(()=>{__CITY__.aloft.aloft.jets.length=0;__CITY__.aloft.aloft.call.star(me());pass(.5);go(.07,.07);});await shot('star-'+i+'.jpg');}
  await ev(()=>{const A=__CITY__.aloft.aloft;A.jets.length=0;const m=me();A.call.jet(m,5997-m.x+900);go(.2);});await shot('night-jet.jpg');
  await ev(()=>{sky('evening','多雲');go(.5);const A=__CITY__.aloft.aloft,m=me();A.call.heli(m);A.call.egret(m);pass(7);go(.2);});await shot('evening.jpg');
}
if(JOB==='phone-night'){
  await ev(()=>{sky('night','晴');go(1);__CITY__.aloft.aloft.call.fire(me());__CITY__.aloft.aloft.call.heli(me());__CITY__.aloft.aloft.call.drone(me());});let m={calls:0,tri:0};
  for(let i=0;i<30;i++){const l=await ev(()=>{pass(.5);return load();});m.calls=Math.max(m.calls,l.calls);m.tri=Math.max(m.tri,l.tri);if(i===14||i===22)await shot('phone-night-'+i+'.jpg');}console.log('STATE load',JSON.stringify(m));
}
if(JOB.includes('bow')){
  for(const [time,n] of [['evening',0],['morning',1]]){await ev(time=>{const t=__CITY__;sky(time,'雨');go(.5);const s=time==='evening'?[-145,75]:[95,-65],want=Math.atan2(s[0],s[1]),at=me(),r=t.network.roads.filter(r=>r.half>5&&Math.hypot(r.a.x-r.b.x,r.a.z-r.b.z)>70&&!t.layout.freeway.columns.some(c=>Math.hypot(c.x-r.a.x,c.z-r.a.z)<130)).map(r=>{let y=Math.atan2(r.a.x-r.b.x,r.a.z-r.b.z);const d=a=>Math.abs(Math.atan2(Math.sin(a-want),Math.cos(a-want)));if(d(y+Math.PI)<d(y))y+=Math.PI;return {r,y,d:d(y),f:Math.hypot(r.a.x-at.x,r.a.z-at.z)};}).filter(q=>q.d<.25).sort((a,b)=>a.f-b.f)[time==='evening'?0:3];
    t.place({x:(r.r.a.x+r.r.b.x)/2,z:(r.r.a.z+r.r.b.z)/2},r.y);go(.5);sky(time,'晴');pass(7);go(.5);},time);await log('bow',()=>__CITY__.aloft.aloft.bow);await shot(JOB+'-'+n+'.jpg');}
  await log('load',()=>load());
}
await b.close();
