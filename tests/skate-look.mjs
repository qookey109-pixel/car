import {chromium} from '@playwright/test';
const want=process.env.SHOT,root=process.env.BASE_URL,b=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
const print=(name,buf)=>{const s=buf.toString('base64');console.log('@@BEGIN '+name);for(let i=0;i<s.length;i+=3000)console.log('@@'+s.slice(i,i+3000));console.log('@@END '+name);};
const SETUP=()=>{
  const t=__CITY__,go=window.go={throttle:1,steer:0,handbrake:false,nitro:false,brakeOnly:false};t.freeze();t.choose('skate');t.choice.time='morning';t.chooseWeather('晴');t.setSky(true);
  window.rail=(k,back=5,wall=false,n=0)=>{const s=t.network.at(k),r=t.rails.list.filter(r=>r.length>11&&r.wall===wall).sort((a,b)=>Math.hypot(a.a.x-s.x,a.a.z-s.z)-Math.hypot(b.a.x-s.x,b.a.z-s.z))[n],ux=(r.b.x-r.a.x)/r.length,uz=(r.b.z-r.a.z)/r.length;t.place({x:r.a.x-ux*back,z:r.a.z-uz*back},Math.atan2(-ux,-uz));t.car.velocity.x=ux*8;t.car.velocity.z=uz*8;t.life.restart({x:t.car.position.x,z:t.car.position.z,vx:0,vz:0,fx:ux,fz:uz},1);for(let i=0;i<240&&(i<6||!t.city.ready(t.car.position));i++)t.render(1/8);};
  window.play=(n,keys=()=>({}))=>{for(let i=0;i<n;i++){t.step({...go,...keys(i)});if(i%4===3||i===n-1)t.render(i%4===3?4/60:(n%4)/60);}document.getElementById('toast').textContent='';return [t.tricks.mode,t.tricks.height.toFixed(2),t.tricks.pose.flip];};
  let cam=null;window.side=(az,far=3.4,up=1.3)=>{cam=[az,far,up];};window.last=()=>{t.render(1e-4);if(cam){const [az,far,up]=cam,p=t.car.position,y=Math.atan2(-t.car.velocity.x,-t.car.velocity.z)+az;t.camera.position.set(p.x+Math.sin(y)*far,up,p.z+Math.cos(y)*far);t.camera.lookAt(p.x,.85+t.tricks.height*.5,p.z);t.camera.updateMatrixWorld();t.renderer.render(t.scene,t.camera);}document.getElementById('toast').textContent='';const px=new Uint8Array(4),g=t.renderer.getContext();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);};
};
const J=[806,356],S={
  push:()=>{rail([806,356],14);play(40);side(1.9);},
  roll:()=>{rail([806,356],14);play(24);side(2.6);},
  flip:()=>{rail([806,356],9);play(4);play(23,i=>({jump:i===0||i===8}));side(1.25,3.6,.9);},
  under:()=>{rail([806,356],9);play(4);play(20,i=>({jump:i===0,flip:i===0}));side(1.8,3.2,.5);},
  grind:()=>{rail([806,356],4.5);play(80,i=>({jump:i===0||i===9}));},
  grindside:()=>{rail([806,356],4.5);play(80,i=>({jump:i===0||i===9}));side(2.2,4,1.2);},
  wall:()=>{rail([878.5,234],4.5,true);play(85,i=>({jump:i===0}));side(.6,4.4,1.7);},
  spin:()=>{rail([806,356],9);play(4);play(20,i=>({jump:i===0,held:true}));side(1.25,3.6,1.5);},
  night:()=>{const t=__CITY__;t.choice.time='night';t.setSky(true);rail([806,356],4.5);play(70,i=>({jump:i===0}));},
  rides:()=>{rail([806,356],4.5);play(30,i=>({jump:i===0}));document.getElementById('openRides').click();}
};
const size={phone:[844,390],tall:[390,844]}[want.split('-')[0]],[w,h]=size??[1280,720],name=size?want.split('-')[1]:want;
const c=await b.newContext({viewport:{width:w,height:h},...(size?{isMobile:true,hasTouch:true}:{})}),p=await c.newPage();
p.on('pageerror',e=>console.log('PAGEERROR',e.message));p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,900));});
await p.goto(root+'sanlu/?qa',{waitUntil:'networkidle'});await p.waitForFunction(()=>window.__CITY__&&document.getElementById('loading')?.hidden,null,{timeout:90000});await p.evaluate(SETUP);
await p.evaluate(S[name]);await p.evaluate(()=>last());print(want+'.jpg',await p.screenshot({type:'jpeg',quality:90,timeout:90000}));
console.log('STATE',want,await p.evaluate(()=>JSON.stringify([__CITY__.tricks.mode,__CITY__.tricks.height,__CITY__.renderer.info.render.calls])));
await b.close();
