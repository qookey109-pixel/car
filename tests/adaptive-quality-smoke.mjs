import assert from 'node:assert/strict';
import {QualityManager} from '../src/rendering/QualityManager.js';
globalThis.window={devicePixelRatio:1,matchMedia:()=>({matches:false})};
globalThis.document={hidden:false};
let ratio=1;
const renderer={getContext:()=>({RENDERER:1,getExtension:()=>null,getParameter:()=> 'Mock hardware'}),setPixelRatio:v=>{ratio=v},getPixelRatio:()=>ratio,shadowMap:{}};
const q=new QualityManager(renderer,{},{});let now=performance.now();
function feed(fps,seconds){for(let i=0;i<fps*seconds;i++){now+=1000/fps;q.tick(1/fps,now)}}
feed(20,5);assert.equal(q.effective,'medium');
feed(20,5);assert.equal(q.effective,'low');
feed(20,15);assert.equal(q.adaptiveScale,.55);assert.ok(ratio>=.45&&ratio<.5);
const lowRatio=ratio;feed(60,12);assert.ok(ratio>lowRatio);
q.apply({quality:'high',resolution:1});feed(15,20);assert.equal(q.effective,'high');assert.equal(q.adaptiveScale,1);
q.apply({quality:'auto'});document.hidden=true;feed(15,20);assert.equal(q.effective,'high');document.hidden=false;
const mobile=new QualityManager(renderer,{},{}); // desktop fixture
assert.equal(mobile.effective,'high');
window.matchMedia=()=>({matches:true});
assert.equal(new QualityManager(renderer,{},{}).effective,'medium');
const software={...renderer,getContext:()=>({RENDERER:1,getExtension:()=>null,getParameter:()=> 'SwiftShader'})};
const soft=new QualityManager(software,{},{});assert.equal(soft.effective,'low');assert.equal(soft.snapshot().pixelRatio,.45);
console.log('Adaptive quality PASS: sustained slow windows, bounded DPR, gradual recovery, manual override, hidden-tab reset, mobile startup, software baseline');
