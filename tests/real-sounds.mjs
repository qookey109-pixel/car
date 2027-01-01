// The recordings: where they lie in their files, how engines turn, and that the made-up sounds
// stay until a recording has come, and for good when it never does.
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import TAKES from '../src/audio/real/takes.js';
import {AudioManager,ENGINE_LEVEL} from '../src/audio/AudioManager.js';
import {StreetSounds} from '../src/audio/StreetSounds.js';
import {WeatherSounds} from '../src/audio/WeatherSounds.js';
import {CharacterSounds} from '../src/audio/CharacterSounds.js';
import {makeHorn} from '../src/audio/horns.js';
import {ENGINES,TRIM,URLS,blend,turnsOf} from '../src/audio/real.js';

let bytes=0;
for(const [pack,rate] of [['ride',56],['town',40],['sky',40]]){
  const size=statSync(new URL(`../src/audio/real/${pack}.mp3`,import.meta.url)).size,long=size*8/rate/1000;bytes+=size;let end=0;
  for(const [name,[at,len]] of Object.entries(TAKES[pack])){assert(at>=end&&len>.1,name);end=at+len;}
  assert(end<=long+.1,`${pack} ends at ${end}, file holds ${long}`);
}
assert(bytes<1100000,'recordings weigh '+bytes);

// Engines: within reach of what was recorded, gears that do not hunt, more gas more turns.
for(const [id,top] of [['car',200],['van',75],['moto',110],['scooter',112]]){
  const takes=ENGINES[id],s={};assert(takes.length>=4);let changes=0,was=0;
  for(let i=0;i<=600;i++){
    const kmh=top*i/600,rpm=turnsOf(id,{kmh,load:1,rpm:.7},s),l=blend(takes,rpm);
    assert(rpm>=700&&rpm<7600,`${id} ${kmh} ${rpm}`);assert(Math.abs(l.reduce((a,b)=>a+b*b,0)-1)<1e-9&&l.filter(Boolean).length<=2);
    for(const [n,g] of l.entries())if(g){const r=rpm/takes[n].base;assert(r>.3&&r<2.6,`${id} at ${kmh}: ${takes[n].name} x${r}`);}
    if((s.gear??0)!==was){changes++;was=s.gear;}
  }
  assert(changes<=4);
  for(let i=0;i<50;i++){turnsOf(id,{kmh:top*.4,load:.5,rpm:.5},s);if(i===1)was=s.gear;}assert.equal(s.gear,was,id+' hunts');
}
assert(turnsOf('scooter',{kmh:30,load:1})>turnsOf('scooter',{kmh:30,load:0}));

const param=()=>({value:0,setValueAtTime(x){assert(Number.isFinite(x));this.value=x;},setTargetAtTime(x){this.setValueAtTime(x);},cancelScheduledValues(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
const node=()=>({frequency:param(),gain:param(),Q:param(),pan:param(),threshold:param(),ratio:param(),knee:param(),attack:param(),release:param(),playbackRate:param(),outs:[],connect(to){assert(to);this.outs.push(to);},disconnect(){this.outs=[];},start(...a){this.from=a;},stop(){this.over=true;}});
class Context{
  currentTime=1;sampleRate=48000;destination=node();state='running';made=[];
  createGain=node;createDynamicsCompressor=node;createWaveShaper=node;createOscillator=node;createBiquadFilter=node;createStereoPanner=node;
  createBufferSource=()=>{const s=node();this.made.push(s);return s;};createBuffer(n,size){return {getChannelData:()=>new Float32Array(size)};}
  async decodeAudioData(b){return {real:b};}
}
globalThis.window={AudioContext:Context,addEventListener(){}};
const player={x:0,z:0,fx:0,fz:-1},settle=()=>new Promise(r=>setTimeout(r,5));
Object.assign(URLS,{ride:'ride',town:'town',sky:'sky'});
async function town(answer){
  const a=new AudioManager();a.setVolume(.42);await a.init();const street=new StreetSounds(a),sky=new WeatherSounds(a),pets={list:[]},asked=[];
  street.setPlaces({landmarks:[],buildings:[]});globalThis.fetch=async u=>{asked.push(u);return answer(u);};
  street.characters=new CharacterSounds(a,street,()=>({pets,sky}));
  const go=async(n=3,cars=[])=>{for(let i=0;i<n;i++){a.ctx.currentTime+=.1;a.update(40,.5,false,0,ENGINE_LEVEL.car,{id:'car'});street.update(.1,player,cars,'morning');await settle();}};
  return {a,street,sky,pets,asked,go,real:a.real};
}
{// Nothing comes: three tries, then quiet, and every made-up sound as before.
  const t=await town(async()=>({ok:false,status:404}));for(let i=0;i<12;i++){t.a.ctx.currentTime+=20;await t.go(1);}
  assert.equal(t.asked.filter(u=>u==='ride').length,3);assert(!t.asked.includes('sky'),'weather only when it rains');
  assert.deepEqual(t.a.engineFilter.outs,[t.a.engineGain]);assert.equal(t.street.bed.f.outs[0],t.street.bed.g);
  const before=t.real.played;t.a.impact(.9);assert(await makeHorn(t.a).press('car'));t.sky.thunder(1);assert.equal(t.real.played,before);
}
{
  const t=await town(async u=>({ok:true,arrayBuffer:async()=>u}));await t.go(6,[{on:true,v:9,x:6,z:0,kind:'scooter',id:1},{on:true,v:9,x:9,z:0,kind:'car',id:2}]);
  assert.deepEqual(t.asked,['ride','town']);assert.deepEqual(t.a.engineFilter.outs,[]);
  // A market: pans and cups come in with the crowd, the murmur stays made up. No recording of people talking.
  assert(t.street.talk.every(l=>l.f.outs.includes(l.g)));assert.equal(t.street.bed.f.outs[0],t.street.bed.g);for(const gone of ['road','chat'])assert(!(gone in TAKES.town));
  assert.equal(t.real.stalls.g.gain.value,0);t.street.levels.crowd=.08;t.real.update(.1,player,[],false);assert(t.real.stalls.g.gain.value>.05);
  assert.equal(t.real.loops.length,5);assert(t.real.loops.every(l=>l.s.loop&&l.s.loopEnd>l.s.loopStart));
  // Another ride: the old loops end, the new ones start.
  const old=t.real.loops;t.a.update(40,.5,false,0,1,{id:'moto',rpm:.5});t.real.update(.1,player,[],false);assert(old.every(l=>l.s.over));assert.equal(t.real.loops.length,4);
  t.a.update(20,0,false,0,0,{id:'skate'});t.real.update(.1,player,[],false);
  const heard=f=>{const n=t.real.played;f();return t.real.played-n;};
  assert(heard(()=>t.a.impact(1))>=3);t.a.ctx.currentTime+=1;assert.equal(heard(()=>t.a.impact(.1)),1);assert.equal(heard(()=>t.a.impact(.5,'fist')),1);
  const horn=makeHorn(t.a);let ok;assert.equal(heard(()=>{ok=horn.press('van');}),1);assert(await ok);assert.equal(await horn.press('van'),false);
  t.a.ctx.currentTime+=2;assert.equal(heard(()=>t.street.horn({d:5,long:true,x:3,z:3},player)),2);
  assert(heard(()=>t.street.characters.play({type:'drum',x:2,z:2,n:0,troupe:'gods'},player))>=1);
  // Rain brings its own file, once.
  t.sky.update({hiss:.05,roar:.05,wind:.02});await t.go(4);assert.equal(t.asked.filter(u=>u==='sky').length,1);assert(!t.sky.layers.hiss.f.outs.includes(t.sky.layers.hiss.g));assert.equal(heard(()=>t.sky.thunder(1)),1);
  // The seat: rain on the roof in a car, wind about the ears on two wheels, neither from outside
  // nor while paused, and horns behind glass.
  const at=(position,view=null,id='car')=>{t.a.setScene(view,position);t.a.update(70,.5,false,0,1,{id});t.sky.update({hiss:.05,roar:.08,wind:.02});t.real.update(.1,player,[],false);return [t.real.roof.g.gain.value,t.real.rush.g.gain.value];};
  let [roof,rush]=at('chase');assert.equal(roof+rush,0);const open=t.real.tone.frequency.value;
  [roof,rush]=at('cabin');assert(roof>0&&rush===0&&t.real.tone.frequency.value<open/3);assert.notEqual(t.real.glass(t.a.bus.cue),t.a.bus.cue);
  assert.equal(at('cabin','pause')[0],0);[roof,rush]=at('rider',null,'moto');assert(roof===0&&rush>0);assert.equal(t.real.glass(t.a.bus.cue),t.a.bus.cue);at('chase');
  // A barking dog is heard once a bark, far ones not, and silence when the street is off.
  const dog={kind:'dog',pose:'bark',x:4,z:0,size:.5};t.pets.list=[dog,{...dog,x:90},{kind:'cat',pose:'sit',x:1,z:1}];
  assert.equal(heard(()=>{for(let i=0;i<5;i++)t.real.update(.016,player,[],false);}),1);t.a.ctx.currentTime+=3;
  assert.equal(heard(()=>t.real.update(.016,player,[],true)),0);t.a.setMix({...t.a.mix,street:0});assert.equal(heard(()=>t.real.update(.016,player,[],false)),0);
}
assert(Object.values(TRIM).every(v=>v>0&&v<8));
console.log(`Real sounds PASS: ${Object.values(TAKES).reduce((n,t)=>n+Object.keys(t).length,0)} recordings, ${Math.round(bytes/1000)} kB after the start, made-up ones stay when they are missing`);
process.exit(0);
