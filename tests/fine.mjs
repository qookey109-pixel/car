// The modelled people (src/street/fineLook.js, public/people): every kind can be dressed from the
// kit, close to everybody else's measures, within what a phone may draw, and nobody misses a face.
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {dressFine,readKit} from '../src/street/fineLook.js';
import {KINDS,makeCast} from '../src/street/cast.js';

const dir=new URL('../public/people/',import.meta.url),raw=gunzipSync(readFileSync(new URL('mid.bin',dir))),kit=readKit(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)),cast=makeCast({});
const bytes=['mid.bin','mid-c.webp','mid-n.webp'].reduce((n,f)=>n+statSync(new URL(f,dir)).size,0);assert(bytes<=1750000,`the kit is ${bytes} bytes`);
const styles=new Set(),faces=new Set(),colours=new Set();let most=0,people=0,sum=0;
for(const kind of Object.keys(KINDS))for(let k=0;k<6;k++){
  const w=cast.make(1000+k*37+people,kind);if(k===4)w.wears={...w.wears,gear:[...w.wears.gear,...(w.nimble?[]:[['hurt',3,1]])]};if(k===5)w.wears={...w.wears,gear:[...w.wears.gear,...(w.nimble?[]:[['patch',3]])]};
  const d=dressFine(kit,w.wears,{seed:w.tall*1e7,kid:w.nimble,tall:w.tall}),n=d.position.length/3,t=d.index.length/3;people++;sum+=t;most=Math.max(most,t);styles.add(d.style);faces.add(d.face);colours.add(w.wears.hairHex);
  assert(t>3000&&t<13500,`${kind}: ${t} triangles`);assert(d.index.every(i=>i<n),`${kind}: a triangle without a corner`);assert([d.position,d.normal,d.uv,d.color,d.weight].every(a=>a.every(Number.isFinite)),`${kind}: numbers`);
  assert.equal(d.normal.length,n*3);assert.equal(d.uv.length,n*2);assert.equal(d.color.length,n*3);assert.equal(d.deco.length,n*4);assert.equal(d.more.length,n*4);assert.equal(d.bone.length,n*4);assert.equal(d.weight.length,n*4);
  let low=9,high=-9;for(let i=0;i<n;i++){const w4=d.weight[i*4]+d.weight[i*4+1]+d.weight[i*4+2]+d.weight[i*4+3];assert(Math.abs(w4-1)<.01,`${kind}: hangs on its bones by ${w4}`);if(d.bone[i*4]<kit.bones.length){low=Math.min(low,d.position[i*3+1]);high=Math.max(high,d.position[i*3+1]);}}
  assert(low>-.12&&low<.05,`${kind}: feet at ${low}`);assert(high>1.68&&high<2.6,`${kind}: top at ${high}`);assert.equal(Boolean(w.nimble),d.body==='k',`${kind}: children are children`);
}
// The same modelled face never looks the same twice, and the mood shows.
{const one=(seed,mood)=>{const w=cast.make(7,'passer'),d=dressFine(kit,{...w.wears,woman:false,hairHex:0x1d1816,belly:0},{seed,mood});return d;},near=(a,b)=>{let m=0;for(let i=0;i<Math.min(a.position.length,b.position.length);i++)m=Math.max(m,Math.abs(a.position[i]-b.position[i]));return m;};const a=one(5,'smile'),b=one(5,'grump');assert.equal(a.position.length,b.position.length);assert(near(a,b)>.003&&near(a,b)<.03,`smile and grump ${near(a,b)} apart`);}
assert(styles.size>=20,`only ${styles.size} ways to wear hair`);assert(faces.size===15,`${faces.size} faces`);assert(colours.size>=14,`${colours.size} hair colours`);
console.log('Modelled people PASS',JSON.stringify({people,styles:styles.size,faces:faces.size,hair:colours.size,mean:Math.round(sum/people),most,bytes}));
