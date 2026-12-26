import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const required=[
  'index.html','sanlu/index.html','public/sanchong/index.html','public/luzhou/index.html','package.json','vite.config.js','src/home.css','src/city/main.js','src/city/races.js','src/core/Input.js',
  'src/vehicle/VehicleController.js','src/street/town.js','src/audio/AudioManager.js','data/sanlu/open-map.json','THIRD_PARTY_ASSETS.md','docs/OPEN_CITY.md'
];
for(const file of required){if(!fs.existsSync(file))throw new Error(`Missing required file: ${file}`)}

const jsFiles=[];
function walk(dir){for(const name of fs.readdirSync(dir)){const p=path.join(dir,name);const s=fs.statSync(p);if(s.isDirectory())walk(p);else if(p.endsWith('.js')||p.endsWith('.mjs'))jsFiles.push(p)}}
walk('src');
for(const file of jsFiles){const r=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});if(r.status!==0)throw new Error(`Syntax check failed: ${file}\n${r.stderr||r.stdout}`)}

const input=fs.readFileSync('src/core/Input.js','utf8');
for(const token of ['cameraX','cameraY','pointerdown','navigator.getGamepads'])if(!input.includes(token))throw new Error(`Input contract missing ${token}`);
// The front page offers the street and the races, and nothing that was taken out.
const home=fs.readFileSync('index.html','utf8');
for(const token of ['href="./sanlu/"','href="./sanlu/?race"','三蘆標仔'])if(!home.includes(token))throw new Error(`Front page missing ${token}`);
for(const gone of ['城市賽道','跨橋','街區','startGame','<script'])if(home.includes(gone))throw new Error(`Front page still has ${gone}`);
for(const old of ['sanchong','luzhou'])if(!fs.readFileSync(`public/${old}/index.html`,'utf8').includes('../sanlu/'))throw new Error(`/${old}/ must lead to the big map`);

console.log(`Static smoke PASS · ${jsFiles.length} JS modules checked`);
