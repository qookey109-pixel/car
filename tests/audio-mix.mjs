import assert from 'node:assert/strict';
import {CharacterSounds} from '../src/audio/CharacterSounds.js';
import {MIX_DEFAULTS,readMix,sideOf,perspective} from '../src/audio/mix.js';
import {AudioManager,ENGINE_LEVEL} from '../src/audio/AudioManager.js';
import {StreetSounds} from '../src/audio/StreetSounds.js';
import {WeatherSounds} from '../src/audio/WeatherSounds.js';
import {SkateSounds} from '../src/audio/SkateSounds.js';
import {makeHorn} from '../src/audio/horns.js';

const saved=readMix({weather:0,street:NaN,cue:2,road:-1,ride:'0',bad:1});
assert.deepEqual(saved,{...MIX_DEFAULTS,weather:0,cue:1,road:0});
assert.deepEqual(readMix(JSON.parse(JSON.stringify(saved))),saved);
assert.deepEqual(readMix(null),MIX_DEFAULTS);
const player={x:0,z:0,fx:0,fz:-1};
assert(sideOf(player,-3,0)<0&&sideOf(player,3,0)>0);
assert.equal(sideOf(player,0,0),0);

// Inspect scheduled targets and graph routing, not waveform loudness.
const param=()=>({
  value:0,setValueAtTime(x){assert(Number.isFinite(x));this.value=x;},
  setTargetAtTime(x){this.setValueAtTime(x);},cancelScheduledValues(){},
  linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}
});
const node=()=>({frequency:param(),gain:param(),Q:param(),pan:param(),threshold:param(),ratio:param(),
  knee:param(),attack:param(),release:param(),connect(to){assert(to);this.out=to;},start(){},stop(){}});
class Context{
  currentTime=1;sampleRate=44100;destination=node();state='running';
  createGain=node;createDynamicsCompressor=node;createWaveShaper=node;createOscillator=node;
  createBiquadFilter=node;createBufferSource=node;createStereoPanner=node;
  createBuffer(n,size){return {getChannelData:()=>new Float32Array(size)};}
}
globalThis.window={AudioContext:Context,addEventListener(){}};
const a=new AudioManager();
a.setVolume(0);a.setMix(saved);await a.init();
assert.equal(a.master.gain.value,0);assert.equal(a.bus.weather.gain.value,0);
a.setVolume(.42);
const drive=(id,load,extra={})=>{
  a.update(60,load,false,0,ENGINE_LEVEL[id],{id,rpm:.67,...extra});return a.snapshot();
};
for(const id of ['car','moto','scooter','van']){
  const gas=drive(id,1),coast=drive(id,0),brake=drive(id,-1,{braking:true});
  assert(gas.engineGain>brake.engineGain&&brake.engineHz===coast.engineHz);
  assert(brake.tyreGain>coast.tyreGain&&drive(id,0,{wet:1}).tyreGain>coast.tyreGain);
  assert.equal(gas.windGain,coast.windGain);
}
assert.equal(drive('moto',1,{rpm:.9}).windGain,drive('moto',0,{rpm:.35}).windGain);
assert.equal(drive('skate',1).engineGain,0);
assert.equal(a.engineGain.out,a.bus.ride);assert.equal(a.tyreGain.out,a.bus.road);
const board=new SkateSounds(a);board.update(true,{speed:9});assert.equal(board.roll.g.out,a.bus.ride);
board.update(true,{mode:'air',speed:9});assert.equal(board.levels.roll,0);
const rain=new WeatherSounds(a);rain.update({hiss:.1,roar:.1,wind:.1});assert.equal(rain.layers.hiss.g.out,a.bus.weather);
const street=new StreetSounds(a);
street.setPlaces({landmarks:[{kind:'hospital',x:0,z:0},{kind:'temple',x:20,z:10}],buildings:[]});
for(const x of [-9,9]){
  street.update(.1,player,[{x,z:0,v:5,on:true,siren:true}],'morning');
  assert.equal(Math.sign(street.sirenPan.pan.value),Math.sign(x));
  assert.equal(street.sirenPan.out,a.bus.cue);
}
const rescue={x:4,z:0,v:5,on:true,siren:true};
function tone(model){
  street.update(.1,player,[{...rescue,model}],'morning');
  return street.siren.frequency.value;
}
assert.equal(new Set(['ambulance','fire','police'].map(tone)).size,3);
street.update(.1,player,[{...rescue,halt:true}],'morning');
assert.equal(street.levels.siren,0);
assert.equal(street.places.temple.x,20);
assert.equal(street.bed.g.out,a.bus.street);
for(const id of ['car','van','moto','scooter','skate']){
  a.setScene(null,perspective(false,id));const out=drive(id,.6);
  const hz=a.engineFilter.frequency.value,edge=a.harmonicGain.gain.value;
  a.setScene(null,perspective(true,id));const inside=drive(id,.6);
  assert.equal(inside.engineHz,out.engineHz);assert.equal(a.mixer.gates.cue.gain.value,1);
  if(id==='car'||id==='van'){
    assert(inside.windGain<out.windGain&&a.engineFilter.frequency.value<hz&&a.harmonicGain.gain.value<edge);
    for(const k of ['street','people','road','weather']){
      assert(a.mixer.gates[k].gain.value<1&&a.mixer.shapes[k].frequency.value<3000);
    }
  }else{
    assert(inside.windGain>out.windGain);assert.equal(a.mixer.gates.street.gain.value,1);
  }
  a.setScene(null,'chase');assert.equal(a.mixer.gates.people.gain.value,1);
  assert.equal(a.mixer.shapes.street.frequency.value,20000);
  assert.deepEqual(a.mix,saved);
}
const cast=street.characters=new CharacterSounds(a);
const beat={type:'drum',x:-4,z:0,n:0,troupe:'gods'};
assert(!cast.play({...beat,x:48},player));assert(cast.play(beat,player));
assert(!cast.play(beat,player));a.ctx.currentTime+=.1;
assert(cast.play({...beat,troupe:'lions',n:2},player));
assert(cast.play({type:'murmur',x:2,z:1,who:9023},player));
const bike={on:true,x:4,z:0,v:8,model:'melon'};
street.update(.1,player,[{...bike,x:-8},bike],'morning');
assert.equal(cast.rider.v,bike);assert(cast.rider.pan.pan.value>0);
assert.equal(street.levels.passing,0);assert.equal(cast.rider.pan.out,a.bus.people);
a.ctx.currentTime+=2;
a.setMix({...saved,people:0});assert(!cast.play(beat,player));
street.update(.1,player,[bike,{...bike,model:'scooter'}],'morning');
assert.equal(cast.rider.g.gain.value,0);assert(street.levels.passing>0);
a.setMix(saved);a.setScene('pause');assert(!cast.play(beat,player));a.setScene(null);
// A blow in a fight and a crash further off in the same instant are both heard, each only once.
{const before=a.ctx.createBufferSource;let hits=0;a.ctx.createBufferSource=()=>{hits++;return before();};
a.impact(.2,'fist');const one=hits;a.impact(.2,'fist');assert.equal(hits,one);a.impact(.4,'street');assert.equal(hits,one*2);a.ctx.createBufferSource=before;}
// Sound that a phone has interrupted comes back with the next touch.
{let woken=0;a.ctx.resume=async()=>{woken++;};a.ctx.state='interrupted';await a.init();assert.equal(woken,1);a.ctx.state='running';await a.init();assert.equal(woken,1);}
const horn=makeHorn(a);assert(await horn.press('car'));assert.equal(await horn.press('car'),false);
for(const view of ['map','pause','ride','weather','race','result',null]){
  a.setScene(view,'cabin');a.focus(.24);
  for(const [key,gate] of Object.entries(a.mixer.gates)){
    assert.equal(gate.gain.value>0,view===null||view==='result'&&key==='cue');
  }
  assert.equal(a.bus.weather.gain.value,0);
}
a.setMix(MIX_DEFAULTS);assert.equal(a.master.gain.value,.42);
a.ctx.createStereoPanner=undefined;
a.setScene(null,'chase');assert(cast.play(beat,player));
const mono=new StreetSounds(a);
mono.update(.1,player,[{x:1,z:0,on:true,v:1,siren:true}],'night');
mono.horn({x:1,z:0},player);assert.equal(mono.sirenGain.out,a.bus.cue);
delete window.AudioContext;
const silent=new AudioManager();await silent.init();silent.setScene('map');silent.setMix(saved);
assert.equal(silent.enabled,false);
console.log('Audio mix PASS: six buses, characters, seat changes, four engines, board, weather, alerts, mute and mono fallback');
