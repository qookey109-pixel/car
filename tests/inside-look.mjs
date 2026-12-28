import {chromium} from '@playwright/test';
const root=process.env.BASE_URL,b=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
const print=(name,buf)=>{const s=buf.toString('base64');console.log('@@BEGIN '+name);for(let i=0;i<s.length;i+=3000)console.log('@@'+s.slice(i,i+3000));console.log('@@END '+name);};
// name,ride,time,weather,action,size
for(const line of process.env.SHOTS.split(' ')){
  const [name,ride,time,weather,act='go',size='desk',at='']=line.split(',');
  const [w,h]={desk:[1280,720],phone:[844,390],tall:[390,844]}[size],c=await b.newContext({viewport:{width:w,height:h},...(size!=='desk'?{isMobile:true,hasTouch:true}:{})}),p=await c.newPage();
  p.on('pageerror',e=>console.log('PAGEERROR',name,e.message));p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log('CONSOLE',name,m.text().slice(0,700));});
  await p.goto(root+'sanlu/?qa&view=in'+(at?'&at='+at.replace('/',','):''),{waitUntil:'networkidle'});await p.waitForFunction(()=>window.__CITY__&&document.getElementById('loading')?.hidden,null,{timeout:90000});
  const state=await p.evaluate(async({ride,time,weather,act})=>{
    const t=__CITY__;await t.loadCockpit();t.freeze();if(ride!=='car')t.choose(ride);t.choice.time=time;t.chooseWeather(weather);t.setSky(true);
    const go={throttle:1,steer:0,handbrake:false,nitro:false,brakeOnly:false},n={go:80,left:60,right:60,stop:0,brake:90,wipe:70}[act]??80,px=new Uint8Array(4),g=t.renderer.getContext();
    t.life.restart({x:t.car.position.x,z:t.car.position.z,vx:0,vz:0,fx:0,fz:-1},1);
    for(let i=0;i<8;i++)t.render(1/30);
    for(let i=0;i<n;i++){t.step(act==='brake'&&i>70?{...go,throttle:-1}:go);if(i%6===5)t.render(.1);}
    if(act==='left'||act==='right')for(let i=0;i<16;i++){t.step({...go,steer:act==='left'?1:-1});if(i%4===3)t.render(4/60);}
    if(act==='fall'||act==='bump'){
      const q=t.layout.poles.filter(p=>p.next&&p.span>7).sort((a,b)=>Math.hypot(a.x-t.car.position.x,a.z-t.car.position.z)-Math.hypot(b.x-t.car.position.x,b.z-t.car.position.z))[0],m=Math.hypot(q.next.x-q.x,q.next.z-q.z),ux=(q.next.x-q.x)/m,uz=(q.next.z-q.z)/m,fx=(ux+q.nx*.22)/1.024,fz=(uz+q.nz*.22)/1.024;
      t.place({x:q.x-fx*6,z:q.z-fz*6},Math.atan2(-fx,-fz));t.car.velocity.x=fx*24;t.car.velocity.z=fz*24;for(let i=0;i<20;i++)t.render(1/30);for(let i=0;i<(act==='fall'?62:26);i++){t.step({...go,throttle:0});if(i%3===2)t.render(.05);}
    }
    if(act==='wipe')for(let i=0;i<16;i++)t.render(1/8);
    document.getElementById('toast').textContent='';t.render(1/60);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);const r=t.renderer.info.render;
    const parts={};if(act==='count'){const T=t.camera.constructor,m=t.cockpit.back.matrixWorldInverse.clone(),pm=t.cockpit.back.projectionMatrix.clone().multiply(m);t.scene.traverseVisible(o=>{if(!o.isMesh||o.name==='detail')return;const g=o.geometry,n=(g.index?g.index.count:g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);let seen=true;if(o.frustumCulled){g.boundingSphere??g.computeBoundingSphere();const s=g.boundingSphere.clone().applyMatrix4(o.matrixWorld),v=s.center.clone().applyMatrix4(m);seen=v.z<s.radius&&v.z>-75-s.radius&&Math.abs(v.x)<-v.z*.9+s.radius*1.4;}if(seen){const k=(o.name||o.parent?.name||'?')+(o.isInstancedMesh?' x'+o.count:'')+(o.frustumCulled?'':'*');parts[k]=(parts[k]||0)+n;}});}
    return {parts:Object.entries(parts).sort((a,b)=>b[1]-a[1]).slice(0,14),calls:r.calls,triangles:r.triangles,kmh:Math.round(t.car.velocity.length()*3.6),dry:t.dry,active:t.cockpit.active,rear:{...t.cockpit.load}};
  },{ride,time,weather,act}).catch(e=>'EVAL '+e.message);
  console.log('STATE',name,JSON.stringify(state));print(name+'.jpg',await p.screenshot({type:'jpeg',quality:88,timeout:120000}));await c.close();
}
await b.close();
