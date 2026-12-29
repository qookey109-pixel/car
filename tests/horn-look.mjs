import {chromium} from '@playwright/test';
const root=process.env.BASE_URL,b=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
const print=(name,buf)=>{const s=buf.toString('base64');console.log('@@BEGIN '+name);for(let i=0;i<s.length;i+=3000)console.log('@@'+s.slice(i,i+3000));console.log('@@END '+name);};
for(const line of process.env.SHOTS.split(' ')){
  const [name,ride,view,weather,size='desk',cam='',at='']=line.split(','),[w,h]={desk:[1280,720],phone:[844,390]}[size],c=await b.newContext({viewport:{width:w,height:h},...(size!=='desk'?{isMobile:true,hasTouch:true}:{})}),p=await c.newPage();
  p.on('pageerror',e=>console.log('PAGEERROR',name,e.message));p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log('CONSOLE',name,m.text().slice(0,700));});
  await p.goto(root+'sanlu/?qa&view='+view+(at?'&at='+at.replace('/',','):''),{waitUntil:'networkidle'});await p.waitForFunction(()=>window.__CITY__&&document.getElementById('loading')?.hidden,null,{timeout:90000});
  if(ride==='wav'){
    const r=await p.evaluate(async()=>{const t=__CITY__,out={};for(const id of ['car','moto','scooter','van']){const c=new OfflineAudioContext(1,44100*1.3,44100),g=c.createGain();g.gain.value=1;g.connect(c.destination);t.horn.sound(c,g,id,.1);out[id]=Array.from((await c.startRendering()).getChannelData(0),v=>Math.round(v*32767));}return out;});
    for(const [id,v] of Object.entries(r))print('horn-'+id+'.raw',Buffer.from(Int16Array.from(v).buffer));await c.close();continue;
  }
  const state=await p.evaluate(async({ride,view,weather,cam})=>{
    const t=__CITY__,px=new Uint8Array(4),g=t.renderer.getContext();if(view==='in')await t.loadCockpit();t.freeze();if(ride!=='car')t.choose(ride);t.choice.time='night';t.chooseWeather(weather);t.setSky(true);
    const go={throttle:1,steer:0,handbrake:false,nitro:false,brakeOnly:false};t.life.restart({x:t.car.position.x,z:t.car.position.z,vx:0,vz:0,fx:0,fz:-1},.5);
    for(let i=0;i<20;i++)t.render(1/30);for(let i=0;i<70;i++){t.step(go);if(i%6===5)t.render(.1);}document.getElementById('toast').textContent='';for(let i=0;i<3;i++)t.render(1/60);
    if(cam==='front'){const q=t.car.position,d=new q.constructor(),C=t.camera,D=new C.position.constructor();C.getWorldDirection(D);C.position.set(q.x+D.x*5-D.z*2.6,1.5,q.z+D.z*5+D.x*2.6);C.lookAt(q.x,.8,q.z);C.fov=42;C.updateProjectionMatrix();t.renderer.render(t.scene,C);}
    if(cam){for(const id of ['hud','credit']){const e=document.getElementById(id);if(e)e.style.display='none';}}
    g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);const r=t.renderer.info.render;return {calls:r.calls,triangles:r.triangles,beam:t.beam?.id,level:t.beam?.level};
  },{ride,view,weather,cam}).catch(e=>'EVAL '+e.message);
  console.log('STATE',name,JSON.stringify(state));print(name+'.jpg',await p.screenshot({type:'jpeg',quality:88,timeout:120000}));await c.close();
}
await b.close();
