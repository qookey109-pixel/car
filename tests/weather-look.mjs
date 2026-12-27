import {chromium} from '@playwright/test';
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
const root=process.env.BASE_URL,want=(process.env.LOOK||'').split(',').filter(Boolean),has=n=>!want.length||want.includes(n);
const print=(name,buf)=>{const s=buf.toString('base64');console.log('@@BEGIN '+name);for(let i=0;i<s.length;i+=3000)console.log('@@'+s.slice(i,i+3000));console.log('@@END '+name);};
async function open(ctx,q=''){const p=await ctx.newPage();p.on('pageerror',e=>console.log('PAGEERROR',e.message));p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,1500));});
  await p.goto(root+'sanlu/?qa'+q,{waitUntil:'networkidle'});await p.waitForFunction(()=>window.__CITY__&&document.getElementById('loading').hidden,null,{timeout:90000});
  await p.evaluate(()=>{const px=new Uint8Array(4),t=__CITY__,idle={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true};window.drained=()=>{const g=t.renderer.getContext();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);};t.freeze();
    // ride, weather, time, metres before the bridge, eye: camera offset [right, up, ahead] looking at the ride
    window.look=({ride='car',w='豪雨',time='morning',off=0,eye=null,traffic=false,near=false})=>{
      const road=t.network.roads.find(r=>r.name==='三和路'&&t.city.cover.over((r.a.x+r.b.x)/2,(r.a.z+r.b.z)/2)),m={x:(road.a.x+road.b.x)/2,z:(road.a.z+road.b.z)/2},yaw=Math.atan2(road.a.x-road.b.x,road.a.z-road.b.z),fx=-Math.sin(yaw),fz=-Math.cos(yaw),side=road.half*.42;
      t.choice.time=time;t.setSky(true);t.choose(ride);t.chooseWeather(w);t.place({x:m.x-fx*off-fz*side,z:m.z-fz*off+fx*side},yaw);t.life.restart({x:m.x,z:m.z,vx:0,vz:0,fx,fz},1);
      for(let i=0;i<(traffic?240:90);i++)t.step(idle);for(let i=0;i<30;i++)t.render(1/30);document.getElementById('toast').textContent='';const info={...t.renderer.info.render,dry:t.dry};
      if(eye||near){
        let c=t.car.position,h=yaw;if(near){const s=t.life.cars.filter(v=>v.on&&v.kind==='scooter').map(v=>({v,d:Math.hypot(v.x-c.x,v.z-c.z)})).sort((a,b)=>a.d-b.d)[0];info.scooter=s?.d;c={x:s.v.x,z:s.v.z};h=Math.atan2(-s.v.fx,-s.v.fz);}
        const [r,u,a]=eye??[2.2,1.9,-2.6],ax=-Math.sin(h),az=-Math.cos(h);t.camera.position.set(c.x-az*r+ax*a,u,c.z+ax*r+az*a);t.camera.lookAt(c.x,.95,c.z);t.air.update(1/60,t.camera.position,t.weatherNow(),{wind:{k:.6,x:.8,z:.6},light:1,height:t.renderer.domElement.height});t.renderer.render(t.scene,t.camera);
      }
      drained();return info;};});return p;}
const shots={under:{},'under-typhoon':{w:'颱風'},edge:{off:34},'under-night':{time:'night'},moto:{ride:'moto',off:60,eye:[1.9,1.7,-2.4]},scooter:{ride:'scooter',off:60,eye:[2,1.7,2.3]},skate:{ride:'skate',off:60,eye:[2.2,1.7,-1.6]},traffic:{off:60,traffic:true,near:true},'typhoon-ride':{ride:'scooter',w:'颱風'}};
if(Object.keys(shots).some(has)){const desk=await b.newContext({viewport:{width:1100,height:620}}),p=await open(desk);
  for(const [n,o] of Object.entries(shots))if(has(n)){console.log(n,JSON.stringify(await p.evaluate(o=>look(o),o)));print(n+'.jpg',await p.screenshot({type:'jpeg',quality:74}));}}
for(const [n,w,h] of [['phone',844,390],['tall',390,844]].filter(r=>has(r[0]))){const c=await b.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true}),q=await open(c);console.log(n,JSON.stringify(await q.evaluate(r=>look({ride:r}),n==='phone'?'scooter':'moto')));print(n+'.jpg',await q.screenshot({type:'jpeg',quality:74}));await c.close();}
await b.close();
