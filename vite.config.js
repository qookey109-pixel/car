import {defineConfig} from 'vite';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pack} from './src/city/squeeze.js';

// The two map files go out with their outlines packed small; main.js unpacks them. The houses and shops
// are long runs of bytes, so the build puts them in a file of their own (places.js fetches it).
const packMap=()=>{let build=false;return {name:'pack-map',enforce:'pre',configResolved(c){build=c.command==='build';},load(id){
  const file=/\/data\/sanlu\/(open-map|real-places)\.json$/.exec(id)?.[1];if(!file)return;
  const {boxes,shops,...rest}=JSON.parse(readFileSync(id,'utf8'));
  if(!boxes)return JSON.stringify(pack(rest));
  if(!build)return JSON.stringify({...pack(rest),boxes,shops});
  const parts=[boxes,shops].map(t=>Buffer.from(t,'base64')),source=Buffer.concat(parts),name='places-'+createHash('sha256').update(source).digest('hex').slice(0,8)+'.bin';
  this.emitFile({type:'asset',fileName:'assets/'+name,source});
  return JSON.stringify({...pack(rest),bytes:[name,parts[0].length]});
}};};

// One build: the front page is plain HTML and CSS, the game itself is /sanlu/. The old
// /sanchong/ and /luzhou/ addresses are small redirects in public/.
export default defineConfig({
  base:'./',
  plugins:[packMap()],
  build:{target:'es2022',modulePreload:{polyfill:false},sourcemap:false,assetsInlineLimit:4096,minify:'terser',terserOptions:{module:true,compress:{passes:4},maxWorkers:2},
    rollupOptions:{input:{main:resolve('index.html'),sanlu:resolve('sanlu/index.html')},
      // The game waits for campus.js while it starts, so what both use can't sit in the game's own file.
      output:{manualChunks:id=>/src\/(city\/(layout|network|parks|places)|sanchong\/(meshKit|courses))\.js$/.test(id)?'town':undefined}}},
  server:{host:'0.0.0.0'},
  preview:{host:'0.0.0.0'}
});
