import {chromium,webkit} from '@playwright/test';
// As a visitor: no test address, the key on a computer, the button on a phone, remembered after a reload.
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox']});
for(const phone of [false,true]){
  const c=await b.newContext(phone?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}:{viewport:{width:1000,height:600}}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  const ready=()=>p.waitForFunction(()=>document.getElementById('loading')?.hidden,null,{timeout:120000}),view=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('neon-racer-settings')||'{}').cityView),label=()=>p.locator('#seat').innerText();
  await p.goto(process.env.BASE_URL+'sanlu/',{waitUntil:'commit'});await ready();const out={phone,before:await label()};
  const got=p.waitForResponse(r=>/cockpit-.*\.js/.test(r.url()),{timeout:60000});if(phone)await p.tap('#seat');else await p.keyboard.press('KeyC');out.file=(await got).status();await p.waitForTimeout(4000);out.inside=await view();out.label=await label();
  await p.reload({waitUntil:'commit',timeout:90000});await ready();await p.waitForTimeout(3000);out.kept=await view()+' '+await label();
  if(phone)await p.tap('#seat');else await p.keyboard.press('KeyC');await p.waitForTimeout(1500);out.after=await view();console.log('STATE visitor',JSON.stringify({...out,errors}));await c.close();
}
await b.close();
