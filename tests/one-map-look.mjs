import {chromium} from '@playwright/test';
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']}),root=process.env.BASE_URL;
const print=(name,buf)=>{const s=buf.toString('base64');console.log('@@BEGIN '+name);for(let i=0;i<s.length;i+=3000)console.log('@@'+s.slice(i,i+3000));console.log('@@END '+name);};
const watch=p=>{p.on('pageerror',e=>console.log('PAGEERROR',e.message));p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,900));});return p;};
const DRAIN='{const px=new Uint8Array(4),g=__CITY__.renderer.getContext();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);}';const snap=async(p,name,q=78)=>{await p.evaluate(DRAIN);print(name,await p.screenshot({type:'jpeg',quality:q,timeout:90000}));};
const ready=p=>p.waitForFunction(()=>document.getElementById('loading')?.hidden,null,{timeout:90000});
// The live site, as anyone gets it: no picture from a local build.
for(const [n,w,h,m] of [['desk',1280,720,false],['phone',844,390,true]]){
  const c=await b.newContext({viewport:{width:w,height:h},isMobile:m,hasTouch:m}),p=watch(await c.newPage());
  await p.goto(root,{waitUntil:'networkidle'});console.log(n,'home',await p.locator('main').innerText());print(n+'-home.jpg',await p.screenshot({type:'jpeg',quality:85}));
  await p.goto(root+'sanlu/?qa&race',{waitUntil:'networkidle'});await ready(p);await p.evaluate(()=>__CITY__.freeze());console.log(n,'routes',JSON.stringify(await p.locator('#raceList button').evaluateAll(l=>l.map(x=>x.innerText.replace(/\n/g,' ')))));
  print(n+'-races.jpg',await p.screenshot({type:'jpeg',quality:85,timeout:90000}));
  await p.locator('#raceList button[data-route="real-south"]').click();await p.waitForFunction(()=>__CITY__.job);
  await p.evaluate(()=>{const t=__CITY__;t.choice.time='morning';t.chooseWeather('晴');t.setSky(true);for(let i=0;i<20;i++)t.render(1/30);t.life.restart({x:t.car.position.x,z:t.car.position.z,vx:0,vz:0,fx:0,fz:-1},1);for(let i=0;i<60;i++)t.step({throttle:.7,steer:0,handbrake:false,nitro:false,brakeOnly:false});for(let i=0;i<8;i++)t.render(1/30);document.getElementById('toast').textContent='';});
  print(n+'-racing.jpg',await p.screenshot({type:'jpeg',quality:85,timeout:90000}));await c.close();
}
// Every removed way in, on the live site.
{const p=watch(await b.newPage());for(const old of ['sanchong/','luzhou/','sanchong/?course=south','sanchong/?mode=free']){await p.goto(root+old);await p.waitForURL('**/sanlu/**',{timeout:30000});console.log('OLD',old,'->',p.url());}
 console.log('SHA',await (await p.request.get(root+'RELEASE_SHA.txt')).text());}
await b.close();
