import {defineConfig} from 'vite';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {apart,pack} from './src/city/squeeze.js';

// The two map files go out with their outlines packed small; main.js unpacks them. The houses and
// shops go beside them as a file of bytes.
const packMap=()=>{let build=false;return {name:'pack-map',enforce:'pre',configResolved(c){build=c.command==='build';},load(id){
  const name=/\/data\/sanlu\/(open-map|real-places)\.json$/.exec(id)?.[1];if(!name)return;
  const small=pack(JSON.parse(readFileSync(id,'utf8')));if(!build||name==='open-map')return JSON.stringify(small);
  const {rest,bytes}=apart(small),file='places-'+createHash('sha256').update(bytes).digest('hex').slice(0,8)+'.bin';
  this.emitFile({type:'asset',fileName:'assets/'+file,source:bytes});return JSON.stringify({...rest,file});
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
