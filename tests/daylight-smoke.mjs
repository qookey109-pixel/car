import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {testBrowser} from './browser-engine.mjs';
const base=process.env.BASE_URL||'http://127.0.0.1:4173/';
const browser=await testBrowser.launch({headless:true,args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
try{
  const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base,{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.__NEON_RACER__?.snapshot);
  const snap=()=>page.evaluate(()=>{
    const g=window.__NEON_RACER__.game,a=g.cityAtmosphere;
    return {mode:g.timeOfDay,background:g.scene.background.getHex(),fog:g.scene.fog.color.getHex(),sun:g.city.sun.intensity,stars:a.daylight.celestial.map(x=>x.obj.visible),bodies:g.physics.bodies.length,occluders:g.city.cameraOccluders.length,records:localStorage.getItem('neon-racer-records'),settings:localStorage.getItem('neon-racer-settings')};
  });
  const first=await snap();assert.equal(first.mode,'morning');assert.equal(first.background,0xc5e1f4);assert(first.stars.every(x=>!x));
  await page.click('#openSettings');
  const done=await page.locator('#closeSettings').boundingBox();assert(done.y>=0&&done.y+done.height<=390,'Settings save outside screen');
  const select=page.locator('#timeOfDaySelect');
  mkdirSync('test-results/daylight',{recursive:true});
  const values=[];
  for(const [mode,bg] of [['evening',0xe6b397],['night',0x06111e],['morning',0xc5e1f4],['night',0x06111e]]){
    await select.selectOption(mode);
    const s=await snap();assert.equal(s.mode,mode);assert.equal(s.background,bg);assert.equal(s.bodies,first.bodies);assert.equal(s.occluders,first.occluders);assert.equal(s.records,first.records);
    assert(s.stars.length>=2&&s.stars.every(x=>x===(mode==='night')));
    values.push(s);
  }
  assert.equal(values[1].sun,values[3].sun);assert.equal(values[1].fog,values[3].fog);
  await page.click('#closeSettings');assert.equal(JSON.parse((await snap()).settings).timeOfDay,'night');
  await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>window.__NEON_RACER__?.snapshot);
  assert.equal((await snap()).mode,'night');
  await page.click('#startGame');await page.waitForFunction(()=>window.__NEON_RACER__.snapshot().state==='running');
  await page.keyboard.press('Escape');await page.click('#pauseSettings');await page.locator('#timeOfDaySelect').selectOption('morning');await page.click('#closeSettings');await page.click('#resumeGame');
  await page.waitForFunction(()=>window.__NEON_RACER__.snapshot().state==='running');
  await page.screenshot({path:'test-results/daylight/morning.png',animations:'disabled'});
  assert.equal((await snap()).mode,'morning');assert.equal((await snap()).records,first.records);
  await page.evaluate(()=>{localStorage.setItem('neon-racer-settings',JSON.stringify({timeOfDay:'invalid',quality:'low'}))});
  await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>window.__NEON_RACER__?.snapshot);
  assert.equal((await snap()).mode,'morning');
  assert.deepEqual(errors,[]);
  console.log('Daylight PASS: default, three presets, night round trip, persistence, invalid fallback, pause/resume, unchanged records and physics');
  await context.close();
}finally{await browser.close()}
