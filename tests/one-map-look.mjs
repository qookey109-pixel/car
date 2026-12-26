import {chromium} from '@playwright/test';
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']}),root=process.env.BASE_URL;
const print=(name,buf)=>{const s=buf.toString('base64');console.log('@@BEGIN '+name);for(let i=0;i<s.length;i+=3000)console.log('@@'+s.slice(i,i+3000));console.log('@@END '+name);};
const watch=p=>{p.on('pageerror',e=>console.log('PAGEERROR',e.message));p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,900));});return p;};
const DRAIN='{const px=new Uint8Array(4),g=__CITY__.renderer.getContext();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);}';const snap=async(p,name,q=78)=>{await p.evaluate(DRAIN);print(name,await p.screenshot({type:'jpeg',quality:q,timeout:90000}));};
const ready=p=>p.waitForFunction(()=>document.getElementById('loading')?.hidden,null,{timeout:90000});
for(const [n,w,h,m] of [['desk',1280,720,false],['phone',844,390,true],['tall',390,844,true]]){
  const c=await b.newContext({viewport:{width:w,height:h},isMobile:m,hasTouch:m}),p=watch(await c.newPage());
  await p.goto(root,{waitUntil:'networkidle'});print(n+'-home.jpg',await p.screenshot({type:'jpeg',quality:80}));
  await p.goto(root+'sanlu/?qa&race',{waitUntil:'networkidle'});await ready(p);await p.evaluate(()=>__CITY__.freeze());await snap(p,n+'-races.jpg',80);
  await p.evaluate(()=>{const t=__CITY__;t.closeRaces();for(let i=0;i<6;i++)t.render(1/30);});await snap(p,n+'-street.jpg',70);
  if(n==='desk'){
    await p.evaluate(()=>{const t=__CITY__;t.choice.time='morning';t.setSky(true);t.startJob(t.places.find(q=>q.id==='real-south'));for(let i=0;i<20;i++)t.render(1/30);t.life.restart({x:t.car.position.x,z:t.car.position.z,vx:0,vz:0,fx:0,fz:-1},1);for(let i=0;i<70;i++)t.step({throttle:.7,steer:0,handbrake:false,nitro:false,brakeOnly:false});for(let i=0;i<10;i++)t.render(1/30);});await snap(p,'desk-racing.jpg',75);
    // Candidates for the front page picture: street only.
    await p.addStyleTag({content:'#hud,#credit,#board,#atlas{display:none!important}'});
    for(const [name,id,at,time] of [['bg1','real-temple',.1,'evening'],['bg2','real-south',.12,'morning'],['bg3','real-lz-south',.3,'evening'],['bg4','real-river',.45,'evening']]){
      await p.evaluate(([id,at,time])=>{const t=__CITY__,q=t.places.find(p=>p.id===id),P=q.circuit.path,n=Math.floor(P.length*at),a=P[n],e=P[n+2];if(t.job)t.endJob();t.choice.time=time;t.chooseWeather('晴');t.setSky(true);t.place({x:a.x,z:a.z},Math.atan2(a.x-e.x,a.z-e.z));for(let i=0;i<40;i++)t.render(1/30);t.life.restart({x:a.x,z:a.z,vx:0,vz:0,fx:0,fz:-1},1);for(let i=0;i<40;i++)t.step({throttle:.5,steer:0,handbrake:false,nitro:false,brakeOnly:false});for(let i=0;i<8;i++)t.render(1/30);},[id,at,time]);
      await snap(p,name+'.jpg',88);
    }
  }
  await c.close();
}
await b.close();
