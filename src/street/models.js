// Every kind of vehicle that drives round town, as plain numbers. kind says how it behaves in
// the lane rules and when it is run into (car, truck, scooter, bus); the model adds its own
// size, weight, colours, the share it has on the streets and who tends to drive it (temper.js).
// All shapes are our own (vehicles.js): no maker's design, name or badge.
const m=(kind,length,width,mass,share,paints,more={})=>({kind,length,width,mass,share,paints,top:1,odds:{},at:{},...more});
const PLAIN=[0xe9e8e3,0xb9bec3,0x2d3238,0xe9e8e3,0x7d1f24,0x3a5f8a,0x8a8f93,0x51606b];
// The rider of a half-helmet scooter, once on foot: vest, shorts, slippers and half a watermelon.
const MELON={skin:0xcf9a76,hair:'crop',hairHex:0x1d1816,top:0xffffff,tint:1,sleeve:'none',belly:.035,bottom:0x3f5f8a,legs:'short',shoe:0xf1f3f3,strap:0x2b62b8,sandals:1,hat:['melon',0x6fbf4a],gear:[['quid']]};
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
  police:m('car',4.6,1.8,1500,0,[0xf1f2f0],{name:'巡邏車',odds:{calm:6,nosy:3},siren:.3}),
  wagon:m('car',4.75,1.8,1900,2,[0xe9e8e3,0xc9ced1,0x31506e,0xd9d2bd],{name:'箱型車',odds:{hurried:3},errand:'drop'}),
  ambulance:m('car',5.3,1.92,2600,0,[0xf4f4f1],{name:'救護車',top:1.2,odds:{hurried:4,calm:2},siren:.7}),
  pickup:m('car',5.04,1.86,1950,2,[0x3b4147,0xe9e8e3,0x7a2f2a,0x51606b],{name:'皮卡',odds:{calm:2,hot:2}}),
  cabrio:m('car',4.24,1.8,1250,1,[0xd8463a,0x7fb8c4,0xf0e3c2],{name:'敞篷車',odds:{cheerful:6,dreamy:3},at:{lane:.05}}),
  kei:m('car',3.3,1.48,850,2,[0xf0a7b5,0x9ad1c9,0xf2e6c0,0xe9e8e3],{name:'方塊小車',top:.9,odds:{timid:4,cheerful:4}}),
  jeep:m('car',4.06,1.68,1700,1,[0x5f6b48,0xc9a24a,0x2d3238],{name:'越野車',odds:{hot:3,calm:2}}),
  bridal:m('car',4.5,1.78,1400,1,[0xf4f4f1,0x17191c],{name:'新娘禮車',top:.8,odds:{calm:6,cheerful:4},at:{lane:.05}}),
  lesson:m('car',3.75,1.7,1050,1,[0xf4f4f1],{name:'駕訓班教練車',top:.62,odds:{timid:9,slow:4}}),
  camper:m('truck',5.8,2.04,3200,1,[0xc9685a,0x2f6f8a,0x5f8a4a],{name:'露營車',top:.85,odds:{calm:4,slow:3,cheerful:3},at:{lane:.02,market:.05,culvert:0}}),
  // ---- Trucks.
  truck:m('truck',4.6,1.72,1900,4,[0x2f62a8,0x2f62a8,0xe7e4da,0x3b7f6a],{name:'小發財車',errand:'drop'}),
  boxtruck:m('truck',5.6,1.94,3300,2,[0x2f7d8c,0xd98a2b,0x5a6f9c],{name:'貨運車',top:.95,odds:{hurried:3,hot:2},errand:'drop',at:{lane:.04,market:.1}}),
  garbage:m('truck',6.3,2.1,7500,0,[0xe6b52a],{name:'垃圾車',top:.7,odds:{slow:4,calm:3},errand:'bins',at:{lane:.02,market:.05}}),
  // Share 0: none of the ordinary traffic. Sent when there is something for them to do (fire.js,
  // rescue.js, police.js) or at their hours (sanitation.js).
  fire:m('truck',7,2.16,9000,0,[0xc8201f],{name:'消防車',top:1.15,odds:{hurried:4,calm:3},siren:1,at:{lane:.01,market:.02,culvert:0}}),
  mixer:m('truck',7.4,2.12,12000,1,[0x2f7f5a,0xd98a2b,0x3a5f8a],{name:'水泥預拌車',top:.8,odds:{slow:3,calm:3,hot:1.5},at:{lane:.01,market:.02,culvert:0}}),
  dump:m('truck',7,2.28,11000,1,[0x3a5f8a,0xb5402f,0x5a6f4a],{name:'砂石車',top:.92,odds:{hot:4,hurried:3},at:{lane:.01,market:.02}}),
  tow:m('truck',6.6,2,5200,0,[0xe88a2c,0xe6c02a],{name:'拖吊車',odds:{calm:3,nosy:3},errand:'drop',at:{lane:.02,market:.05}}),
  recycle:m('truck',6,1.98,4200,0,[0x3f8a4a,0x4f7f9c],{name:'資源回收車',top:.72,odds:{slow:4,cheerful:3},errand:'bins',at:{lane:.04,market:.1}}),
  // Parks, opens its hatch and sells (errands.js).
  snack:m('truck',5.2,2.1,2800,2,[0xe88fa8,0x6fbfb0,0xf2c65a],{name:'行動餐車',top:.8,odds:{cheerful:6,slow:2},errand:'sell',at:{main:6,lane:.05,culvert:0}}),
  tanker:m('truck',6.8,2.04,9500,1,[0x3f8fb0,0x4f9a5a],{name:'灑水車',top:.6,odds:{slow:5,calm:4},at:{lane:.01,market:.02}}),
  float:m('truck',6.4,2.14,4500,0,[0xc8322f,0x7a3fa0],{name:'廟會花車',top:.55,odds:{cheerful:9,slow:3},at:{lane:.02,market:.2,culvert:0}}),
  // ---- Two wheels.
  scooter:m('scooter',1.9,.75,190,4,[0xc23b32,0x2f6fb3,0x2c2f33,0xe8e4da,0x4f9a6a,0xd98a2b],{name:'機車'}),
  retro:m('scooter',1.85,.75,190,2,[0x8fc7b5,0xf0e3c2,0xd9685a,0x9db8d6],{name:'圓圓復古速克達',top:.88,odds:{dreamy:4,cheerful:4,slow:2}}),
  sport:m('scooter',1.95,.75,195,2,[0x23262a,0xd8322a,0x3558c9,0xe9e9e6],{name:'運動速克達',top:1.18,odds:{hot:5,hurried:4}}),
  tuned:m('scooter',1.95,.75,190,3,[0xe0457a,0x1f9ad6,0xf2f0ea,0x6a3fb0,0x2fb05a],{name:'改裝機車',top:1.22,odds:{hot:9,cheerful:3,timid:0}}),
  // Half a helmet, betel nut in the cheek; dare: how often a red light is no reason to stop.
  melon:m('scooter',1.9,.75,195,3,[0xe8e4da,0x2c2f33,0x2f6fb3,0xc23b32],{name:'瓜皮帽騎士',top:1.08,odds:{hot:5,hurried:4,cheerful:3,timid:0},dare:.8,shirts:[0xf3f2ec,0xf3f2ec,0xe9e6dc,0x2b2d33],helmets:[0x6fbf4a],wears:MELON}),
  moto:m('scooter',2.1,.75,220,3,[0x1f5fae,0x8c2420,0x2a2d31,0xc9a24a],{name:'檔車',top:1.12,odds:{calm:3,hot:2}}),
  bigbike:m('scooter',2.2,.78,280,1,[0x2f8a3f,0xd8322a,0x24272b],{name:'大重機',top:1.3,odds:{hot:5,calm:2}}),
  escooter:m('scooter',1.8,.72,170,2,[0xf2f2ee,0x9ad1c9,0xf0a7b5,0x3a4148],{name:'電動機車',odds:{calm:2,timid:3},quiet:true}),
  courier:m('scooter',1.95,.75,210,4,[0x2c2f33,0x3f6fb0,0xe8e4da],{name:'外送機車',top:1.12,odds:{hurried:9,hot:2},errand:'drop'}),
  bagman:m('scooter',1.95,.75,205,3,[0x2c2f33,0xe8e4da,0x8c2420],{name:'外送機車',top:1.12,odds:{hurried:9,hot:2},errand:'drop'}),
  duo:m('scooter',1.95,.75,260,3,[0x4f9a6a,0x2f6fb3,0xe8e4da,0xc23b32],{name:'雙載機車',top:.95,odds:{cheerful:4,calm:2}}),
  family:m('scooter',1.95,.75,290,1,[0x3a4148,0xd98a2b],{name:'全家福機車',top:.78,odds:{calm:5,timid:4}}),
  doggy:m('scooter',1.95,.75,205,1,[0xe8e4da,0x9ad1c9],{name:'載狗機車',top:.88,odds:{cheerful:6,calm:2}}),
  post:m('scooter',1.95,.8,230,1,[0x2f8a57],{name:'郵差機車',top:.9,odds:{calm:5,cheerful:3},errand:'mail',anywhere:true,shirts:[0x2f8a57],helmets:[0x1f6a42]}),
  patrol:m('scooter',2.12,.8,300,0,[0xf1f2f0],{name:'巡邏機車',odds:{calm:6,nosy:3},siren:.3}),
  cart:m('scooter',1.32,.68,160,1,[0xc23b32,0x2f6fb3],{name:'電動代步車',top:.3,odds:{slow:8,calm:3},quiet:true,slim:true,at:{main:.6}}),
  // Bicycles keep to the kerb and let the rest go by.
  share:m('scooter',1.75,.56,95,4,[0xf1ead6,0xf1ead6,0xdfe9ea],{name:'公共腳踏車',top:.46,odds:{cheerful:2,dreamy:2},quiet:true,slim:true,at:{main:1.8,lane:1.6}}),
  lady:m('scooter',1.75,.56,95,2,[0xc9685a,0x5f8fa8,0x7a9a6a,0xe8dcc0],{name:'淑女車',top:.36,odds:{slow:4,calm:3,nosy:2},quiet:true,slim:true,at:{main:1.2,lane:2}}),
  race:m('scooter',1.75,.56,85,2,[0xd8322a,0x1f63c4,0xd6f25a,0x24272b],{name:'公路車',top:.8,odds:{hurried:4,hot:3},quiet:true,slim:true,at:{main:3,lane:.4}}),
  mama:m('scooter',1.75,.56,115,1,[0x9ad1c9,0xf0a7b5],{name:'親子腳踏車',top:.36,odds:{calm:5,timid:3},quiet:true,slim:true,at:{main:1,lane:2}}),
  pupilbike:m('scooter',1.75,.56,80,2,[0x3f8fd0,0xe0483a,0x3f8a5a],{name:'學生腳踏車',top:.48,odds:{cheerful:4,dreamy:3},quiet:true,slim:true,at:{main:1.4,lane:2}}),
  trike:m('scooter',2.4,.9,170,1,[0x4f7f5a,0x3a5f8a],{name:'回收三輪車',top:.28,odds:{slow:9,calm:3},quiet:true,slim:true,errand:'bins',at:{main:.7,lane:2}}),
  gasman:m('scooter',1.95,.85,290,1,[0x3b5f8a,0x6d7276],{name:'瓦斯行機車',top:.9,odds:{calm:4,cheerful:3},errand:'drop'}),
  // ---- Buses.
  bus:m('bus',9.8,2.36,12000,3,[0x2f8f6b,0x2f6fb3,0xc9563a],{name:'公車',odds:{calm:3,hurried:3,hot:1},errand:'stop'}),
  decker:m('bus',9.4,2.36,13000,1,[0xc8322f,0xe0a03a],{name:'雙層觀光巴士',top:.85,odds:{cheerful:5,calm:3},errand:'stop'}),
  coach:m('bus',10.2,2.38,13500,1,[0x7a3fa0,0x1f7fb0,0xd8463a],{name:'遊覽車',odds:{hurried:3,cheerful:3}}),
  school:m('bus',5.2,1.96,3000,1,[0xe88a2c,0x3f8fd0],{name:'娃娃車',top:.8,odds:{calm:7,timid:2},errand:'stop'}),
  minibus:m('bus',7,2.08,6000,1,[0xe58a3a,0x5b8f4a],{name:'社區小巴',odds:{calm:3,cheerful:3},errand:'stop'})
});
