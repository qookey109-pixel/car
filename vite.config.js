import {defineConfig} from 'vite';
import {resolve} from 'node:path';

// One build for every page, so the front page, the open city and the districts share
// one copy of the 3D library: moving between them downloads it once.
export default defineConfig({
  base:'./',
  build:{target:'es2022',modulePreload:{polyfill:false},sourcemap:false,assetsInlineLimit:4096,minify:'terser',terserOptions:{module:true,compress:{passes:4},maxWorkers:2},
    rollupOptions:{input:{main:resolve('index.html'),sanlu:resolve('sanlu/index.html'),sanchong:resolve('sanchong/index.html'),luzhou:resolve('luzhou/index.html')}}},
  server:{host:'0.0.0.0'},
  preview:{host:'0.0.0.0'}
});
