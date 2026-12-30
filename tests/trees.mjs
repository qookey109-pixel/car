// Trees: every kind stands on the ground, costs no more than the plain ones did, and the far
// picture of a tree stays inside the near one, so nothing pops when it is swapped.
import assert from 'node:assert/strict';
import {Buffer,SURF,frame} from '../src/sanchong/meshKit.js';
import {farTree,speciesAt,tree} from '../src/city/trees.js';

const count=b=>b.position.length/9,span=(b,i)=>{let lo=1e9,hi=-1e9;for(let k=i;k<b.position.length;k+=3){lo=Math.min(lo,b.position[k]);hi=Math.max(hi,b.position[k]);}return [lo,hi];};
const seen=new Set();
for(const school of [false,true])for(let i=0;i<400;i++){
  const p={x:i*37.3-6000,z:i*-21.7+900,yaw:0},kind=speciesAt(p.x,p.z,school);seen.add(kind);
  for(const lite of [false,true]){
    const near=new Buffer(),far=new Buffer();tree(near,frame(p),0,0,1,{lite,school});farTree(far,frame(p),1,{lite,school});
    assert(near.position.concat(near.normal,near.color,far.position).every(Number.isFinite),kind);
    assert(count(near)<=(lite?88:108)&&count(far)<=(lite?24:42),`${kind}: ${count(near)} near, ${count(far)} far`);
    const [lo,hi]=span(near,1),[flo,fhi]=span(far,1);assert(lo===0&&flo===0&&hi>5&&hi<10,`${kind} ${lo} to ${hi} m`);assert(fhi<=hi+.35,`${kind}: far ${fhi}, near ${hi}`);
    for(const a of [0,2]){const n=span(near,a),f=span(far,a);assert(f[0]>=n[0]-.35&&f[1]<=n[1]+.35,`${kind} is wider from afar`);}
    assert(near.color.some((v,k)=>k%4===3&&v===SURF.leaf));
  }
}
assert.deepEqual([...seen].sort(),['almond','banyan','camphor','palm','pine']);
const again=()=>{const b=new Buffer();tree(b,frame({x:12,z:-34,yaw:0}),0,0,1);return b.position.join();};assert.equal(again(),again());
console.log('trees ok');
