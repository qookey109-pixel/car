// Rounder versions of things modelled with few triangles: edges that are meant to be soft get
// shared normals, and curved patches (PN triangles, Vlachos et al. 2001) in place of flat ones, so
// outlines round off as well. Sharp edges stay straight and sharp, and flat faces stay as they are.
import * as THREE from 'three';

// body: {position, color, normal?, size: numbers a corner of each}; returns the same with more triangles.
export function round({position:P,normal:N,extra=[]},{crease=.72,cut=2,keep=false}={}){
  const n=P.length/9,face=new Float32Array(n*3),area=new Float32Array(n),near=new Map(),key=i=>Math.round(P[i*3]*2000)+','+Math.round(P[i*3+1]*2000)+','+Math.round(P[i*3+2]*2000),keys=[];
  for(let t=0;t<n;t++){
    const o=t*9,ux=P[o+3]-P[o],uy=P[o+4]-P[o+1],uz=P[o+5]-P[o+2],vx=P[o+6]-P[o],vy=P[o+7]-P[o+1],vz=P[o+8]-P[o+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.hypot(x,y,z)||1;
    face.set([x/l,y/l,z/l],t*3);area[t]=l;for(let k=0;k<3;k++){const q=keys[t*3+k]=key(t*3+k);if(!near.has(q))near.set(q,[]);near.get(q).push(t*3+k);}
  }
  const M=new Float32Array(n*9);
  if(keep){for(let i=0;i<n*3;i++){const l=Math.hypot(N[i*3],N[i*3+1],N[i*3+2])||1;for(let k=0;k<3;k++)M[i*3+k]=N[i*3+k]/l;}}
  else for(let i=0;i<n*3;i++){
    const t=i/3|0,a=t*3;let x=0,y=0,z=0;for(const j of near.get(keys[i])){const b=(j/3|0)*3;if(face[a]*face[b]+face[a+1]*face[b+1]+face[a+2]*face[b+2]>crease){const w=area[b/3];x+=face[b]*w;y+=face[b+1]*w;z+=face[b+2]*w;}}
    const l=Math.hypot(x,y,z)||1;M.set([x/l,y/l,z/l],i*3);
  }
  // An edge is soft when the triangle on its other side has the same normals at both ends.
  const same=(i,j)=>Math.abs(M[i*3]-M[j*3])+Math.abs(M[i*3+1]-M[j*3+1])+Math.abs(M[i*3+2]-M[j*3+2])<.02;
  const soft=(i,j)=>{for(const p of near.get(keys[i]))if((p/3|0)!==(i/3|0)&&same(i,p))for(let k=0;k<3;k++){const q=(p/3|0)*3+k;if(q!==p&&keys[q]===keys[j]&&same(j,q))return true;}return false;};
  const out={position:[],normal:[],extra:extra.map(()=>[])},v=(A,i)=>[A[i*3],A[i*3+1],A[i*3+2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const put=(p,m,e,w)=>{const l=Math.hypot(...m)||1;out.position.push(...p);out.normal.push(m[0]/l,m[1]/l,m[2]/l);extra.forEach(({array,size,whole},x)=>{for(let k=0;k<size;k++){const c=array[e*size+k]*w[0]+array[(e+1)*size+k]*w[1]+array[(e+2)*size+k]*w[2];out.extra[x].push(whole?Math.round(c):c);}});};
  for(let t=0;t<n;t++){
    const i=t*3,p=[0,1,2].map(k=>v(P,i+k)),m=[0,1,2].map(k=>v(M,i+k)),f=v(face,t),bent=m.some(q=>dot(q,f)<.9995);
    if(!bent||cut<2||area[t]<2e-4){for(let k=0;k<3;k++)put(p[k],m[k],i,[k===0?1:0,k===1?1:0,k===2?1:0]);continue;}
    // Two control points on each edge, pulled onto the plane of their nearer corner.
    const edge=(a,b)=>{const q=p[a].map((c,k)=>(2*c+p[b][k])/3);if(!soft(i+Math.min(a,b),i+Math.max(a,b)))return q;const w=dot(p[b].map((c,k)=>c-p[a][k]),m[a])/3;return q.map((c,k)=>c-w*m[a][k]);};
    const E={};for(const [a,b] of [[0,1],[1,0],[1,2],[2,1],[2,0],[0,2]])E[a+''+b]=edge(a,b);const mid=[0,1,2].map(k=>{const e=Object.values(E).reduce((s,q)=>s+q[k],0)/6,c=(p[0][k]+p[1][k]+p[2][k])/3;return e+(e-c)/2;});
    const at=(u,w)=>{const s=1-u-w,a=s,b=u,c=w;return [0,1,2].map(k=>p[0][k]*a*a*a+p[1][k]*b*b*b+p[2][k]*c*c*c+3*(E['01'][k]*a*a*b+E['10'][k]*a*b*b+E['12'][k]*b*b*c+E['21'][k]*b*c*c+E['20'][k]*c*c*a+E['02'][k]*c*a*a)+6*mid[k]*a*b*c);};
    const corner=(u,w)=>{const s=1-u-w;put(at(u,w),[0,1,2].map(k=>m[0][k]*s+m[1][k]*u+m[2][k]*w),i,[s,u,w]);};
    for(let a=0;a<cut;a++)for(let b=0;b<cut-a;b++){const u=a/cut,w=b/cut,d=1/cut;corner(u,w);corner(u+d,w);corner(u,w+d);if(a+b<cut-1){corner(u+d,w);corner(u+d,w+d);corner(u,w+d);}}
  }
  return out;
}
// The same for a three.js geometry with position, normal and colour.
export function roundGeometry(g,options){
  const s=g.index?g.toNonIndexed():g,c=s.attributes.color,r=round({position:s.attributes.position.array,normal:s.attributes.normal?.array,extra:c?[{array:c.array,size:c.itemSize}]:[]},options),out=new THREE.BufferGeometry();
  out.setAttribute('position',new THREE.Float32BufferAttribute(r.position,3));out.setAttribute('normal',new THREE.Float32BufferAttribute(r.normal,3));if(c)out.setAttribute('color',new THREE.BufferAttribute(new c.array.constructor(r.extra[0]),c.itemSize,c.normalized));out.computeBoundingSphere();return out;
}
// Swaps the shapes of the player's rides and the traffic for finer ones and back.
export function refine({car,rides,agents}){
  let now=0;const kept=new Map();
  const swap=(mesh,options)=>{
    if(!mesh.geometry?.attributes.position||mesh.geometry.attributes.position.count<12)return;
    const had=kept.get(mesh)??{plain:mesh.geometry};kept.set(mesh,had);mesh.geometry=now?had[now]??=roundGeometry(had.plain,options[now]):had.plain;
  };
  const coupe=()=>{for(const m of car.visualRoot.children)if(m.isMesh&&!m.material.transparent&&m.material.vertexColors)swap(m,{1:{crease:.8,cut:1},2:{crease:.8,cut:2}});for(const m of car.wheelInstances)swap(m,{1:{crease:.8,cut:1},2:{crease:.8,cut:2}});};
  return {use(shape){now=shape;coupe();agents.shape?.(shape,round);}};
}
