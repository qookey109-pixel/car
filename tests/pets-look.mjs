import {chromium} from '@playwright/test';import fs from 'node:fs';import {execFileSync} from 'node:child_process';
const [what,a1,a2]=process.env.JOB.split(':'),phone=what.startsWith('phone'),night=what.includes('night'),OUT='/tmp/out';fs.mkdirSync(OUT,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
const clip=what==='side'||what==='drive',c=await b.newContext({viewport:phone?{width:844,height:390}:clip?{width:960,height:540}:{width:1280,height:720},...(phone?{isMobile:true,hasTouch:true,deviceScaleFactor:1.5}:{})}),p=await c.newPage();
p.on('pageerror',e=>console.log('PAGEERROR',e.message));p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall/.test(m.text()))console.log('CONSOLE',m.text().slice(0,500));});
await p.addInitScript(()=>{let a=20270101;Math.random=()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};});
const save=(n,buf)=>{fs.writeFileSync(`${OUT}/${n}`,buf);if(process.env.CI){console.log('@@BEGIN '+n);const s=buf.toString('base64');for(let i=0;i<s.length;i+=4000)console.log('@@'+s.slice(i,i+4000));console.log('@@END '+n);}};
const ev=(f,a)=>p.evaluate(f,a),shot=async n=>save(n+'.jpg',await p.screenshot({type:'jpeg',quality:90,timeout:120000}));
async function open(at){
  await p.goto(`${process.env.BASE_URL}sanlu/?qa&at=${at}&time=${night?'night':'morning'}&weather=${encodeURIComponent('晴')}`,{waitUntil:'load'});await p.waitForFunction(()=>window.__CITY__&&document.getElementById('loading')?.hidden&&window.__CITY__.animals,null,{timeout:180000});
  await ev(()=>{const t=__CITY__,g=t.renderer.getContext(),px=new Uint8Array(4);t.freeze();window.L=()=>t.animals.pets.list;window.S=new Set();
    window.run=(sec,i={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true})=>{for(let n=0;n<sec*60;n++)t.step(i);};
    window.paint=()=>{for(let i=0;i<6;i++)t.animals.update(t.camera,true);t.renderer.render(t.scene,t.camera);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);};
    // How many points of the picture the animals take, looked at with and without them.
    window.seen=()=>{const w=g.drawingBufferWidth,h=g.drawingBufferHeight,A=new Uint8Array(w*h*4),B=new Uint8Array(w*h*4),m=t.animals.mesh;paint();g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,A);const v=m.visible;m.visible=false;t.renderer.render(t.scene,t.camera);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,B);m.visible=v;let n=0;for(let i=0;i<A.length;i+=4)if(Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2])>12)n++;return n/(w*h);};
    window.load=()=>{t.render(1/30);const i=t.renderer.info.render,m=t.animals.mesh;return `${i.calls} calls ${i.triangles} triangles, animals ${m.visible?m.geometry.drawRange.count/3:0}`;};
    window.put=(a,d,h,turn,fov,y)=>{const c=t.camera,g=a.yaw+turn;c.position.set(a.x-Math.sin(g)*d,a.y+h,a.z-Math.cos(g)*d);c.lookAt(a.x,a.y+y,a.z);c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld();t.city.update(c.position,{x:c.position.x,z:c.position.z,fx:0,fz:-1,vx:0,vz:0},80);t.agents.update(c,160,true);t.folk.update(c,120,true,t.life.games?.props);};});
}
const WANT={ride:[2.6,1,45,.35],led:[3,1,44,.5],pram:[2.6,1.2,45,.5],lane:[2.8,.9,42,.2],pack:[3.4,1.1,46,.3],seat:[1.7,.55,40,.15],roof:[2.6,.7,42,.1],eave:[2,.7,42,.1],shop:[2.1,.8,42,.2],cat:[1.7,.6,40,.15],cage:[1.7,-.1,40,.25],sparrows:[1.5,.6,42,.05],heron:[1.8,.7,40,.25],chase:[4.5,1.3,48,.4]};
if(clip){
  const from=+a1,to=+a2;await open('-600,-1400');
  await ev(cam=>{for(const id of ['hud','credit'])if(document.getElementById(id))document.getElementById(id).style.display='none';run(1);const t=__CITY__,c=t.car.position,pl=L();t.render(1/30);const f=new t.camera.position.constructor();t.camera.getWorldDirection(f);f.y=0;f.normalize();const s={x:-f.z,z:f.x},at=(d,o)=>({x:c.x+f.x*d+s.x*o,z:c.z+f.z*d+s.z*o}),Y=Math.atan2(-f.x,-f.z);
    const dogs=pl.filter(a=>a.kind==='dog'&&(a.state==='roam'||a.state==='home')&&a.look.build!=='pup'),cats=pl.filter(a=>a.cat&&(a.state==='roam'||a.state==='home')),set=(a,d,o,pose,yaw)=>{if(a)Object.assign(a,{state:'home',home:{...at(d,o),corner:true,yaw},...at(d,o),y:0,high:false,free:false,roof:false,perch:null,leader:null,pose,poseT:5,until:1e9,v:0,yaw,hide:null,goal:null,scare:null,rested:1e9});};
    set(dogs[0],38,.3,'doze',Y+1.2);set(dogs[1],43,-.8,'sit',Y+2.6);set(dogs[2],46,1.0,'flat',Y-1.6);set(cats[0],50,.1,'wash',Y+2);set(dogs[3],54,-.5,'look',Y+2.9);set(cats[1],57,.8,'sit',Y+1.4);set(dogs[4],61,0,'scratch',Y+1);window.MID=at(65,-1);window.AIM=at(44,.1);},what);
  for(let i=0;i<to;i++){const go=i>=from;await ev(([i,cam,go])=>{const t=__CITY__;for(let k=0;k<2;k++)t.step({throttle:.33,steer:0,handbrake:false,nitro:false});if(cam==='drive'){if(go||i%3===0||i>go-30)t.render(1/30);if(go)paint();}else if(go){t.render(1/30);const c=t.camera;c.position.set(MID.x,1.0,MID.z);c.lookAt(AIM.x,.45,AIM.z);c.fov=34;c.updateProjectionMatrix();c.updateMatrixWorld();t.city.update(c.position,{x:c.position.x,z:c.position.z,fx:0,fz:-1,vx:0,vz:0},i%10?4:80);t.agents.update(c,160,true);t.folk.update(c,120,true,t.life.games?.props);paint();}},[i,what,go]);if(go)await p.screenshot({path:`/tmp/f${String(i-from).padStart(4,'0')}.png`,timeout:120000});}
  console.log('STATE',await ev(()=>L().filter(a=>a.shoved).length+' pushed clear'));
  execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','30','-i','/tmp/f%04d.png','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','/tmp/part.mp4']);save(`${what}-${String(from).padStart(4,'0')}.mp4`,fs.readFileSync('/tmp/part.mp4'));
}else if(what==='near'||what==='nightnear'){
  await open(a1);await ev(()=>{for(const id of ['hud','credit'])if(document.getElementById(id))document.getElementById(id).style.display='none';});const got={};
  for(let i=0;i<26;i++){
    const r=await ev(([W,got])=>{run(1.6);const t=__CITY__,is={ride:a=>a.state==='ride',led:a=>a.state==='led',pram:a=>a.kind==='pram',lane:a=>a.home?.corner&&a.state==='home',pack:a=>a.leader&&Math.hypot(a.leader.x-a.x,a.leader.z-a.z)<2.5,seat:a=>a.perch,roof:a=>a.roof,eave:a=>a.home?.high&&a.cat,shop:a=>a.home?.shop&&!a.high,cat:a=>a.cat&&a.state==='roam',cage:a=>a.kind==='cage',sparrows:a=>a.kind==='sparrows'&&!(a.fly>0),heron:a=>a.kind==='heron',chase:a=>a.state==='chase'};
      for(const [k,o] of Object.entries(W)){if((got[k]??0)>=2)continue;const a=L().find(a=>is[k](a)&&!S.has(k+a.id));if(!a)continue;let best=null;for(let n=0;n<8;n++){put(a,o[0],o[1],n*Math.PI/4+.3,o[2],o[3]);const s=seen()*(Math.cos(n*Math.PI/4+.3)*.25+1);if(!best||s>best.s)best={s,n};}S.add(k+a.id);if(best.s<.006)continue;put(a,o[0],o[1],best.n*Math.PI/4+.3,o[2],o[3]);paint();return [k,a.look.build,a.pose,best.s.toFixed(3)];}return null;},[WANT,got]);
    if(r){got[r[0]]=(got[r[0]]??0)+1;console.log('STATE',r.join(' '));await shot(`${what}-${a1.split(',')[0]}-${r[0]}${got[r[0]]}`);}
  }
}else{ // Driving, as the player sees it: the moments when most of them are in the picture.
  await open(a1);let n=0,bar=night?.0006:phone?.0014:.0009;
  for(let i=0;i<34&&n<5;i++){const s=await ev(()=>{run(.7,{throttle:.24,steer:0,handbrake:false,nitro:false});__CITY__.render(1/30);__CITY__.render(1/30);return [seen(),load()];});console.log('STATE',s[0].toFixed(5),s[1]);if(s[0]>bar){await ev(()=>paint());await shot(`${what}-${a1.split(',')[0]}-${n++}`);}}
}
await b.close();
