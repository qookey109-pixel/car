import assert from 'node:assert/strict';
import {QualityManager} from '../src/rendering/QualityManager.js';

globalThis.window={devicePixelRatio:1,matchMedia:()=>({matches:false})};
globalThis.document={hidden:false};
let pixelRatio=1,pixelRatioWrites=0,resizeCalls=0;
const renderer={
  getContext:()=>({RENDERER:1,getExtension:()=>null,getParameter:()=> 'Test hardware'}),
  setPixelRatio:value=>{pixelRatio=value;pixelRatioWrites++},
  getPixelRatio:()=>pixelRatio,shadowMap:{},
};
// The real Game onChange callback immediately resizes the renderer and composer.
const quality=new QualityManager(renderer,{},{},()=>resizeCalls++);
let now=performance.now();
function feed(fps,seconds){
  for(let i=0;i<fps*seconds;i++){now+=1000/fps;quality.tick(1/fps,now)}
}
function writes(){return [pixelRatioWrites,resizeCalls]}
const highWrites=writes();
feed(60,25);
assert.equal(quality.effective,'high');
assert.deepEqual(writes(),highWrites,'steady max quality must not resize');

feed(20,30);
assert.equal(quality.effective,'low');
assert.equal(quality.adaptiveScale,.55);
const lowWrites=writes();
feed(20,20);
assert.deepEqual(writes(),lowWrites,'steady min quality must not resize');

feed(60,12);
assert.ok(quality.adaptiveScale>.55,'quality can still recover');
assert.ok(resizeCalls>lowWrites[1],'real quality changes still resize');
quality.apply({quality:'medium'});
const manualWrites=writes();
feed(20,15);
assert.equal(quality.effective,'medium');
assert.deepEqual(writes(),manualWrites,'manual quality remains fixed');
console.log('Studio performance PASS: no redundant bound resizes; adaptive recovery and manual override intact');
