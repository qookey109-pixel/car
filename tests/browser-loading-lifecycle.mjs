import assert from 'node:assert/strict';
import {testBrowser} from './browser-engine.mjs';
const browser=await testBrowser.launch();
try{
  const page=await browser.newPage({viewport:{width:844,height:390}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:4173/');
  await page.waitForFunction(()=>window.__NEON_RACER__?.game);
  // Hold the real optional postprocessing completion, without replacing its resource load.
  await page.evaluate(()=>{
    const g=window.__NEON_RACER__.game,original=g._ensureRacePostFX.bind(g),start=g.start.bind(g);
    const gates=[],settled=[];
    g._ensureRacePostFX=()=>Promise.all([original(),new Promise(resolve=>gates.push(resolve))]);
    g.start=(...args)=>{const id=gates.length;return start(...args).finally(()=>settled.push(id))};
    window.__loadingTest={gates,settled};
  });
  const waitGate=n=>page.waitForFunction(n=>window.__loadingTest.gates.length===n,n);
  const release=n=>page.evaluate(n=>window.__loadingTest.gates[n](),n);
  const waitSettled=n=>page.waitForFunction(n=>window.__loadingTest.settled.includes(n),n);
  const state=()=>page.evaluate(()=>window.__NEON_RACER__.game.state);
  await page.locator('#startGame').click();await waitGate(1);
  assert.equal(await state(),'loading');
  await page.locator('#cancelLoading').click();assert.equal(await state(),'menu');
  await release(0);await waitSettled(0);
  assert.equal(await state(),'menu');assert.equal(await page.locator('#startGame').isVisible(),true);
  await page.locator('#startGame').click();await waitGate(2);
  await page.keyboard.press('Escape');assert.equal(await state(),'menu');
  await page.locator('#startBridge').click();await waitGate(3);
  await release(2);await waitSettled(2);assert.equal(await state(),'running');
  const snapshot=await page.evaluate(()=>({route:window.__NEON_RACER__.game.challenges.routeIndex,laps:window.__NEON_RACER__.game.bridgeLaps,startedAt:window.__NEON_RACER__.game.challenges.startedAt}));
  assert.equal(snapshot.route,3);assert.ok(snapshot.laps>=1);
  await release(1);await waitSettled(1);
  assert.deepEqual(await page.evaluate(()=>({route:window.__NEON_RACER__.game.challenges.routeIndex,laps:window.__NEON_RACER__.game.bridgeLaps,startedAt:window.__NEON_RACER__.game.challenges.startedAt})),snapshot);
  assert.equal(await state(),'running');
  await page.keyboard.down('KeyW');
  await page.waitForFunction(()=>window.__NEON_RACER__.game.vehicle.speedKmh>5);
  await page.keyboard.up('KeyW');
  assert.deepEqual(errors,[]);
  console.log('PASS loading cancel, Escape, reentry, stale completion, bridge selection and keyboard drive');
}finally{await browser.close()}
