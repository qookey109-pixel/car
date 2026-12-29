import fs from 'node:fs';import {chromium} from '@playwright/test';
const [,,at,tag]=process.argv;
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:1280,height:720}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('https://qookey109-pixel.github.io/car/sanlu/?qa&time=morning&weather=晴');await p.waitForFunction('window.__CITY__',{timeout:100000});
await p.addStyleTag({content:'#hud,#credit{display:none!important}'});
const r=await p.evaluate(at=>{const t=__CITY__;t.freeze();const L=t.layout.landmarks.find(l=>l.name===at)??t.layout.landmarks[0],q=L.stop??L;t.place(q,q.yaw??0);
 const c=t.car.position,pl=()=>({x:c.x,z:c.z,vx:0,vz:0,fx:0,fz:-1,yaw:0,width:1.86});for(let i=0;i<900;i++)t.life.step(1/60,pl());
 // best natural cluster on the pavement
 const on=t.life.walkers.filter(w=>w.on);let best=null;for(const w of on){const g=on.filter(v=>Math.hypot(v.x-w.x,v.z-w.z)<9);if(!best||g.length>best.g.length)best={w,g};}
 return {name:L.name,on:on.length,kinds:new Set(on.map(w=>w.mind.kind)).size,tempers:new Set(on.map(w=>w.mind.temper.name)).size,cluster:best.g.map(w=>w.mind.kind+'/'+w.mind.temper.name+'/'+w.mode)};},at);console.log(tag,JSON.stringify(r));
for(let k=0;k<4;k++){const u=await p.evaluate(k=>{const t=__CITY__,on=t.life.walkers.filter(w=>w.on&&w.path);
 const s=on.map(w=>({w,n:on.filter(v=>Math.hypot(v.x-w.x,v.z-w.z)<9).length})).sort((a,b)=>b.n-a.n);const w=s[k*3%s.length].w;
 const g=on.filter(v=>Math.hypot(v.x-w.x,v.z-w.z)<9),mx=g.reduce((a,v)=>a+v.x,0)/g.length,mz=g.reduce((a,v)=>a+v.z,0)/g.length;
 const P=w.path.line.points;let bi=1,bd=1e9;for(let i=1;i<P.length;i++){const d=Math.hypot((P[i].x+P[i-1].x)/2-w.x,(P[i].z+P[i-1].z)/2-w.z);if(d<bd)bd=d,bi=i;}
 const a=P[bi-1],e=P[bi],l=Math.hypot(e.x-a.x,e.z-a.z)||1,fx=(e.x-a.x)/l,fz=(e.z-a.z)/l,nx=fz*w.path.side,nz=-fx*w.path.side;
 t.setSky(true);for(let i=0;i<5;i++)t.render(1/20);t.camera.position.set(mx+nx*6.5+fx*4,2,mz+nz*6.5+fz*4);t.camera.lookAt(mx,1.1,mz);t.camera.fov=55;t.camera.updateProjectionMatrix();t.camera.updateMatrixWorld();t.folk.update(t.camera,150);t.renderer.render(t.scene,t.camera);return t.renderer.domElement.toDataURL('image/jpeg',.92);},k);fs.writeFileSync(`look-out/${tag}${k}.jpg`,Buffer.from(u.split(',')[1],'base64'));}
await b.close();
