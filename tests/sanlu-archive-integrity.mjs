// Offline compatibility only. Matching compiled geometry does not prove input provenance.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';

const archiveDigest='0d634ac3983b8d1d770e5421f06f8459ddfb84b69a19a36936dc1c2d9a48518a';
const tile=/^-?\d+_-?\d+$/;
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

function inventory(root, prefix='') {
  const names=[];
  for (const entry of readdirSync(join(root,prefix),{withFileTypes:true})) {
    const name=prefix+entry.name;
    if (entry.isDirectory()) names.push(...inventory(root,name+'/'));
    else {
      assert.ok(entry.isFile(),'Expected regular archive file: '+name);
      names.push(name);
    }
  }
  return names;
}

// Only recognize a side when both endpoints coincide with the same building edge.
// Coordinates in this specific archive are rounded to hundredths of a metre.
export function sideMatches(row, building) {
  if (!row[0].endsWith(':side') || row[0].slice(0,-5)!==building.row[0]) return false;
  const [dx,dz]=building.origin;
  const matches=(p,q)=>Math.hypot(p[0]-dx-q[0],p[1]-dz-q[1])<=0.02;
  return building.row[3].some(polygon=>polygon.some(ring=>ring.some((point,i)=>{
    const next=ring[(i+1)%ring.length];
    return (matches(row[1],point)&&matches(row[2],next)) ||
      (matches(row[2],point)&&matches(row[1],next));
  })));
}

export function verifyCity(root) {
  const files=inventory(root).sort();
  const hash=createHash('sha256');
  for (const file of files) hash.update(file+' '+digest(readFileSync(join(root,file)))+'\n');
  const sha256=hash.digest('hex');
  assert.equal(sha256,archiveDigest,'Street archive changed. Recheck inputs before using the pinned adapter.');
  const json=name=>JSON.parse(readFileSync(join(root,name),'utf8'));
  const buildings=new Map(), frontages=new Set();
  const catalog=json('building-tiles/index.json');
  const keys=[...new Set(Object.values(catalog.owners).flat())];
  assert.deepEqual(keys.sort(),files.filter(f=>f.startsWith('building-tiles/')&&f.endsWith('.json.gz'))
    .map(f=>f.slice('building-tiles/'.length,-8)).sort());
  for (const key of keys) {
    assert.match(key,tile);
    const origin=key.split('_').map(n=>Number(n)*catalog.tile_m);
    const rows=JSON.parse(gunzipSync(readFileSync(join(root,'building-tiles',key+'.json.gz'))));
    for (const row of rows) {
      assert.ok(!buildings.has(row[0]),'Duplicate building identifier');
      buildings.set(row[0],{row,origin});
    }
  }
  assert.equal(buildings.size,catalog.buildings);
  const frontageKeys=Object.keys(json('frontage/index.json'));
  assert.deepEqual(frontageKeys.sort(),files.filter(f=>f.startsWith('frontage/')&&f!=='frontage/index.json')
    .map(f=>f.slice('frontage/'.length,-5)).sort());
  let sideEdges=0;
  for (const key of frontageKeys) {
    assert.match(key,tile);
    for (const row of json('frontage/'+key+'.json')) {
      const id=row[0];
      assert.ok(!frontages.has(id),'Duplicate frontage identifier');
      frontages.add(id);
      if (buildings.has(id)) continue;
      const base=buildings.get(id.slice(0,-5));
      assert.ok(base && sideMatches(row,base),'No matching building edge in '+key);
      sideEdges++;
    }
  }
  return {sha256, files:files.length, buildings:buildings.size, frontageTiles:frontageKeys.length,
    references:frontages.size, direct:frontages.size-sideEdges, sideEdges};
}
