import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {testBrowser} from './browser-engine.mjs';
const root=process.env.BASE_URL||'http://127.0.0.1:4173/';
const browser=await testBrowser.launch({headless:true,args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(root+'sanlu/?qa',{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.__CITY__&&document.getElementById('loading').hidden,null,{timeout:90000});
  const result=await page.evaluate(()=>{
    const t=__CITY__,{p,station,islands}=t.layout.junction;
    t.freeze();
    t.choice.traffic='off';
    const roads=t.network.roads.filter(r=>(()=>{const dx=r.b.x-r.a.x,dz=r.b.z-r.a.z,u=Math.max(0,Math.min(1,((p.x-r.a.x)*dx+(p.z-r.a.z)*dz)/(dx*dx+dz*dz)));return Math.hypot(r.a.x+u*dx-p.x,r.a.z+u*dz-p.z)<.1})());
    const r=roads.find(r=>r.name==='中山二路')||roads[0];
    const a=Math.hypot(r.a.x-p.x,r.a.z-p.z)>Math.hypot(r.b.x-p.x,r.b.z-p.z)?r.a:r.b;
    const length=Math.hypot(a.x-p.x,a.z-p.z),d=Math.min(22,length*.8),x=(a.x-p.x)/length,z=(a.z-p.z)/length;
    t.place({x:p.x+d*x,z:p.z+d*z},Math.atan2(x,z));
    t.life.restart({x:t.car.position.x,z:t.car.position.z,vx:0,vz:0,fx:-x,fz:-z},0);
    const start={x:t.car.position.x,z:t.car.position.z};
    for(let i=0;i<90;i++)t.step({throttle:1,steer:0,handbrake:false,nitro:false,brakeOnly:false});
    t.render(1/60);
    const gl=t.renderer.getContext(),px=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
    return {roads:roads.length,islands:islands.length,station:station.w,travel:Math.hypot(t.car.position.x-start.x,t.car.position.z-start.z),calls:t.renderer.info.render.calls,triangles:t.renderer.info.render.triangles};
  });
  console.log('Zhongshan browser evidence',JSON.stringify(result));
  assert(result.roads>=4&&result.islands===3&&result.station===20&&result.travel>1&&result.calls>0&&result.triangles>0);
  assert(result.calls<=190&&result.triangles<=260000,'desktop render budget');
  assert.deepEqual(errors,[]);
  mkdirSync('test-results/zhongshan',{recursive:true});
  await page.screenshot({path:'test-results/zhongshan/'+(process.env.BROWSER||'chromium')+'.png',timeout:60000});
  // Evidence from the forecourt entrance, separately from the actual drive.
  await page.evaluate(()=>{
    const t=__CITY__,s=t.layout.junction.station,c=Math.cos(s.yaw),sn=Math.sin(s.yaw);
    const at=(x,y,z)=>[s.x+x*c+z*sn,y,s.z-x*sn+z*c];
    t.camera.position.set(...at(3,2.8,12));
    t.camera.lookAt(...at(0,1.45,0));
    t.renderer.render(t.scene,t.camera);
    const g=t.renderer.getContext();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));
  });
  await page.screenshot({path:'test-results/zhongshan/forecourt-'+(process.env.BROWSER||'chromium')+'.png',timeout:60000});
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
