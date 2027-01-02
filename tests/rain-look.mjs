import {chromium} from '@playwright/test';
const root=process.env.BASE_URL,SIDE=process.env.SIDE,b=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
const print=(name,buf)=>{const s=buf.toString('base64');console.log('@@BEGIN '+name);for(let i=0;i<s.length;i+=3000)console.log('@@'+s.slice(i,i+3000));console.log('@@END '+name);};
const p=await (await b.newContext({viewport:{width:1000,height:625}})).newPage();
p.on('pageerror',e=>console.log('PAGEERROR',e.stack?.slice(0,900)));
await p.goto(root+'sanlu/?qa',{waitUntil:'networkidle'});await p.waitForFunction(()=>window.__CITY__&&document.getElementById('loading')?.hidden,null,{timeout:90000});
const shot=async name=>print(SIDE+'-'+name+'.jpg',await p.screenshot({type:'jpeg',quality:88,timeout:120000}));
for(const level of ['mid','low']){
  await p.evaluate(async level=>{
    const t=__CITY__,px=new Uint8Array(4),g=t.renderer.getContext();window.dr=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);await t.setLevel(level);t.freeze();t.chooseWeather('雨');window.idle={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true};
    for(const id of ['hud','credit'])document.getElementById(id).style.display='none';
    t.choice.time='morning';t.setSky(true);t.life.restart({x:t.car.position.x,z:t.car.position.z,vx:0,vz:0,fx:0,fz:1},2);
    for(let i=0;i<900;i++)t.step(idle);for(let i=0;i<40;i++)t.render(1/30);
    window.eye=(from,to,fov)=>{const cam=t.camera;cam.position.set(from.x,from.y,from.z);cam.lookAt(to.x,to.y,to.z);cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();t.agents.update(cam,160,true);for(let i=0;i<4;i++)t.folk.update(cam,120,true,t.life.games.props);t.air?.update(.016,from,t.weatherNow(),{wind:{x:0,z:0,k:0},height:t.renderer.domElement.height});t.renderer.render(t.scene,cam);dr();};
    const has=(w,n)=>w.on&&w.wears.gear?.some(g=>g[0]===n)&&w.mind?.wet;
    const near=n=>t.life.walkers.filter(w=>has(w,n)).sort((a,b)=>Math.hypot(a.x-t.car.position.x,a.z-t.car.position.z)-Math.hypot(b.x-t.car.position.x,b.z-t.car.position.z));
    window.pick=(n,i)=>near(n)[i];
    window.view=async(w,turn,d,h,fov)=>{const a=w.yaw+turn,go=()=>eye({x:w.x-Math.sin(a)*d,y:h,z:w.z-Math.cos(a)*d},{x:w.x,y:1.55,z:w.z},fov);
      // The modelled people take a moment: wait until the ones in view have been made.
      for(let i=0;i<80;i++){go();const m=t.folk.fine;if(level==='low'||m?.ready&&!m.waiting&&m.of(w)&&i>6)break;await new Promise(r=>setTimeout(r,250));}
      go();return {x:Math.round(w.x),z:Math.round(w.z),kind:w.mind.kind,ready:t.folk.fine?.ready,made:Boolean(t.folk.fine?.of(w)),shown:t.folk.fine?.shown};};
  },level);
  // Three walkers with umbrellas stood side by side on an open spot: front, back and side on.
  const r=await p.evaluate(async level=>{
    const t=__CITY__,car=t.car.position;t.layout.work({x:806,z:356},300);
    const plaza=t.layout.grounds.filter(g=>g.plan?.plaza&&g.plan.plaza.r>6).map(g=>g.plan.plaza).sort((a,b)=>Math.hypot(a.x-806,a.z-356)-Math.hypot(b.x-806,b.z-356))[0];
    t.place({x:plaza.x,z:plaza.z+30},0);for(let i=0;i<30;i++)t.render(1/30);
    const who=t.life.walkers.filter(w=>w.on&&w.mind?.wet&&!w.fall&&!w.wears.kid&&w.wears.gear?.some(g=>g[0]==='umbrella')&&!w.wears.gear.some(g=>['trolley','stroller','board'].includes(g[0]))).slice(0,3);
    who.forEach((w,i)=>{w.wears={...w.wears,gear:[...w.wears.gear.filter(g=>g[0]!=='umbrella'),['poncho',[0xf0c23a,0x3f9f86,0xc8333c][i]]]};});
    const place=()=>who.forEach((w,i)=>{w.x=plaza.x+(i-1)*1.5;w.z=plaza.z+(i===1?-.5:0);w.y=0;w.yaw=[Math.PI+.35,.5,Math.PI/2][i];});
    window.line=async(from,to,fov)=>{for(let i=0;i<80;i++){place();eye(from,to,fov);const m=t.folk.fine;if(level==='low'||m?.ready&&!m.waiting&&who.every(w=>m.of(w))&&i>8)break;await new Promise(r=>setTimeout(r,250));}place();eye(from,to,fov);return {n:who.length,made:who.map(w=>Boolean(t.folk.fine?.of(w))),kinds:who.map(w=>w.mind.kind),spot:[plaza.x,plaza.z]};};
    return line({x:plaza.x,y:1.9,z:plaza.z+4.6},{x:plaza.x,y:1.35,z:plaza.z},48);
  },level);
  console.log('STATE',SIDE,level,'front',JSON.stringify(r));await shot(level+'-front');
  const q=await p.evaluate(([x,z])=>line({x,y:3.1,z:z+7.5},{x,y:1.1,z},42),r.spot);console.log('STATE',SIDE,level,'above',JSON.stringify(q));await shot(level+'-above');
}
await b.close();
