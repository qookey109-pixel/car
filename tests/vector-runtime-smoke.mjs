import {testBrowser as chromium} from './browser-engine.mjs';
import assert from 'node:assert/strict';
const base=process.env.BASE_URL||'http://127.0.0.1:4173/';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'?tune=1',{waitUntil:'networkidle'});
 await page.click('#startGame');await page.waitForFunction(()=>window.__NEON_RACER__?.game?.state==='running');
 await page.keyboard.press('KeyT');await page.waitForFunction(()=>window.__NEON_RACER__.game.drivePanel);
 const results=await page.evaluate(async()=>{
  const g=window.__NEON_RACER__.game,v=g.vehicle;g.state='paused';
  const panel=g.drivePanel,slider=panel.querySelector('input[type=range]');
  slider.value='35';slider.dispatchEvent(new Event('input',{bubbles:true}));const adjusted=v.driveParams.acceleration;
  [...panel.querySelectorAll('button')].find(b=>b.textContent==='恢復預設').click();const restored=v.driveParams.acceleration;
  const step=()=>{v.setInput(g.input.sample());v.update(g.fixedDt,false);g.physics.step(g.fixedDt)};
  const ramp=key=>{v.reset();g.input.keys.clear();g.input.keys.add(key);const rising=[];for(let i=0;i<9;i++){step();rising.push(v._steerState)}g.input.keys.clear();const falling=[];for(let i=0;i<5;i++){step();falling.push(v._steerState)}return{rising,falling}};
  const left=ramp('KeyA'),right=ramp('KeyD');
  const skid=await v.ensureSkids();const wheels=Array.from({length:4},()=>({isInContact:true,raycastResult:{hasHit:true,hitNormalWorld:{y:1},hitPointWorld:{x:0,y:0,z:0}}}));
  for(let n=0;n<180;n++){for(let k=2;k<4;k++){wheels[k].raycastResult.hitPointWorld.x=k;wheels[k].raycastResult.hitPointWorld.z=n*.6}skid.sample(wheels,true)}
  const skidStats={count:skid.count,cursor:skid.cursor,draw:skid.mesh.geometry.drawRange.count};
  skid.clear();const cleared=skid.count===0&&!skid.mesh.visible;
  const records=JSON.stringify(g.records),storage=JSON.stringify(Object.entries(localStorage).sort());
  g._complete({routeName:g.challenges.routeName,routeIndex:g.challenges.routeIndex,score:99999,time:1,bestCombo:99,rank:'S'});
  const practice={recordsUnchanged:records===JSON.stringify(g.records),storageUnchanged:storage===JSON.stringify(Object.entries(localStorage).sort()),label:document.getElementById('finalRecord').textContent,hidden:panel.hidden};
  g.replayMomentum.render();practice.target=document.getElementById('replayTarget').textContent;
  return{adjusted,restored,tuning:g.tuningActive,left,right,skidStats,cleared,practice};
 });
 assert.equal(results.adjusted,35);assert.equal(results.restored,28);assert.equal(results.tuning,true);
 for(const [a,sign] of [[results.left,1],[results.right,-1]]){a.rising.forEach((v,i)=>assert.ok(Math.abs(v-sign*(i+1)/9)<1e-8));a.falling.forEach((v,i)=>assert.ok(Math.abs(v-sign*Math.max(0,1-(i+1)/4.8))<1e-8))}
 assert.equal(results.skidStats.count,300);assert.equal(results.skidStats.draw,1800);assert.equal(results.skidStats.cursor,58);assert.ok(results.cleared);
 assert.ok(results.practice.recordsUnchanged&&results.practice.storageUnchanged&&results.practice.hidden);assert.match(results.practice.label,/測試成績不列入紀錄/);assert.match(results.practice.target,/PRACTICE ONLY/);
 assert.deepEqual(errors,[]);console.log('Vector integration PASS: keyboard ramp/release, native tuning and 300-segment skid ring',JSON.stringify(results));
}finally{await browser.close()}
