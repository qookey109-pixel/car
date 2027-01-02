// The sky: aircraft keep to the real approach, every sort keeps to its weather and hours, the odd
// one stays rare, and nothing is asked of a phone that it cannot draw.
import assert from 'node:assert/strict';
import {RUNWAY,allowed,flying,glide,makeAloft,seen,westward} from '../src/city/aloft.js';
import {WEATHER} from '../src/city/weather.js';

const on=(w,m)=>allowed(WEATHER[w],m),DT=1/30;
for(const w in WEATHER)for(const m of ['morning','evening','night']){const a=on(w,m);assert(!(a.fire&&m!=='night')&&!(a.star&&m!=='night')&&!(a.kite&&m==='night'));if(w==='颱風')assert(Object.values(a).every(v=>!v),'nothing flies in a typhoon');if(WEATHER[w].drops[0])assert(!a.kite&&!a.pigeon&&!a.drone&&!a.fire);}
assert(on('晴','morning').jet&&on('晴','morning').kite&&on('晴','night').star&&!on('起霧','night').fire&&!on('雷雨','morning').heli);
assert(flying(600)&&!flying(1385)&&!flying(200)&&flying(1440+400));assert(seen(WEATHER.起霧)<300&&seen(WEATHER.晴)>5000);
// Over the start in 忠孝路 (980,182) a landing aircraft is some 290 m up and passes within 60 m of overhead.
{const k=RUNWAY.x-980,z=RUNWAY.z+RUNWAY.out[1]*k/-RUNWAY.out[0];assert(Math.abs(z-182)<60,String(z));assert(glide(k)>270&&glide(k)<300);}

function run({minutes,mode,weather='晴',small=false,start=550,seed=5,drive=9,spots=[]}){
  let n=seed;const random=()=>(n=(n*16807)%2147483647)/2147483647,a=makeAloft({small,random,spots,who:()=>null}),p={x:980,z:182,fx:0,fz:-1,vx:0,vz:0},c={jet:0,prop:0,heli:0,pigeon:0,egret:0,kite:0,drone:0,ufo:0,boom:0,star:0,gone:0,lights:0,most:0,strings:0};let was=false;
  for(let t=0;t<minutes*60;t+=DT){
    const yaw=t*.02;p.fx=-Math.sin(yaw);p.fz=-Math.cos(yaw);p.x+=p.fx*drive*DT;p.z+=p.fz*drive*DT;
    for(const e of a.step(DT,p,{minute:start+(t/60)%200,mode,weather:WEATHER[weather]})){if(e.type==='boom'){c.boom++;assert(e.d>100&&e.d<1200);}else c.gone++;}
    if(Math.round(t/DT)%5)continue;const kinds={};let l=0;
    a.draw({x:p.x,y:2.4,z:p.z},(k,o)=>{kinds[k]=(kinds[k]??0)+1;for(const v of ['x','y','z','yaw','pitch','roll','a','b'])assert(Number.isFinite(o[v]),k+v);assert(o.a>=0&&o.a<=1);if(o.a>.05)assert(o.y>8&&o.y<1500,k+' at '+o.y);},(x,y,z,h,m,f)=>{assert([x,y,z,m,f].every(Number.isFinite));if(f>.01)l++;},()=>c.strings++,mode==='night');
    for(const k in kinds)c[k]++;c.most=Math.max(c.most,l);assert((kinds.pigeon??0)<=(small?15:52)&&(kinds.jet??0)<=4&&(kinds.prop??0)<=4);if(l)c.lights++;
  }
  return c;
}
const day=run({minutes:30,mode:'morning',spots:[{id:3,x:960,z:160}]}),night=run({minutes:30,mode:'night',start:1230}),phone=run({minutes:30,mode:'night',start:1230,small:true}),storm=run({minutes:10,mode:'morning',weather:'颱風'}),late=run({minutes:5,mode:'night',start:1400}),years=run({minutes:600,mode:'morning'});
for(const k of ['heli','pigeon','egret','kite','drone'])assert(day[k]>0,k+' never came');assert(day.jet+day.prop>0&&day.boom===0);
assert(night.boom>40&&night.pigeon===0&&night.kite===0&&late.jet+late.prop===0);assert.equal(storm.lights+storm.pigeon+storm.egret+storm.kite+storm.heli,0);
assert(night.most<=1900&&phone.most<=420,JSON.stringify([night.most,phone.most]));
// A lucky sight: not even once in ten minutes on average, but it does come.
assert(years.gone>15&&years.gone<55,String(years.gone));assert.equal(westward(0),false);assert.equal(westward(3*1440),true);
// It leaves when somebody drives up to it.
{const a=makeAloft({random:()=>.5}),p={x:0,z:0,fx:0,fz:-1};let t=0;a.step(DT,p,{minute:600,mode:'morning',weather:WEATHER.晴});a.call.ufo(p);p.z=-100;while(a.ufo&&t<60){a.step(DT,p,{minute:600,mode:'morning',weather:WEATHER.晴});t+=DT;}assert(t<4,String(t));}
// Nothing is shown off behind a tower when there is sky beside it.
{const a=makeAloft({random:()=>.5,tops:(x,z,r)=>Math.hypot(x+5,z+70)<14+r?[{x:-5,z:-70,h:40,r:12}]:[]}),p={x:0,z:0,fx:0,fz:-1};a.step(DT,p,{minute:600,mode:'morning',weather:WEATHER.晴});a.call.ufo(p);assert(Math.abs(a.ufo.x)>20,String(a.ufo.x));}
// A rainbow comes when the rain has gone, by day only, and does not stay for ever.
{const go=(a,w,mode,sec)=>{for(let i=0;i<sec*30;i++)a.step(DT,{x:0,z:0,fx:0,fz:-1},{minute:600,mode,weather:WEATHER[w]});return a.bow;};
  const a=makeAloft({random:()=>.5});assert.equal(go(a,'晴','morning',20),0);assert.equal(go(a,'豪雨','morning',20),0);assert.equal(go(a,'晴','morning',8),1);assert.equal(go(a,'晴','morning',100),0);
  const b=makeAloft({random:()=>.5});go(b,'雷雨','night',9);assert.equal(go(b,'晴','night',9),0);const c=makeAloft({random:()=>.5});let seen=0;for(let i=0;i<90;i++)seen=Math.max(seen,go(c,'雨','evening',1));assert.equal(seen,1);}

// The same hovering saucer should move across the stereo field, then fade with distance.
{
  const sky=makeAloft({random:()=>.5}),p={x:0,z:0,fx:0,fz:-1},day={minute:600,mode:'morning',weather:WEATHER.晴};
  sky.step(DT,p,day);sky.call.ufo(p);sky.call.heli(p);
  for(let i=0;i<100;i++)sky.step(DT,p,day);
  const read=x=>sky.draw({x,y:2,z:0},()=>{},()=>{},()=>{},false);
  const a=read(-90),b=read(90),far=read(1250);
  assert(far.ufo<a.ufo*.15,'UFO must fade when the player drives away');
  assert(a.ufoPan>0&&b.ufoPan<0&&a.beam>0);
  assert(a.heliPan<0&&a.rotor>1,'approaching helicopter');
  for(let i=0;i<780;i++)sky.step(DT,p,day);
  const gone=read(0);assert(gone.heliPan>0&&gone.rotor<1&&gone.ufo===0);
}
console.log(`Sky PASS · 半小時煙火 ${night.boom} 響 · 光點最多 ${night.most}（手機 ${phone.most}）· 飛碟平均 ${Math.round(600/years.gone)} 分鐘一次`);
