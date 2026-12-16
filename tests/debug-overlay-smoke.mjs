import assert from 'node:assert/strict';
import {testBrowser} from './browser-engine.mjs';
const browser=await testBrowser.launch();
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const url=process.env.BASE_URL||'http://127.0.0.1:4173/';
 await page.goto(url);await page.waitForFunction(()=>window.__NEON_RACER__?.snapshot);
 assert.equal(await page.evaluate(()=>!!window.__NEON_RACER__.game.debug),false);
 await page.keyboard.press('F3');await page.waitForFunction(()=>window.__NEON_RACER__.game.debug?.textContent.includes('FPS'));
 await page.keyboard.press('F3');assert.equal(await page.evaluate(()=>window.__NEON_RACER__.game.debug.style.display),'none');
 await page.keyboard.press('F3');assert.equal(await page.evaluate(()=>window.__NEON_RACER__.game.debug.style.display),'block');
 await page.goto(new URL('?debug=1',url).href);await page.waitForFunction(()=>window.__NEON_RACER__?.game.debug?.textContent.includes('FPS'));
 assert.deepEqual(errors,[]);console.log('Debug overlay PASS: lazy F3, toggle, explicit debug startup');
}finally{await browser.close()}
