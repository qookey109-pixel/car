import assert from 'node:assert/strict';
import fs from 'node:fs';
import {testBrowser} from './browser-engine.mjs';
const browser=await testBrowser.launch({headless:true,args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
try{
 const base=process.env.BASE_URL||'http://127.0.0.1:4173/';
 const page=await browser.newPage({viewport:{width:844,height:390}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);await page.waitForFunction(()=>window.__NEON_RACER__?.snapshot);
 assert.equal(await page.evaluate(()=>window.__NEON_RACER__.snapshot().performance.enabled),false);
 await page.close();
 const p=await browser.newPage({viewport:{width:844,height:390}});
 p.on('pageerror',e=>errors.push(e.message));
 const url=new URL(base);url.searchParams.set('perf','1');
 await p.goto(url.href);await p.waitForFunction(()=>window.__NEON_RACER__?.snapshot);
 await p.click('#startGame');
 await p.waitForFunction(()=>window.__NEON_RACER__.snapshot().state==='running');
 // Return the actual valid report in the polling callback: a slow/hidden frame may
 // legitimately reset the monitor between separate browser protocol calls.
 const handle=await p.waitForFunction(()=>{const report=window.__NEON_RACER__.snapshot().performance.report;return report?.sampleFrames>=2?report:false},null,{timeout:20000});
 const report=await handle.jsonValue();await handle.dispose();
 assert.ok(Number.isFinite(report.fps)&&report.fps>0&&report.p95FrameMs>0&&report.sampleFrames<=600);
 assert.ok(report.slowFramePercent>=0&&report.slowFramePercent<=100);
 assert.equal(await p.locator('[aria-label="本機效能監測"]').count(),1);
 fs.mkdirSync('test-results',{recursive:true});
 fs.writeFileSync('test-results/local-frame-monitor.json',JSON.stringify({scope:'CI software/browser environment; NOT real-device FPS certification',report},null,2));
 assert.deepEqual(errors,[]);
 console.log('Performance monitor PASS: opt-in only, bounded frame window, actual rAF timing report; no hardware FPS claim');
}finally{await browser.close()}
