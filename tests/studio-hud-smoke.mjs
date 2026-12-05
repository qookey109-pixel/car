import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {testBrowser} from './browser-engine.mjs';

const url=process.env.BASE_URL||'http://127.0.0.1:4173/';
const browser=await testBrowser.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
try{
  for(const [width,height] of [[667,375],[844,390]]){
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(url,{waitUntil:'networkidle'});
    await page.click('#startGame');
    await page.waitForFunction(()=>window.__NEON_RACER__?.snapshot().state==='running'
      && !document.body.classList.contains('award-route-active'));
    const layout=await page.evaluate(async()=>{
      const game=window.__NEON_RACER__.game;
      game.hud.toast('CHECKPOINT 3/4  +450');
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const q=s=>document.querySelector(s);
      const box=s=>q(s).getBoundingClientRect().toJSON();
      const css=s=>getComputedStyle(q(s));
      return {speed:box('.speed-panel'),num:box('#speed'),gear:box('#gear'),
        objective:box('.hud-top-left'),toast:box('#challengeToast'),compass:box('.objective-compass'),
        font:parseFloat(css('#speed').fontSize),numeric:css('#speed').fontVariantNumeric,
        speedBlur:css('.speed-panel').backdropFilter,toastBlur:css('#challengeToast').backdropFilter,
        toastVisible:q('#challengeToast').classList.contains('show')};
    });
    const overlap=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
    assert(layout.toastVisible);
    assert(!overlap(layout.toast,layout.compass),`checkpoint covers compass: ${JSON.stringify({toast:layout.toast,compass:layout.compass})}`);
    assert(!overlap(layout.toast,layout.objective),'checkpoint covers objective');
    assert(!overlap(layout.toast,layout.speed),'checkpoint covers speed');
    assert(!overlap(layout.objective,layout.speed),'objective covers speed');
    assert(layout.toast.bottom<height*.25,'checkpoint covers upper road view');
    assert(layout.speed.height<82,'speed card exceeds its compact height budget');
    assert(layout.gear.right<=layout.num.left&&layout.font>=34&&layout.numeric.includes('tabular-nums'));
    assert.equal(layout.speedBlur,'none');
    assert.equal(layout.toastBlur,'none');
    assert.deepEqual(errors,[]);
    mkdirSync('test-results/studio-hud',{recursive:true});
    await page.screenshot({path:`test-results/studio-hud/${width}x${height}.png`,animations:'disabled'});
    console.log(`Studio HUD PASS ${width}x${height} · speed card ${Math.round(layout.speed.height)}px · checkpoint y=${Math.round(layout.toast.top)}–${Math.round(layout.toast.bottom)}px`);
    await page.close();
  }
}finally{await browser.close()}
