import {chromium} from '@playwright/test';
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']}),root=process.env.BASE_URL;
const print=(name,buf)=>{const s=buf.toString('base64');console.log('@@BEGIN '+name);for(let i=0;i<s.length;i+=3000)console.log('@@'+s.slice(i,i+3000));console.log('@@END '+name);};
const watch=p=>{p.on('pageerror',e=>console.log('PAGEERROR',e.message));p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,900));});return p;};
const DRAIN='{window.last();const px=new Uint8Array(4),g=__CITY__.renderer.getContext();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);}';
const snap=async(p,name,q=82)=>{await p.evaluate(DRAIN);print(name,await p.screenshot({type:'jpeg',quality:q,timeout:90000}));};
const ready=p=>p.waitForFunction(()=>window.__CITY__&&document.getElementById('loading')?.hidden,null,{timeout:90000});
const SETUP=()=>{
  const t=__CITY__,go=window.go={throttle:1,steer:0,handbrake:false,nitro:false,brakeOnly:false};t.freeze();t.choose('skate');t.choice.time='morning';t.chooseWeather('晴');t.setSky(true);
  window.rail=(k,back=5,wall=false)=>{const s=t.network.at(k),r=t.rails.list.filter(r=>r.length>11&&r.wall===wall).sort((a,b)=>Math.hypot(a.a.x-s.x,a.a.z-s.z)-Math.hypot(b.a.x-s.x,b.a.z-s.z))[0],ux=(r.b.x-r.a.x)/r.length,uz=(r.b.z-r.a.z)/r.length;t.place({x:r.a.x-ux*back,z:r.a.z-uz*back},Math.atan2(-ux,-uz));t.car.velocity.x=ux*8;t.car.velocity.z=uz*8;t.life.restart({x:t.car.position.x,z:t.car.position.z,vx:0,vz:0,fx:ux,fz:uz},1);for(let i=0;i<25;i++)t.render(1/30);};
  window.play=(n,keys={})=>{window.last=()=>t.render(0);for(let i=0;i<n;i++){t.step({...go,...(typeof keys==='function'?keys(i):keys),...(i&&typeof keys!=='function'?{jump:false,flip:false}:{})});t.render(1/60);}document.getElementById('toast').textContent='';return [t.tricks.mode,t.tricks.height.toFixed(2),t.tricks.pose.flip];};
  window.side=(az,far=3.4,up=1.3)=>{const p=t.car.position,c=t.camera.clone(),y=Math.atan2(-t.car.velocity.x,-t.car.velocity.z)+az;t.camera.position.set(p.x+Math.sin(y)*far,up,p.z+Math.cos(y)*far);t.camera.lookAt(p.x,.85+t.tricks.height*.5,p.z);t.camera.updateMatrixWorld();t.renderer.render(t.scene,t.camera);window.last=()=>t.renderer.render(t.scene,t.camera);};window.last=()=>t.render(0);
};
const c=await b.newContext({viewport:{width:1280,height:720}}),p=watch(await c.newPage());
await p.goto(root+'sanlu/?qa',{waitUntil:'networkidle'});await ready(p);await p.evaluate(SETUP);
await p.evaluate(()=>{rail([806,356],14);play(20);});await snap(p,'a-roll.jpg');
for(const [n,az] of [['b-roll-side',1.57],['b-roll-front',2.7]]){await p.evaluate(az=>side(az),az);await snap(p,n+'.jpg');}
await p.evaluate(()=>{play(12);side(1.9);});await snap(p,'b-push2.jpg');
console.log(await p.evaluate(()=>{rail([806,356],9);play(4);return play(18,{jump:true,flip:true});}));await snap(p,'c-flip.jpg');await p.evaluate(()=>side(1.2));await snap(p,'c-flip-side.jpg');
console.log(await p.evaluate(()=>{rail([806,356],4.5);return play(95,i=>({jump:i===0,flip:i===2,held:i<20}));}));await snap(p,'d-grind.jpg');await p.evaluate(()=>side(1.1,3.2));await snap(p,'d-grind-side.jpg');
console.log(await p.evaluate(()=>{rail([806,356],20);play(6);return play(26,i=>({jump:i===0,steer:1}));}));await p.evaluate(()=>side(1.2));await snap(p,'e-spin.jpg');
console.log(await p.evaluate(()=>{rail([806,356],20);play(6);return play(80,i=>({jump:i===0,flip:i===30}));}));await p.evaluate(()=>side(1.0));await snap(p,'f-bail.jpg');
console.log(await p.evaluate(()=>{rail([878.5,234],4.5,true);return play(95,i=>({jump:i===0}));}));await snap(p,'g-wall.jpg');
await p.evaluate(()=>{const t=__CITY__;t.choice.time='night';t.setSky(true);rail([806,356],4.5);play(80,i=>({jump:i===0}));});await snap(p,'h-night.jpg');
await p.evaluate(()=>{const t=__CITY__;t.choice.time='morning';t.setSky(true);});await p.keyboard.press('KeyV');await snap(p,'i-rides.jpg');await c.close();
for(const [n,w,h] of [['phone',844,390],['tall',390,844]]){
  const c=await b.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true}),p=watch(await c.newPage());await p.goto(root+'sanlu/?qa',{waitUntil:'networkidle'});await ready(p);await p.evaluate(SETUP);
  await p.evaluate(()=>{rail([806,356],4.5);play(75,i=>({jump:i===0,flip:i===2,held:i<20}));});await snap(p,'j-'+n+'.jpg');
  await p.evaluate(()=>document.getElementById('openRides').click());await snap(p,'j-'+n+'-rides.jpg');console.log(n,await p.evaluate(()=>JSON.stringify(__CITY__.renderer.info.render)));await c.close();
}
await b.close();
