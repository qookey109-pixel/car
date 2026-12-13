// Optional, local-only compatibility check for the archived city. Never emits a release bundle.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname,resolve,sep} from 'node:path';
import {verifyCity} from './sanlu-archive-integrity.mjs';
import {testBrowser} from './browser-engine.mjs';

const source=process.argv[2];
assert.ok(source,'Pass the unpacked car/ directory with its original garage and sanlu/ files');
const root=resolve(source);
const inventory=verifyCity(resolve(root,'sanlu'));
console.log('Verified archived street files',inventory);
const asset='/car/sanlu/assets/index-BHF3d6SG.js';
const pin='eceedf35b3c54544f00e5775525cd19c64b9db64bcc44db57e1f1d76f6735784';
const original=readFileSync(root+asset.slice(4),'utf8');
assert.equal(createHash('sha256').update(original).digest('hex'),pin,'Unrecognized city asset');
const queue=readFileSync(new URL('../src/sanlu/TileQueue.js',import.meta.url));
const css=readFileSync(new URL('../src/sanlu/return.css',import.meta.url),'utf8');
const index=readFileSync(root+'/sanlu/index.html','utf8');
assert.equal(createHash('sha256').update(index).digest('hex'),'0648562bab325cc45712a4a143e9fbea8d4077125dd704fa3fff35a0e784386f');
const cityPage=index.replace('</style>',css+'</style>');
const begin=original.indexOf('function pc({owners:');
const end=original.indexOf('const Ge=document.querySelector',begin);
assert.ok(begin>0 && end>begin);
const replacement="import {bindStreetQueues as ownTiles} from '/queue.js';const pc=ownTiles(window);";
// Only adapt the two loader signatures in the pinned, in-memory test response.
let moduleText=original.slice(0,begin)+replacement+original.slice(end);
for(const [before,after] of [
  ['async function b(F){const k=F!==','async function b(F,signal){const k=F!=='],
  ['fetch(new URL(k?F+".gz":F,y))','fetch(new URL(k?F+".gz":F,y),{signal})'],
  ['load:k=>b(k+".json")','load:(k,signal)=>b(k+".json",signal)'],
  ['async load(k){const Y=await fetch(new URL((m?', 'async load(k,signal){const Y=await fetch(new URL((m?'],
  ['+k+".json",location.href));if(!Y.ok)', '+k+".json",location.href),{signal});if(!Y.ok)']
]) {
  assert.equal(moduleText.split(before).length,2,'Unexpected loader signature: '+before);
  moduleText=moduleText.replace(before,after);
}
const out='test-results/sanlu-'+(process.env.BROWSER==='webkit'?'webkit':'chromium');
mkdirSync(out,{recursive:true});
const report={pin, inventory, queueSHA256:createHash('sha256').update(queue).digest('hex'), cases:[]};
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
const tile='/car/sanlu/building-tiles/0_-1.json.gz';
let active;
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const run=active;
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self' blob: data:; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline'");
  try {
    assert.equal(req.method,'GET');
    assert.ok(path.startsWith('/car/') || path==='/queue.js');
    const file=resolve(root,path.slice(5)+(path.endsWith('/')?'index.html':''));
    assert.ok(file.startsWith(root+sep));
    const body=path==='/car/sanlu/'?cityPage:path===asset?moduleText:path==='/queue.js'?queue:readFileSync(file);
    if(path===tile) {
      run.requests++;
      if(run.requests===1) {
        run.held();
        await run.release;
        run.log.oldReply={afterEntry:run.entered,closed:res.destroyed};
      } else if(run.same && run.requests===2) {
        res.writeHead(503).end('controlled building failure');
        return;
      }
    }
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'}).end(body);
  } catch { res.writeHead(404).end(); }
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
let browser;
try {
  browser=await testBrowser.launch({executablePath:process.env.QA_CHROMIUM || undefined,args:['--enable-unsafe-swiftshader']});
  report.browser=browser.version();
  for(const same of [false,true]) {
    const zone=same?'batch-sanchong':'batch-luzhou';
    const log={zone,errors:[],responses:[],external:[]};
    report.cases.push(log);
    const held=Promise.withResolvers(), release=Promise.withResolvers();
    active={same,log,requests:0,held:held.resolve,release:release.promise,entered:false};
    const page=await browser.newPage({viewport:{width:1024,height:680}});
    const departures=[];
    page.on('pageerror',e=>log.errors.push(e.message));
    page.on('console',msg=>{if(msg.text()==='late-building-start')departures.push(msg.text())});
    page.on('request',req=>{if(/^https?:/.test(req.url())&&!req.url().startsWith(base+'/'))log.external.push(new URL(req.url()).origin)});
    page.on('response',res=>{if(res.url()===base+tile)log.responses.push(res.status())});
    await page.addInitScript(()=>{
      if (!location.pathname.startsWith('/car/sanlu/')) return;
      let leaving=false;
      addEventListener('click',e=>{if(e.target.closest?.('#legacy-return'))leaving=true},true);
      const fetchOriginal=window.fetch;
      window.fetch=function(...args) {
        if(leaving && String(args[0]).includes('/building-tiles/'))console.log('late-building-start');
        return fetchOriginal.apply(this,args);
      };
    });
    try {
      await page.goto(base+'/car/');
      await page.locator('#sanlu-mode').click();
      let timer;
      try { await Promise.race([held.promise,new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(new Error('first building was never requested')),30000);
      })]); } finally { clearTimeout(timer); }
      const back=page.locator('#legacy-return');
      log.returnBox=await back.boundingBox();
      assert.ok(log.returnBox?.width>=44 && log.returnBox.height>=44);
      await back.click();
      await page.waitForURL(base+'/car/');
      assert.equal(log.oldReply,undefined);
      await page.locator(same?'#sanlu-mode':'#sanlu-luzhou').click();
      await page.waitForURL(url=>url.searchParams.get('scene')===zone);
      active.entered=true;
      release.resolve();
      await page.waitForFunction(()=>window.qaTrace?.length>3 && +document.querySelector('#status').dataset.buildingTiles>0);
      if (same) {
        await page.waitForFunction(()=>document.querySelector('#status').dataset.buildingState==='部分未載入');
        log.observedPartial=true;
        await page.waitForFunction(()=>document.querySelector('#status').dataset.buildingState!=='部分未載入');
        assert.deepEqual(log.responses.slice(0,2),[503,200]);
      }
      log.start=await page.evaluate(()=>qaTrace.at(-1).slice(0,3));
      await page.keyboard.down('ArrowUp');
      try {
        await page.waitForFunction(([x,y])=>Math.hypot(qaTrace.at(-1)[0]-x,qaTrace.at(-1)[1]-y)>3,log.start);
      } finally { await page.keyboard.up('ArrowUp'); }
      log.end=await page.evaluate(()=>qaTrace.at(-1).slice(0,3));
      log.meters=Math.hypot(log.end[0]-log.start[0],log.end[1]-log.start[1]);
      log.heading=await page.locator('h1').innerText();
      log.dataset=await page.locator('#status').evaluate(el=>({...el.dataset}));
      assert.equal(new URL(page.url()).searchParams.get('scene'),zone);
      assert.equal(log.heading.includes('蘆洲'),!same);
      assert.ok(+log.dataset.buildingTiles>0 && log.meters>3);
      assert.notEqual(log.end[2],'off');
      assert.equal(log.oldReply.afterEntry,true);
      log.lateStarts=departures.length;
      assert.equal(log.lateStarts,0);
      assert.deepEqual(log.errors,[]);
      assert.deepEqual(log.external,[]);
      await page.screenshot({path:out+'/'+zone+'.png'});
      console.log('PASS',zone,log.meters,log.dataset.buildingTiles,log.responses);
    } finally { release.resolve(); await page.close(); }
  }
} finally {
  writeFileSync(out+'/receipt.json',JSON.stringify(report,null,2));
  if(browser)await browser.close();
  server.closeAllConnections();
  server.close();
}
