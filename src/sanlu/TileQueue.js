// A tile name is reusable. Only the request still registered for it may commit.
export function createTileQueue({owners, load, mount, limit=4, onError=()=>{}, now=Date.now}) {
  if (!Number.isInteger(limit) || limit<1) throw new RangeError('Invalid tile concurrency');
  const requests=new Map(), mounted=new Map(), retryAt=new Map();
  let wanted=new Set(), suspended=false, disposed=false;

  function cancel(key) {
    const request=requests.get(key);
    requests.delete(key);
    request.abort();
  }

  function pump() {
    if (suspended || disposed) return;
    for (const key of wanted) {
      if (requests.size>=limit) break;
      if (mounted.has(key) || requests.has(key) || (retryAt.get(key)??0)>now()) continue;
      const request=new AbortController();
      requests.set(key,request);
      const current=()=>requests.get(key)===request;
      Promise.resolve()
        .then(()=>current() ? load(key,request.signal) : undefined)
        .then(data=>{
          if (!current()) return;
          mounted.set(key,mount(key,data));
          retryAt.delete(key);
        })
        .catch(error=>{
          if (!current()) return;
          retryAt.set(key,now()+5000);
          onError(error,key);
        })
        .finally(()=>{
          if (!current()) return;
          requests.delete(key);
          pump();
        });
    }
  }

  function update(zones) {
    if (disposed) return;
    const next=new Set();
    for (const zone of zones) for (const key of owners[zone]??[]) next.add(key);
    wanted=next;
    for (const key of requests.keys()) if (!wanted.has(key)) cancel(key);
    for (const [key,remove] of mounted) {
      if (wanted.has(key)) continue;
      mounted.delete(key);
      remove();
    }
    for (const key of retryAt.keys()) if (!wanted.has(key)) retryAt.delete(key);
    pump();
  }

  function suspend() {
    suspended=true;
    for (const key of requests.keys()) cancel(key);
  }

  return {
    update, suspend,
    resume() { if (!disposed) { suspended=false; pump(); } },
    dispose() { suspend(); update([]); disposed=true; },
    get mountedCount() { return mounted.size; },
    get failedCount() { return retryAt.size; }
  };
}

// One owner per street document. A pending catalog can create a queue after exit.
export function bindStreetQueues(page) {
  const queues=new Set();
  let leaving=false;
  const suspend=()=>{
    leaving=true;
    for (const queue of queues) queue.suspend();
  };
  page.addEventListener('click',event=>{
    if (event.defaultPrevented || event.button!==0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || !event.target.closest?.('#legacy-return')) return;
    suspend();
  });
  page.addEventListener('pagehide',event=>{
    suspend();
    if (!event.persisted) {
      for (const queue of queues) queue.dispose();
      queues.clear();
    }
  });
  page.addEventListener('pageshow',event=>{
    if (!event.persisted) return;
    leaving=false;
    for (const queue of queues) queue.resume();
  });
  return options=>{
    const queue=createTileQueue(options);
    queues.add(queue);
    if (leaving) queue.suspend();
    return queue;
  };
}
