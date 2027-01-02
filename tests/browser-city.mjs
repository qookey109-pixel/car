// The open city in a real browser: straight onto the street from the front page,
// every timed route driven by a simple autopilot, a race started by pulling up, the map
// and navigation used, and the render load kept inside its budget all the way.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {testBrowser} from './browser-engine.mjs';

const root=process.env.BASE_URL||'http://127.0.0.1:4173/',shots='test-results/city/';mkdirSync(shots,{recursive:true});
// PART=phone, desk, rides or levels runs one part, ROUTES=a,b only some routes; CI runs everything.
const part=process.env.PART,only=process.env.ROUTES?.split(',');
const browser=await testBrowser.launch({headless:true,args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
const watch=(page,list)=>{page.on('pageerror',e=>list.push(e.message));page.on('console',m=>{if(m.type()==='error')list.push(m.text());});};
const fits=async(page,ids,w,h)=>{for(const id of ids){const b=await page.locator(id).boundingBox();assert(b&&b.x>=0&&b.y>=0&&b.x+b.width<=w+1&&b.y+b.height<=h+1,`${id} outside ${w}x${h} `+JSON.stringify(b));}};
// Installed in the page: follow a line at a sensible speed.
// Runs the game n steps on what is really pressed, gas held, as the frame loop does it.
const STEPS=n=>{
  const t=__CITY__;let first='';for(let i=0;i<n;i++){t.step({...t.input.sample(),throttle:1});t.input.taps.jump=false;first||=t.tricks.mode;}t.render(1/60);
  return {first,mode:t.tricks.mode,names:t.tricks.chain.map(c=>c.name),speed:Math.hypot(t.car.velocity.x,t.car.velocity.z)};
};
const PILOT=()=>{
  // Software drawing falls behind the script; wait for it so later screenshots are not queued behind.
  const pixel=new Uint8Array(4);window.drained=()=>{const g=__CITY__.renderer.getContext();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);};
  window.pilot=(guide,{seconds=400,until=()=>false,every=24,top=24}={})=>{
    const t=__CITY__,out={calls:0,triangles:0,time:0,stuck:0,resets:0,off:0};let still=0;
    for(let n=0;n<seconds*60&&!until();n++){
      const g=guide();if(!g)break;const p=t.car.position,off=g.update(p),P=g.path,v=t.car.velocity,speed=Math.hypot(v.x,v.z);
      let i=P.findIndex(q=>q===g.path[0]);i=0;let best=1e9;const s=g.progress;// nearest index by progress
      if(!g.at){g.at=[0];for(let k=1;k<P.length;k++)g.at.push(g.at[k-1]+Math.hypot(P[k].x-P[k-1].x,P[k].z-P[k-1].z));}
      let lo=0;while(lo<P.length-1&&g.at[lo]<s)lo++;
      const pick=d=>{let k=lo;const end=g.at[P.length-1];let want=s+d;if(want>end){if(g.closed){want-=end;k=0;}else return P[P.length-1];}while(k<P.length-1&&g.at[k]<want)k++;return P[k];};
      const aim=pick(5+speed*.42),q=t.car.quaternion,fx=-2*(q.x*q.z+q.w*q.y),fz=-(1-2*(q.x*q.x+q.y*q.y));
      const dx=aim.x-p.x,dz=aim.z-p.z,turn=Math.atan2(fz*dx-fx*dz,fx*dx+fz*dz);
      // Slow for what the line does over the next stretch.
      let bend=0;for(const d of [8,16,26,38]){const a=pick(d),b=pick(d+7);bend=Math.max(bend,Math.abs(Math.atan2(Math.sin(Math.atan2(b.x-a.x,b.z-a.z)-Math.atan2(fx,fz)),Math.cos(Math.atan2(b.x-a.x,b.z-a.z)-Math.atan2(fx,fz))))*(1-d/70));}
      const want=Math.max(6.5,top*(1-Math.min(.72,bend*.75)));
      t.step({throttle:speed<want?1:speed>want+3?-1:0,steer:Math.max(-1,Math.min(1,turn*2.4)),handbrake:false,nitro:false,brakeOnly:speed>want+3});
      still=speed<.6?still+1:0;if(still>150){t.recover();still=0;out.resets++;}
      if(n%every===0){t.render(every/60);drained();const r=t.renderer.info.render;out.calls=Math.max(out.calls,r.calls);out.triangles=Math.max(out.triangles,r.triangles);}
      out.off=Math.max(out.off,off);out.time=n/60;
    }
    return out;
  };
};
try{
  if(!part||part==='phone'){
  // Phone in landscape: one tap from the front page and the car is on the street.
  const phone=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true}),page=await phone.newPage(),errors=[];watch(page,errors);
  await page.goto(root,{waitUntil:'networkidle'});await page.evaluate(()=>{localStorage.setItem('neon-racer-records','{"keep":1}');localStorage.setItem('sanlu-district-records-v1','{"big":61000}');});
  await page.click('a[href="./sanlu/"]');await page.waitForFunction(()=>document.getElementById('loading')?.hidden,null,{timeout:90000});
  await fits(page,['#info','#dash','#mini','#menu','#controls button[data-control="gas"]','#controls button[data-control="drift"]','#controls button[data-control="left"]'],844,390);
  assert.equal(await page.locator('#board').isVisible(),false,'no menu before driving');
  await fits(page,['#soundHorn'],844,390);
  await page.tap('#soundHorn');await page.tap('#pause');await page.tap('#mixPanel summary');
  await fits(page,['#testMix','#resetMix','#mix-people','#mix-cue','#volume','#resume'],844,390);
  await page.locator('#mix-weather').fill('0');await page.locator('#mix-people').fill('30');
  await page.tap('#testMix');
  await page.waitForFunction(()=>document.getElementById('testMix').getAttribute('aria-pressed')==='true');
  await page.waitForFunction(()=>document.getElementById('testMix').getAttribute('aria-pressed')==='false');
  await page.screenshot({path:shots+'phone-mix.png'});
  await page.reload({waitUntil:'networkidle'});
  await page.waitForFunction(()=>document.getElementById('loading')?.hidden,null,{timeout:90000});
  await page.tap('#pause');await page.tap('#mixPanel summary');
  assert.equal(await page.locator('#mix-weather').inputValue(),'0','muted group survived reload');
  assert.equal(await page.locator('#mix-people').inputValue(),'30','character level survived reload');
  await page.locator('#volume').fill('35');await page.tap('#resetMix');
  assert.equal(await page.locator('#volume').inputValue(),'35','mix reset keeps master');
  assert.equal(await page.locator('#mix-weather').inputValue(),'45','weather default');
  await page.locator('#volume').fill('60');await page.tap('#resume');
  await page.keyboard.down('KeyW');await page.waitForFunction(()=>Number(document.getElementById('speed').textContent)>20,null,{timeout:60000});await page.keyboard.up('KeyW');
  await page.screenshot({path:shots+'phone.png'});
  await page.tap('#openRaces');await fits(page,['#raceView','#closeRaces'],844,390);assert.equal(await page.locator('#raceList button').count(),10);await page.screenshot({path:shots+'phone-races.png'});await page.tap('#closeRaces');
  await page.tap('#openMap');await fits(page,['#closeMap','#legend'],844,390);await page.screenshot({path:shots+'phone-map.png'});await page.tap('#closeMap');

  await page.goto(root+'sanlu/?qa',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__CITY__&&document.getElementById('loading').hidden,null,{timeout:90000});await page.evaluate(PILOT);
  const routes=await page.evaluate(()=>{__CITY__.freeze();return __CITY__.activities.routes.map(r=>r.id);}).then(list=>only?list.filter(id=>only.includes(id)):list);
  for(const id of routes){
    const run=await page.evaluate(({id,first})=>{
      const t=__CITY__,q=t.places.find(p=>p.id===id);t.choice.traffic='off';if(first)t.life.restart({x:q.x,z:q.z,vx:0,vz:0,fx:0,fz:-1},0);
      t.startJob(q);t.guide.closed=true;const r=pilot(()=>t.guide,{seconds:1200,every:id==='real-temple'?24:150,until:()=>t.view==='result'});
      const done=t.view==='result',shown=document.getElementById('resultMain').textContent;document.getElementById('roam').click();
      return {id,...r,done,shown,view:t.view,job:t.job,memory:t.memory};
    },{id,first:id===routes[0]});
    console.log(`::notice title=City route ${process.env.BROWSER||'chromium'}::${JSON.stringify(run)}`);
    assert(run.done&&run.resets===0,`${id} not finished cleanly`);assert(run.view===null&&run.job===null);
    assert(run.calls<=95&&run.triangles<=130000,'touch render load '+JSON.stringify(run));assert(run.memory.cells<45&&run.memory.bodies<260,'streaming '+JSON.stringify(run.memory));
  }
  // On the skateboard the one trick button is on screen, clear of the others: a tap jumps, two
  // flip the board, a thumb kept on it spins it; the brake button brakes and never drifts.
  await page.evaluate(()=>{const t=__CITY__;t.endJob();t.choose('skate');t.freeze();t.choice.traffic='off';t.life.restart({x:t.car.position.x,z:t.car.position.z,vx:0,vz:0,fx:0,fz:-1},0);});await fits(page,['#tricks button[data-control="jump"]'],844,390);assert.equal(await page.locator('#tricks button').count(),1);
  {const boxes=await page.evaluate(()=>['#tricks','#dash','#seat','#controls button[data-control="gas"]','#menu'].map(q=>{const b=document.querySelector(q).getBoundingClientRect();return [b.left,b.top,b.right,b.bottom];}));for(const b of boxes.slice(1))assert(b[0]>=boxes[0][2]||b[2]<=boxes[0][0]||b[1]>=boxes[0][3]||b[3]<=boxes[0][1],'trick button covers something '+JSON.stringify(boxes));}
  // Rolling from the start: standing still by a landmark would set off its race.
  {
    const key='#tricks button[data-control="jump"]',place=()=>page.evaluate(()=>{const t=__CITY__;t.place(t.places[0],0);t.car.velocity.z=-4;}),finger=(q,type)=>page.evaluate(([q,type])=>document.querySelector(q).dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:7,pointerType:'touch'})),[q,type]);
    await place();await page.tap(key);const one=await page.evaluate(STEPS,62);assert(one.first==='air'&&one.names.join()==='跳','one tap '+JSON.stringify(one));
    await place();await page.tap(key);await page.evaluate(STEPS,9);await page.tap(key);const two=await page.evaluate(STEPS,60);assert(two.names.join()==='翻板','two taps '+JSON.stringify(two));
    await place();await finger(key,'pointerdown');const long=await page.evaluate(STEPS,62);await finger(key,'pointerup');assert(long.names.join()==='轉板'&&long.mode==='roll','a long press '+JSON.stringify(long));
    const brake='#controls button[data-control="drift"]';await place();const fast=await page.evaluate(STEPS,30);await finger(brake,'pointerdown');const slow=await page.evaluate(STEPS,110);await finger(brake,'pointerup');assert(fast.speed>3&&slow.speed<.6&&slow.mode==='roll','brake button '+JSON.stringify([fast,slow]));
  }
  await page.evaluate(()=>{for(let i=0;i<3;i++)__CITY__.render(1/60);drained();});await page.screenshot({path:shots+'phone-skate.png'});await page.evaluate(()=>__CITY__.choose('car'));
  // From the seat: one tap in, every ride has its own, the mirrors stay small, one tap out.
  await fits(page,['#seat'],844,390);await page.tap('#seat');await page.evaluate(()=>__CITY__.loadCockpit());
  {
    const boxes=await page.evaluate(()=>['#seat','#info','#guide','#menu','#mini'].map(q=>{const b=document.querySelector(q).getBoundingClientRect();return [b.left,b.top,b.right,b.bottom];}));for(const b of boxes.slice(1))assert(b[2]<=b[0]||b[0]>=boxes[0][2]||b[2]<=boxes[0][0]||b[1]>=boxes[0][3]||b[3]<=boxes[0][1],'the seat button covers something '+JSON.stringify(boxes));
    const seats=await page.evaluate(()=>{
      const t=__CITY__,P=t.network.nodes,out={};t.chooseWeather('豪雨');
      for(const id of ['car','van','scooter','moto','skate']){
        t.choose(id);const o=out[id]={calls:0,triangles:0,rear:0,cabin:t.cockpit.active};
        for(let i=0;i<P.length;i+=id==='car'?97:389){t.place(P[i],i);for(let k=0;k<3;k++){t.render(1/60);drained();const r=t.renderer.info.render,back=t.cockpit.load;o.calls=Math.max(o.calls,r.calls);o.triangles=Math.max(o.triangles,r.triangles);o.rear=Math.max(o.rear,back.triangles);}}
        o.cabin=t.cockpit.active;o.near=t.camera.near;o.eye=+t.camera.position.y.toFixed(2);
      }
      t.choose('car');return out;
    });
    console.log(`::notice title=City seats on a phone::${JSON.stringify(seats)}`);
    for(const [id,o] of Object.entries(seats)){assert(o.cabin===id&&o.near<.2&&o.eye>.9&&o.eye<1.9,id+' seat '+JSON.stringify(o));assert(o.calls<=120&&o.triangles<=150000&&o.rear<=55000,'seat load '+id+JSON.stringify(o));}
    await page.screenshot({path:shots+'phone-seat.png'});await page.tap('#seat');
    assert.deepEqual(await page.evaluate(()=>{const t=__CITY__;t.render(1/60);return [t.choice.view,t.cockpit.active,t.camera.near,t.renderer.info.autoReset,t.car.visualRoot.children.some(o=>o.isMesh&&o.visible)];}),['out',null,.35,true,true]);
  }
  // The picker on a phone, and the heaviest weather inside the touch budget.
  await page.evaluate(()=>{__CITY__.endJob();__CITY__.openWeather();});await fits(page,['#weatherView'],844,390);await page.screenshot({path:shots+'phone-weather.png'});
  await page.locator('#weatherList button[data-weather="颱風"]').click();await page.evaluate(()=>{for(let i=0;i<4;i++)__CITY__.render(1/60);drained();});await page.screenshot({path:shots+'phone-typhoon.png'});
  // Standing still in twenty places across town with everything loaded.
  const load=await page.evaluate(()=>{const t=__CITY__,out={calls:0,triangles:0,at:''},P=t.network.nodes;for(let i=0;i<P.length;i+=97){t.place(P[i],i);drained();const r=t.renderer.info.render;if(r.triangles>out.triangles)out.at=JSON.stringify(P[i]);out.calls=Math.max(out.calls,r.calls);out.triangles=Math.max(out.triangles,r.triangles);}return {...out,...t.memory};});
  console.log(`::notice title=City touch load::${JSON.stringify(load)}`);assert(load.calls<=95&&load.triangles<=130000,'touch render load');
  const kept=await page.evaluate(()=>({main:localStorage.getItem('neon-racer-records'),laps:JSON.parse(localStorage.getItem('sanlu-district-records-v1'))}));
  assert.equal(kept.main,'{"keep":1}');assert.equal(kept.laps.big,61000);if(!only)assert(kept.laps['real-temple']>10000);
  assert.deepEqual(errors,[]);await phone.close();
  }

  const sit=async()=>{
    const desk=await browser.newContext({viewport:{width:1280,height:720}}),tab=await desk.newPage(),faults=[],shot=async o=>{await tab.evaluate(()=>drained());return tab.screenshot(o);};watch(tab,faults);
    await tab.goto(root+'sanlu/?qa',{waitUntil:'networkidle'});await tab.waitForFunction(()=>window.__CITY__&&document.getElementById('loading').hidden,null,{timeout:90000});await tab.evaluate(PILOT);
    return {desk,tab,faults,shot};
  };
  if(!part||part==='desk'){
  // Desktop: keys, map, navigation, a race start, the clock and the weather.
  const {desk,tab,faults,shot}=await sit();
  await fits(tab,['#info','#dash','#mini','#menu','#keys'],1280,720);
  await tab.keyboard.press('KeyM');assert.equal(await tab.evaluate(()=>__CITY__.view),'map');await shot({path:shots+'map.png'});
  // The picker opens over the map too; closing it goes back to the car.
  await tab.locator('#mapRaces').click();assert.equal(await tab.evaluate(()=>__CITY__.view),'race');await fits(tab,['#raceView','#closeRaces'],1280,720);await tab.screenshot({path:shots+'races.png'});await tab.keyboard.press('Escape');assert.equal(await tab.evaluate(()=>__CITY__.view),null);await tab.keyboard.press('KeyM');
  // A tap on the map sets a destination and goes back to the car.
  await tab.mouse.click(900,300);assert.equal(await tab.evaluate(()=>__CITY__.view),null);assert(await tab.evaluate(()=>__CITY__.nav&&__CITY__.guide.total>30));
  await tab.keyboard.press('KeyM');await tab.getByRole('button',{name:'湧蓮寺'}).click();assert.equal(await tab.evaluate(()=>__CITY__.nav.name),'湧蓮寺');
  const trip=await tab.evaluate(()=>{const t=__CITY__;t.freeze();t.choice.traffic='off';t.life.restart({x:t.car.position.x,z:t.car.position.z,vx:0,vz:0,fx:0,fz:-1},0);const far=t.guide.total,r=pilot(()=>t.guide,{seconds:400,every:90,until:()=>!t.nav});return {far,...r,arrived:!t.nav,stamps:t.stamps.list};});
  console.log(`::notice title=City navigation::${JSON.stringify(trip)}`);assert(trip.arrived&&trip.far>1000&&trip.stamps.includes('湧蓮寺')&&trip.resets===0);
  assert(trip.calls<=190&&trip.triangles<=260000,'desktop render load '+JSON.stringify(trip));
  // Whichever way the camera looks, a street is never drawn over by the grass far below it.
  const green=await tab.evaluate(()=>{
    const t=__CITY__,g=t.renderer.getContext(),px=new Uint8Array(4),{x,z}=t.car.position,h=t.renderer.domElement.height,w=t.renderer.domElement.width,at=t.camera.position.clone(),turn=t.camera.quaternion.clone(),n=t.network.nodes.reduce((a,b)=>Math.hypot(a.x-x,a.z-z)<Math.hypot(b.x-x,b.z-z)?a:b);let bad=0;t.car.visualRoot.visible=false;
    for(let a=0;a<48;a++){const y=a/48*Math.PI*2;t.camera.position.set(n.x,3.2,n.z);t.camera.lookAt(n.x+Math.sin(y)*20,1,n.z+Math.cos(y)*20);t.camera.updateMatrixWorld();t.renderer.render(t.scene,t.camera);g.readPixels(w>>1,h*.04|0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);if(px[1]>px[0]+12&&px[1]>px[2]+20)bad++;}
    t.car.visualRoot.visible=true;t.camera.position.copy(at);t.camera.quaternion.copy(turn);t.camera.updateMatrixWorld();return bad;
  });
  console.log(`::notice title=City ground::${green} of 48 views see grass on the street`);assert(green<4,'grass over the street '+green);
  // The trip ran far faster than the clock, so the streets get a few seconds of frames to catch up; a slow machine builds less in each.
  const frames=await tab.evaluate(()=>{let i=0;for(;i<240&&!(__CITY__.city.ready(__CITY__.car.position)&&__CITY__.memory.cells>3);i++)__CITY__.render(1/60);return i;});console.log(`::notice title=City arrival::${frames} frames to build the streets around the temple`);
  assert(await tab.evaluate(()=>__CITY__.city.ready(__CITY__.car.position)&&__CITY__.memory.cells>3),'the streets around the temple are there');
  await shot({path:shots+'temple.png'});
  const work=await tab.evaluate(()=>{
    const t=__CITY__,q=t.places.find(p=>p.id==='real-temple'),idle={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true};
    t.life.restart({x:q.x,z:q.z,vx:0,vz:0,fx:0,fz:-1},1);t.place(q,0);t.step(idle);t.render(1/60);for(let i=0;i<7;i++)t.render(1/60);const offer=document.getElementById('prompt').textContent;
    for(let i=0;i<130;i++)t.step(idle);const kind=t.job?.kind;t.render(1/60);const lively={buses:t.life.cars.filter(v=>v.on&&v.kind==='bus').length,cars:t.life.cars.filter(v=>v.on).length,people:t.life.walkers.filter(w=>w.on).length};
    t.endJob();return {offer,kind,lively,digits:t.counts.mesh.count};
  });
  console.log(`::notice title=City life::${JSON.stringify(work)}`);assert(work.offer.includes('計時賽：廟口一圈')&&work.kind==='race'&&work.lively.cars>30&&work.lively.buses>0&&work.lively.people>40&&work.digits>0);
  const sky=await tab.evaluate(()=>{const t=__CITY__,seen=[];t.choice.time='';t.choice.traffic='full';for(const m of [550,1020,1260,1440+760]){t.minute=m;t.render(1/60);seen.push(t.mode+t.sky);}return seen;});
  assert.deepEqual(sky.map(s=>s.replace(/[^a-z]/g,'')),['morning','evening','night','morning']);
  await tab.keyboard.press('Escape');assert.equal(await tab.evaluate(()=>__CITY__.view),'pause');await tab.locator('#timeOfDaySelect').selectOption('1380');await tab.locator('#pickWeather').click();assert.equal(await tab.locator('#weatherList button').count(),8);await fits(tab,['#weatherView','#closeWeather','#flashSelect'],1280,720);await shot({path:shots+'weather.png'});await tab.locator('#weatherList button[data-weather="雨"]').click();assert.equal(await tab.evaluate(()=>__CITY__.view),null);
  await tab.evaluate(()=>__CITY__.render(1/60));assert.deepEqual(await tab.evaluate(()=>[__CITY__.mode,__CITY__.sky,JSON.parse(localStorage.getItem('neon-racer-settings')).cityStart]),['night','雨',1380]);await shot({path:shots+'night-rain.png'});
  // Every weather, on a real avenue: the numbers reach the picture and the car, nothing costs more than a fair day should.
  const skies=await tab.evaluate(()=>{
    const t=__CITY__,out={},px=new Uint8Array(4);t.choice.time='morning';t.setSky(true);t.place(t.places.find(p=>p.id==='real-zhongxiao'),0);
    for(const w of ['晴','多雲','起霧','雨','豪雨','雷雨','颱風']){
      t.chooseWeather(w);for(let i=0;i<3;i++)t.render(1/60);drained();const r=t.renderer.info.render,a=t.air,p=t.car.driveParams;
      out[w]={calls:r.calls,triangles:r.triangles,rain:a.rain.visible,leaves:a.leaves.visible,sight:Math.round(t.scene.fog.far),grip:+p.lateralFriction.toFixed(3),brake:+p.brake.toFixed(1),people:t.life.walkers.filter(q=>q.on).length,shown:document.getElementById('weather').textContent};
    }
    // One stroke: lights the clouds, dies away, and leaves the sky as it was.
    t.chooseWeather('雷雨');t.render(1/60);const calm=t.city.view.hemi;t.strike();t.render(.05);t.render(.01);const lit=t.city.view.hemi,bolt=t.air.bolt.visible;for(let i=0;i<30;i++)t.render(.1);out.stroke={calm,lit,bolt,after:t.city.view.hemi,gone:!t.air.bolt.visible};
    t.choice.flash='off';t.strike();t.render(.05);out.stroke.off=t.city.view.hemi===calm&&!t.air.bolt.visible;t.choice.flash='full';for(let i=0;i<30;i++)t.render(.1);return out;
  });
  console.log(`::notice title=City weather::${JSON.stringify(skies)}`);
  for(const [w,s] of Object.entries(skies))if(w!=='stroke'){assert(s.calls<=190&&s.triangles<=260000,w+' render load');assert.equal(s.rain,['雨','豪雨','雷雨','颱風'].includes(w));assert.equal(s.leaves,w==='颱風');}
  assert(skies.豪雨.sight<skies.雨.sight&&skies.起霧.sight<skies.豪雨.sight&&skies.豪雨.grip>skies.雨.grip&&skies.雨.grip>skies.晴.grip&&skies.豪雨.brake<skies.晴.brake&&skies.颱風.people<skies.雷雨.people);
  assert(skies.stroke.bolt&&skies.stroke.lit>skies.stroke.calm*1.1&&skies.stroke.lit<skies.stroke.calm*2&&skies.stroke.after===skies.stroke.calm&&skies.stroke.gone&&skies.stroke.off,JSON.stringify(skies.stroke));
  // Under the freeway in a downpour: dry tyres and full grip there, wet again past it, and
  // raincoats on from the first drop to the last, bridge or not.
  const shelter=await tab.evaluate(()=>{
    const t=__CITY__,idle={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true},road=t.network.roads.find(r=>r.name==='三和路'&&t.city.cover.over((r.a.x+r.b.x)/2,(r.a.z+r.b.z)/2)),m={x:(road.a.x+road.b.x)/2,z:(road.a.z+road.b.z)/2},yaw=Math.atan2(road.a.x-road.b.x,road.a.z-road.b.z);
    const at=(w,off)=>{t.chooseWeather(w);t.place({x:m.x+Math.sin(yaw)*off,z:m.z+Math.cos(yaw)*off},yaw);for(let i=0;i<60;i++)t.step(idle);t.render(1/60);drained();return {dry:t.dry,grip:+t.car.driveParams.lateralFriction.toFixed(3),calls:t.renderer.info.render.calls};};
    const fair=at('晴',0),under=at('豪雨',0),coats=['moto','scooter'].map(id=>t.rides.build(id).person.children.map(c=>c.visible).join()),past=at('豪雨',60),storm=at('颱風',0),after=at('晴',0),bare=t.rides.build('moto').person.children.map(c=>c.visible).join();return {fair,under,past,storm,after,coats,bare};
  });
  console.log(`::notice title=City shelter::${JSON.stringify(shelter)}`);
  assert(shelter.under.dry===1&&shelter.under.grip===shelter.fair.grip&&shelter.past.dry===0&&shelter.past.grip>shelter.fair.grip&&shelter.storm.dry===1&&shelter.after.grip===shelter.fair.grip,JSON.stringify(shelter));
  assert.deepEqual(shelter.coats,['false,true','false,true']);assert.equal(shelter.bare,'true,false');
  // The wettest and the windiest day can still be driven through the narrowest route.
  for(const w of ['豪雨','颱風']){
    const wet=await tab.evaluate(w=>{const t=__CITY__;t.chooseWeather(w);t.choice.traffic='off';t.life.restart({x:0,z:0,vx:0,vz:0,fx:0,fz:-1},0);t.startJob(t.places.find(p=>p.id==='real-lanes'));t.guide.closed=true;const r=pilot(()=>t.guide,{seconds:500,top:18,every:240,until:()=>t.view==='result'}),done=t.view==='result';document.getElementById('roam').click();return {w,...r,done,sky:t.sky};},w);
    console.log(`::notice title=City wet lap::${JSON.stringify(wet)}`);assert(wet.done&&wet.resets===0&&wet.sky===w,w+' lap');
  }
  assert.deepEqual(faults,[]);await desk.close();
  }

  if(!part||part==='rides'){
  // Every ride: picked from the panel, driven round the block, its time kept apart.
  const {desk,tab,faults,shot}=await sit();
  await tab.evaluate(()=>{__CITY__.freeze();__CITY__.setSky(true);__CITY__.chooseWeather('晴');__CITY__.choice.time='morning';__CITY__.choice.traffic='off';__CITY__.life.restart({x:0,z:0,vx:0,vz:0,fx:0,fz:-1},0);});
  for(const [id,name] of [['moto','檔車'],['scooter','一般摩托車'],['van','Hoohoo 小貨車'],['skate','滑板'],['car','白色跑車']]){
    await tab.keyboard.press('KeyV');assert.equal(await tab.evaluate(()=>__CITY__.view),'ride');assert.equal(await tab.locator('#rideList button canvas').count(),5);
    if(id==='moto'){await fits(tab,['#rideView','#closeRides'],1280,720);await shot({path:shots+'rides.png'});}
    await tab.locator(`#rideList button[data-ride="${id}"]`).click();
    const ride=await tab.evaluate(id=>{
      const t=__CITY__,q=t.places.find(p=>p.id==='real-lanes');t.startJob(q);t.guide.closed=true;let lean=0;const r=pilot(()=>t.guide,{seconds:500,top:id==='car'?24:20,every:240,until:()=>{lean=Math.max(lean,Math.abs(t.rides.lean));return t.view==='result';}});
      const done=t.view==='result',up=t.car.chassisBody.quaternion,level=1-2*(up.x*up.x+up.z*up.z);document.getElementById('roam').click();t.render(1/60);
      return {id:t.rides.id,...r,done,lean:+lean.toFixed(2),level,gearShown:!document.getElementById('gearBox').hidden,kept:JSON.parse(localStorage.getItem('sanlu-district-records-v1'))};
    },id);
    console.log(`::notice title=City ride::${JSON.stringify(ride)}`);
    assert(ride.id===id&&ride.done&&ride.resets===0&&ride.level>.95,`${name} did not finish cleanly`);assert.equal(ride.gearShown,id==='moto');
    assert(ride.kept[id==='car'?'real-lanes':'real-lanes@'+id]>10000);assert(id==='car'||id==='van'?ride.lean<.1:ride.lean>(id==='skate'?.1:.2)&&ride.lean<.9,`${name} lean ${ride.lean}`);assert(ride.calls<=190&&ride.triangles<=260000);
    await tab.evaluate(()=>{for(let i=0;i<90;i++)__CITY__.step({throttle:1,steer:0,handbrake:false,nitro:false,brakeOnly:false});__CITY__.render(1/60);});await shot({path:shots+`ride-${id}.png`});
  }
  assert.equal(await tab.evaluate(()=>JSON.parse(localStorage.getItem('neon-racer-settings')).cityRide),'car');
  // The skateboard's own part: the space bar jumps, flips and spins; a rail on a real street carries the
  // board to its end; the chain is scored, shown and kept, and other rides hide all of it.
  await tab.keyboard.press('KeyV');await tab.locator('#rideList button[data-ride="skate"]').click();
  const board=await tab.evaluate(()=>{
    const t=__CITY__,go={throttle:1,steer:0,handbrake:false,nitro:false,brakeOnly:false},out={rails:t.rails.list.length},s=t.router.snap(t.network.at([806,356])).at;
    const r=t.rails.list.filter(r=>r.length>12).sort((a,b)=>Math.hypot(a.a.x-s.x,a.a.z-s.z)-Math.hypot(b.a.x-s.x,b.a.z-s.z))[0],ux=(r.b.x-r.a.x)/r.length,uz=(r.b.z-r.a.z)/r.length,yaw=Math.atan2(-ux,-uz);
    t.place({x:r.a.x-ux*5,z:r.a.z-uz*5},yaw);t.car.velocity.x=ux*8;t.car.velocity.z=uz*8;let top=0,slid=0,off=0;
    for(let i=0;i<60*7;i++){t.step({...go,jump:i===0||i===9});top=Math.max(top,t.tricks.height);if(t.tricks.mode==='grind'){if(++slid===30)out.box=t.car.position.y;const p=t.car.position;off=Math.max(off,Math.abs((p.x-r.a.x)*uz-(p.z-r.a.z)*ux));if(slid===40){t.render(1/60);out.shown=document.getElementById('comboNames').textContent+' '+document.getElementById('comboScore').textContent;out.railsDrawn=t.railScene.mesh.count;}}}
    t.render(1/60);return {...out,top,slid,off,ground:t.car.position.y,total:t.tricks.total,best:JSON.parse(localStorage.getItem('sanlu-street-progress-v1')).skateBest,score:document.getElementById('score').textContent,charges:t.car.drive.gauge+t.car.drive.charges};
  });
  console.log(`::notice title=City skateboard::${JSON.stringify(board)}`);
  assert(board.slid>50&&board.top>1&&board.off<1.1&&Math.abs(board.box-board.ground)<.05&&board.shown.includes('翻板 ＋ 滑欄杆')&&board.railsDrawn>5,'rail slide '+JSON.stringify(board));
  assert(board.total>600&&board.best===board.total&&board.score===board.total.toLocaleString('en-US')&&board.charges>.3,'score '+JSON.stringify(board));await shot({path:shots+'skate.png'});
  // The space bar itself, with a button of the page focused: it does the trick and presses nothing.
  {
    const place=()=>tab.evaluate(()=>{const t=__CITY__;t.place(t.places[0],0);t.car.velocity.z=-4;document.getElementById('openMap').focus();}),seen=async()=>assert.equal(await tab.evaluate(()=>__CITY__.view),null,'space pressed a button');
    await place();await tab.keyboard.press('Space');const one=await tab.evaluate(STEPS,62);await seen();
    await place();await tab.keyboard.press('Space');await tab.evaluate(STEPS,9);await tab.keyboard.press('Space');const two=await tab.evaluate(STEPS,60);await seen();
    await place();await tab.keyboard.down('Space');const long=await tab.evaluate(STEPS,62);await tab.keyboard.up('Space');await seen();
    assert.deepEqual([one,two,long].map(r=>r.names.join()),['跳','翻板','轉板']);await tab.evaluate(()=>document.activeElement.blur());
  }
  // Over a car standing in the way; without a jump it is a crash.
  const over=await tab.evaluate(()=>{
    const t=__CITY__,idle={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:false},s=t.router.snap(t.network.at([806,356])).road,l=Math.hypot(s.b.x-s.a.x,s.b.z-s.a.z),fx=(s.b.x-s.a.x)/l,fz=(s.b.z-s.a.z)/l,yaw=Math.atan2(-fx,-fz),out=[];
    t.place({x:s.a.x,z:s.a.z},yaw);t.life.restart({x:s.a.x,z:s.a.z,vx:0,vz:0,fx,fz},1);const v=t.life.cars.find(v=>v.kind==='car');
    for(const jumps of [true,false]){
      for(const o of t.life.cars)o.on=false;for(const w of t.life.walkers)w.on=false;Object.assign(v,{on:true,model:'sedan',length:4.5,width:1.78,mass:1350,knock:null,stun:1e9,v:0,call:null,link:null,fx,fz,x:s.a.x+fx*16,z:s.a.z+fz*16});
      t.place({x:s.a.x,z:s.a.z},yaw);t.car.velocity.x=fx*9;t.car.velocity.z=fz*9;let pressed=false,names='',bail=false,gap=9;
      for(let i=0;i<240&&gap>-6;i++){const p=t.car.position;gap=(v.x-p.x)*fx+(v.z-p.z)*fz;const jump=jumps&&!pressed&&gap<5;pressed||=jump;t.step({...idle,jump});names=t.tricks.chain.map(c=>c.name).join()||names;bail||=t.tricks.mode==='bail';}
      out.push({names,bail,past:gap<-3,left:t.leap.pass.size});
    }
    return out;
  });
  console.log(`::notice title=City over a car::${JSON.stringify(over)}`);assert(over[0].names.includes('跳車')&&!over[0].bail&&over[0].past&&over[1].bail&&!over[1].names.includes('跳車')&&over.every(o=>!o.left),JSON.stringify(over));
  // Somebody knocked down hard: the ambulance comes, its crew fetch them, and it leaves nothing behind.
  const saved=await tab.evaluate(()=>{
    const t=__CITY__,idle={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true},stages=new Set(),crew=new Set(),p=t.car.position,out={taken:0,calls:0,triangles:0};
    for(let go=0;go<3&&!out.taken;go++){
      const q=t.router.snap(t.network.at([806,356])).road;t.place({x:(q.a.x+q.b.x)/2,z:(q.a.z+q.b.z)/2},0);t.life.restart({x:p.x,z:p.z,vx:0,vz:0,fx:0,fz:-1},1);for(let i=0;i<120+go*200;i++)t.step(idle);
      const w=t.life.walkers.filter(w=>w.on&&!w.fall&&!w.nimble&&!w.play&&w.mode==='walk').sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];if(!w)continue;
      t.life.impact({x:w.x-.7,z:w.z,px:w.x-.7,pz:w.z,yaw:-Math.PI/2,vx:8,vz:0,spin:0,hw:.36,hl:.92,mass:190,over:0});out.fell=Boolean(w.fall?.thrown);
      for(let i=0;i<60*110;i++){t.step(idle);const u=t.life.help.units[0];if(u)stages.add(u.stage);for(const c of u?.crew??[])crew.add(c);if(i%60===0&&u?.bed){t.render(1/60);drained();const r=t.renderer.info.render;out.calls=Math.max(out.calls,r.calls);out.triangles=Math.max(out.triangles,r.triangles);}if(u?.stage==='in')out.taken=1;if(!t.life.help.units.length&&!w.fall&&i>300)break;}
    }
    // Only the ambulance's own people: a postman on foot may be at his round next door.
    // Standing about may have set off a race.
    if(t.job)t.endJob();return {...out,stages:[...stages],left:t.life.help.props.length+t.life.riders.filter(r=>crew.has(r)).length};
  });
  console.log(`::notice title=City ambulance::${JSON.stringify(saved)}`);assert(saved.fell&&saved.taken>0&&saved.left===0&&saved.calls<=190&&saved.triangles<=260000,JSON.stringify(saved));
  assert(await tab.locator('#scoreBox').isVisible()&&await tab.locator('#keys').isVisible());await fits(tab,['#keys','#dash'],1280,720);
  await tab.keyboard.press('KeyV');await tab.locator('#rideList button[data-ride="car"]').click();assert.equal(await tab.locator('#scoreBox').isVisible(),false);
  // In a car the same key is still the brake and the drift.
  await tab.keyboard.down('Space');assert.deepEqual(await tab.evaluate(()=>{const i=__CITY__.input.sample();__CITY__.step({...i});return [i.handbrake,__CITY__.tricks.mode];}),[true,'roll']);await tab.keyboard.up('Space');
  assert.equal(await tab.evaluate(()=>{__CITY__.render(1/60);return __CITY__.railScene.mesh.visible;}),false);
  // The view from the seat, by key: remembered, driven through a whole race in the rain, with
  // the glass wiped, dry under the freeway, and nothing of the car's own shell in the way.
  await tab.keyboard.press('KeyC');await tab.evaluate(()=>__CITY__.loadCockpit());assert.equal(await tab.evaluate(()=>JSON.parse(localStorage.getItem('neon-racer-settings')).cityView),'in');
  await tab.waitForFunction(()=>__CITY__.audio.position==='cabin');
  const seat=await tab.evaluate(()=>{
    const t=__CITY__,out={};t.chooseWeather('豪雨');t.choice.traffic='off';t.life.restart({x:0,z:0,vx:0,vz:0,fx:0,fz:-1},0);t.startJob(t.places.find(p=>p.id==='real-lanes'));t.guide.closed=true;const before=t.cockpit.wet.strokes,r=pilot(()=>t.guide,{seconds:500,top:18,every:240,until:()=>t.view==='result'}),wiped=t.cockpit.wet.strokes-before;
    out.run={...r,done:t.view==='result',wiped};document.getElementById('roam').click();
    // 三和路 where it passes below the middle of the freeway.
    const x=1029,z=-103,p=t.router.snap({x,z}).at;t.place(p,0);for(let i=0;i<90;i++)t.step({throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true});out.dry=t.dry;t.render(1/60);const wait=s=>{for(let i=0;i<s*20;i++)t.cockpit.wet.update(.05,t.weatherNow(),t.dry);t.render(1/60);drained();};wait(6);out.under={dry:t.cockpit.wet.dry,running:t.cockpit.wet.running};
    t.chooseWeather('晴');wait(20);out.after=t.cockpit.wet.wet;
    const v=t.camera.position,q=t.car.position;out.eye=[Math.hypot(v.x-q.x,v.z-q.z),v.y];t.recover();return out;
  });
  console.log(`::notice title=City seat::${JSON.stringify(seat)}`);
  assert(seat.run.done&&seat.run.resets===0&&seat.run.wiped>10&&seat.run.calls<=200&&seat.run.triangles<=340000,'race from the seat '+JSON.stringify(seat.run));
  assert(seat.dry===1&&seat.under.dry>3&&!seat.under.running&&seat.after===0&&seat.eye[0]<1&&seat.eye[1]>1&&seat.eye[1]<1.4,'glass '+JSON.stringify(seat));
  await tab.evaluate(()=>{for(let i=0;i<3;i++)__CITY__.render(1/60);});await shot({path:shots+'seat.png'});await tab.keyboard.press('KeyC');assert.equal(await tab.evaluate(()=>{__CITY__.render(1/60);return __CITY__.cockpit.active;}),null);
  await tab.waitForFunction(()=>__CITY__.audio.position==='chase');
  // Running into things in the real page: a car, a scooter, someone on foot, a utility pole and
  // a row of parked scooters each give way as they should, and the street sorts itself out.
  const hits=await tab.evaluate(()=>{
    const t=__CITY__,idle={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:false},out={},q=t.places.find(p=>p.id==='real-lanes');t.chooseWeather('晴');t.choice.traffic='full';
    const near=(list,ok)=>list.filter(o=>o.on&&ok(o)).sort((a,b)=>Math.hypot(a.x-q.x,a.z-q.z)-Math.hypot(b.x-q.x,b.z-q.z))[0],fresh=(at=q)=>{t.place(at,0);t.life.restart({x:at.x,z:at.z,vx:0,vz:0,fx:0,fz:-1},1);for(let i=0;i<60;i++)t.step(idle);};
    const send=(o,fx,fz,speed,gap,side=0)=>{t.place({x:o.x-fx*gap-fz*side,z:o.z-fz*gap+fx*side},Math.atan2(-fx,-fz));t.car.velocity.x=fx*speed;t.car.velocity.z=fz*speed;};
    // Wait for a gap in the traffic, so that nothing but the pole is in the way.
    const clear=o=>{const taken=()=>t.life.cars.some(v=>v.on&&Math.hypot(v.x-o.x,v.z-o.z)<14);for(let i=0;i<3600&&taken();i++)t.life.step(1/60,{x:o.x+30,z:o.z,vx:0,vz:0,fx:0,fz:-1,yaw:0});if(taken())throw new Error('no gap in the traffic at the pole');};
    const watch=(o,down,n=90)=>{for(let i=0;i<n&&!down();i++)t.step(idle);const hit=Boolean(down()),after=Math.hypot(t.car.velocity.x,t.car.velocity.z);for(let i=0;i<60;i++)t.step({...idle,brakeOnly:true});t.render(1/60);return {hit,after:+after.toFixed(1)};};
    for(const kind of ['car','scooter']){fresh();const v=near(t.life.cars,v=>v.kind===kind&&!v.link&&v.s>14&&v.lane.path.length-v.s>18);v.stun=99;const at={x:v.x,z:v.z};send(v,v.fx,v.fz,13,v.length/2+5);out[kind]={...watch(v,()=>v.knock),moved:+Math.hypot(v.x-at.x,v.z-at.z).toFixed(1),down:v.knock?.down};}
    // A grown-up: children are only ever pushed aside (tests/play.mjs).
    fresh();const w=near(t.life.walkers,w=>w.mode==='walk'&&!w.nimble&&w.path.look!=='main'&&w.path.length>20&&w.s>8&&w.s<w.path.length-8),[a,b]=w.path.line.points,l=Math.hypot(b.x-a.x,b.z-a.z);w.alert=99;send(w,(b.x-a.x)/l,(b.z-a.z)/l,12,5,-w.path.side*.75);out.person={...watch(w,()=>w.fall),stage:w.fall?.stage};
    // Down until the ambulance has been, or for as long as it may take to get through.
    for(let i=0;i<60*110&&(i<600||w.fall);i++)t.step({...idle,brakeOnly:true});if(t.job)t.endJob();out.person.up=!w.fall;
    // On a wide road: in the lanes the poles stand flush with the houses, with no room for a run-up.
    const wide=t.places.find(p=>p.id==='real-south');fresh(wide);for(let i=0;i<40;i++)t.render(1/60);const p=t.layout.poles.filter(p=>p.next&&p.span>7).sort((a,b)=>Math.hypot(a.x-wide.x,a.z-wide.z)-Math.hypot(b.x-wide.x,b.z-wide.z))[0],m=Math.hypot(p.next.x-p.x,p.next.z-p.z),ux=(p.next.x-p.x)/m,uz=(p.next.z-p.z)/m;clear(p);send(p,(ux+p.nx*.22)/1.024,(uz+p.nz*.22)/1.024,24,6);out.pole={...watch(p,()=>t.city.loose.bent.get(p)),lean:+Math.hypot(t.city.loose.bent.get(p)?.tx,t.city.loose.bent.get(p)?.tz).toFixed(2)};
    // The same pole on a 檔車, seen by the rider: down on the road with the bike, then up again.
    {t.setSeat('in');t.choose('moto');clear(p);send(p,(ux+p.nx*.22)/1.024,(uz+p.nz*.22)/1.024,24,6);let i=0;for(;i<90&&!(t.spill>0);i++)t.step(idle);const o=out.rider={down:t.spill>0,low:9,roll:0};for(i=0;i<60;i++){t.step(idle);if(i%6===0){t.render(.1);drained();o.low=Math.min(o.low,+t.camera.position.y.toFixed(2));o.roll=Math.max(o.roll,+Math.abs(t.camera.rotation.z).toFixed(2));}}for(i=0;i<90;i++)t.step(idle);for(i=0;i<12;i++)t.render(.1);o.up=+t.camera.position.y.toFixed(2);t.choose('car');t.setSeat('out');t.render(1/60);drained();}
    const row=[...t.city.loose.cells.values()].flatMap(c=>c.scooters)[0],n=t.city.loose.brush({x:row.x,z:row.z,yaw:0,hw:.4,hl:.4},3,0);for(let i=0;i<90;i++)t.city.loose.update(1/60,{x:row.x,z:row.z,fx:0,fz:1});out.row={n,down:t.city.loose.stats.down};drained();const r=t.renderer.info.render;out.calls=r.calls;out.triangles=r.triangles;
    for(let i=0;i<60*36;i++)t.life.step(1/60,{x:wide.x,z:wide.z,vx:0,vz:0,fx:0,fz:-1,yaw:0});out.left=t.life.cars.filter(v=>v.on&&v.knock).length+t.life.walkers.filter(w=>w.on&&w.fall).length+t.life.riders.filter(r=>!r.crew).length;return out;
  });
  console.log(`::notice title=City hits::${JSON.stringify(hits)}`);
  assert(hits.car.hit&&hits.car.moved>1&&hits.scooter.hit&&hits.scooter.down&&hits.person.hit&&hits.person.stage&&hits.person.up,JSON.stringify(hits));
  // The people: all drawn in one go, each bent as they please, and they answer the horn.
  const folk=await tab.evaluate(()=>{
    const t=__CITY__,gl=t.renderer.getContext(),idle={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true};t.chooseWeather('晴');const m=t.layout.landmarks.find(l=>l.kind==='night').stop;t.place(m,0);t.life.restart({x:m.x,z:m.z,vx:0,vz:0,fx:0,fz:-1},1);for(let i=0;i<120;i++)t.step(idle);t.render(1/60);
    const near=t.life.walkers.filter(w=>w.on&&Math.hypot(w.x-t.car.position.x,w.z-t.car.position.z)<90),out={kinds:new Set(near.map(w=>w.mind.kind)).size,tempers:new Set(near.map(w=>w.mind.temper.name)).size,shown:t.folk.shown,triangles:t.folk.mesh.geometry.drawRange.count/3,error:gl.getError()};
    const a=near.filter(w=>w.mode==='walk'&&!w.run)[0];Object.assign(a,{hx:0,hz:0});t.cast.settle(a);t.life.hoot({x:a.x+1.5,z:a.z,vx:0,vz:0,fx:-1,fz:0});for(let i=0;i<12&&!a.mind.act;i++)t.life.hoot({x:a.x+1.5,z:a.z,vx:0,vz:0,fx:-1,fz:0});out.act=a.mind.act;
    t.chooseWeather('豪雨');for(let i=0;i<300;i++)t.step(idle);t.render(1/60);out.wet=t.life.walkers.filter(w=>w.on&&w.mind.wet).length;t.chooseWeather('晴');for(let i=0;i<300;i++)t.step(idle);out.dry=t.life.walkers.filter(w=>w.on&&w.mind.wet).length;return out;
  });
  console.log(`::notice title=City people::${JSON.stringify(folk)}`);assert(folk.kinds>8&&folk.tempers>4&&folk.triangles<90000&&folk.error===0&&folk.act&&folk.wet>10&&folk.dry<folk.wet/3,'people '+JSON.stringify(folk));
  // The ball park: a game is on and children are on the swings, all within what may be drawn.
  const park=await tab.evaluate(()=>{
    const t=__CITY__,gl=t.renderer.getContext(),out={};
    for(const kind of ['ball','swing']){
      const q=t.life.games.spots.find(s=>s.kind===kind),p={x:q.x+(kind==='ball'?34:9),z:q.z+6,vx:0,vz:0,fx:-1,fz:0,yaw:0,width:1.8};t.life.restart(p,1);for(let i=0;i<300;i++)t.life.step(1/60,p);
      for(let i=0;i<8;i++)t.city.update(p,{x:p.x,z:p.z,fx:-1,fz:0},3);const c=t.camera;c.position.set(p.x,3,p.z);c.lookAt(q.x,1,q.z);c.updateMatrixWorld();
      for(let i=0;i<14;i++){t.life.step(1/60,p);t.agents.update(c,180);t.folk.update(c,145,false,t.life.games.props);}t.renderer.info.reset();t.renderer.render(t.scene,c);
      const s=t.life.games.live.get(q);out[kind]={cast:s?.cast.length,shown:t.folk.shown,calls:t.renderer.info.render.calls,triangles:t.renderer.info.render.triangles,error:gl.getError()};
    }return out;
  });
  console.log(`::notice title=City parks::${JSON.stringify(park)}`);assert(park.ball.cast>=16&&park.swing.cast>=1&&park.ball.shown>=16&&Object.values(park).every(q=>q.error===0&&q.calls<=190&&q.triangles<=260000),'parks '+JSON.stringify(park));
  assert(hits.pole.hit&&hits.pole.after<4&&hits.pole.lean>.4&&hits.row.n>0&&hits.row.down>0&&hits.left===0&&hits.calls<=190&&hits.triangles<=260000,JSON.stringify(hits));
  assert(hits.rider.down&&hits.rider.low>.35&&hits.rider.low<1&&hits.rider.roll>.7&&hits.rider.up>1.2,'crash from the saddle '+JSON.stringify(hits.rider));
  // Off the map on purpose, 60 m west of its westernmost corner, and in the canal: the car is
  // put back on a street.
  assert.deepEqual(await tab.evaluate(()=>{
    const t=__CITY__,idle={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true},west=t.layout.outline.reduce((a,b)=>b.x<a.x?b:a),q=t.layout.fences.filter(f=>f.canal).map(f=>({x:f.x-Math.sin(f.yaw)*5,z:f.z-Math.cos(f.yaw)*5})).find(p=>t.layout.inPool(p));
    return [{x:west.x-60,z:west.z},q].map(p=>{const before=t.router.snap(p).d;t.place(p,0);for(let i=0;i<40;i++)t.step(idle);return [before>8,t.router.snap(t.car.position).d<8,t.layout.inPool(t.car.position)];});
  }),[[true,true,false],[true,true,false]]);
  assert.deepEqual(faults,[]);await desk.close();
  }
  console.log('Open city browser PASS');

  if(!part||part==='levels'){
  // 低, 中, 高 and 自動. A phone first: the choice is in the pause panel, all of it on screen; the
  // weakest machine starts on 低 and fetches nothing of the others until one is picked.
  {
    const phone=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true}),page=await phone.newPage(),errors=[],got=[];watch(page,errors);page.on('request',r=>{if(/finish-/.test(r.url()))got.push(r.url());});
    await page.addInitScript(()=>{if(!localStorage.getItem('neon-racer-settings'))Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>2});});
    await page.goto(root+'sanlu/',{waitUntil:'networkidle'});await page.waitForFunction(()=>document.getElementById('loading')?.hidden,null,{timeout:90000});
    await page.tap('#pause');await fits(page,['#pauseView','#resume','#qualitySelect','#volume'],844,390);
    assert.deepEqual(await page.evaluate(()=>{const q=document.getElementById('qualitySelect');return [q.value,...[...q.options].map(o=>o.textContent)];}),['auto','自動（現在：低）','高','中','低']);assert.equal(got.length,0,'低 fetches nothing more');
    await page.screenshot({path:shots+'phone-pause.png'});await page.locator('#qualitySelect').selectOption('mid');await page.waitForFunction(()=>document.getElementById('qualitySelect').options[0].textContent==='自動',null,{timeout:60000});assert.equal(got.length,1);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('neon-racer-settings')).cityQuality),'mid');assert.deepEqual(errors,[]);await phone.close();
  }
  // Each level: inside its own limits all over town, without a fault, and the same drive to the millimetre.
  const drives={};
  for(const touch of [true,false]){
    const c=await browser.newContext(touch?{viewport:{width:422,height:195},isMobile:true,hasTouch:true}:{viewport:{width:480,height:270}}),page=await c.newPage(),errors=[];watch(page,errors);
    await page.goto(root+'sanlu/?qa',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__CITY__&&document.getElementById('loading').hidden,null,{timeout:90000});
    for(const level of ['low','mid','high','low']){
      const r=await page.evaluate(async level=>{
        const t=__CITY__,px=new Uint8Array(4),g=t.renderer.getContext(),out={level,calls:0,triangles:0};t.freeze();await t.setLevel(level);const N=t.network.nodes;
        for(const [n,w,time] of [[7,'晴','morning'],[661,'豪雨','night'],[1315,'晴','evening']]){const at=N[n%N.length];t.choice.time=time;t.chooseWeather(w);t.place(at,n);t.choice.traffic='full';t.life.restart({x:at.x,z:at.z,vx:0,vz:0,fx:0,fz:-1},1);t.render(1/60);t.render(1/60);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);out.calls=Math.max(out.calls,t.load.calls);out.triangles=Math.max(out.triangles,t.load.triangles);}
        t.chooseWeather('晴');t.choice.traffic='off';t.life.restart({x:0,z:0,vx:0,vz:0,fx:0,fz:-1},0);const q=t.places[0].circuit;t.place(q.start,q.yaw);for(let i=0;i<240;i++)t.step({throttle:1,steer:i>120&&i<170?.3:0,handbrake:false,nitro:false,brakeOnly:false});
        const p=t.car.position;out.at=[p.x,p.y,p.z].map(v=>v.toFixed(4)).join();out.most=t.quality.spec;out.now=t.quality.level;return out;
      },level);
      console.log(`::notice title=City level ${touch?'phone':'computer'}::${JSON.stringify(r)}`);assert.equal(r.now,level);assert(r.calls<=r.most.calls&&r.triangles<=r.most.triangles,'load '+JSON.stringify(r));
      drives[touch]??=r.at;assert.equal(r.at,drives[touch],'the same drive on every level');if(touch===false&&level!=='low')await page.screenshot({path:shots+'level-'+level+'.png'});
    }
    assert.deepEqual(errors,[]);await c.close();
  }
  }
}finally{await browser.close();}
