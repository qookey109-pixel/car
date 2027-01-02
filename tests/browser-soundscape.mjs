// Run against the preview build. Sample the master before compression so an ungated
// layer is detectable even if the browser has no physical sound output.
import assert from 'node:assert/strict';
import {testBrowser} from './browser-engine.mjs';
const root=process.env.BASE_URL||'http://127.0.0.1:4173/';
const browser=await testBrowser.launch({headless:true,args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
try{
  const page=await browser.newPage({viewport:{width:480,height:270}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(root+'sanlu/?qa&quality=low&time=night&weather=豪雨&at=2000,750');
  const wait=fn=>page.waitForFunction(fn,null,{timeout:90000});
  await wait(()=>window.__CITY__&&document.querySelector('#loading').hidden);
  await page.mouse.click(240,135);
  await page.keyboard.press('KeyC');
  await wait(()=>__CITY__.audio.position==='cabin'&&__CITY__.audio.real?.roof&&__CITY__.audio.real.packs.town);
  await page.evaluate(()=>{
    const {audio:a,markets,place}=__CITY__,meter=a.ctx.createAnalyser();
    meter.fftSize=2048;a.master.connect(meter);
    window.level=()=>{
      const data=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(data);
      return Math.sqrt(data.reduce((n,v)=>n+v*v,0)/data.length);
    };
    const market=markets.stretches.find(s=>s.open==='night'&&s.stalls.length);
    if(!market)throw Error('No open stall at the night market');
    const stall=market.stalls[0];
    place({x:market.road.a.x+market.ux*stall.t,z:market.road.a.z+market.uz*stall.t},0);
  });
  await wait(()=>__CITY__.sounds.levels.crowd>0&&__CITY__.sounds.talk.every(v=>v.g.gain.value>.001)&&__CITY__.audio.real.roof.g.gain.value>.01&&level()>.0001);
  const playing=await page.evaluate(()=>level());
  await page.screenshot({path:'test-results/soundscape/'+(process.env.BROWSER||'chromium')+'.png',timeout:90000});
  await page.keyboard.press('KeyM');
  await wait(()=>__CITY__.audio.view==='map');
  await page.waitForTimeout(600);
  const map=await page.evaluate(()=>level());
  console.log({playing,map});assert(map<.00001,'rain or street sound leaked into the map');
  await page.keyboard.press('KeyM');
  await wait(()=>__CITY__.audio.view===null&&level()>.0001);
  await page.keyboard.press('KeyC');
  await wait(()=>__CITY__.audio.position==='chase'&&__CITY__.audio.real.roof.g.gain.value<.001);
  for(const id of ['moto','scooter','van','skate','car']){
    await page.evaluate(id=>__CITY__.choose(id),id);
    await page.waitForFunction(id=>__CITY__.audio.state.id===id&&(id==='skate'?!__CITY__.audio.real.loops:__CITY__.audio.real.id===id),id);
  }
  assert.deepEqual(errors,[]);console.log('Browser soundscape PASS');
}finally{await browser.close();}
