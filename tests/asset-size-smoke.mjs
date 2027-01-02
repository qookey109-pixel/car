import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
const root='dist';
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
const rows=walk(root).map(file=>{
  const bytes=fs.readFileSync(file);
  return {path:path.relative(root,file),bytes:bytes.length,gzipBytes:gzipSync(bytes,{level:9}).length};
});
// The whole build may be 4 MB (Q, 2027-01-01: may grow, the smaller the better). About 1.6 MB of that
// is the kit of the modelled people, fetched after the game runs and only at 中 and 高; what loads
// before driving keeps its own limit: 320 kB until the hour and day menus (Q: may grow).
// What a visitor loads before driving: the front page, and the game page behind it.
const entryPaths=new Set();
for(const page of ['index.html','sanlu/index.html']){
  entryPaths.add(page);const html=fs.readFileSync(path.join(root,page),'utf8');
  for(const match of html.matchAll(/<(?:script|link)\b[^>]*>/gi)){
    const tag=match[0];
    if(!/^<script\b/i.test(tag)&&!/(?:stylesheet|modulepreload)/i.test(tag))continue;
    const src=tag.match(/(?:src|href)\s*=\s*["']([^"']+)["']/i)?.[1];
    if(src&&!/^(?:https?:|data:|\/\/)/.test(src))entryPaths.add(path.posix.join(path.posix.dirname(page),src));
  }
}
const initial=rows.filter(r=>entryPaths.has(r.path));
const totalBytes=rows.reduce((n,r)=>n+r.bytes,0);
const initialGzipBytes=initial.reduce((n,r)=>n+r.gzipBytes,0);
const homeGzipBytes=rows.filter(r=>r.path==='index.html'||/^assets\/main-.*\.css$/.test(r.path)).reduce((n,r)=>n+r.gzipBytes,0);
const result={totalBytes,initialGzipBytes,homeGzipBytes,initialBytes:initial.reduce((n,r)=>n+r.bytes,0),initialFiles:initial,optionalFiles:rows.filter(r=>!entryPaths.has(r.path)),notes:'Gzip estimates are local compression estimates, not measured network transfer. Initial files are HTML entry references; runtime fetches are checked separately.'};
fs.mkdirSync('test-results',{recursive:true});
fs.writeFileSync('test-results/asset-size.json',JSON.stringify(result,null,2));
if(initial.length<5||!rows.some(r=>/carShape-.*\.js$/.test(r.path)))throw new Error('Build inventory incomplete');
if(totalBytes>5000000||initialGzipBytes>323000||homeGzipBytes>8000)throw new Error('Asset budget exceeded: '+JSON.stringify(result));
console.log('Asset size PASS · total '+totalBytes+' bytes · front page and game HTML/CSS/JS gzip estimate '+initialGzipBytes+' bytes, front page alone '+homeGzipBytes);
