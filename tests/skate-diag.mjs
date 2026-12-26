import fs from 'node:fs';
let s=fs.readFileSync('tests/skate-edge.mjs','utf8');
s=s.slice(0,s.indexOf('const rand=random(12)')).replace("assert(q.y<1.1&&upY(car)>.9,","void(")+`
const list=layout.buildings.filter((b,i)=>i%130===0).map(solidFootprint);let shown=0;
for(const b of list){const s=Math.sin(b.yaw),c=Math.cos(b.yaw),far=b.d/2+4,p={x:b.x+s*far,z:b.z+c*far};if(walls.near(p.x,p.z,1).some(o=>inside(o,p,.9)))continue;let step=0,done=false;
  run(p,b.yaw,12,1,()=>({}),q=>{step++;if(!done&&inside(b,q,-.05)){done=true;if(shown++>3)return;const m=[...live].find(([w])=>Math.abs(w.x-b.x)<.01&&Math.abs(w.z-b.z)<.01),B=m?.[1],ax=env.physics.broadphase.axisList,v=x=>x&&[x.x,x.y,x.z].map(n=>+n.toFixed(2));
    console.log('DIAG',step,JSON.stringify({w:m?.[0],pos:v(B?.position),q:B&&[B.quaternion.y,B.quaternion.w],r:B?.boundingRadius,lo:v(B?.aabb.lowerBound),hi:v(B?.aabb.upperBound),need:B?.aabbNeedsUpdate,at:ax.indexOf(B),n:ax.length,world:B?.world===env.physics,inBodies:env.physics.bodies.indexOf(B),car:v(car.position),clo:v(car.chassisBody.aabb.lowerBound),chi:v(car.chassisBody.aabb.upperBound),cr:car.chassisBody.boundingRadius,cat:ax.indexOf(car.chassisBody),axis:env.physics.broadphase.axisIndex,nan:ax.filter(o=>!(o.aabb.lowerBound.x<=o.aabb.upperBound.x)).length,contacts:env.physics.contacts.map(k=>[k.bi.id,k.bj.id]).length,trig:B?.collisionResponse,sorted:ax.every((o,i)=>!i||ax[i-1].aabb.lowerBound.x<=o.aabb.lowerBound.x),before:ax.slice(Math.max(0,ax.indexOf(car.chassisBody)-3),ax.indexOf(car.chassisBody)+4).map(o=>[+(o.position.x-o.boundingRadius).toFixed(1),+o.aabb.lowerBound.x.toFixed(1)])}));}});
}
`;
fs.writeFileSync('tests/skate-diag-run.mjs',s);await import('./skate-diag-run.mjs');
