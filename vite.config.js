import {defineConfig} from 'vite';
import {resolve} from 'node:path';

// One build: the front page is plain HTML and CSS, the game itself is /sanlu/. The old
// /sanchong/ and /luzhou/ addresses are small redirects in public/.
export default defineConfig({
  base:'./',
  build:{target:'es2022',modulePreload:{polyfill:false},sourcemap:false,assetsInlineLimit:4096,minify:'terser',terserOptions:{module:true,compress:{passes:4},maxWorkers:2},
    rollupOptions:{input:{main:resolve('index.html'),sanlu:resolve('sanlu/index.html')},
      // The game waits for campus.js while it starts, so what both use can't sit in the game's own file.
      output:{manualChunks:id=>/src\/(city\/(layout|network|parks|places)|sanchong\/(meshKit|courses))\.js$/.test(id)?'town':undefined}}},
  server:{host:'0.0.0.0'},
  preview:{host:'0.0.0.0'}
});
