// Ten minutes of play per district with full traffic: the step time must not creep
// up, nothing may pile up in memory, and the car must stay on the map.
import assert from 'node:assert/strict';
import {testBrowser} from './browser-engine.mjs';
const root=process.env.BASE_URL||'http://127.0.0.1:4173/',only=process.env.DISTRICT;
const browser=await testBrowser.launch({headless:true,args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox','--enable-precise-memory-info','--js-flags=--expose-gc']});
try{
  for(const where of ['sanchong','luzhou'].filter(w=>!only||w===only)){
    const page=await browser.newPage({viewport:{width:320,height:240}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(`${root}${where}/?qa&mode=free`,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>window.__SANCHONG__&&document.getElementById('loading').hidden);
    await page.evaluate(()=>window.__SANCHONG__.freeze());
    const minutes=[];
    for(let minute=0;minute<10;minute++)minutes.push(await page.evaluate(()=>{
      const t=window.__SANCHONG__,car=t.car,time=[],roads=t.layout.roads;window.visits??=0;
      const next=()=>{const r=roads[(window.visits*37+5)%roads.length];t.guideTo({x:(r.a.x+r.b.x)/2,z:(r.a.z+r.b.z)/2});};
      let stuck=0;
      for(let i=0;i<3600;i++){
        // A simple driver: steer along the guide, back out when stuck.
        if(!t.guide)next();else{const e=t.guide.path.at(-1);if(Math.hypot(e.x-car.position.x,e.z-car.position.z)<6||i%1800===1799){window.visits++;next();}}
        const g=t.guide,v=Math.hypot(car.velocity.x,car.velocity.z);let steer=0;
        if(g){
          g.update(car.position);
          const s=g.progress+7;let k=0,walked=0;while(k<g.path.length-1&&walked<s){walked+=Math.hypot(g.path[k+1].x-g.path[k].x,g.path[k+1].z-g.path[k].z);k++;}
          const q=car.quaternion,fx=-2*(q.x*q.z+q.w*q.y),fz=-(1-2*(q.x*q.x+q.y*q.y)),dx=g.path[k].x-car.position.x,dz=g.path[k].z-car.position.z;
          steer=Math.max(-1,Math.min(1,Math.atan2(dx*fz-dz*fx,dx*fx+dz*fz)*2));
        }
        stuck=v<1?stuck+1:0;
        if(stuck>240){t.recover();stuck=0;}
        const t0=performance.now();
        t.step({throttle:v>10?0:.8,steer,handbrake:false,nitro:false,brakeOnly:false});
        time.push(performance.now()-t0);
        if(i%600===0)t.render(1/60);
      }
      time.sort((a,b)=>a-b);globalThis.gc?.();
      let meshes=0;t.scene.traverse(o=>{if(o.geometry)meshes++;});
      return {meshes,median:time[1800],p99:time[3564],heap:performance.memory?.usedJSHeapSize??0,visits:window.visits,x:car.position.x,z:car.position.z,y:car.position.y,area:t.layout.roads.length,...t.memory};
    }));
    const first=minutes[1],last=minutes.at(-1);
    console.log(`::notice title=Ten minutes ${where} ${process.env.BROWSER||'chromium'}::${JSON.stringify({medianMs:[first.median,last.median].map(v=>+v.toFixed(3)),p99Ms:last.p99,heapMB:[first.heap,last.heap].map(v=>+(v/1e6).toFixed(1)),visits:last.visits,geometries:[first.geometries,last.geometries]})}`);
    assert(last.median<Math.max(2,first.median*2.5),'steps slowed down');
    assert(!last.heap||last.heap<first.heap*1.3+4e6,'memory grew');
    // Street blocks reach the graphics card when first seen; never more than the district has.
    assert(last.geometries<=last.meshes+12,'geometries piled up');assert(last.objects<=first.objects+1,'objects piled up');
    assert(minutes.every(m=>m.y>-1&&m.y<3),'car left the road surface');
    assert(last.visits>=12,'driver got nowhere');
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('Street soak PASS');
}finally{await browser.close();}
