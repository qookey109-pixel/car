// The vehicles of the street: every model can be drawn at its own size, they all turn up, and a
// temperament shows in how somebody drives without breaking the rules of the road.
import assert from 'node:assert/strict';
import {distance} from '../src/sanchong/courses.js';
import {PART} from '../src/sanchong/meshKit.js';
import {makeKnocks} from '../src/street/knock.js';
import {MODELS} from '../src/street/models.js';
import {KINDS as FOLK} from '../src/street/cast.js';
import {TEMPERS} from '../src/street/temper.js';
import {KINDS,buildTown} from '../src/street/town.js';
import {makeTraffic,wayOf} from '../src/street/traffic.js';
import {VEHICLES} from '../src/street/vehicles.js';

// ---- Shapes.
// A body of its own only for a hatch that is up.
assert.deepEqual(Object.keys(VEHICLES).filter(id=>!id.endsWith('Open')).sort(),Object.keys(MODELS).sort());
let most=0;const parts=Object.values(PART);assert.equal(new Set(parts).size,parts.length);
for(const [id,m] of Object.entries(MODELS)){
  const b=VEHICLES[id](),p=b.position,n=p.length/3,size=[0,1,2].map(k=>{let lo=99,hi=-99;for(let i=k;i<p.length;i+=3){lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i]);}return [lo,hi];});
  assert(p.every(Number.isFinite)&&b.normal.length===n*4&&b.color.length===n*4,id);most=Math.max(most,n/3);assert(n/3<1150,`${id} ${n/3} triangles`);
  // Mirrors reach out a little; the rest is as big as what one runs into.
  assert(Math.abs(size[2][1]-size[2][0]-m.length)<.32,`${id} is ${size[2][1]-size[2][0]} long`);assert(size[0][1]-size[0][0]<m.width+.42&&size[0][1]-size[0][0]>m.width-.05,`${id} is ${size[0][1]-size[0][0]} wide`);
  assert(size[1][0]>-.06&&size[1][1]>1&&size[1][1]<(m.kind==='bus'?4.2:3.4),id);assert(KINDS[m.kind]&&m.name&&m.paints.length&&m.width<2.4);
  const has=new Set();for(let i=3;i<b.color.length;i+=4)has.add(b.color[i]);for(const q of ['HEAD','TAIL','BLINK_L','BLINK_R','PAINT'])assert(has.has(PART[q]),id+' has no '+q);assert.equal(m.kind==='scooter'||id==='cabrio',has.has(PART.JACKET),id+' and its rider');assert.equal(Boolean(m.slim)&&id!=='cart',has.has(PART.CRANK)&&has.has(PART.THIGH)&&has.has(PART.SHIN),id+' and its pedals');if(m.siren)assert(has.has(PART.LAMP_A)&&has.has(PART.LAMP_B));
}
// Plenty of each sort: cars, lorries, buses, scooters, and bicycles that keep to the kerb. Whoever
// brings food or parcels to the door comes by scooter.
{const of=f=>Object.values(MODELS).filter(f).length;assert(of(m=>m.kind==='car')>=15&&of(m=>m.kind==='truck')>=12&&of(m=>m.kind==='bus')>=5&&of(m=>m.kind==='scooter'&&!m.slim)>=8&&of(m=>m.slim)>=6);
  for(const id of ['courier','bagman'])assert.equal(MODELS[id].kind,'scooter');assert(!('courier' in FOLK));}
// ---- One long wide street, one direction watched.
const road={a:{x:0,z:900},b:{x:0,z:-900},half:7.4,look:'main',name:'x'},small={...road,half:4.2,look:'street'},DT=1/60,away={x:0,z:870,vx:0,vz:0,fx:0,fz:1};
const flat={heat:.1,haste:.4,nerve:.6,heed:.6};
function street(list,on=road){
  const life=buildTown({roads:[on]},{traffic:makeTraffic,hits:makeKnocks,vehicles:0,people:0,reach:5000});life.restart(away);
  const lane=life.graph.lanes.find(l=>l.out.z<0);
  for(const [i,o] of list.entries()){const m=MODELS[o.model??'sedan'],way=wayOf({name:'x',...flat,...o.temper});life.cars.push({id:i,kind:m.kind,model:o.model??'sedan',base:KINDS[m.kind],length:m.length,width:m.width,mass:m.mass,solid:m.kind!=='scooter',top:o.top??8*way.speed,accel:2.4*way.pull,paint:0,way,side:.5,beat:0,errand:o.errand??Infinity,siren:Boolean(o.siren),on:true,lane,link:null,plan:lane.next[0],s:o.s,v:o.v??6,
    lat:-1,goal:-1,latV:0,stun:0,dodge:0,shift:0,blocked:0,patience:0,missed:0,hx:0,hz:0,knock:null,bored:0,lag:0,halt:null,mood:null,hushed:0,yields:0,nod:0,signal:0,x:lane.path.points[0].x,z:880-o.s,fx:0,fz:-1});}
  return life;
}
const run=(life,s,each=()=>{})=>{const heard=[];for(let i=0;i<s*60;i++){heard.push(...life.step(DT,away));each(i);for(const a of life.cars)for(const b of life.cars)if(a.id<b.id&&Math.abs(a.s-b.s)<(a.length+b.length)/2-.1)assert(Math.abs(a.lat-b.lat)>(a.width+b.width)/2-.05,`${a.model} and ${b.model} overlap`);}return heard;};
{
  // Hurried goes further in the same time than slow.
  const far=t=>{const l=street([{s:20,temper:TEMPERS[t]}]);run(l,20);return l.cars[0].s;};assert(far('hurried')>far('calm')*1.1&&far('calm')>far('slow')*1.1);
  // Behind a crawling car: the hot go round sooner than the patient, and on a street with no
  // room for that they hang closer behind it.
  const passed=temper=>{const l=street([{s:60,top:2,v:2},{s:35,temper}]);let at=99;run(l,40,i=>{if(at===99&&l.cars[1].s>l.cars[0].s)at=i/60;});return at;};
  const gap=temper=>{const l=street([{s:60,top:5,v:5},{s:35,temper}],small);run(l,20);return l.cars[0].s-l.cars[1].s-4.5;};
  const hot={heat:1,haste:1},patient={heat:0,haste:.4};assert(passed(hot)+4<passed(patient)&&gap(hot)+1.5<gap(patient)&&gap(hot)>1,JSON.stringify([passed(hot),passed(patient),gap(hot),gap(patient)]));
  // A taxi stops at the kerb with its hazard lights on and moves off again; the next car gets by.
  const l=street([{model:'taxi',s:120,errand:0},{s:80,temper:TEMPERS.hurried}]);let stood=0,flashed=false,kerb=0;run(l,30,()=>{const v=l.cars[0];if(v.v<.1){stood+=DT;flashed||=v.signal===3;kerb=v.lat;}});
  assert(stood>3&&stood<14&&flashed&&kerb>2.3&&l.cars[0].v>3&&l.cars[1].s>l.cars[0].s,JSON.stringify({stood,flashed,kerb}));
  // Blue lights behind: cars draw to the side and let it by.
  const s=street([{s:100},{s:40,model:'ambulance',siren:true,top:12}]);let aside=-9;run(s,16,()=>{aside=Math.max(aside,s.cars[0].lat);});assert(aside>2&&s.cars[1].s>s.cars[0].s+10);
  // Hit by somebody: the hot-headed drive on angry and honk, the timid creep.
  const moods=['hot','timid','calm'].map(t=>{const l=street([{s:100,temper:TEMPERS[t]}]),v=l.cars[0];v.struck=true;const heard=run(l,1);return [v.mood?.name,heard.some(e=>e.type==='honk')];});assert.deepEqual(moods,[['angry',true],['shaken',false],[undefined,false]]);
  // The horn: the timid ahead move over, the hot-headed answer.
  const h=street([{s:100,temper:TEMPERS.timid},{s:60,temper:TEMPERS.hot}]);life(h);function life(l){const p={x:l.cars[1].x+3,z:l.cars[1].z+6,vx:0,vz:0,fx:0,fz:-1};run(l,.1);p.z=l.cars[0].z+12;l.hoot(p);p.z=l.cars[1].z+6;l.hoot(p);const heard=run(l,1.2);assert(l.cars[0].yields>0&&heard.some(e=>e.type==='honk'));}
}
{
  // Everything on the list turns up near the player within minutes, and no two of a kind drive alike.
  const l=buildTown({roads:[road]},{traffic:makeTraffic,vehicles:24,buses:2,people:0,reach:400}),p={x:0,z:800,vx:0,vz:0,fx:0,fz:-1};l.restart(p,1);const seen=new Set(),ways=new Set();
  for(let t=0;t<60*60*6;t++){p.z-=.2;if(p.z<-800)p.z=800;l.step(DT,p);if(t%60===0)for(const v of l.cars){seen.add(v.model);ways.add(v.way.name);}}
  // All but the fire engine, which only comes to a fire (works.mjs).
  assert.equal(seen.size,Object.values(MODELS).filter(m=>m.share).length,[...seen].join());assert(!seen.has('fire'));assert.equal(ways.size,Object.keys(TEMPERS).length);
}
console.log(`Traffic PASS · ${Object.keys(MODELS).length} models, at most ${most} triangles`);
