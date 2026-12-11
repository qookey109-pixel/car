import assert from 'node:assert/strict';
import {Game} from '../src/core/Game.js';
function fixture(){
  const gates=[],restarts=[];
  const g=Object.assign(Object.create(Game.prototype),{
    state:'menu',startGeneration:0,bridgeLaps:0,input:{clear(){}},
    hud:{showLoading(){},hideGame(){},showOnly(){}},
    audio:{init:async()=>{}},vehicle:{setInput(){}},city:{setBridgeCircuit(){}},
    _ensureRacePostFX(){return new Promise(resolve=>gates.push(resolve))},
    restart(){restarts.push(this.bridgeLaps);this.state='running'}
  });
  return {g,gates,restarts};
}
export async function verifyStartLifecycle(){
  {
    const {g,gates,restarts}=fixture();
    const pending=g.start(1);g.menu();gates[0]();await pending;
    assert.equal(g.state,'menu');assert.deepEqual(restarts,[]);
  }
  {
    const {g,gates,restarts}=fixture();
    const old=g.start(1);g.menu();const latest=g.start(2);
    gates[1]();await latest;gates[0]();await old;
    assert.equal(g.state,'running');assert.deepEqual(restarts,[2]);assert.equal(g.bridgeLaps,2);
  }
  {
    const {g,gates,restarts}=fixture();
    const old=g.start(1);const latest=g.start(3);
    gates[0]();await old;assert.equal(g.state,'loading');assert.deepEqual(restarts,[]);
    gates[1]();await latest;assert.deepEqual(restarts,[3]);
  }
  console.log('PASS start lifecycle: cancel, reentry, out-of-order completion, route selection');
}
await verifyStartLifecycle();
