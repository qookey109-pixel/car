// The build sends the map packed; what the game unpacks must be the very numbers in data/.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {apart,code,pack,together,unpack} from '../src/city/squeeze.js';
for(const name of ['open-map','real-places']){
  const text=fs.readFileSync(new URL(`../data/sanlu/${name}.json`,import.meta.url),'utf8'),data=JSON.parse(text),small=JSON.stringify(pack(data));
  assert.deepStrictEqual(unpack(JSON.parse(small)),data,name+' comes back exactly');
  assert.ok(small.length<JSON.stringify(data).length*.93,name+' gets smaller');
}
for(const v of [[],[1,2],[1,2,3,4,5,6],[1,2,3,4,5,6,7],['a',5,-1,0,3e6,-4e6,9,9],['x',null,[[0,0,-1,-1,1,1]]],{a:[.5,1,2,3,4,5,6]}])assert.deepStrictEqual(unpack(JSON.parse(JSON.stringify(pack(v)))),v);
// Rows of bytes, from all the same to pure noise, of every length and width.
{const Z='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#',z85=b=>{let o='';for(let i=0;i+4<=b.length;i+=4){let n=b.readUInt32BE(i),t='';for(let k=0;k<5;k++){t=Z[n%85]+t;n=Math.floor(n/85);}o+=t;}return o;};let seed=5;const r=()=>(seed=seed*48271%2147483647)/2147483647;
  for(let n=0;n<60;n++){const w=1+n%11,b=Buffer.from(Array.from({length:3300+Math.floor(r()*2000)},(_,i)=>n<4?[0,255,128,1][n]:Math.floor(r()**(i%w)*256))),v={a:z85(b)};assert.deepStrictEqual(unpack(JSON.parse(JSON.stringify(pack(v)))),v);}}
assert.throws(()=>pack(['~AAAA']));assert.throws(()=>pack(['^AAAA']));
// Both maps travel as one file of bytes each and come back the same.
for(const [name,most] of [['open-map',27000],['real-places',182000]]){
  const data=JSON.parse(fs.readFileSync(new URL(`../data/sanlu/${name}.json`,import.meta.url),'utf8')),{rest,bytes}=apart(JSON.parse(JSON.stringify(pack(data)))),real=globalThis.fetch;let asked='';
  assert.ok(bytes.length<most&&JSON.stringify(rest).length<300,`${name}: ${bytes.length} bytes`);
  globalThis.fetch=async url=>(asked=url,{ok:true,arrayBuffer:async()=>bytes.buffer});
  assert.deepStrictEqual(unpack(await together({...rest,file:'map-1.bin'},'http://x/assets/sanlu.js')),data);assert.equal(asked,'http://x/assets/map-1.bin');
  globalThis.fetch=async()=>({ok:false});await assert.rejects(together({...rest,file:'map-1.bin'},'http://x/a.js'));globalThis.fetch=real;
  assert.deepStrictEqual(await together({a:1},'http://x/a.js'),{a:1},'as it is while developing');
}
{let seed=9;const r=()=>(seed=seed*48271%2147483647)/2147483647;for(let n=0;n<40;n++){const b=Uint8Array.from({length:n<6?n:Math.floor(r()*3000)},(_,i)=>n%5===0?255:n%5===1?0:n%5===2?r()*256:n%5===3?i%7*30:r()**4*256);assert.deepStrictEqual(code(code(b),b.length),b);}}
console.log('Map pack PASS');
