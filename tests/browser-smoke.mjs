// The way in, on a desktop and a phone: the front page, the route picker, a race
// started from it, and the addresses of the removed pages.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {testBrowser} from './browser-engine.mjs';

const root=process.env.BASE_URL||'http://127.0.0.1:4173/',shots='test-results/home/';mkdirSync(shots,{recursive:true});
const browser=await testBrowser.launch({headless:true,args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
const fits=async(page,ids)=>{const {width,height}=page.viewportSize();for(const id of ids){const b=await page.locator(id).boundingBox();assert(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width+1&&b.y+b.height<=height+1,`${id} outside ${width}x${height} `+JSON.stringify(b));}};
// Pictures are for people to look at; software drawing can be too far behind to take one.
const shot=(page,name)=>page.screenshot({path:shots+name+'.png',timeout:60000}).catch(()=>console.log('no picture of '+name));
const loaded=page=>page.waitForFunction(()=>document.getElementById('loading')?.hidden,null,{timeout:90000});
try{
  for(const [name,options] of [['desktop',{viewport:{width:1000,height:620}}],['phone',{viewport:{width:844,height:390},isMobile:true,hasTouch:true}],['tall',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}]]){
    const context=await browser.newContext(options),page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
    await page.goto(root,{waitUntil:'networkidle'});
    // What an earlier player has saved is left as it is.
    await page.evaluate(()=>{localStorage.setItem('neon-racer-records','{"keep":1}');localStorage.setItem('sanlu-district-records-v1','{"big":61000,"lz-big":70000}');localStorage.setItem('neon-racer-settings','{"timeOfDay":"night","quality":"low","cityTime":"morning"}');});
    assert.equal(await page.locator('h1').textContent(),'三蘆標仔');assert.deepEqual(await page.locator('nav a').evaluateAll(a=>a.map(x=>x.getAttribute('href'))),['./sanlu/','./sanlu/?race']);
    await fits(page,['#boot','nav a:first-child','nav a:last-child']);await shot(page,name);
    if(name==='tall'){assert.deepEqual(errors,[]);await context.close();continue;}
    // 比賽: the list is up as soon as the city is there; one tap and the car is on the start line.
    await page.click('nav a:last-child');await loaded(page);assert(await page.locator('#raceView').isVisible());assert.equal(await page.locator('#raceList button').count(),10);
    await fits(page,['#raceView','#closeRaces','#raceList button:first-of-type']);await shot(page,name+'-races');
    await page.locator('#raceList button[data-route="real-lz-south"]').click();
    await page.waitForFunction(()=>document.body.dataset.view==='play'&&!document.getElementById('job').hidden,null,{timeout:60000});
    assert((await page.locator('#jobName').textContent()).includes('中正路大街圈'));
    await page.keyboard.down('KeyW');await page.waitForFunction(()=>Number(document.getElementById('speed').textContent)>20,null,{timeout:90000});await page.keyboard.up('KeyW');
    await shot(page,name+'-racing');
    // Changing your mind: closing the list goes on with the race, another route replaces it.
    await page.evaluate(()=>document.getElementById('openRaces').click());assert((await page.locator('#raceRide').textContent()).includes('現在這場會結束'));
    await page.locator('#closeRaces').click();await page.waitForFunction(()=>document.body.dataset.view==='play'&&!document.getElementById('job').hidden,null,{timeout:60000});
    if(name==='desktop'){
      await page.keyboard.press('KeyB');await page.locator('#raceList button[data-route="real-south"]').click();await page.waitForFunction(()=>document.getElementById('jobName').textContent.includes('南街廓大道')&&document.body.dataset.view==='play',null,{timeout:60000});
      await page.keyboard.press('Escape');await page.locator('#quit').click();await page.waitForFunction(()=>document.body.dataset.view==='play'&&document.getElementById('job').hidden,null,{timeout:60000});
      // Old addresses: a route that exists here starts, any other opens the list, free roaming just drives.
      for(const [old,want] of [['sanchong/?course=south','race'],['luzhou/','list'],['sanchong/?course=loop324','list'],['luzhou/?mode=free','drive']]){
        await page.goto(root+old,{timeout:60000});await page.waitForURL('**/sanlu/**');await loaded(page);
        if(want==='race')await page.waitForFunction(()=>document.getElementById('jobName').textContent.includes('南街廓大道'),null,{timeout:30000});
        else assert.equal(await page.locator('#raceView').isVisible(),want==='list',old);
      }
    }
    const kept=await page.evaluate(()=>[localStorage.getItem('neon-racer-records'),JSON.parse(localStorage.getItem('sanlu-district-records-v1')),JSON.parse(localStorage.getItem('neon-racer-settings'))]);
    assert.equal(kept[0],'{"keep":1}');assert.equal(kept[1].big,61000);assert.equal(kept[1]['lz-big'],70000);assert.equal(kept[2].timeOfDay,'night');
    assert.deepEqual(errors,[]);await context.close();
  }
  console.log('Front page and races PASS');
}finally{await browser.close();}
