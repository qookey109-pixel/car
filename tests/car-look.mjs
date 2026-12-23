// Pictures of the player car in a real browser, on both pages, for a person to look at.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {testBrowser} from './browser-engine.mjs';

const base=process.env.BASE_URL||'http://127.0.0.1:4173/',out='test-results/car-look';
mkdirSync(out,{recursive:true});
const browser=await testBrowser.launch({headless:true,args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
try{
  const page=await browser.newPage({viewport:{width:960,height:540}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const shoot=name=>page.screenshot({path:`${out}/${name}.jpg`,type:'jpeg',quality:70});
  const settings=timeOfDay=>page.evaluate(t=>localStorage.setItem('neon-racer-settings',JSON.stringify({timeOfDay:t})),timeOfDay);
  await page.goto(base,{waitUntil:'networkidle'});
  for(const time of ['morning','night']){
    await settings(time);await page.reload({waitUntil:'networkidle'});
    await page.click('#startGame');
    await page.waitForFunction(()=>window.__NEON_RACER__?.snapshot?.().state==='running');
    await page.waitForTimeout(2500);
    assert.equal(await page.evaluate(()=>window.__NEON_RACER__.game.vehicle.wheelInstances.length),3);
    await shoot(`main-${time}-chase`);
    if(time==='night')continue;
    // Hold the camera beside the car; the HUD is hidden so the bodywork is clear.
    for(const [name,x,y,z] of [['front',3,1.2,-4.4],['rear',-3,1.4,4.4]]){
      await page.evaluate(([x,y,z])=>{
        const g=window.__NEON_RACER__.game,p=g.vehicle.position;
        g._camera=()=>{g.camera.fov=42;g.camera.updateProjectionMatrix();g.camera.position.set(p.x+x,p.y+y,p.z+z);g.camera.lookAt(p.x,p.y+.1,p.z);};
        document.querySelectorAll('body *').forEach(e=>{if(!e.querySelector('canvas')&&e.tagName!=='CANVAS')e.style.visibility='hidden';});
        document.querySelectorAll('canvas').forEach(e=>{e.style.visibility='visible';});
      },[x,y,z]);
      await page.waitForTimeout(900);await shoot(`main-morning-${name}`);
    }
  }
  await settings('morning');
  await page.goto(`${base}sanchong/?course=big&qa`,{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.__SANCHONG__&&document.getElementById('loading').hidden);
  await page.evaluate(()=>{const t=window.__SANCHONG__;t.freeze();t.restart();for(let i=0;i<30;i++)t.render(1/60);});
  await shoot('district-chase');
  assert.deepEqual(errors,[]);
  console.log('Car look PASS · pictures in '+out);
}finally{await browser.close();}
