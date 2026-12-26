import fs from 'node:fs';
let s=fs.readFileSync('tests/skate-edge.mjs','utf8');
s=s.slice(0,s.indexOf('const rand=random(12)')).replace("assert(q.y<1.1&&upY(car)>.9,","void(")+`
const mash=i=>({jump:i%53===4,flip:i%53===9,held:i%106<30,steer:Math.sin(i/40)*.3});
const list=layout.buildings.filter((b,i)=>i%130===0).map(solidFootprint);
for(const [name,ride,keys] of [['mash','skate',mash],['skate plain','skate',()=>({})],['skate steer','skate',i=>({steer:mash(i).steer})],['scooter steer','scooter',i=>({steer:mash(i).steer})]]){
  rides.use(ride);let bad=0,n=0;
  for(const b of list){const s=Math.sin(b.yaw),c=Math.cos(b.yaw),far=b.d/2+4,p={x:b.x+s*far,z:b.z+c*far};if(walls.near(p.x,p.z,1).some(o=>inside(o,p,.9)))continue;n++;let first=null,trace=[],step=0;
    run(p,b.yaw,12,2,keys,q=>{step++;const dx=q.x-b.x,dz=q.z-b.z,u=dx*c-dz*s,v=dx*s+dz*c-b.d/2;trace.push([step,+u.toFixed(2),+v.toFixed(2),+Math.hypot(car.velocity.x,car.velocity.z).toFixed(1),tricks.mode,+q.y.toFixed(2),+upY(car).toFixed(2),live.size]);if(first===null&&(inside(b,q,-.05)||q.y<.5||q.y>1.1))first=step;});
    if(first!==null){bad++;if(bad<3)console.log(name,JSON.stringify({w:b.w,d:b.d,first}),JSON.stringify(trace.slice(Math.max(0,first-14),first+2)),'in list',walls.near(b.x,b.z,1).some(o=>Math.abs(o.x-b.x)<.01&&Math.abs(o.z-b.z)<.01));}
  }
  console.log('DIAG',name,bad,'of',n);
}
`;
fs.writeFileSync('tests/skate-diag-run.mjs',s);await import('./skate-diag-run.mjs');
