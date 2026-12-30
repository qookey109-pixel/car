// The build sends the map packed; what the game unpacks must be the very numbers in data/.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pack,read,unpack,write} from '../src/city/squeeze.js';
for(const name of ['open-map','real-places']){
  const text=fs.readFileSync(new URL(`../data/sanlu/${name}.json`,import.meta.url),'utf8'),data=JSON.parse(text),small=JSON.stringify(pack(data));
  assert.deepStrictEqual(unpack(JSON.parse(small)),data,name+' comes back exactly');
  assert.ok(small.length<JSON.stringify(data).length*.93,name+' gets smaller');
}
for(const v of [[],[1,2],[1,2,3,4,5,6],[1,2,3,4,5,6,7],['a',5,-1,0,3e6,-4e6,9,9],['x',null,[[0,0,-1,-1,1,1]]],{a:[.5,1,2,3,4,5,6]}])assert.deepStrictEqual(unpack(JSON.parse(JSON.stringify(pack(v)))),v);
for(let n=0;n<40;n++)for(const at of [i=>i*37%256,()=>255,()=>0]){const bytes=Array.from({length:n},(_,i)=>at(i));assert.deepStrictEqual(read(write(bytes)),bytes);assert.doesNotMatch(write(bytes),/["'`\\]/);}
assert.throws(()=>pack(['~AAAA']));
console.log('Map pack PASS');
