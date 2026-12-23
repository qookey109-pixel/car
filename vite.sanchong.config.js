import {defineConfig} from 'vite';
import {resolve} from 'node:path';
import base from './vite.config.js';

// The street district is its own page so it never adds to the main game's first load.
export default defineConfig({
  ...base,
  root:'sanchong',
  publicDir:false,
  build:{...base.build,outDir:resolve('dist/sanchong'),emptyOutDir:true}
});
