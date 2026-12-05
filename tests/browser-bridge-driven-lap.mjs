import assert from "node:assert/strict";
import fs from 'node:fs';
import {testBrowser as chromium} from './browser-engine.mjs';
const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:1120,height:700}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:4173/');
  await page.locator('#startBridge').click();
  await page.waitForFunction(()=>window.__NEON_RACER__?.game.state==='running');
  const receipt=await page.evaluate(()=>{
    const {game:g}=window.__NEON_RACER__,c=g.challenges;
    const pts=[[0,24],...c.current.points,[0,0],[0,-10]];
    const path=[pts[0]];
    const interp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    const line=(a,b)=>{for(let i=1,n=Math.max(1,Math.ceil(dist(a,b)/.45));i<=n;i++)path.push(interp(a,b,i/n));};
    for(let i=1;i<pts.length-1;i++){
      const [a,b,d]=pts.slice(i-1,i+2),r=6;
      const h=interp(b,a,r/dist(b,a)),j=interp(b,d,r/dist(b,d));
      line(path.at(-1),h);
      for(let k=1;k<=24;k++){const t=k/24;path.push(interp(interp(h,b,t),interp(b,j,t),t));}
    }
    line(path.at(-1),pts.at(-1));
    let idx=0, gate=-1, tick=0, wraps=0,last=null;const gates=[],debug=[];
    const org=performance.now;const start=org.call(performance);
    const old={start:c.startedAt,challenge:c.challengeStartedAt};
    c.startedAt=start;c.challengeStartedAt=start;
    Object.defineProperty(performance,'now',{configurable:true,value:()=>start+tick*1000/60});
    const v=g.vehicle;
    try {
      for(;tick<200*60&&g.state==='running';tick++){
        const p=[v.position.x,v.position.z], q=v.quaternion;
        let best=dist(path[idx],p), chosen=idx;
        for(let j=idx+1;j<Math.min(idx+35,path.length);j++){const d=dist(path[j],p);if(d<best){chosen=j;best=d;}}
        idx=chosen;
        const target=path[Math.min(path.length-1,idx+10)];
        const heading=Math.atan2(-2*(q.x*q.z+q.w*q.y),-(1-2*(q.x*q.x+q.y*q.y)));
        const desired=Math.atan2(target[0]-p[0],target[1]-p[1]);
        const delta=Math.atan2(Math.sin(desired-heading),Math.cos(desired-heading));
        const speed=v.speedKmh;
        const desiredSpeed=Math.abs(delta)>.3?20:best>3?22:31;
        const go=speed<desiredSpeed+4;
        const braking=speed>desiredSpeed+2;
        if(tick%3===0){
          const keys={KeyW:go||braking,KeyS:braking,KeyA:delta>.04,KeyD:delta<-.04};
          for(const [code,down] of Object.entries(keys))if(g.input.keys.has(code)!==down)window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}));
        }
        g._update(1/60,1/60);
        if(last && dist(last,p)>17)wraps++;
        last=p;
        if(gate!==c.sprintIndex){gate=c.sprintIndex;gates.push({gate,t:tick/60,p});}
        if(tick%600===0)debug.push({t:tick/60,p,idx,gate,heading,delta,speed});
      }
      return {state:g.state,lap:c.completedLaps,t:tick/60,lapTimes:c.lapTimes,gates,wraps,debug};
    }finally{
      delete performance.now;
      if(g.state==='running'){c.startedAt=old.start;c.challengeStartedAt=old.challenge;}
      g.input.clear();
    }
  });
  receipt.errors=errors;
  receipt.pb=await page.evaluate(()=>JSON.parse(localStorage.getItem("neon-racer-bridge-laps-v1")));
  receipt.resultsVisible=await page.locator("#finalLaps").isVisible();
  fs.mkdirSync('artifacts/bridge',{recursive:true});
  fs.mkdirSync('artifacts/bridge',{recursive:true});
  fs.writeFileSync('artifacts/bridge/driven-lap-receipt.json',JSON.stringify(receipt,null,2));
  console.log(JSON.stringify(receipt));
  assert.equal(receipt.state,"complete"); assert.equal(receipt.lap,1); assert.equal(receipt.wraps,0); assert.deepEqual(receipt.gates.map(v=>v.gate),[...Array.from({length:14},(_,i)=>i),0]); assert.deepEqual(receipt.errors,[]); assert.equal(receipt.pb["1"].runs,1); assert.equal(receipt.resultsVisible,true);
} finally { await browser.close(); }
