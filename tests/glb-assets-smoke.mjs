import {testBrowser} from './browser-engine.mjs';
const base=process.env.BASE_URL||'http://127.0.0.1:4173/';
const browser=await testBrowser.launch({headless:true,args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
try{
  const run=async(mode)=>{
    const corrupt=mode==='corrupt';
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[],requests=[];
    page.on('request',r=>requests.push(r.url()));
    page.on('pageerror',e=>errors.push(e.message));
    if(corrupt)await page.route('**/models/vehicles/player_car.glb',route=>route.fulfill({status:200,contentType:'model/gltf-binary',body:'invalid glb'}));
    const url=new URL(base);if(mode!=='default')url.searchParams.set('assets','glb');
    await page.goto(url.href,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>window.__NEON_RACER__?.snapshot?.().assets);
    const result=await page.evaluate(async()=>{
      const g=window.__NEON_RACER__.game,a=g.assets;await g.vehicle.ready;
      return {asset:window.__NEON_RACER__.snapshot().assets,physics:g.physics.bodies.length,wheels:g.vehicle.wheelInstances.length,visualChildren:g.vehicle.visualRoot.children.length,bodyBatch:g.vehicle.bodyBatch.savedDraws,
        sourceAttached:a?.state==='loaded'&&[...a.parts.values()].every(source=>g.vehicle.visualRoot.children.some(node=>node.geometry===source.geometry))};
    });
    if(mode==='default'){
      if(result.asset.state!=='procedural'||requests.some(url=>/player_car\.glb|AssetManager-/.test(url)))throw new Error('Default path downloaded optional GLB: '+JSON.stringify(requests));
    }else if(corrupt?result.asset.state!=='fallback'||result.asset.appliedParts!==0:result.asset.state!=='loaded'||result.asset.appliedParts!==17||!result.sourceAttached)throw new Error('GLB contract failed: '+JSON.stringify(result));
    await page.click('#startGame');
    await page.waitForFunction(()=>window.__NEON_RACER__?.snapshot?.().state==='running');
    if(errors.length)throw new Error(errors.join('\n'));
    await page.close();return result;
  };
  const ordinary=await run('default'),loaded=await run('glb'),fallback=await run('corrupt');
  for(const key of ['physics','wheels','visualChildren','bodyBatch'])if(loaded[key]!==fallback[key]||ordinary[key]!==loaded[key])throw new Error('GLB changed runtime structure: '+key);
  console.log('GLB asset PASS: no optional download on default path, 17 live parts on opt-in, corrupt-file fallback, unchanged physics/wheels/visual child count');
}finally{await browser.close()}
