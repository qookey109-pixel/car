import {testBrowser} from './browser-engine.mjs';
const base=process.env.BASE_URL||'http://127.0.0.1:4173/';
const browser=await testBrowser.launch({headless:true,args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
try{
  const run=async(corrupt)=>{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    if(corrupt)await page.route('**/models/vehicles/player_car.glb',route=>route.fulfill({status:200,contentType:'model/gltf-binary',body:'invalid glb'}));
    await page.goto(base,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>window.__NEON_RACER__?.snapshot?.().assets);
    const result=await page.evaluate(()=>{
      const g=window.__NEON_RACER__.game,a=g.assets;
      return {asset:a.snapshot(),physics:g.physics.bodies.length,wheels:g.vehicle.wheelInstances.length,visualChildren:g.vehicle.visualRoot.children.length,
        sourceAttached:a.state==='loaded'&&[...a.parts.values()].every(source=>g.vehicle.visualRoot.children.some(node=>node.geometry===source.geometry))};
    });
    if(corrupt?result.asset.state!=='fallback'||result.asset.appliedParts!==0:result.asset.state!=='loaded'||result.asset.appliedParts!==11||!result.sourceAttached)throw new Error('GLB contract failed: '+JSON.stringify(result));
    await page.click('#startGame');
    await page.waitForFunction(()=>window.__NEON_RACER__?.snapshot?.().state==='running');
    if(errors.length)throw new Error(errors.join('\n'));
    await page.close();return result;
  };
  const loaded=await run(false),fallback=await run(true);
  for(const key of ['physics','wheels','visualChildren'])if(loaded[key]!==fallback[key])throw new Error('GLB changed runtime structure: '+key);
  console.log('GLB asset PASS: 11 live body parts, corrupt-file fallback, unchanged physics/wheels/visual child count');
}finally{await browser.close()}
