// The 三重 and 蘆洲 pages in a real browser: loads every circuit, drives with the
// keyboard, keeps records and settings apart, and reports the render load.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {testBrowser} from './browser-engine.mjs';

const root=process.env.BASE_URL||'http://127.0.0.1:4173/';
const only=process.env.DISTRICT;
// Touch budgets with full traffic and people; 蘆洲's market is the denser one.
const PAGES=[{page:'sanchong',ids:['big','north','south','loop324'],triangles:62000},{page:'luzhou',ids:['lz-big','lz-temple','lz-south','lz-north'],triangles:85000}].filter(p=>!only||p.page===only);
const browser=await testBrowser.launch({headless:true,args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
mkdirSync('test-results/sanchong',{recursive:true});
try{
 for(const {page:where,ids,triangles:limit} of PAGES){
  const base=root+where+'/';
  const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(root,{waitUntil:'networkidle'});
  await page.evaluate(()=>localStorage.setItem('neon-racer-records','{"keep":1}'));
  await page.click(`a[href="./${where}/"]`);
  await page.waitForFunction(()=>document.getElementById('loading')?.hidden);

  // The start panel fits a phone in landscape, every choice reachable without scrolling.
  for(const box of await Promise.all(['#districts','#modes','#courseSelect','#lapSelect','#timeOfDaySelect','#trafficSelect','#volume','#start'].map(s=>page.locator(s).boundingBox())))
    assert(box&&box.x>=0&&box.y>=0&&box.x+box.width<=845&&box.y+box.height<=391,'start panel outside the landscape screen '+JSON.stringify(box));
  await page.screenshot({path:`test-results/sanchong/${where}-start.png`});
  await page.locator('#timeOfDaySelect').selectOption('night');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('neon-racer-settings')).timeOfDay),'night');
  await page.tap('#start');

  // Normal entry: countdown, then the keyboard drives the car.
  const speed=()=>page.locator('#speed').textContent().then(Number);
  await page.keyboard.down('KeyW');
  await page.waitForFunction(()=>Number(document.getElementById('speed').textContent)>20,null,{timeout:60000});
  await page.keyboard.up('KeyW');
  assert(await speed()>0);
  for(const box of await Promise.all(['#info','#dash','#map','#menu','#controls button[data-control="gas"]','#controls button[data-control="drift"]'].map(s=>page.locator(s).boundingBox())))
    assert(box&&box.x>=0&&box.y>=0&&box.x+box.width<=845&&box.y+box.height<=391,'HUD outside the landscape screen');
  await page.screenshot({path:`test-results/sanchong/${where}-drive.png`});

  for(const id of ids){
    await page.goto(`${base}?course=${id}&qa`,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>window.__SANCHONG__&&document.getElementById('loading').hidden);
    const result=await page.evaluate(()=>{
      const t=window.__SANCHONG__;t.freeze();
      let calls=0,triangles=0;
      // Sample the render load all the way round the circuit.
      const path=t.circuit.path;
      for(let i=0;i<path.length-6;i+=12){
        t.place(path[i],Math.atan2(path[i].x-path[i+6].x,path[i].z-path[i+6].z));
        calls=Math.max(calls,t.renderer.info.render.calls);
        triangles=Math.max(triangles,t.renderer.info.render.triangles);
      }
      t.restart();t.render(1/60);
      const car=t.carSize();
      return {id:t.course.id,detail:t.street.stats.detailTriangles,calls,triangles,length:t.circuit.length,buildings:t.layout.buildings.length,walls:t.state.liveWalls,car,records:localStorage.getItem('neon-racer-records')};
    });
    console.log(`::notice title=District render ${process.env.BROWSER||'chromium'}::${JSON.stringify(result)}`);
    assert.equal(result.id,id);
    assert.equal(result.records,'{"keep":1}');
    // Drawn at real street-car size, close to the 1.86 x 3.8 m collision box.
    assert(result.car.width>1.65&&result.car.width<1.95&&result.car.length>3.7&&result.car.length<4.1&&result.car.height<1.5,'car size '+JSON.stringify(result.car));
    assert(result.walls>4&&result.walls<200,'wall streaming: '+result.walls);
    assert(result.calls<=56&&result.triangles<=limit,'district render load '+JSON.stringify(result));
    await page.screenshot({path:`test-results/sanchong/${id}.png`});
  }
  assert.deepEqual(errors,[]);
  await context.close();

  // Desktop: the brake is on screen, and both the S key and the button stop the car.
  const desktop=await browser.newContext({viewport:{width:900,height:500}});
  const laptop=await desktop.newPage(),problems=[];
  laptop.on('pageerror',e=>problems.push(e.message));
  await laptop.goto(`${base}?qa`,{waitUntil:'networkidle'});
  await laptop.waitForFunction(()=>window.__SANCHONG__&&document.getElementById('loading').hidden);
  const brake=laptop.locator('#controls button[data-control="drift"]');
  assert(await brake.isVisible());
  assert((await brake.textContent()).includes('煞車／甩尾'));
  const kmh=()=>Number(document.getElementById('speed').textContent);
  for(const way of ['KeyS','Space','button']){
    await laptop.keyboard.press('KeyR');
    await laptop.keyboard.down('KeyW');
    await laptop.waitForFunction(()=>Number(document.getElementById('speed').textContent)>40,null,{timeout:60000,polling:'raf'});
    await laptop.keyboard.up('KeyW');
    const before=await laptop.evaluate(kmh);
    if(way!=='button')await laptop.keyboard.down(way);
    else{await brake.hover();await laptop.mouse.down();}
    await laptop.waitForFunction(()=>window.__SANCHONG__.braking,null,{timeout:30000});
    // The brake lights go out once the car has stopped rolling forward.
    await laptop.waitForFunction(()=>!window.__SANCHONG__.braking,null,{timeout:30000,polling:'raf'});
    if(way!=='button')await laptop.keyboard.up(way);else await laptop.mouse.up();
    console.log(`${where} ${way} brake PASS from ${before} km/h`);
  }
  // Traffic, people and signals run, and the choice is remembered beside the other settings.
  const lively=await laptop.evaluate(()=>{
    const t=window.__SANCHONG__,before=t.life.cars.map(v=>v.x+v.z);
    for(let i=0;i<120;i++)t.step({throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true});
    t.render(1/60);
    return {cars:t.life.cars.filter(v=>v.on).length,people:t.life.walkers.filter(w=>w.on).length,moved:t.life.cars.filter((v,i)=>Math.abs(v.x+v.z-before[i])>.5).length,drawn:Object.values(t.agents.meshes).reduce((n,m)=>n+m.count,0)};
  });
  assert(lively.cars>20&&lively.people>40&&lively.moved>8&&lively.drawn>10,'street life '+JSON.stringify(lively));
  // The street is heard once the player has touched a key: traffic hum, passing engines; silent while paused.
  await laptop.waitForFunction(()=>window.__SANCHONG__.sounds.levels.bed>0&&window.__SANCHONG__.audio.ctx?.state==='running',null,{timeout:15000});
  await laptop.keyboard.press('Escape');
  await laptop.waitForFunction(()=>window.__SANCHONG__.sounds.levels.bed===0&&window.__SANCHONG__.sounds.levels.passing===0,null,{timeout:15000});
  await laptop.locator('#leave').click();
  await laptop.locator('#trafficSelect').selectOption('off');
  assert.deepEqual(await laptop.evaluate(()=>[window.__SANCHONG__.life.cars.length,JSON.parse(localStorage.getItem('neon-racer-settings')).streetTraffic]),[0,'off']);
  // Space while steering at speed drifts instead of braking.
  await laptop.locator('#start').click();
  await laptop.waitForFunction(()=>window.__SANCHONG__.view===null);
  await laptop.keyboard.press('KeyR');
  await laptop.keyboard.down('KeyW');
  await laptop.waitForFunction(()=>Number(document.getElementById('speed').textContent)>50,null,{timeout:60000,polling:'raf'});
  await laptop.keyboard.down('KeyA');await laptop.keyboard.down('Space');
  await laptop.waitForFunction(()=>window.__SANCHONG__.car.drive.drifting,null,{timeout:30000,polling:'raf'});
  assert.equal(await laptop.evaluate(()=>window.__SANCHONG__.braking),false);
  for(const code of ['Space','KeyA','KeyW'])await laptop.keyboard.up(code);
  console.log(`${where} drift on Space PASS`);
  await laptop.screenshot({path:`test-results/sanchong/${where}-desktop.png`});
  // Desktop draws the street clutter further out; keep that load bounded too.
  const load=await laptop.evaluate(()=>{
    const t=window.__SANCHONG__,path=t.circuit.path;t.freeze();
    let calls=0,triangles=0;
    for(let i=0;i<path.length-6;i+=12){
      t.place(path[i],Math.atan2(path[i].x-path[i+6].x,path[i].z-path[i+6].z));
      calls=Math.max(calls,t.renderer.info.render.calls);triangles=Math.max(triangles,t.renderer.info.render.triangles);
    }
    return {calls,triangles};
  });
  console.log(`::notice title=District desktop load ${where}::${JSON.stringify(load)}`);
  assert(load.calls<=110&&load.triangles<=160000,'desktop render load '+JSON.stringify(load));
  assert.deepEqual(problems,[]);
  await desktop.close();

  // The whole game without a reload: every way to play, results, again, the menu,
  // the other district and back, three times over, with nothing piling up.
  const flow=await browser.newContext({viewport:{width:320,height:240}}),tab=await flow.newPage(),faults=[];
  tab.on('pageerror',e=>faults.push(e.message));
  await tab.goto(root,{waitUntil:'domcontentloaded'});
  await tab.evaluate(()=>localStorage.setItem('sanlu-district-records-v1','{"other":4321}'));
  await tab.goto(`${base}?qa&menu`,{waitUntil:'networkidle'});
  await tab.waitForFunction(()=>window.__SANCHONG__&&document.getElementById('loading').hidden);
  const seen=await tab.evaluate(()=>{
    window.sameTab=true;
    const t=window.__SANCHONG__,$=id=>document.getElementById(id),idle={throttle:0,steer:0,handbrake:false,nitro:false,brakeOnly:true},out=[];
    const click=id=>$(id).click(),mode=id=>document.querySelector(`#modes [data-id=${id}]`).click(),place=id=>document.querySelector(`#districts [data-id=${id}]`).click();
    t.freeze();
    const run=n=>{for(let i=0;i<n&&t.view===null;i++)t.step(idle);};
    const jump=p=>{t.car.position.x=p.x;t.car.position.z=p.z;t.car.velocity.setZero();t.step(idle);};
    const here=t.choice.district,there=here==='luzhou'?'sanchong':'luzhou';
    $('trafficSelect').value='off';$('trafficSelect').dispatchEvent(new Event('change'));
    for(let round=0;round<3;round++){
      mode('race');click('start');
      const waiting=t.state.countdown;run(200);
      for(let i=0;i<400&&t.view===null;i++){jump(t.game.target);run(3);}
      const race={view:t.view,shown:!$('resultView').hidden,time:$('resultMain').textContent,rank:$('rank').textContent};
      click('again');run(200);const split=t.game.target;jump(split);run(60);t.render(1/60);const ghost={...t.ghost,more:$('more').textContent};click('pause');const paused=t.view;const at=t.car.position.x;click('resume');const back=t.view;click('pause');click('leave');
      mode('free');click('start');
      for(let i=0;i<60&&t.game.left.length&&round===0;i++)jump(t.game.target??t.game.nearest(t.car.position));
      const charms=t.game.count;click('pause');click('leave');
      mode('delivery');click('start');run(200);
      const first=t.game.stage;jump(t.game.target);const second=t.game.stage;jump(t.game.target);const money=t.game.money;
      if(round===0)run(11000);else{click('pause');click('leave');}
      const shift=round===0?{view:t.view,title:$('resultTitle').textContent,main:$('resultMain').textContent}:null;
      if(round===0)click('back');
      place(there);t.render(1/60);place(here);t.render(1/60);
      out.push({waiting,race,ghost,paused,back,charms,first,second,money,shift,memory:t.memory});
    }
    return {out,records:JSON.parse(localStorage.getItem('sanlu-district-records-v1')),progress:JSON.parse(localStorage.getItem('sanlu-street-progress-v1')),same:window.sameTab,district:t.choice.district};
  });
  const [one,,three]=seen.out;
  for(const r of seen.out){
    assert(r.waiting>100,'countdown before a race');
    assert(r.race.view==='result'&&r.race.shown&&/^\d+:\d\d\.\d\d$/.test(r.race.time)&&/^[SABC]$/.test(r.race.rank),JSON.stringify(r.race));
    assert.deepEqual([r.paused,r.back,r.first,r.second],['pause',null,'pickup','drop']);
    assert(r.money>0,'delivery pays');
    assert(r.ghost.saved&&/最佳 \d+:\d.*[快慢] \d/.test(r.ghost.more),'best lap to chase '+JSON.stringify(r.ghost));
  }
  assert.equal(one.charms,12);
  assert(one.shift.view==='result'&&one.shift.main.startsWith('$'),JSON.stringify(one.shift));
  assert(three.memory.geometries<=one.memory.geometries+2&&three.memory.textures<=one.memory.textures+1&&three.memory.bodies<=one.memory.bodies+6&&three.memory.objects===one.memory.objects,'left behind '+JSON.stringify([one.memory,three.memory]));
  // Old records stay; new ones are added beside them.
  assert.equal(seen.records.other,4321);assert(seen.records[ids[0]]>0);
  assert(seen.progress[where+'Delivery']>0&&seen.progress[where+'Charms'].length===12);
  assert(seen.same&&seen.district===where);
  assert.deepEqual(faults,[]);
  await flow.close();
  console.log(`${where} full game flow PASS ${JSON.stringify(three.memory)}`);
  console.log(`District ${where} browser PASS`);
 }
}finally{await browser.close()}
