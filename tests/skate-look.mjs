import {chromium} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const root=process.env.BASE_URL,JOB=process.env.JOB,b=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
const print=(name,buf)=>{const s=buf.toString('base64');console.log('@@BEGIN '+name);for(let i=0;i<s.length;i+=3000)console.log('@@'+s.slice(i,i+3000));console.log('@@END '+name);};
const phone=JOB.includes('phone'),c=await b.newContext({viewport:phone?{width:844,height:390}:{width:960,height:540},...(phone?{isMobile:true,hasTouch:true}:{})}),p=await c.newPage();
p.on('pageerror',e=>console.log('PAGEERROR',e.message));p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log('CONSOLE',m.text().slice(0,600));});
await p.goto(root+'sanlu/?qa&ride=skate',{waitUntil:'networkidle'});await p.waitForFunction(()=>window.__CITY__&&document.getElementById('loading')?.hidden,null,{timeout:90000});
let frame=0;const clip=[];fs.mkdirSync('/tmp/f',{recursive:true});
const shoot=async()=>{const f=`/tmp/f/${String(frame++).padStart(4,'0')}.jpg`;await p.screenshot({path:f,type:'jpeg',quality:88,timeout:120000});return f;};
const film=(name,fps)=>{execFileSync('ffmpeg',['-loglevel','error','-y','-framerate',String(fps),'-i','/tmp/f/%04d.jpg','-c:v','libx264','-pix_fmt','yuv420p','-crf','27','-movflags','+faststart','/tmp/'+name]);print(name,fs.readFileSync('/tmp/'+name));fs.rmSync('/tmp/f',{recursive:true});fs.mkdirSync('/tmp/f');frame=0;};
await p.evaluate(()=>{
  const t=__CITY__,px=new Uint8Array(4),g=t.renderer.getContext();window.dr=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);t.freeze();t.choice.time='morning';t.chooseWeather('晴');t.setSky(true);window.idle={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true};
  for(const id of ['hud','credit'])document.getElementById(id).style.display=location.search.includes('hud')?'':'none';
  window.eye=(from,to,fov=50)=>{const cam=t.camera;cam.position.set(from.x,from.y,from.z);cam.lookAt(to.x,to.y,to.z);cam.fov=fov;cam.updateProjectionMatrix();t.renderer.render(t.scene,cam);dr();};
  // A straight wide street with room.
  window.street=(min=14)=>{const s=t.router.snap(t.network.at([806,356])).at,r=t.network.roads.filter(r=>r.half>=min/2&&Math.hypot(r.a.x-r.b.x,r.a.z-r.b.z)>60).sort((a,b)=>Math.hypot(a.a.x-s.x,a.a.z-s.z)-Math.hypot(b.a.x-s.x,b.a.z-s.z))[0],l=Math.hypot(r.b.x-r.a.x,r.b.z-r.a.z);return {x:r.a.x,z:r.a.z,fx:(r.b.x-r.a.x)/l,fz:(r.b.z-r.a.z)/l,l,half:r.half,name:r.name};};
  window.goTo=(x,z,yaw)=>{t.place({x,z},yaw);t.life.restart({x,z,vx:0,vz:0,fx:-Math.sin(yaw),fz:-Math.cos(yaw)},1);for(let i=0;i<20;i++)t.render(1/30);};
});
if(JOB.startsWith('leap')){
  if(JOB==='leap-table'){
  // Every kind of car there is, standing across or along the way, at three speeds.
  const table=await p.evaluate(()=>{
    const t=__CITY__,S=street(),yaw=Math.atan2(-S.fx,-S.fz),out={},x0=S.x+S.fx*6,z0=S.z+S.fz*6;goTo(x0,z0,yaw);
    const base=t.life.cars.find(v=>v.kind==='car');
    for(const [id,make] of Object.entries(t.vehicles??{sedan:1,taxi:1,hatch:1,suv:1,mpv:1,ecar:1,supercar:1,racer:1,classic:1,police:1,wagon:1,ambulance:1,pickup:1,cabrio:1,kei:1,jeep:1,bridal:1,lesson:1,truck:1,bus:1})){
      out[id]='';for(const across of [0,1])for(const speed of [6,12]){
        t.place({x:x0,z:z0},yaw);for(const v of t.life.cars)v.on=false;for(const w of t.life.walkers)w.on=false;
        const M=t.models[id],v=base;Object.assign(v,{on:true,model:id,kind:M.kind==='truck'||M.kind==='bus'?M.kind:'car',length:M.length,width:M.width,mass:M.mass,knock:null,stun:1e9,v:0,call:null,fx:across?-S.fz:S.fx,fz:across?S.fx:S.fz,x:x0+S.fx*24,z:z0+S.fz*24,link:null});
        const half=(across?M.width:M.length)/2;let pressed=false,names='',bail=0,top=0;t.car.velocity.x=S.fx*speed;t.car.velocity.z=S.fz*speed;
        for(let i=0;i<60*6;i++){const c=t.car.position,gap=(v.x-c.x)*S.fx+(v.z-c.z)*S.fz,jump=!pressed&&gap<Math.max(half+1.5,speed*.45);pressed||=jump;const sp=Math.hypot(t.car.velocity.x,t.car.velocity.z);t.step({...idle,brakeOnly:false,throttle:sp<speed&&!pressed?1:0,jump});if(t.tricks.mode==='bail')bail=1;top=Math.max(top,t.tricks.height);const n=t.tricks.chain.map(q=>q.name).join();if(n.length>names.length)names=n;if(gap<-half-5)break;}
        out[id]+=(bail?'✗':names.includes('跳車')?'✓':'·')+(speed===12?' ':'');
      }
    }
    return out;
  }).catch(e=>'EVAL '+e.message);console.log('STATE table',JSON.stringify(table));}
  if(JOB==='leap-parked'){
  // Parked ones at the kerb, on the real map.
  const parked=await p.evaluate(()=>{
    const t=__CITY__,out={tried:0,over:0,bail:0,inside:0,left:0};const at=t.car.position,list=[...new Set(t.nearWalls(at.x,at.z,240))].filter(w=>w.park).slice(0,12);out.known=list.length;
    for(const c of list)for(const s of [1,-1]){
      const fx=-Math.sin(c.yaw)*s,fz=-Math.cos(c.yaw)*s,x=c.x-fx*11,z=c.z-fz*11;out.tried++;
      t.place({x,z},Math.atan2(-fx,-fz));for(const v of t.life.cars)v.on=false;for(const w of t.life.walkers)w.on=false;t.car.velocity.x=fx*9;t.car.velocity.z=fz*9;let pressed=false,ok=false,bail=false;
      for(let i=0;i<200;i++){const p=t.car.position,gap=(c.x-p.x)*fx+(c.z-p.z)*fz,jump=!pressed&&gap<4.6;pressed||=jump;t.step({...idle,brakeOnly:false,jump});if(t.tricks.chain.some(q=>q.name==='跳車'))ok=true;if(t.tricks.mode==='bail')bail=true;const u=(p.x-c.x)*Math.cos(c.yaw)-(p.z-c.z)*Math.sin(c.yaw),w=(p.x-c.x)*Math.sin(c.yaw)+(p.z-c.z)*Math.cos(c.yaw);if(t.tricks.mode==='roll'&&Math.abs(u)<.7&&Math.abs(w)<1.9)out.inside++;}
      if(!pressed)out.never=(out.never??0)+1;else if(ok)out.over++;else if(bail)out.bail++;else out.other=(out.other??0)+1;if(t.leap.pass.size)out.left++;
    }
    return out;
  }).catch(e=>'EVAL '+e.message);console.log('STATE parked',JSON.stringify(parked));}
  if(JOB==='leap-clip'){
  // A clip: towards two cars in the lane, over them, seen from the side.
  await p.evaluate(()=>{const t=__CITY__,S=street(),yaw=Math.atan2(-S.fx,-S.fz),x0=S.x+S.fx*5+-S.fz*-2.2,z0=S.z+S.fz*5+S.fx*-2.2;goTo(x0,z0,yaw);const two=t.life.cars.filter(v=>v.kind==='car').slice(0,2);for(const v of t.life.cars)if(Math.hypot(v.x-x0,v.z-z0)<45)v.on=false;
    two.forEach((v,i)=>{const M=t.models[['taxi','supercar'][i]];Object.assign(v,{on:true,model:['taxi','supercar'][i],length:M.length,width:M.width,mass:M.mass,paint:M.paints[0],knock:null,stun:1e9,v:0,siren:false,fx:S.fx,fz:S.fz,x:x0+S.fx*(17+i*13),z:z0+S.fz*(17+i*13),link:null});});window.K={S,x0,z0,two,i:0,at:[]};t.car.velocity.x=S.fx*8;t.car.velocity.z=S.fz*8;});
  for(let n=0;n<84;n++){
    await p.evaluate(()=>{const t=__CITY__,{S,x0,z0,two}=K;for(let k=0;k<3;k++){const c=t.car.position,near=two.map(v=>(v.x-c.x)*S.fx+(v.z-c.z)*S.fz).find(d=>d>0)??99,jump=near<4.7&&near>3.6&&t.tricks.mode==='roll'&&K.i-(K.last??-99)>40;if(jump)K.last=K.i;const sp=Math.hypot(t.car.velocity.x,t.car.velocity.z);t.step({...idle,brakeOnly:false,throttle:sp<9?1:0,jump});K.i++;}
      t.render(1/20);document.getElementById('toast').textContent='';const c=t.car.position;eye({x:c.x+S.fx*1.5-S.fz*8.5,y:2.1,z:c.z+S.fz*1.5+S.fx*8.5},{x:c.x+S.fx*2.2,y:1.1,z:c.z+S.fz*2.2},46);});
    const f=await shoot();if(n%5===4||n>8&&n<30&&n%3===0)clip.push(f);
  }
  for(const f of clip.slice(1,8))print(f.split('/').pop(),fs.readFileSync(f));
  film('leap.mp4',20);}
}else{
  const start=await p.evaluate(phone=>{
    const t=__CITY__,S=street(10),yaw=Math.atan2(-S.fx,-S.fz);t.choose('scooter');goTo(S.x+S.fx*25-S.fz*2.4,S.z+S.fz*25+S.fx*2.4,yaw);for(let i=0;i<240;i++)t.step(idle);
    const p=t.car.position,w=t.life.walkers.filter(w=>w.on&&!w.fall&&!w.nimble&&!w.play&&w.mode==='walk'&&(w.x-p.x)*S.fx+(w.z-p.z)*S.fz>9).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];if(!w)return 'nobody';
    const d=Math.hypot(w.x-p.x,w.z-p.z),ux=(w.x-p.x)/d,uz=(w.z-p.z)/d,me={x:w.x-ux*.7,z:w.z-uz*.7,px:w.x-ux*.7,pz:w.z-uz*.7,yaw:Math.atan2(-ux,-uz),vx:ux*8,vz:uz*8,spin:0,hw:.36,hl:.92,mass:190,over:0};t.life.impact(me);window.W=w;window.log=[];return {name:S.name,d,fell:Boolean(w.fall),thrown:w.fall?.thrown};
  },phone);console.log('STATE start',JSON.stringify(start));
  let stage='',shots={};const load={calls:0,triangles:0,ms:0};
  for(let n=0;n<1500;n++){
    const s=await p.evaluate(phone=>{
      const t=__CITY__,u=t.life.help.units[0],stage=u?.stage??'none',slow=stage==='call'||stage==='drive'&&u.v&&Math.hypot(u.v.x-W.x,u.v.z-W.z)>26,steps=slow?20:8;const t0=performance.now();let ev=0;for(let i=0;i<steps;i++)t.step(idle);const ms=(performance.now()-t0)/steps;
      t.render(1/12);dr();const r=t.renderer.info.render,out={stage:t.life.help.units[0]?.stage??'none',calls:r.calls,triangles:r.triangles,ms,toast:document.getElementById('toast').textContent,slow};
      if(!phone&&!slow){const v=t.life.help.units[0]?.v??window.K2?.v;window.K2={v};if(v){
        // From the road behind the ambulance, towards its doors and the one on the ground.
        const go=out.stage==='drive';if(go||!window.C)window.C={x:v.x,z:v.z,fx:v.fx,fz:v.fz};for(const o of t.life.cars)if(o!==v&&o.on&&Math.hypot(o.x-C.x,o.z-C.z)<45)o.on=false;
        if(!go&&!window.M){window.M=1;t.place({x:C.x-C.fx*17+C.fz*3.4,z:C.z-C.fz*17-C.fx*3.4},Math.atan2(-C.fx,-C.fz));}const bed=t.life.help.units[0]?.bed,T=out.stage==='treat'||out.stage==='lift'?W:bed??(window.P??W);window.P={x:T.x,z:T.z};let e;
        if(go)e=[C.x-C.fx*12+C.fz*1.5,3.6,C.z-C.fz*12-C.fx*1.5,C.x,1,C.z];
        else{const a=Math.max(-3.5,(T.x-C.x)*C.fx+(T.z-C.z)*C.fz);e=[C.x+C.fx*(a-7.5)+C.fz*3.6,2.9,C.z+C.fz*(a-7.5)-C.fx*3.6,T.x,.8,T.z];}
        window.E=window.E?E.map((q,i)=>q+(e[i]-q)*.2):e;document.getElementById('toast').textContent='';eye({x:E[0],y:E[1],z:E[2]},{x:E[3],y:E[4],z:E[5]},50);}}
      return out;
    },phone).catch(e=>({err:e.message}));
    if(s.err){console.log('EVAL',s.err);break;}
    if(s.stage!==stage){console.log('STATE',n,JSON.stringify(s));stage=s.stage;}
    load.calls=Math.max(load.calls,s.calls);load.triangles=Math.max(load.triangles,s.triangles);load.ms=Math.max(load.ms,s.ms);
    if(!phone&&!s.slow){const f=await shoot();shots[s.stage]=[...(shots[s.stage]??[]),f];}
    if(phone&&!shots[s.stage]&&['go','treat','home'].includes(s.stage)){shots[s.stage]=1;print('phone-'+s.stage+'.jpg',await p.screenshot({type:'jpeg',quality:85}));}
    if(stage==='none'&&n>30)break;
  }
  console.log('STATE load',JSON.stringify(load));
  if(!phone){for(const [k,l] of Object.entries(shots))print('rescue-'+k+'.jpg',fs.readFileSync(l[Math.floor(l.length*.6)]));film('rescue.mp4',14);}
}
await b.close();
