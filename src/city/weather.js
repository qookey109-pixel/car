// The weathers of the open city as plain numbers: how far one sees, how the light and
// the road change, what falls, and how the car behaves. No drawing in here.
//
// grey: how much the sky turns to `tone`; dim/sun: light taken from sky and sun; lamps: how
// dark a day gets, 0..1; sight: share of the usual view, cap: metres at most; damp: road colour;
// wet: shine on the road; veil: how far cloud detail and the hills are swallowed;
// storm: heavy cloud; drops: rain lines on a computer and on a phone; fall m/s; long: metres;
// slick: grip lost, 0..1; wind: side push in m/s²; crowd: share of the usual traffic.
const FAIR={grey:0,tone:0x9aa6ad,dim:0,sun:0,lamps:0,sight:1,cap:1e9,damp:0,wet:0,veil:0,storm:0,drops:[0,0],fall:17,long:.7,ink:.35,slant:0,slick:0,wind:0,crowd:1,thunder:false,leaves:false,sound:{hiss:0,roar:0,wind:0}};
const kind=v=>Object.freeze({...FAIR,...v});
export const WEATHER=Object.freeze({
  晴:kind({name:'晴',icon:'☀️',note:'看得最遠，路面抓得最牢'}),
  多雲:kind({name:'多雲',icon:'⛅',note:'光線柔一點，開起來跟晴天一樣',grey:.34,dim:.07,sun:.34,sight:.8,damp:.45,storm:.15}),
  起霧:kind({name:'起霧',icon:'🌫️',note:'只看得到前面一小段路',grey:.96,tone:0xc3cacb,dim:.12,sun:.8,lamps:.3,cap:112,damp:.4,wet:.2,veil:1,slick:.1}),
  雨:kind({name:'小雨',icon:'🌦️',note:'路面微濕，煞車要早一點',grey:.75,dim:.15,sun:.75,lamps:.4,sight:.8,damp:1,wet:.6,storm:.4,drops:[700,560],slick:.35,sound:{hiss:.036,roar:0,wind:0}}),
  豪雨:kind({name:'豪雨',icon:'🌧️',note:'看不遠、路很滑，過彎要慢',grey:.92,tone:0x7b878e,dim:.3,sun:.94,lamps:.55,cap:170,damp:1,wet:1,veil:.55,storm:.8,drops:[2400,1200],fall:24,long:1.5,ink:.6,slant:.12,slick:.75,sound:{hiss:.055,roar:.17,wind:0}}),
  雷雨:kind({name:'雷雨',icon:'⛈️',note:'天色很暗，有閃電和雷聲',grey:.95,tone:0x434d5c,dim:.55,sun:.98,lamps:.85,sight:.72,damp:1,wet:.9,veil:.15,storm:1,drops:[1700,900],fall:22,long:1.1,ink:.45,slant:.18,slick:.6,thunder:true,sound:{hiss:.05,roar:.14,wind:.1}}),
  颱風:kind({name:'颱風天',icon:'🌀',note:'強風會把車吹歪，路上人車很少',grey:.94,tone:0x77807a,dim:.3,sun:.95,lamps:.55,cap:200,damp:1,wet:1,veil:.4,storm:.9,drops:[2200,1100],fall:20,long:1.5,ink:.5,slant:1,slick:.7,wind:5,crowd:.3,leaves:true,sound:{hiss:.05,roar:.15,wind:.55}})
});
export const weatherOf=id=>Object.hasOwn(WEATHER,id)?id:'';

// Weather by the clock, a new one every three hours: mist before the morning rush, a
// thunderstorm after noon, a clear evening on the first day; later days shift along.
const SKIES=['多雲','晴','晴','起霧','晴','雨','雷雨'];
export const weatherAt=(minute,seed=0)=>{const s=SKIES[(Math.floor(minute/180)*5+seed)%SKIES.length];return s==='雨'&&seed%3===2?'豪雨':s;};
// Said once when the clock brings it.
export const TURNS=Object.freeze({起霧:'起霧了，看不遠',雨:'下小雨了，路有點滑',豪雨:'下豪雨了，開慢一點',雷雨:'雷陣雨來了，路會滑'});

// Tyres on a wet road: the car slides wider, stops later and pulls away a little softer.
// Top speed stays, and a dry road returns the ride's own numbers untouched.
export function wetDrive(drive,{slick}){
  if(!slick)return {...drive};
  const toward=(v,end)=>v+(Math.max(v,end)-v)*slick;
  return {...drive,lateralFriction:toward(drive.lateralFriction,.94),driftFriction:toward(drive.driftFriction,.98),brake:drive.brake*(1-.32*slick),acceleration:drive.acceleration*(1-.14*slick)};
}

// The wind of a typhoon day at a moment in seconds: strength 0..1 and where it blows to.
export function gustAt(t){
  const k=.5+.28*Math.sin(t*.47)+.16*Math.sin(t*1.13+1.7)+.1*Math.sin(t*2.9+.4),a=.7+.35*Math.sin(t*.061);
  return {k:Math.max(0,Math.min(1,k)),x:Math.cos(a),z:Math.sin(a)};
}

// How far a drop drifts for each metre it falls. The dry ground under a roof goes by k = .5,
// the usual wind of the day, so its edge does not wander with every gust.
export const leanOf=(w,wind,k=wind.k)=>{const l=w.slant*(w.wind?.45+.75*k:1);return {x:wind.x*l,z:wind.z*l};};

// Lightning: one soft swell of light at a time, never closer than GAP seconds, so nothing on
// screen flickers. Thunder follows after the time sound would take, shortened.
export const GAP=6;
export function makeStorm(random=Math.random){
  let wait=3,age=1e9,far=0;const thunder=[];
  const strike=()=>{age=0;far=random();wait=GAP+random()*8;thunder.push({in:.35+far*2.8,near:1-far});return {far,turn:random()*2-1,shape:Math.floor(random()*3)};};
  return {
    strike,
    // Returns what started in this step: {bolt} and {thunder}, each when due.
    update(dt,on){
      const out={};age+=dt;
      for(const t of thunder)t.in-=dt;
      if(thunder[0]?.in<=0)out.thunder=thunder.shift().near;
      if(on&&(wait-=dt)<=0)out.bolt=strike();
      // Out of the storm nothing lingers: no late flash, no late thunder.
      if(!on){wait=Math.max(wait,3);age=1e9;thunder.length=0;}
      return out;
    },
    // Light of the current stroke, 0..1: up in a blink, then a slow fade.
    get glow(){return age>2?0:(age<.06?age/.06:Math.exp(-(age-.06)*3.6))*(1-far*.45);},
    get age(){return age;}
  };
}
