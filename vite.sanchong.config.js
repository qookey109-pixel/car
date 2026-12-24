import {defineConfig} from 'vite';
import {resolve} from 'node:path';
import base from './vite.config.js';

// The street districts (三重 and 蘆洲) are their own pages, so they never add to
// the main game's first load. Both share one script, kept in dist/district/.
export default defineConfig({
  ...base,
  publicDir:false,
  build:{...base.build,outDir:'dist',emptyOutDir:false,assetsDir:'district',rollupOptions:{input:{sanlu:resolve('sanlu/index.html'),sanchong:resolve('sanchong/index.html'),luzhou:resolve('luzhou/index.html')}}}
});
