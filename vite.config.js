import {defineConfig} from 'vite';

export default defineConfig({
  base:'./',
  build:{target:'es2022',sourcemap:false,assetsInlineLimit:4096,minify:'terser',terserOptions:{compress:{passes:2},maxWorkers:2}},
  server:{host:'0.0.0.0'},
  preview:{host:'0.0.0.0'}
});
