import assert from 'node:assert/strict';
import fs from 'node:fs';
import {testBrowser as engine} from './browser-engine.mjs';
import {sampleVerificationPath} from '../src/sanlu/RoadCourse.js';
const browser=await engine.launch();
try{
  const page=await browser.newPage({viewport:{width:1120,height:700}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4174/sanlu-lab/?qa=1');
  await page.waitForFunction(()=>window.__SANLU_LAB__?.car);
  const clock=()=>page.evaluate(()=>({mode:window.__SANLU_LAB__.timeOfDay,sky:window.__SANLU_LAB__.skyColor,bodies:window.__SANLU_LAB__.physics.bodies.length}));
  const initial=await clock();assert.equal(initial.mode,'morning');
  for(const [mode,sky] of [['evening',0xe6b397],['night',0x06111e],['morning',0xc5e1f4]]){
    await page.selectOption('#timeOfDaySelect',mode);
    assert.deepEqual(await clock(),{mode,sky,bodies:initial.bodies});
  }
  await page.selectOption('#timeOfDaySelect','night');
  await page.reload();await page.waitForFunction(()=>window.__SANLU_LAB__?.car);
  assert.equal((await clock()).mode,'night');
  await page.selectOption('#timeOfDaySelect','morning');
  if(process.env.EXPECT_ALEPH==='1'){
    const imported=await page.evaluate(()=>window.__SANLU_LAB__.visual);
    assert.ok(imported.count>0,'actual imported building layer must be mounted');
    console.log('OSM visual layer '+JSON.stringify(imported));
  }
  const before=await page.evaluate(()=>{const p=window.__SANLU_LAB__.car.position;return {x:p.x,z:p.z};});
  await page.keyboard.down('KeyW');
  await page.waitForFunction(a=>{const p=window.__SANLU_LAB__.car.position;return Math.hypot(p.x-a.x,p.z-a.z)>1.8;},before,{timeout:15000});
  await page.keyboard.up('KeyW');
  await page.locator('#reset').click();
  const course=await page.evaluate(()=>{const {points,segments,bounds,totalMeters}=window.__SANLU_LAB__.course;return {points,segments,bounds,totalMeters};});
  const path=sampleVerificationPath(course);
  const receipt=await page.evaluate(path=>{
    const lab=window.__SANLU_LAB__;lab.freeze();lab.reset();
    const v=lab.car,dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    let idx=0,tick=0,minClearance=Infinity,grounded=0,maxJump=0,last={x:v.position.x,z:v.position.z},maxY=0;
    const observations=[];
    for(;tick<60*180&&!lab.result.finished&&!lab.result.invalid;tick++){
      const p=v.position,q=v.quaternion;
      let best=dist(p,path[idx]),chosen=idx;
      for(let j=idx+1;j<Math.min(idx+30,path.length);j++){const d=dist(p,path[j]);if(d<best){best=d;chosen=j;}}
      idx=chosen;
      const t=path[Math.min(path.length-1,idx+8)],heading=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y));
      const desired=Math.atan2(p.x-t.x,p.z-t.z),delta=Math.atan2(Math.sin(desired-heading),Math.cos(desired-heading));
      const speed=Math.hypot(v.velocity.x,v.velocity.z),target=Math.abs(delta)>.3?4.6:6;
      lab.step({throttle:clamp((target-speed)*.5,0,.55),steer:clamp(delta*2.5,-1,1),brakeOnly:speed>target+.35,handbrake:false,nitro:false});
      grounded+=Number(v.vehicle.wheelInfos.filter(w=>w.isInContact).length>=2);
      maxJump=Math.max(maxJump,dist(last,v.position));last={x:v.position.x,z:v.position.z};
      minClearance=Math.min(minClearance,lab.course.clearance(v.position));maxY=Math.max(maxY,v.position.y);
      if(tick%300===0)observations.push({tick,idx,x:p.x,z:p.z,delta,speed,next:lab.result.next});
    }
    lab.render();
    return {...lab.result,tick,idx,minClearance,grounded,maxJump,maxY,observations};
  },path);
  receipt.errors=errors;
  fs.mkdirSync('test-results/sanlu-road',{recursive:true});
  fs.writeFileSync('test-results/sanlu-road/receipt.json',JSON.stringify(receipt,null,2));
  await page.screenshot({path:'test-results/sanlu-road/finish.png'});
  console.log(JSON.stringify(receipt));
  assert.equal(receipt.complete,true);assert.equal(receipt.offroad,0);assert.ok(receipt.grounded/receipt.tick>.97);assert.ok(receipt.maxJump<.5);assert.ok(receipt.maxY<1.5);assert.deepEqual(errors,[]);
  assert.equal(await page.locator('#status').textContent(),'環線完成');
}finally{await browser.close();}
