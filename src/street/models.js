// Every kind of vehicle that drives round town, as plain numbers. kind says how it behaves in
// the lane rules and when it is run into (car, truck, scooter, bus); the model adds its own
// size, weight, colours, the share it has on the streets and who tends to drive it (temper.js).
// All shapes are our own (vehicles.js): no maker's design, name or badge.
const m=(kind,length,width,mass,share,paints,more={})=>({kind,length,width,mass,share,paints,top:1,odds:{},at:{},...more});
const PLAIN=[0xe9e8e3,0xb9bec3,0x2d3238,0xe9e8e3,0x7d1f24,0x3a5f8a,0x8a8f93,0x51606b];
export const MODELS=Object.freeze({
  // ---- Cars.
  sedan:m('car',4.5,1.78,1350,3,PLAIN,{name:'轎車'}),
  taxi:m('car',4.5,1.78,1350,3,[0xf2c21c],{name:'小黃計程車',odds:{hurried:4,hot:3,cheerful:3},errand:'fare',at:{main:7}}),
  hatch:m('car',3.75,1.7,1050,2,[0xc9483a,0xe9e3d0,0x4f8fa8,0xe0b23c,0x7fa58a],{name:'小車',odds:{timid:4,cheerful:2}}),
  suv:m('car',4.6,1.86,1750,2,[0xe9e8e3,0x3b4147,0x5d6b52,0x7a2f2a,0x8f969b],{name:'休旅車',odds:{calm:2}}),
  mpv:m('car',4.95,1.88,2100,2,[0x17191c,0xf0efe9,0x17191c,0x4a3f3a],{name:'阿發大廂車',odds:{calm:3,slow:2}}),
  ecar:m('car',4.65,1.86,1900,2,[0xf0f1ef,0x9fb0ba,0x27527d,0x2c3034],{name:'電動車',odds:{calm:2,dreamy:2},quiet:true}),
  supercar:m('car',4.45,1.94,1400,1,[0xd01f22,0xd01f22,0xf08a1c],{name:'赤焰跑車',top:1.25,odds:{hot:5,hurried:3},at:{lane:.05}}),
  racer:m('car',4.5,1.9,1150,1,[0x1f63c4,0xf1efe9,0x2f8f5b],{name:'賽道車',top:1.2,odds:{hurried:5,hot:2},at:{lane:.05}}),
  classic:m('car',4.1,1.6,1000,1,[0x7fb0a4,0xe8dfc4,0x8c2f2c],{name:'老爺車',top:.8,odds:{slow:6,dreamy:3}}),
  police:m('car',4.6,1.8,1500,1,[0xf1f2f0],{name:'巡邏車',odds:{calm:6,nosy:3},siren:.3}),
  wagon:m('car',4.75,1.8,1900,2,[0xe9e8e3,0xc9ced1,0x31506e,0xd9d2bd],{name:'箱型車',odds:{hurried:3},errand:'drop'}),
  ambulance:m('car',5.3,1.92,2600,1,[0xf4f4f1],{name:'救護車',top:1.2,odds:{hurried:4,calm:2},siren:.7}),
  // ---- Trucks.
  truck:m('truck',4.6,1.72,1900,4,[0x2f62a8,0x2f62a8,0xe7e4da,0x3b7f6a],{name:'小發財車',errand:'drop'}),
  boxtruck:m('truck',5.6,1.94,3300,2,[0x2f7d8c,0xd98a2b,0x5a6f9c],{name:'貨運車',top:.95,odds:{hurried:3,hot:2},errand:'drop',at:{lane:.04,market:.1}}),
  garbage:m('truck',6.3,2.1,7500,1,[0xe6b52a],{name:'垃圾車',top:.7,odds:{slow:4,calm:3},errand:'bins',at:{lane:.02,market:.05}}),
  // ---- Two wheels.
  scooter:m('scooter',1.9,.75,190,4,[0xc23b32,0x2f6fb3,0x2c2f33,0xe8e4da,0x4f9a6a,0xd98a2b],{name:'機車'}),
  retro:m('scooter',1.85,.75,190,2,[0x8fc7b5,0xf0e3c2,0xd9685a,0x9db8d6],{name:'圓圓復古速克達',top:.88,odds:{dreamy:4,cheerful:4,slow:2}}),
  sport:m('scooter',1.95,.75,195,2,[0x23262a,0xd8322a,0x3558c9,0xe9e9e6],{name:'運動速克達',top:1.18,odds:{hot:5,hurried:4}}),
  moto:m('scooter',2.1,.75,220,3,[0x1f5fae,0x8c2420,0x2a2d31,0xc9a24a],{name:'檔車',top:1.12,odds:{calm:3,hot:2}}),
  bigbike:m('scooter',2.2,.78,280,1,[0x2f8a3f,0xd8322a,0x24272b],{name:'大重機',top:1.3,odds:{hot:5,calm:2}}),
  escooter:m('scooter',1.8,.72,170,2,[0xf2f2ee,0x9ad1c9,0xf0a7b5,0x3a4148],{name:'電動機車',odds:{calm:2,timid:3},quiet:true}),
  courier:m('scooter',1.95,.75,210,3,[0x2c2f33,0x3f6fb0,0xe8e4da],{name:'外送機車',top:1.12,odds:{hurried:9,hot:2},errand:'drop'}),
  gasman:m('scooter',1.95,.85,290,1,[0x3b5f8a,0x6d7276],{name:'瓦斯行機車',top:.9,odds:{calm:4,cheerful:3},errand:'drop'}),
  // ---- Buses.
  bus:m('bus',9.8,2.36,12000,3,[0x2f8f6b,0x2f6fb3,0xc9563a],{name:'公車',odds:{calm:3,hurried:3,hot:1},errand:'stop'}),
  minibus:m('bus',7,2.08,6000,1,[0xe58a3a,0x5b8f4a],{name:'社區小巴',odds:{calm:3,cheerful:3},errand:'stop'})
});
