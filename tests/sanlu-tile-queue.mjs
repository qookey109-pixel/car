import assert from 'node:assert/strict';
import {setImmediate as settle} from 'node:timers/promises';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {bindStreetQueues,createTileQueue} from '../src/sanlu/TileQueue.js';

function fixture(extra={}) {
  const pending=[], visible=new Map(), errors=[];
  let time=0;
  const queue=createTileQueue({
    owners:{sanchong:['shared','east'], luzhou:['shared','west'], one:['shared']},
    now:()=>time,
    // This intentionally ignores the abort signal to simulate a late network reply.
    load:(tile, signal)=>new Promise((resolve,reject)=>pending.push({tile,signal,resolve,reject})),
    mount:(tile,value)=>{visible.set(tile,value);return ()=>visible.delete(tile)},
    onError:error=>errors.push(error.message),
    ...extra
  });
  return {queue, pending, visible, errors, advance:ms=>{time+=ms}};
}

for(const next of ['luzhou','sanchong']) {
  const {queue,pending,visible,errors}=fixture();
  queue.update(['sanchong']);
  await settle();
  const old=pending.splice(0);
  assert.equal(old.length,2);
  queue.update([]); // garage
  queue.update([next]);
  await settle();
  assert.equal(pending.length,2,'re-entry must not reuse the previous request');
  for(const request of pending)request.resolve(next);
  await settle();
  old[0].resolve('obsolete');
  old[1].reject(new Error('old transport failure'));
  await settle();
  assert.deepEqual([...visible].sort(),[[next==='luzhou'?'west':'east',next],['shared',next]].sort());
  assert.ok(old.every(r=>r.signal.aborted));
  assert.deepEqual(errors,[]);
  assert.equal(queue.failedCount,0);
  queue.update([]);
  assert.equal(visible.size,0);
}
{
  const {queue,pending,errors,advance,visible}=fixture({limit:1});
  queue.update(['one']);
  queue.update(['one']);
  await settle();
  assert.equal(pending.length,1);
  pending[0].reject(new Error('503'));
  await settle();
  assert.deepEqual(errors,['503']);
  assert.equal(queue.failedCount,1);
  advance(4999);
  queue.update(['one']);
  await settle();
  assert.equal(pending.length,1);
  advance(1);
  queue.update(['one']);
  await settle();
  pending[1].resolve('current');
  await settle();
  assert.equal(visible.get('shared'),'current');
  assert.equal(queue.failedCount,0);
}
{
  const {queue,pending,visible,errors}=fixture({limit:1});
  queue.update(['sanchong']);
  queue.suspend(); // before the fetch microtask
  await settle();
  assert.equal(pending.length,0);
  queue.resume();
  await settle();
  assert.equal(pending.length,1);
  queue.suspend();
  pending[0].reject(new Error('cancelled transport'));
  await settle();
  assert.equal(pending.length,1);
  assert.deepEqual(errors,[]);
  queue.resume();
  await settle();
  pending[1].resolve('new');
  await settle();
  assert.equal(pending.length,3);
  queue.dispose();
  pending[2].resolve('disposed');
  queue.resume();
  queue.update(['sanchong']);
  await settle();
  assert.equal(visible.size,0);
  assert.equal(pending.length,3);
}
{
  const listeners={};
  const makeQueue=bindStreetQueues({addEventListener:(type,fn)=>{listeners[type]=fn}});
  const control={button:0,target:{closest:selector=>selector==='#legacy-return'}};
  const requests=[];
  const options={
    owners:{zone:['k']},
    load:(_,signal)=>new Promise(resolve=>requests.push({signal,resolve})),
    mount:()=>()=>{}
  };
  const first=makeQueue(options);
  first.update(['zone']);
  await settle();
  listeners.click({...control,ctrlKey:true});
  listeners.click({...control,defaultPrevented:true});
  assert.equal(requests[0].signal.aborted,false);
  listeners.click(control);
  assert.equal(requests[0].signal.aborted,true);
  const late=makeQueue(options);
  late.update(['zone']);
  listeners.pagehide({persisted:true});
  requests[0].resolve('stale');
  await settle();
  assert.equal(requests.length,1);
  assert.equal(first.mountedCount,0);
  listeners.pageshow({persisted:true});
  await settle();
  assert.equal(requests.length,3);
  listeners.pagehide({persisted:false});
  assert.ok(requests.every(req=>req.signal.aborted));
}
{
  // Exercise HTTP response semantics. fetch resolves on 503, so the loader must reject it.
  const server=createServer((req,res)=>{
    assert.equal(req.url,'/tile');
    res.writeHead(++attempts===1?503:200).end('building');
  });
  let attempts=0, time=0;
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  try {
    const failure=Promise.withResolvers(), success=Promise.withResolvers();
    const queue=createTileQueue({
      owners:{area:['tile']}, now:()=>time,
      async load(key,signal) {
        const response=await fetch('http://127.0.0.1:'+server.address().port+'/'+key,{signal});
        const body=await response.text();
        if (!response.ok) throw new Error(String(response.status));
        return body;
      },
      mount(key,body) {success.resolve(body);return ()=>{}},
      onError:failure.resolve
    });
    queue.update(['area']);
    assert.equal((await failure.promise).message,'503');
    await settle();
    assert.equal(queue.failedCount,1);
    time+=5000;
    queue.update(['area']);
    assert.equal(await success.promise,'building');
    await settle();
    assert.equal(queue.failedCount,0);
    assert.equal(queue.mountedCount,1);
    assert.equal(attempts,2);
    queue.dispose();
  } finally { server.closeAllConnections(); server.close(); }
}
console.log('PASS Sanlu: re-entry, stale completion, queue suspension, page restoration, HTTP 503 recovery');
