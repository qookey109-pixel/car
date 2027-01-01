// Horns and lamps in a real browser: every horn makes its own sound, the board shouts, each
// ride lights the road in its own way, and changing rides at night costs no new shader.
import assert from 'node:assert/strict';
import {testBrowser} from './browser-engine.mjs';
const root=process.env.BASE_URL||'http://127.0.0.1:4173/',browser=await testBrowser.launch({headless:true,args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
try{
  const page=await browser.newPage({viewport:{width:640,height:360}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(root+'sanlu/?qa',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__CITY__&&document.getElementById('loading')?.hidden,null,{timeout:90000});
  await page.mouse.click(320,180);
  const heard=await page.evaluate(async()=>{
    const t=__CITY__,out={};for(const id of ['car','moto','scooter','van']){
      const c=new OfflineAudioContext(1,44100*1.2,44100);t.horn.sound(c,c.destination,id,0);const d=(await c.startRendering()).getChannelData(0);let peak=0,cross=0,last=0,on=0,sum=0;
      for(let i=0;i<d.length;i++){peak=Math.max(peak,Math.abs(d[i]));if(Math.abs(d[i])>.01){on++;sum+=d[i]*d[i];}if(d[i]*last<0)cross++;if(d[i])last=d[i];}out[id]={peak,cross:cross/(on/44100),on:on/44100,power:Math.sqrt(sum/on)};
    }return out;
  });
  // Loud enough to turn heads, never the loudest thing by far, and all four about alike.
  for(const [id,h] of Object.entries(heard))assert(h.peak>.03&&h.peak<.2&&h.on>.1,id+' '+JSON.stringify(heard));{const p=Object.values(heard).map(h=>h.power);assert(Math.max(...p)/Math.min(...p)<1.6,'horns differ in loudness '+p);}
  const lit=await page.evaluate(()=>{
    const t=__CITY__,g=t.renderer.getContext(),out={};t.freeze();t.choice.time='night';t.chooseWeather('晴');t.setSky(true);const ids=['car','moto','scooter','van','skate'];
    for(const id of ids){t.choose(id);t.render(1/60);}t.life.restart({x:0,z:0},0);
    const programs=t.renderer.info.programs.length;
    for(const id of ids){
      t.choose(id);for(let i=0;i<6;i++)t.render(1/30);const w=g.drawingBufferWidth,h=g.drawingBufferHeight,px=new Uint8Array(w*h*4);t.renderer.render(t.scene,t.camera);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,px);
      let r=0,b=0,s=0;for(let i=0;i<px.length;i+=4){r+=px[i];b+=px[i+2];s+=px[i]+px[i+1]+px[i+2];}const tint=t.city.light.uniforms.uTint.value,old=tint.clone();tint.setRGB(0,0,0);t.beam.set(0);t.renderer.render(t.scene,t.camera);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,px);let r0=0,b0=0,s0=0;for(let i=0;i<px.length;i+=4){r0+=px[i];b0+=px[i+2];s0+=px[i]+px[i+1]+px[i+2];}t.beam.set(1);tint.copy(old);
      out[id]={light:(s-s0)/(w*h),warm:(r-r0)/Math.max(1,b-b0)};
    }
    return {out,more:t.renderer.info.programs.length-programs};
  });
  console.log(JSON.stringify({heard,lit}));
  for(const [id,o] of Object.entries(lit.out))assert(o.light>.5,id+' lights the road '+JSON.stringify(lit));
  assert(lit.out.moto.warm>lit.out.scooter.warm*1.2&&lit.out.van.warm>lit.out.car.warm*1.2,'colours '+JSON.stringify(lit));assert.equal(lit.more,0,'no new shader when changing');
  // On the board: the key shouts, twice in a row not the same.
  await page.evaluate(async()=>{const t=__CITY__;await t.audio.init();t.horn.warm();});await page.waitForTimeout(1200);
  const said=[];for(let i=0;i<12;i++){await page.keyboard.press('KeyH');await page.waitForTimeout(250);said.push(await page.evaluate(()=>__CITY__.horn.said));}
  assert(said.every(Boolean)&&said.every((s,i)=>!i||s!==said[i-1]),'shouts '+said);
  for(const name of ['fuck-1','fuck-2','fuck-3','fuck-4','watch-out','coming'])assert(said.includes(name),'missing decoded warning '+name);
  assert.deepEqual(errors,[]);console.log('Browser signature PASS',said.join(' '));
}finally{await browser.close();}
