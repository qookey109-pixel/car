import fs from 'node:fs';
let s=fs.readFileSync('tests/skate-edge.mjs','utf8');
s=s.replace("let worst=0,","const T=[];let worst=0,").replace("let was='';","let was='';T.length=0;const start={p,yaw,speed};").replace("if(!onDeck(q)){","T.push([i,+q.x.toFixed(1),+q.z.toFixed(1),+q.y.toFixed(2),+Math.hypot(car.velocity.x,car.velocity.z).toFixed(1),tricks.mode]);if(!onDeck(q)){if(past(q)>=11){console.log('DIAG',JSON.stringify(start),JSON.stringify(T.slice(-70).filter((t,i)=>i%2)));}");
fs.writeFileSync('tests/skate-diag-run.mjs',s);await import('./skate-diag-run.mjs');
