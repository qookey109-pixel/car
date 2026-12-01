import {testBrowser as chromium} from './browser-engine.mjs';
import fs from 'node:fs';

const base=process.env.BASE_URL||'http://127.0.0.1:4173/';
fs.mkdirSync('test-results',{recursive:true});

const browser=await chromium.launch({
  headless:true,
  args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']
});

try{
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  await page.goto(base,{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.__NEON_RACER__?.snapshot?.().version==='0.9.2');
  await page.click('#startGame');
  await page.waitForFunction(()=>window.__NEON_RACER__.snapshot().state==='running');

  const result=await page.evaluate(()=>{
    const g=window.__NEON_RACER__.game,v=g.vehicle;
    g.state='paused';
    // Exercise the real multi-step loop; verify a single visual sync with
    // all fixed physics steps still executed.
    const originalUpdate=v.update,originalSync=v._syncVisuals;
    let fixedSteps=0,visualSyncs=0;
    v.update=function(...args){fixedSteps++;return originalUpdate.apply(this,args)};
    v._syncVisuals=function(...args){visualSyncs++;return originalSync.apply(this,args)};
    const oldAccumulator=g.accumulator;
    try{g.accumulator=0;g._update(1/60,g.fixedDt*4+1e-6)}finally{v.update=originalUpdate;v._syncVisuals=originalSync;g.accumulator=oldAccumulator}
    g.quality.apply({quality:'high',resolution:1,bloom:false,shadows:false});
    const full=g.city.streetDetailLOD.map(e=>({count:e.mesh.count,triangles:(e.mesh.geometry.index?.count??e.mesh.geometry.attributes.position.count)/3}));
    g.quality.apply({quality:'low',resolution:1,bloom:false,shadows:false});
    const low=g.city.streetDetailLOD.map(e=>({count:e.mesh.count,triangles:(e.mesh.geometry.index?.count??e.mesh.geometry.attributes.position.count)/3}));
    const lodSaved=full.reduce((sum,e,i)=>sum+(e.triangles-low[i].triangles)*e.count,0);
    const lodCountsPreserved=full.every((e,i)=>e.count===low[i].count);
    v.reset({x:0,y:1.2,z:150},0);
    const masks=g.city.staticBodies.map(b=>b.collisionFilterMask);
    g.city.staticBodies.forEach(b=>{b.collisionFilterMask=0});
    let peak=0;
    try{
      v.setInput({throttle:1,steer:0,handbrake:false,nitro:false});
      for(let i=0;i<480;i++){
        v.update(g.fixedDt);g.physics.step(g.fixedDt);peak=Math.max(peak,v.speedKmh);
      }
      v.setInput({throttle:0,steer:0,handbrake:false,nitro:false});
      v._syncVisuals();
      g._camera(1/60);g.effects.update(1/60,v,g.camera);
      g.renderer.info.reset();g._render();
      const r=g.renderer.info.render;
      const transmissionMaterials=[];
      v.visualRoot.traverse(o=>{
        const mats=Array.isArray(o.material)?o.material:[o.material];
        for(const m of mats)if(m&&Number(m.transmission)>0)transmissionMaterials.push({name:o.name||o.type,transmission:m.transmission});
      });
      return{
        rendererName:g.quality.rendererName,
        softwareRenderer:g.quality.softwareRenderer,
        quality:g.quality.effective,
        peakSpeedKmh:peak,
        speedKmh:v.speedKmh,
        calls:r.calls,
        triangles:r.triangles,
        bodyBatch:v.bodyBatch,
        cpuSync:{fixedSteps,visualSyncs},
        riverBatches:{banks:g.city.riverBanks?.count,rails:g.city.riverRails?.count,batches:g.city.stats.riverPairBatches},
        roadMarkBatch:g.cityAtmosphere.roadMarkBatch.snapshot(),
        signalBatch:{active:g.city.stats.activeSignalRenderGroups,count:g.cityAtmosphere.signalLensBatch.count,sourceHidden:!g.cityAtmosphere.redLights.visible&&!g.cityAtmosphere.greenLights.visible},
        streetLOD:{mode:g.city.stats.streetDetailLOD,lodSaved,lodCountsPreserved},
        flatSurfaceProfile:g.city.stats.flatSurfaceProfile,
        flatSurfaceInstances:g.city.stats.flatSurfaceInstances,
        geometryCount:g.renderer.info.memory.geometries,
        textureCount:g.renderer.info.memory.textures,
        speedLines:{type:g.effects.speedLines.type,isLineSegments:Boolean(g.effects.speedLines.isLineSegments),visible:g.effects.speedLines.visible},
        wheelBatches:v.wheelInstances?.map(m=>({type:m.type,count:m.count,name:m.name}))||[],
        transmissionMaterials
      };
    }finally{
      g.city.staticBodies.forEach((b,i)=>{b.collisionFilterMask=masks[i]});
    }
  });

  fs.writeFileSync('test-results/render-budget.json',JSON.stringify(result,null,2));
  if(result.peakSpeedKmh<=105)throw new Error(`High-speed render probe did not reach speed-line range: ${JSON.stringify(result)}`);
  if(!result.speedLines.isLineSegments)throw new Error(`Speed lines are not batched: ${JSON.stringify(result.speedLines)}`);
  if(result.wheelBatches.length!==3||result.wheelBatches.some(b=>b.count!==4))throw new Error(`Wheel visuals are not 3x4 instanced batches: ${JSON.stringify(result.wheelBatches)}`);
  if(result.transmissionMaterials.length)throw new Error(`Transmission prepass still active on car: ${JSON.stringify(result.transmissionMaterials)}`);
  if(result.cpuSync.fixedSteps!==4||result.cpuSync.visualSyncs!==1)throw new Error('Redundant vehicle visual sync: '+JSON.stringify(result.cpuSync));
  if(result.riverBatches.banks!==2||result.riverBatches.rails!==2||result.riverBatches.batches!==2)throw new Error('River batch structure changed: '+JSON.stringify(result.riverBatches));
  if(result.roadMarkBatch.sourceCount!==3||result.roadMarkBatch.activeBatches!==1||!result.roadMarkBatch.sourceHidden||result.roadMarkBatch.triangles<=0)throw new Error('Road mark batch contract failed: '+JSON.stringify(result.roadMarkBatch));
  if(result.signalBatch.active!==3||result.signalBatch.count!==100||!result.signalBatch.sourceHidden)throw new Error('Signal lens batch contract failed: '+JSON.stringify(result.signalBatch));
  if(result.bodyBatch?.savedDraws<7||result.bodyBatch?.profile!=='fixed-body-batch-v1')throw new Error('Fixed-body batch savings missing: '+JSON.stringify(result.bodyBatch));
  if(result.streetLOD.mode!=='low'||result.streetLOD.lodSaved<15000||!result.streetLOD.lodCountsPreserved)throw new Error('Street LOD savings missing: '+JSON.stringify(result.streetLOD));
  if(result.flatSurfaceProfile==='single-face-surfaces-v1'&&(!result.flatSurfaceInstances||result.flatSurfaceInstances<1000))throw new Error('Flat surface batch accounting missing');
  if(process.env.BROWSER!=='webkit'&&(result.calls>50||result.triangles>50000))throw new Error(`Software LOW render budget exceeded: ${JSON.stringify(result)}`);
  console.log(process.env.BROWSER==='webkit'?'WebKit structural acceptance only; numeric counters are not the Chromium LOW budget.':'Chromium numeric LOW budget:',`Render budget PASS · ${result.calls} calls · ${Math.round(result.triangles)} tris · peak ${result.peakSpeedKmh.toFixed(1)} km/h`);
}finally{
  await browser.close();
}
