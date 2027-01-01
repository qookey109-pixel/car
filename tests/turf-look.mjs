import {chromium} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const root=process.env.BASE_URL,JOB=process.env.JOB,b=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
const print=(name,buf)=>{const s=buf.toString('base64');console.log('@@BEGIN '+name);for(let i=0;i<s.length;i+=3000)console.log('@@'+s.slice(i,i+3000));console.log('@@END '+name);};
const phone=JOB.includes('phone'),size=phone?{width:844,height:390}:{width:1120,height:630};
if(JOB==='home'){for(const [n,o] of [['desk',{viewport:{width:1000,height:620}}],['phone',{viewport:{width:844,height:390},isMobile:true,hasTouch:true}],['tall',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}]]){const p=await (await b.newContext(o)).newPage();await p.goto(root,{waitUntil:'networkidle'});console.log('STATE',n,JSON.stringify(await p.locator('#boot').boundingBox()));print('home-'+n+'.jpg',await p.screenshot({type:'jpeg',quality:85}));}await b.close();process.exit(0);}
const c=await b.newContext({viewport:size,...(phone?{isMobile:true,hasTouch:true}:{})}),p=await c.newPage();
p.on('pageerror',e=>console.log('PAGEERROR',e.message));p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall/.test(m.text()))console.log('CONSOLE',m.text().slice(0,600));});
await p.goto(root+'sanlu/?qa',{waitUntil:'networkidle'});await p.waitForFunction(()=>window.__CITY__&&document.getElementById('loading')?.hidden,null,{timeout:90000});
let frame=0;fs.mkdirSync('/tmp/f',{recursive:true});
const shoot=async()=>{const f=`/tmp/f/${String(frame++).padStart(4,'0')}.jpg`;await p.screenshot({path:f,type:'jpeg',quality:88,timeout:120000});return f;};
const film=(name,fps)=>{execFileSync('ffmpeg',['-loglevel','error','-y','-framerate',String(fps),'-i','/tmp/f/%04d.jpg','-c:v','libx264','-pix_fmt','yuv420p','-crf','31','-movflags','+faststart','/tmp/'+name]);print(name,fs.readFileSync('/tmp/'+name));};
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
  window.load=()=>{t.render(1/30);dr();return {calls:t.renderer.info.render.calls,tri:t.renderer.info.render.triangles};};
},phone);
const shot=async name=>print(name,await p.screenshot({type:'jpeg',quality:88,timeout:120000}));
const START=await p.evaluate(()=>({x:__CITY__.car.position.x,z:__CITY__.car.position.z}));
if(JOB==='looks'){
  await p.evaluate(at=>{const t=__CITY__,r=t.network.roads.filter(r=>r.half>5&&Math.hypot(r.a.x-r.b.x,r.a.z-r.b.z)>50).sort((a,b)=>Math.hypot(a.a.x-at.x,a.a.z-at.z)-Math.hypot(b.a.x-at.x,b.a.z-at.z))[0],m={x:(r.a.x+r.b.x)/2,z:(r.a.z+r.b.z)/2},yaw=Math.atan2(r.b.x-r.a.x,r.b.z-r.a.z);t.place({x:m.x-Math.sin(yaw)*22,z:m.z-Math.cos(yaw)*22},yaw);t.life.restart({x:m.x,z:m.z,vx:0,vz:0,fx:0,fz:1},0);for(const v of t.life.cars)v.on=false;window.M={...m,yaw};console.warn('ready');for(let i=0;i<30;i++)t.render(1/30);},START);
  for(const [n,o] of [['normal',null],['armed',{}],['hurt',{}],['patched',{}]]){
    await p.evaluate(([n])=>{const t=__CITY__,L=t.life.walkers;for(let i=L.length-1;i>=0;i--)L.splice(i,1);const c=Math.cos(M.yaw),s=Math.sin(M.yaw),arms=['blade','pole','bat','slipper','lid','blade'];
      ['bro','slipper','troupe','boss','inked','sis'].forEach((k,i)=>{const x=(i-2.5)*.95,w={id:99000+i,on:true,play:{},mode:'play',side:0,x:M.x+x*c,z:M.z-x*s,y:0,yaw:M.yaw+Math.PI,...t.cast.make(7+i*3,k)};t.cast.settle(w);w.mind.idle='';w.still=true;if(n!=='normal'){w.mind.carry='';}
        if(n==='armed')t.cast.wear(w,{arm:arms[i]});if(n==='hurt'){t.cast.wear(w,{harm:1+i%3,cut:i%3===2});}if(n==='patched'){t.cast.wear(w,{harm:1+i%3});t.cast.wear(w,{patch:true});}w.moves=n==='normal'?{name:['callout','squat','folded','tell','brag','look'][i],t:2.2,len:3}:n==='armed'?{name:['guardup','brag','guardup','brag','guardup','slash'][i],t:.25,len:.62}:null;L.push(w);});
      const f={x:M.x+Math.sin(M.yaw)*5.2,y:1.55,z:M.z+Math.cos(M.yaw)*5.2};for(let i=0;i<5;i++)eye(f,{x:M.x,y:.95,z:M.z},n==='hurt'||n==='patched'?34:38);},[n]);
    await shot('looks-'+n+'.jpg');
  }
}else{
  const kind=JOB.replace('phone-',''),info=await p.evaluate(([kind,at])=>{const s=find(kind,at,0);goTo(s);run(.1);const t=__CITY__,near=t.router.snap(s).road;return {spot:{x:s.x,z:s.z,name:s.name,kind:s.kind},road:near.name,live:Boolean(scene()),all:t.life.games.turf.all.map(q=>[q.kind,q.name,t.router.snap(q).road.name,Math.round(Math.hypot(q.x-at.x,q.z-at.z))]).sort((a,b)=>a[3]-b[3]).slice(0,14)};},[kind,START]);console.log('STATE',JSON.stringify(info));
  if(kind==='brawl'){
    console.log('STATE',JSON.stringify(await p.evaluate(()=>{let n=0;while(scene()&&scene().brawl.phase!=='fight'&&n++<80)run(.5);run(.5);return {phase:scene()?.brawl.phase,n,view:view(spot)};})));
    if(phone){let m={calls:0,tri:0};for(let i=0;i<14;i++){const l=await p.evaluate(()=>{run(1);return load();});m.calls=Math.max(m.calls,l.calls);m.tri=Math.max(m.tri,l.tri);if(i===5||i===10)await shot('phone-brawl-'+i+'.jpg');}console.log('STATE load',JSON.stringify(m));}
    else{for(let i=0;i<150;i++){await p.evaluate(i=>{for(let k=0;k<4;k++)__CITY__.step(idle);if(i%15===0)window.V=view(spot,6.5,2.1);const v=V;eye(v.from,{x:spot.x,y:.85,z:spot.z},52);},i);await shoot();}film('brawl.mp4',15);for(const i of [30,60,90,120,148])print('brawl-'+i+'.jpg',fs.readFileSync(`/tmp/f/${String(i).padStart(4,'0')}.jpg`));
      await p.evaluate(()=>{let n=0;while(scene().brawl.phase!=='gather'&&n++<80)run(.5);run(5);const v=view(spot,6.5,1.9);eye(v.from,{x:spot.x,y:.85,z:spot.z},52);});await shot('after.jpg');}
  }else{
    await p.evaluate(()=>run(6));
    for(let i=0;i<4;i++){await p.evaluate(i=>{run(2.2);const s=scene(),c=spot.kind==='parade'?{...spot,x:s.props[0].x,z:s.props[0].z}:spot,v=view(c,6.5,1.9);eye(v.from,{x:c.x,y:spot.kind==='parade'?1.1:.8,z:c.z},50);},i);await shot(kind+'-'+i+'.jpg');}
  }
}
await b.close();
