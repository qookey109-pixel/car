// Runs every command of "test:each" in package.json, as many at once as there are processors.
// Each one still runs to its end, prints its own lines, and one failure fails the whole.
// Names after the command run only those: node tests/all.mjs people knocks
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {availableParallelism} from 'node:os';
const named=process.argv.slice(2);
const todo=named.length?named.map(n=>`node tests/${n}.mjs`):JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).scripts['test:each'].split('&&').map(s=>s.trim());
if(!todo.length||todo.some(s=>!/^node tests\/[\w-]+\.mjs$/.test(s)))throw Error('test:each holds something other than node tests/<name>.mjs');
const total=todo.length,failed=[];let done=0;
const run=line=>new Promise(ok=>{
  const child=spawn(process.execPath,[...process.execArgv,line.split(' ')[1]],{env:process.env});let out='';
  child.stdout.on('data',d=>out+=d);child.stderr.on('data',d=>out+=d);
  child.on('close',code=>{done++;if(code!==0)failed.push(line);process.stdout.write(out+(code===0?'':`FAILED (${code}) ${line}\n`));ok();});
});
const worker=async()=>{while(todo.length)await run(todo.shift());};
await Promise.all(Array.from({length:Math.max(1,Math.min(4,availableParallelism()))},worker));
if(failed.length||done!==total){console.error(`${failed.length} of ${total} failed: ${failed.join(', ')}`);process.exit(1);}
console.log(`All ${total} tests PASS`);
