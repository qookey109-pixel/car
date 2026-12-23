// The district page in a real browser: loads every circuit, drives with the
// keyboard, keeps records and settings apart, and reports the render load.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {testBrowser} from './browser-engine.mjs';

const base=(process.env.BASE_URL||'http://127.0.0.1:4173/')+'sanchong/';
const browser=await testBrowser.launch({headless:true,args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
mkdirSync('test-results/sanchong',{recursive:true});
try{
  const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:4173/',{waitUntil:'networkidle'});
  await page.evaluate(()=>localStorage.setItem('neon-racer-records','{"keep":1}'));
  await page.click('a[href="./sanchong/"]');
  await page.waitForFunction(()=>document.getElementById('loading')?.hidden);

  // Normal entry: countdown, then the keyboard drives the car.
  const speed=()=>page.locator('#speed').textContent().then(Number);
  await page.keyboard.down('KeyW');
  await page.waitForFunction(()=>Number(document.getElementById('speed').textContent)>20,null,{timeout:60000});
  await page.keyboard.up('KeyW');
  assert(await speed()>0);
  for(const box of await Promise.all(['#info','#dash','#map','#menu','#controls button[data-control="gas"]'].map(s=>page.locator(s).boundingBox())))
    assert(box&&box.x>=0&&box.y>=0&&box.x+box.width<=845&&box.y+box.height<=391,'HUD outside the landscape screen');
  await page.screenshot({path:'test-results/sanchong/drive.png'});

  await page.locator('#timeOfDaySelect').selectOption('night');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('neon-racer-settings')).timeOfDay),'night');

  for(const id of ['big','north','south','loop324']){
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
      return {id:t.course.id,calls,triangles,length:t.circuit.length,buildings:t.layout.buildings.length,walls:t.state.liveWalls,records:localStorage.getItem('neon-racer-records')};
    });
    console.log(`::notice title=Sanchong render ${process.env.BROWSER||'chromium'}::${JSON.stringify(result)}`);
    assert.equal(result.id,id);
    assert.equal(result.records,'{"keep":1}');
    assert(result.walls>4&&result.walls<200,'wall streaming: '+result.walls);
    assert(result.calls<=80&&result.triangles<=100000,'district render load '+JSON.stringify(result));
    await page.screenshot({path:`test-results/sanchong/${id}.png`});
  }
  assert.deepEqual(errors,[]);
  console.log('Sanchong browser PASS');
  await context.close();
}finally{await browser.close()}
