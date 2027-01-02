// Who is out on the street and what they are like: some sixty kinds of people from 三重 and
// 蘆洲, each person with clothes and a temperament of their own, and what they do about a horn,
// a near miss, a fall, the rain and each other. Plain numbers only, so it runs under node;
// town.js moves them, poses.js bends them, crowd.js draws them.
// Uniforms, team and company colours are made up; nobody here is a real person.
import {temperOf} from './temper.js';
import {strideRate} from './poses.js';
import {makeGore} from './gore.js';
import {during,onWorkdays} from '../city/clock.js';

const SKIN=[0xf0c4a4,0xe8b693,0xdca983,0xf4d0b5,0xcf9a76],DARK=[0x1d1816,0x241c1a,0x2f221c,0x191a1f],DYED=[0x6b4228,0x8a5a33,0x4a2c3c,0x2f221c,0x1d1816],HAIR=[...DARK,...DARK,0x3a2a22,0x4a3226,0x6b4228,0x8a5a33,0xa98a66,0xa98a66,0xc9a24a,0x7c7092,0xb8607c,0x3f6f9a],PLAIN=new Set(['student','junior','pupil','kid','scout','soldier','guard','firefighter','postie','nurse','steward','monk','baseball']),GREY=[0x9a9a98,0xc4c3bf,0x6f6d6b,0xdad8d2];
const COATS=[0xf2c12b,0x27478f,0xe77fa6,0x2f8f63,0x7a5aa8,0xcf3b34,0xa9d4e6],BROLLY=[0x2b2f36,0x274a86,0xb8323c,0x3f8f7a,0xe5b53a,0x8d6bb0,0xe88fa8,0x5d6468];
const dice=id=>{let a=Math.imul(id+7,0x6d2b79f5)>>>0;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};};
const JEANS=[0x34476b,0x26344f,0x5a7396,0x2b2d33,0x8a7f6c],TEES=[0xd9628a,0x3f6fb0,0xe8e2d5,0x4b4f57,0xd8a53a,0x5b9a8b,0xb0463b,0x8f7fb6,0xf0c9b8,0x6fa3c8,0x2b2d33,0xf2f0ea];

// look(r, one, w) dresses them: r() is a die, one(list) picks, w says whether it is a woman.
// women: share of them. pace in m/s. still: stands and does something. carry: how the arms are
// held on the way. does: things done now and then, [act, seconds, stops for it].
// near: landmarks they gather round; spot: 'market' keeps them to the market lanes.
// rain: 'umbrella', 'poncho' or 'none' (they stand under a roof). odds: temperaments.
const postman=more=>({top:0x2f8a57,sleeves:0x2f8a57,sleeve:'short',bottom:0x25463a,shoe:0x1d1f23,hat:['cap',0x1f6a42,{badge:0xf2c65a}],gear:[['collar',0x1f6a42],['chest',0xf2c65a],['satchel',0x1f6a42,0xf2c65a],['envelope'],['belt',0x1d1f23],['letters',0]],...more});
// Off his scooter for a moment (errands.js).
export const POSTMAN=Object.freeze(postman({skin:0xdca680,hair:'crop',hairHex:0x1d1816,hat:['helmet',0x1f6a42]}));
export const KINDS=Object.freeze({
  passer:{women:.5,pace:1.2,look:(r,one,w)=>({hair:w?one(['bob','long','pony','bun']):one(['short','crop']),top:one(TEES),bottom:w&&r()<.35?one([0x3f4a5e,0xc9a88a,0x7d3b46]):one(JEANS),legs:w&&r()<.35?'skirt':r()<.25?'short':'long',hem:.42,shoe:one([0xe9e6df,0x2b2d33,0x8b5a3c]),untucked:r()<.6,glasses:r()<.25?0x2a2a2e:0,gear:r()<.3?[['stripes',0xf2f0ea]]:r()<.3?[['pack',one([0x3c4a5e,0x7a4a3a,0x2b2d33])]]:w?[['handbag',one([0x9a5b3c,0x2b2d33,0xd8b48a])]]:[]}),does:[['phone',9,0],['look',3,0]]},
  baseball:{women:.25,pace:1.35,still:.55,carry:'bat',idle:'bat',near:['park','school'],odds:{cheerful:3,hot:1.5,slow:.2},look:(r,one,w)=>{const c=one([0x1f4f9a,0xb5302c]);return {hair:w?'pony':'crop',top:0xf4f3ee,sleeves:c,bottom:0xf4f3ee,socks:c,sockTop:.42,shoe:0x1d1f23,hat:['cap',c,{badge:0xf4f3ee}],gear:[['pinstripes',c],['number',c,1+Math.floor(r()*68)],['belt',0x1d1f23],['bat',one([0xc89a5e,0x8b5a34])],['mitt',0x8a4f2c]]};},does:[['stretch',3,1]]},
  // Senior high: pale shirt with a collar, a flat canvas bag across the shoulder with the school's mark.
  student:{women:.5,pace:1.2,minor:1,near:['school','mrt'],carry:'',odds:{dreamy:3,cheerful:3,hot:.5},look:(r,one,w)=>{const c=one([0x24365c,0x24365c,0x3f5a46]);return {hair:w?one(['pony','bob','long']):one(['crop','short']),top:one([0xf6f6f2,0xcfe0ee]),bottom:w?c:0x2f3a50,legs:w?'skirt':'long',hem:.46,flare:.2,socks:0xf4f4f0,sockTop:.27,shoe:0x1b1c20,glasses:r()<.45?0x22242a:0,gear:[['collar',w?c:0xf6f6f2],['chest',c],w?['tie',0x9c2f3a]:['buttons',0xd5d5cf],['belt',0x1b1c20],['schoolbag',c,0xf2ecd8],...(r()<.4?[['pack',0x2b2f38,0xe0c25a]]:[])]};},does:[['cram',9,0],['phone',8,0],['laugh',2.4,1]]},
  // College: a letter jacket with pale sleeves, headphones, a rucksack, and always something to drink.
  college:{women:.45,pace:1.1,near:['mrt','night'],carry:'cup',odds:{dreamy:4,calm:2,hurried:.4},look:(r,one,w)=>{const c=one([0x7a2434,0x1f3f6a,0x2f5f4a,0xc9822f]);return {hair:w?one(['long','bob']):'short',hairHex:one(DYED),top:c,sleeves:0xefe6d2,sleeve:'long',cuffs:c,loose:.016,untucked:1,bottom:one(JEANS),shoe:0xf0eee8,hat:['phones',one([0xe9e6df,0x2b2d33,0xc23b32])],gear:[['shirtfront',0xf4f3ee],['letter',0xf2e3b4],['pack',one([0x2b2d33,0x4a5a78,0x8a7f6c]),c],['cup',one([0xe9b7c4,0xc98a45,0x8fc7a0]),w?1:0]]};},does:[['phone',12,0],['yawn',2.6,1],['laugh',2.4,1]]},
  ol:{women:1,pace:1.45,near:['mrt'],carry:'handbag',odds:{hurried:3,hot:1.5,slow:.2},look:(r,one)=>({hair:one(['long','bun','bob']),hairHex:one(DYED),top:one([0xf3efe8,0xe3c9cf,0xcfdbe6]),sleeve:'long',bottom:one([0x2a2d36,0x4a3f4a,0x6b6f78]),legs:'skirt',hem:.55,flare:.165,tights:0xc99d80,shoe:one([0x1c1c20,0x9b2f38]),heels:1,tight:1,gear:[['collar',0xf3efe8],['lanyard',0x3f6fb0],['handbag',one([0x8b3a3f,0x22242a,0xc79a63])]]}),does:[['phone',6,0],['watch',1.8,1]]},
  office:{women:0,pace:1.5,near:['mrt'],carry:'briefcase',odds:{hurried:4,calm:1.5,cheerful:.5},look:(r,one)=>{const c=one([0x2b3242,0x3b3e45,0x4a4038]);return {hair:'short',top:0xf2f3f2,sleeves:c,sleeve:'long',cuffs:0xf2f3f2,bottom:c,shoe:0x17181b,sole:0x17181b,glasses:r()<.5?0x22242a:0,gear:[['jacket',c],['collar',0xf2f3f2],['tie',one([0x9c2f3a,0x2f5c9a,0x3f7a5a])],['briefcase',one([0x5a3a26,0x22242a])]]};},does:[['watch',2,1],['phone',5,0]]},
  // The postman, green from cap to saddlebag; on the scooter he stops at people's letterboxes (errands.js).
  postie:{women:.3,pace:1.3,carry:'books',odds:{calm:3,cheerful:2,dreamy:.2},look:(r,one,w)=>postman({hair:w?'bun':'crop'}),does:[['letter',4.5,1],['hello',1.6,0]]},
  // A teacher: cardigan over a pale shirt, glasses, a pass round the neck, books and a pile of test papers.
  teacher:{women:.6,pace:1.1,near:['school'],carry:'books',odds:{calm:4,nosy:2,hot:.8},look:(r,one,w)=>{const c=one([0x6d5a7a,0x4f6b58,0x8a5a4a]);return {hair:w?one(['bob','bun']):'short',hairHex:one([...DARK,...GREY]),top:w?c:0xf0ece0,sleeves:c,sleeve:'long',bottom:w?0x59606b:0x6b6252,legs:w?'skirt':'long',hem:.36,flare:.2,shoe:0x3a2a22,glasses:0x3a2a22,gear:[...(w?[['shirtfront',0xf0ece0]]:[['jacket',c]]),['collar',0xf0ece0],['lanyard',0xc8322f],['books',0x2f6f8a,0xc9543f,w?1:0],['papers',w?1:0]]};},does:[['mark',5,1],['point',2.4,1],['look',2.5,1],['headshake',1.6,0]]},
  granny:{women:1,pace:.8,near:['temple','night'],carry:'trolley',odds:{slow:5,nosy:3,cheerful:2,hurried:.2},tall:.9,stoop:.2,look:(r,one)=>{const c=one([0x8f4a6b,0x5a6fa0,0x4f7f74]);return {hair:'perm',hairHex:one(GREY),top:c,bottom:0x3a3a44,loose:.012,untucked:1,belly:.02,shoe:0x4a3a34,gear:[['flowers',0xf2d9c8,0xe8b04a],['trolley',one([0xb8323c,0x2f6f8a,0x3f7a4a])]]};},does:[['back',3,1],['look',2.5,1]]},
  uncle:{women:0,pace:.9,near:['park','temple'],carry:'behind',odds:{calm:4,slow:3,nosy:2,timid:.2},stoop:.06,look:(r,one)=>({hair:r()<.55?'bald':'crop',hairHex:one(GREY),top:0xf3f2ec,sleeve:'none',belly:.045,bottom:one([0x4f5a68,0x6b6252,0x3a4a5e]),legs:'short',shoe:0xf1f3f3,strap:0x2b62b8,sandals:1,gear:r()<.5?[['towel',0xf3f2ec]]:[]}),does:[['stretch',3.5,1],['peek',4,1]]},
  vendor:{women:.5,pace:1,still:1,spot:'market',idle:'hawk',rain:'none',odds:{cheerful:4,hot:2,timid:.1,dreamy:.2},look:(r,one,w)=>({hair:w?one(['bun','perm']):'crop',top:one([0xb0463b,0x4f7f74,0xd8a53a]),bottom:0x3a3f4a,belly:.02,shoe:0x2f5c9a,sole:0x2f5c9a,hat:r()<.6?['sun',0xe2cf9a,{}]:null,gear:[['apron',one([0x2f6f4a,0x274a86,0x9c2f3a]),0xe0c25a]]}),does:[]},
  cook:{women:.35,pace:1,still:1,spot:'market',idle:'stir',rain:'none',odds:{hot:3,calm:2},look:(r,one,w)=>({hair:w?'bun':'crop',top:0xf6f5f0,sleeve:'long',bottom:0x4a4f57,belly:.03,shoe:0x1d1f23,hat:['chef',0xfaf9f5],gear:[['apron',0xf0eee6,0xb0463b],['collar',0xb0463b],['buttons',0x2b2d33]]}),does:[['folded',5,1]]},
  drinks:{women:.6,pace:1.15,still:.6,idle:'sip',carry:'cup',near:['mrt','night','school'],odds:{cheerful:4},look:(r,one,w)=>({hair:w?'pony':'short',hairHex:one(DYED),top:0xf2f0ea,bottom:0x2b2d33,shoe:0xe9e6df,hat:['visor',0x2f9a8a],gear:[['apron',0x2f9a8a,0xf2c65a],['cup',0xe9b7c4,w?1:0]]}),does:[['hello',2.2,1]]},
  runner:{women:.45,pace:2.7,jog:1,near:['park'],carry:'',odds:{hurried:2,cheerful:3,slow:0,dreamy:.4},look:(r,one,w)=>{const c=one([0xe0553a,0x35b0a0,0xd6e04a,0xe06fa0]);return {hair:w?'pony':'crop',top:c,sleeve:'none',bottom:0x23262c,legs:'short',shoe:one([0xd6f25a,0xf27a4a,0x5ac8f2]),socks:0xf4f4f0,sockTop:.16,hat:['band',0xf4f4f0],gear:[]};},does:[['pant',4,1],['stretch',3,1]]},
  worker:{women:.1,pace:1.1,carry:'toolbox',odds:{calm:2,hot:2,cheerful:1.5,timid:.2},look:(r,one,w)=>({hair:w?'pony':'crop',top:one([0x51657a,0x6b6252,0x4a4f57]),sleeve:'long',bottom:0x46505e,shoe:0x7a5230,sole:0x2a2320,gloves:0xd8c9a0,hat:['hard',one([0xf2c12b,0xf4f3ee,0xe8772e])],gear:[['vest',0xf2742c,0xe9edc0],['belt',0x5a3a26],['toolbox',0xc23b32]]}),does:[['stretch',3,1],['look',2.5,1]]},
  nurse:{women:.7,pace:1.5,near:['hospital'],carry:'board',odds:{hurried:3,calm:3,hot:.4},look:(r,one,w)=>{const c=one([0x5fb0a8,0x6f9fd0,0xe3a3b3]);return {hair:w?'bun':'short',top:c,bottom:c,untucked:1,loose:.008,shoe:0xf4f4f0,mask:r()<.6?0xcfe6ee:0,gear:[...(r()<.45?[['coat',0xfafaf7]]:[]),['scope'],['board',0x8d9499,w?1:0]]};},does:[['watch',1.6,1]]},
  guide:{women:.6,pace:1,still:1,corner:1,idle:'direct',near:['school','mrt'],rain:'poncho',odds:{calm:3,nosy:2,hot:1.2,timid:.1,dreamy:0},look:(r,one,w)=>({hair:w?'bob':'crop',hairHex:one([...GREY,...DARK]),top:0x3d5a80,sleeve:'long',bottom:0x2b3242,shoe:0x1d1f23,gloves:0xf6f6f2,hat:['cap',0xf2c12b],gear:[['vest',0xe9e04a,0xd9dde0],['whistle',0xd9486a],['flag',0xf2c12b,0xd8372f]]}),does:[]},
  cleaner:{women:.5,pace:.9,still:.5,idle:'sweep',carry:'broom',rain:'poncho',odds:{calm:4,slow:2},look:(r,one,w)=>({hair:w?'bun':'crop',top:0x2f7a5a,sleeve:'long',bottom:0x2f3a40,shoe:0x3a3a3e,gloves:0xe88fa8,hat:['cone',0xd8b878],gear:[['vest',0xe8772e,0xe9edc0],['broom',0x4f8a3f]]}),does:[['sweep',8,1],['back',2.5,1]]},
  tourist:{women:.5,pace:.95,near:['temple','night','palace','mrt'],carry:'',odds:{nosy:6,dreamy:3,cheerful:3,hot:.1,hurried:.2},look:(r,one,w)=>({hair:w?'long':'short',hairHex:one(DYED),top:one([0x5aa0c0,0xe0a03a,0xc96f8a]),bottom:0xc2ae88,legs:'short',shoe:0x7a5a3a,socks:0xe9e6df,sockTop:.22,hat:['sun',one([0xe9dcc0,0x8fa06a]),{}],gear:[...(r()<.5?[['flowers',0xf2f0ea,0xf2c65a]]:[]),['bigpack',one([0x3f7a6a,0xb8523c,0x4a5a8a]),0x8a7f6c],['camera']]}),does:[['photo',5,1],['look',3.5,1]]},
  dancer:{women:.5,pace:1.25,still:.75,idle:'dance',near:['mrt','park','night'],odds:{cheerful:5,hot:1.5},look:(r,one,w)=>({hair:w?'long':'short',hairHex:one([0x8a5a33,0xc9a24a,0x9c3f5a,0x1d1816]),top:one([0xe0553a,0xf2f0ea,0x2b2d33,0xf2c12b]),loose:.024,untucked:1,bottom:one([0x4a5a3a,0x2b2d33,0x8a7f6c]),shoe:0xf4f4f0,hat:one([['beanie',0x2b2d33],['cap',0xb0463b,{flip:true}],['cap',0x2b2d33,{flip:true}]]),gear:[]}),does:[]},
  hooper:{women:.2,pace:1.4,still:.8,idle:'dribble',near:['park','school'],odds:{cheerful:3,hot:2},look:(r,one,w)=>{const c=one([0xd9532f,0x3f6fb0,0x6a4fa0]);return {hair:w?'pony':'crop',top:c,sleeve:'none',untucked:1,loose:.012,bottom:c,legs:'short',shoe:0xf2f0ea,socks:0xf4f4f0,sockTop:.26,hat:['band',0xf4f4f0],gear:[['number',0xf6f3e8,1+Math.floor(r()*98)],['ball',0xd8742c]]};},does:[]},
  taichi:{women:.5,pace:.85,still:1,idle:'taichi',near:['park','temple'],odds:{calm:6,slow:3,hot:.1,hurried:0},look:(r,one,w)=>({hair:w?'bob':'crop',hairHex:one(GREY),top:0xf6f5f0,sleeve:'long',loose:.02,untucked:1,bottom:0xf6f5f0,shoe:0x1d1f23,sole:0xf4f4f0,gear:[['buttons',0x2b2d33]]}),does:[]},
  mechanic:{women:.1,pace:1.1,still:.7,idle:'fix',carry:'',odds:{hot:2,calm:2,cheerful:1.5},look:(r,one,w)=>({hair:w?'pony':'short',top:0x35567f,sleeve:'short',bottom:0x35567f,shoe:0x2a2320,gloves:0x3a3d42,gear:[['belt',0x22262a],['chest',0xf2c65a],['pouch',0x5a3a26],['wrench']]}),does:[['dust',2.4,1]]},
  mover:{women:.1,pace:1.05,carry:'carton',odds:{hurried:2,hot:1.5,calm:1.5,timid:.3},look:(r,one,w)=>({hair:w?'pony':'crop',top:one([0x4f7f74,0x8a5a4a,0x4b5f8a]),bottom:0x4a4438,shoe:0x7a5230,gloves:0xe9e6df,gear:[['towel',0xf3f2ec],['belt',0x22262a],['carton',0xb98a55]]}),does:[]},
  pilgrim:{women:.5,pace:1.05,near:['temple'],carry:'flag',odds:{calm:4,cheerful:3,hot:.1},look:(r,one,w)=>({hair:w?'bob':'crop',hairHex:one([...GREY,...DARK]),top:0xe8772e,sleeve:'long',untucked:1,bottom:0x2b2d33,shoe:0xf0eee8,hat:['cone',0xe0c287],gear:[['strap',0xb0302c],['satchel',0xe2b93c,0xb0302c],['towel',0xf6d9a0],['flag',0xb8302c,0xf2c12b]]}),does:[['bow',2.6,1]]},
  busker:{women:.4,pace:1,still:1,idle:'strum',near:['mrt','night','park'],odds:{cheerful:3,dreamy:3},look:(r,one,w)=>({hair:w?'long':'bob',hairHex:one(DYED),top:one([0x7a3b3f,0x4f6b58,0xc9a24a]),sleeve:'long',untucked:1,bottom:one(JEANS),shoe:0x6b4428,beard:!w&&r()<.5?0x3a2a22:0,hat:r()<.5?['sun',0x6b5340,{band:0x2a1f1a}]:['beanie',0x8c3a3a],gear:[...(r()<.5?[['check',0xe6d9b8]]:[]),['guitar',0xc98a45]]}),does:[]},
  guard:{women:.15,pace:.95,still:.55,idle:'patrol',carry:'',near:['hospital','mrt'],odds:{calm:4,nosy:3,timid:.1},look:(r,one,w)=>({hair:w?'bun':'crop',top:0x9fb6cc,sleeve:'short',bottom:0x1f2937,shoe:0x17181b,sole:0x17181b,hat:['cap',0x1f2937,{badge:0xd8b24a}],gear:[['tie',0x1f2937],['belt',0x17181b],['chest',0xd8b24a],['pouch',0x17181b],['baton',0xe0482f]]}),does:[['salute',1.8,1],['look',3,1]]},
  shopper:{women:.8,pace:1.05,near:['night'],carry:'bags',odds:{nosy:4,cheerful:2,hurried:1.5},look:(r,one,w)=>({hair:w?one(['perm','bob','bun']):'crop',top:one([0xc96f4a,0x7f9a5a,0x9a6fa0,0xe0b04a]),untucked:1,belly:.018,bottom:one(JEANS),shoe:0x8b5a3c,gear:[...(r()<.6?[['flowers',0xf6ead8,0x7a3b46]]:[]),['bags',one([0xd8443c,0xf2f0ea]),one([0xf2f0ea,0x5a9ad0,0xe88fa8]),w?1:0]]}),does:[['look',3,1],['stretch',2.6,1]]},
  stylist:{women:.7,pace:1.25,still:.4,idle:'comb',carry:'pockets',odds:{cheerful:3,nosy:3},look:(r,one,w)=>({hair:w?one(['bob','long']):'short',hairHex:one([0xb03a6a,0x3f7fb0,0xc9a24a,0x7a4fa0]),top:0x26272c,sleeve:'short',bottom:0x26272c,shoe:0xf2f0ea,tight:1,gear:[['apron',0x3a3b42,0x8a5a34],['pouch',0x8a5a34]]}),does:[['phone',5,1]]},
  angler:{women:0,pace:.95,carry:'rod',odds:{calm:5,slow:3,hot:.3},look:(r,one)=>({hair:'crop',hairHex:one([...GREY,...DARK]),top:0x8a9468,sleeve:'long',bottom:0x59604a,shoe:0x3a4a3a,sole:0x3a4a3a,hat:['sun',0x6f7a50,{band:0x3a4030}],gear:[['vest',0xa39a6a,0x7f7850],['rod',0x2f3a46],['cooler',0x2f6fb3]]}),does:[['stretch',3,1],['skyward',3,1]]},
  // ---- The 8+9: loud shirts, gold chains, blue-and-white slippers. What they get up to: turf.js.
  bro:{women:0,pace:1.05,strut:1,near:['temple','night','palace'],odds:{hot:7,cheerful:2,nosy:1,timid:0,slow:.3},look:(r,one)=>({hair:one(['short','crop']),hairHex:one([0xc9973a,0x1d1816,0x8a5a33]),top:one([0xb5302c,0x1f5f6a,0x5a2f7a,0x22242a]),loose:.018,untucked:1,bottom:0x1d1f23,shoe:0xf1f3f3,strap:0x2b62b8,sandals:1,glasses:r()<.6?0x15171a:0,lens:0x15171a,gear:[['flowers',0xf2e6c8,0xf0a92c],['shirtfront',0xf3f2ec],['chain',0xe6b422,1.2],...(r()<.6?[['ink',0x35505c,0x8f3a3a,0,0]]:[])]}),does:[['callout',2.4,1],['phone',8,0],['brag',2,1]]},
  slipper:{women:0,pace:1.15,strut:1,near:['temple','night','mrt'],carry:'pockets',odds:{hot:6,cheerful:3,dreamy:1.5,timid:0},look:(r,one)=>({hair:one(['crop','short']),hairHex:one([0xd9a93a,0xb0482e,0x6fa0c0]),top:one([0xf2f0ea,0x1d1f23]),loose:.02,untucked:1,tight:0,bottom:0x24272c,legs:r()<.5?'short':'long',shoe:0xf1f3f3,strap:0x2b62b8,sandals:1,gear:[['backprint',0xe0b030,0xb5302c],['waistbag',0x24282b,0xe0b030],['chain',0xe6b422,.8]]}),does:[['phone',9,0],['squat',9,1],['callout',2,1]]},
  troupe:{women:.1,pace:1.2,strut:1,near:['temple','palace'],odds:{hot:5,cheerful:5,timid:0},look:(r,one,w)=>({hair:w?'pony':'crop',hairHex:one([...DARK,0xc9973a]),top:0x17181b,loose:.012,bottom:0x17181b,shoe:0xf4f4f0,gear:[['backprint',0xf2c12b,0x17181b],['belt',0xc8322f,0xc8322f],['towel',0xf2c12b],['ink',0x35505c,0xb0463b,w?1:0,0]]}),does:[['stretch',3,1],['squat',8,1]]},
  boss:{women:0,pace:.9,strut:1,near:['night','temple','palace'],carry:'clutch',odds:{calm:3,hot:4,timid:0,hurried:.2},look:(r,one)=>{const c=one([0x1d1f26,0x6a1f2a,0x1f3a5f]);return {hair:one(['short','none','crop']),top:c,sleeve:'long',belly:.05,loose:.015,bottom:c,shoe:0xf4f4f0,glasses:0xe0b83a,lens:0x15171a,gear:[['sidestripe',0xe0b83a],['chain',0xe6b422,1.7],['clutch',0x5a3a26]]};},does:[['phone',7,0],['look',2.5,1],['tell',3,1]]},
  inked:{women:0,pace:1,strut:1,near:['temple','night'],odds:{hot:6,calm:2,cheerful:2,timid:0},tall:1.03,look:(r,one)=>({hair:one(['crop','none']),top:0xf3f2ec,sleeve:'none',belly:r()<.5?.045:.01,loose:.01,bottom:one([0x24272c,0x35567f]),legs:'short',shoe:0xf1f3f3,strap:0x2b62b8,sandals:1,beard:r()<.4?0x241c1a:0,gear:[['ink',0x2f4a55,0xa03c34],['chain',0xe6b422,1.3]]}),does:[['squat',9,1],['brag',2,1],['callout',2.2,1]]},
  sis:{women:1,pace:1.15,strut:.6,near:['night','temple','mrt'],carry:'cup',odds:{hot:5,cheerful:4,nosy:2,timid:0},look:(r,one)=>({hair:one(['long','pony']),hairHex:one([0xd9a93a,0xc24a7a,0x8a4fa0]),top:one([0x1d1f23,0xe0457a,0xf2f0ea]),tight:1,bottom:0x3f5f8a,legs:'short',shoe:0xf1f3f3,strap:0xe0457a,sandals:1,gear:[['chain',0xe6b422,.8],['cup',0xe9b7c4,1],['ink',0x4a5a6a,0xc24a7a,1,0]]}),does:[['phone',9,0],['folded',4,1],['laugh',2,1]]},
  // ---- Asked for by name.
  // Short hair, a clip in it, dungarees over a striped top, a canvas bag: quick, bright, always taking pictures.
  bobcut:{women:1,pace:1.35,near:['mrt','night'],carry:'handbag',odds:{cheerful:6,nosy:2,hurried:1.5,slow:.2},look:(r,one)=>{const c=one([0x4f6f9c,0xc9b07a,0x3b3f4a]);return {hair:'bob',hairHex:one([0x6b4228,0x1d1816,0xa98a66,0x8a5a33]),top:one([0xf4f1ea,0xf2c9c0,0xbfe0d2]),bottom:c,loose:.006,shoe:one([0xf4f4f0,0xe0553a,0xf2c12b]),gear:[['stripes',one([0x2f4a6a,0xd8574a,0x3f8a6a])],['bib',c],['clip',one([0xf2c12b,0xff6f8a,0xf4f4f0])],['tote',0xf0e8d4,one([0xe0553a,0x3f8a6a,0x2f6fb0])]]};},does:[['tuck',2,0],['selfie',5,1],['hop',1.6,0],['phone',6,0]]},
  // Everything three sizes too big, a gold chain, a brim over the eyes, sometimes the music on his arm.
  hiphop:{women:.2,pace:1.05,strut:.8,still:.3,idle:'rap',near:['mrt','night','park'],carry:'',odds:{cheerful:6,dreamy:2,hot:1.5,timid:0,hurried:.3},look:(r,one,w)=>{const c=one([0xe8e2d5,0x2b2d33,0x6a4fa0,0xd8742c,0x2f7f6a]),d=one([0x1d1f23,0x8a7f5c,0x35466a]),box=r()<.5;return {carry:box?'boombox':'',hair:w?'long':'crop',hairHex:one([0x1d1816,0xd9b24a,0x1d1816]),top:c,loose:.042,untucked:1,bottom:d,shoe:0xf6f6f2,sole:one([0xe0483a,0x3fa0d0,0xf6f6f2]),glasses:r()<.5?0x15171a:0,lens:0x15171a,hat:r()<.55?['round',one([0x1d1f23,0xe0553a,0x8fbf6a])]:['cap',one([0x1d1f23,0xc8322f]),{flip:true}],gear:[['sidestripe',0xf4f3ee],['backprint',one([0xf2c12b,0xe0457a,0x3fd0c0]),0x1d1f23],['chain',0xe6b422,1.5],...(box?[['boombox',0x2a2d33]]:[])]};},does:[['rap',6,0],['rap',5,1],['dance',5,1],['callout',1.8,1]]},
  // Sells insurance: dark suit, a broad smile, the folder with the umbrella on it held out to whoever passes.
  insurer:{women:.55,pace:1.35,still:.35,idle:'pitch',near:['mrt','night','hospital'],carry:'board',odds:{cheerful:5,nosy:3,hurried:2,hot:.1,timid:0,slow:0},look:(r,one,w)=>{const c=one([0x25324a,0x3a2f42,0x2f3b3a]);return {hair:w?one(['bun','bob']):'short',top:0xf6f5f1,sleeves:c,sleeve:'long',cuffs:0xf6f5f1,bottom:c,legs:w?'skirt':'long',hem:.5,flare:.17,tights:0xc99d80,shoe:0x17181b,sole:0x17181b,heels:w?1:0,gear:[['jacket',c],['collar',0xf6f5f1],['tie',0xe0762a],['lanyard',0xe0762a],['folder',0xe0762a,0xfaf8f2,w?1:0]]};},does:[['pitch',5,1],['bow',2,1],['hello',1.8,1],['watch',1.5,0]]},
  // Keeps the house: flowered blouse, apron still on, slippers, a net bag with leeks sticking out.
  housewife:{women:1,pace:1.1,near:['night','temple','park'],carry:'bags',odds:{nosy:5,cheerful:3,hurried:2.5,hot:1.2,dreamy:.2},look:(r,one)=>({hair:one(['bun','bob','perm']),hairHex:one([...DYED,...DARK]),top:one([0xd98aa0,0x7fa8b8,0xb79a5a,0x8f7fb0]),untucked:1,belly:.018,loose:.006,bottom:one([0x4a4f5a,0x6b5a4a]),shoe:one([0xe88fa8,0x6fb0c8]),strap:0xf6f2e6,sandals:1,gear:[['flowers',0xf8efe2,0x9c3f5a],['apron',one([0x5a8f6a,0xc9584a,0x3f6f9c]),0xf2e6c8],['groceries',0x3f9a5a,1]]}),does:[['tally',4,1],['look',3,1],['scold',2.2,1],['back',2.4,1]]},
  // Junior high: the school's track suit with coloured shoulders, the big canvas bag, a bottle; never still.
  junior:{women:.5,pace:1.25,kid:1,minor:1,tall:.89,near:['school','park','night'],carry:'',odds:{cheerful:5,hurried:2,dreamy:2,nosy:2,slow:.1},look:(r,one,w)=>{const c=one([0x2f6fb8,0x2f6fb8,0xc8453a]);return {hair:w?one(['pony','bob']):'crop',big:1.07,top:0xf4f5f2,sleeves:c,sleeve:'long',untucked:1,loose:.01,bottom:0x27365a,shoe:one([0xf4f4f0,0xe0553a,0x3fa0d0]),glasses:r()<.4?0x22242a:0,gear:[['yoke',c],['sidestripe',0xf4f5f2],['chest',0xf2c12b],['schoolbag',0x4f6048,0xf6f2e4],...(r()<.5?[['bottle',one([0x3fa0d0,0xe0553a,0x5ab04a])]]:[])]};},does:[['hop',1.8,0],['laugh',2.4,1],['mimic',2.2,1],['cheer',1.4,1],['look',2,0]]},
  // Shows flats: bright waistcoat, a board with a little house on it over the shoulder.
  realtor:{women:.45,pace:1.45,near:['mrt','night'],carry:'flag',odds:{hurried:4,cheerful:4,timid:0,slow:0},look:(r,one,w)=>({hair:w?'pony':'short',top:0xf4f4f0,untucked:1,sleeve:'long',bottom:0x24272e,shoe:0x17181b,sole:0x17181b,gear:[['vest',0x1f8a70,0x1f8a70],['collar',0xf4f4f0],['tie',0xf2c12b],['placard',0x1f8a70,0xf2c12b]]}),does:[['hello',2,1],['phone',5,0],['point',2,1]]},
  // Water and electricity: coil of cable over the shoulder, tools at the belt, a length of pipe.
  plumber:{women:.1,pace:1.15,carry:'rod',odds:{calm:3,hot:2,cheerful:1.5,timid:.2},look:(r,one,w)=>({hair:w?'pony':'crop',top:one([0x6f7f5a,0x7a6a52]),sleeve:'short',untucked:0,belly:.03,bottom:0x3f4a5a,shoe:0x5a3a26,hat:r()<.6?['cap',0x3f4a5a]:null,gear:[['coil',0x2b2d33],['belt',0x5a3a26],['pouch',0x5a3a26],['towel',0xf3f2ec],['pipe',0xc9ccd0]]}),does:[['look',2.5,1],['phone',5,0],['stretch',3,1]]},
  // ---- Children: small, quick on their feet, never far from a park or a school.
  kid:{women:.5,pace:1.05,kid:1,tall:.66,near:['park','school'],odds:{cheerful:5,dreamy:3,hot:.3,slow:0,hurried:1.5},look:(r,one,w)=>({hair:w?one(['pony','bob']):'crop',top:one([0xf2c12b,0x5aa0d8,0xe77fa6,0x6fbf73,0xf08a4a]),bottom:one([0x35567f,0xb0463b,0x4a4f57]),legs:w&&r()<.5?'skirt':'short',hem:.5,shoe:one([0xf4f4f0,0xe0483a,0x3f8fd0]),socks:0xf4f4f0,sockTop:.2,hat:r()<.45?['round',0xf2c12b]:null,gear:[r()<.5?['pack',one([0xe0483a,0x3f8fd0,0x6fbf73])]:['stripes',0xf6f4ee]]}),does:[['cheer',1.6,1],['skyward',2,1],['laugh',2,1]]},
  pupil:{women:.5,pace:1.15,kid:1,tall:.78,near:['school','park'],odds:{cheerful:4,dreamy:3,nosy:2,slow:.2},look:(r,one,w)=>({hair:w?one(['pony','bob']):'crop',top:0xf6f6f2,bottom:w?0x9c2f3a:0x2f4a7a,legs:w?'skirt':'short',hem:.5,flare:.21,socks:0xf4f4f0,sockTop:.27,shoe:0xe9e6df,glasses:r()<.4?0x22242a:0,hat:['cap',0xf2c12b],gear:[['collar',w?0x9c2f3a:0x2f4a7a],['pack',one([0xc8322f,0x2f5fa8,0x3f8a5a]),0xf2e6c0]]}),does:[['laugh',2,1],['look',2,0],['cheer',1.4,1]]},
  // ---- Out and about.
  parent:{women:.65,pace:.95,near:['park','mrt'],carry:'pram',odds:{calm:4,cheerful:2,timid:1.5,hot:.4},look:(r,one,w)=>({hair:w?one(['long','bun','bob']):'short',top:one([0xe3c9cf,0x8fb0a0,0x5a6f9c,0xe8dcc0]),untucked:1,bottom:one(JEANS),shoe:0xf0eee8,gear:[['stroller',one([0x35567f,0x7a3b46,0x4f7f74,0x3a3d42])]]}),does:[['look',2.4,1]]},
  dogwalker:{women:.5,pace:1.15,near:['park'],carry:'leash',odds:{cheerful:4,calm:3,slow:.5},look:(r,one,w)=>{const d=one([[0xc98a45,0xf3e3c8,1],[0xf1ece0,0xd8cdb8,.72],[0x2a2624,0xb0764a,1.15],[0x8a6a4a,0x3a2a22,.85]]);return {hair:w?one(['pony','long']):'short',top:one(TEES),bottom:one(JEANS),legs:r()<.4?'short':'long',shoe:0xe9e6df,hat:r()<.35?['cap',one([0x35567f,0x7a3b46])]:null,gear:[['dog',...d]]};},does:[['look',2,1]]},
  elder:{women:.4,pace:.62,near:['park','temple','hospital'],carry:'cane',odds:{slow:6,calm:3,nosy:1.5,hurried:0},tall:.93,stoop:.2,look:(r,one,w)=>({hair:w?'perm':r()<.6?'bald':'crop',hairHex:one(GREY),top:one([0x7a8a6a,0x6b7a92,0x8a6a5a]),sleeve:'long',untucked:1,belly:.03,bottom:0x4a4f57,shoe:0x3a2a22,glasses:r()<.4?0x3a2a22:0,hat:!w&&r()<.5?['beret',0x5a5248]:null,gear:[['cane',0x6b4428],['buttons',0xe9e6df]]}),does:[['back',3,1],['chest',2.5,1]]},
  monk:{women:.3,pace:.85,near:['temple'],still:.4,idle:'beg',carry:'',odds:{calm:9,hot:0,hurried:0,timid:.2},look:(r,one)=>({hair:'none',top:one([0x8a7a5a,0x7f8288]),sleeve:'long',bottom:0x8a7a5a,shoe:0x6b6252,gear:[['robe',one([0x9a8358,0x7f8288,0xb0793a]),0],['bowl'],['satchel',0xb08a4a]]}),does:[['bow',2.8,1]]},
  graduate:{women:.5,pace:1.1,near:['school','mrt'],odds:{cheerful:6,dreamy:2,hot:.2},look:(r,one,w)=>({hair:w?'long':'short',top:0xf2f3f2,sleeve:'long',bottom:0x1d1f26,shoe:0x17181b,glasses:r()<.4?0x22242a:0,hat:['board',0x1d1f26],gear:[['robe',0x1d1f26,one([0xd8b24a,0x3f6fb0,0xb0463b]),.34]]}),does:[['cheer',2,1],['photo',4,1],['film',4,1]]},
  mascot:{women:.5,pace:.9,still:.7,idle:'hello',near:['night','mrt'],rain:'none',odds:{cheerful:9,hot:0,timid:0},look:(r,one)=>{const c=one([0x9a6a42,0xe88fa8,0x6f9fd0,0xf2c65a]);return {hair:'none',skin:c,big:1.25,top:c,sleeve:'long',loose:.03,belly:.05,bottom:c,shoe:c,sole:c,gloves:c,hat:['bear',c],gear:[['shirtfront',0xf6ecd8],['sash',0xc8322f,0xf6ecd8]]};},does:[['dance',5,1],['cheer',2,1]]},
  balloons:{women:.4,pace:.8,still:.8,near:['park','night'],rain:'none',odds:{cheerful:5,slow:2},look:(r,one,w)=>({hair:w?'bob':'crop',top:0xe0483a,bottom:0x3a4a5e,belly:.03,shoe:0xf4f4f0,hat:['sun',0xf2dc9a,{}],gear:[['stripes',0xf6f4ee],['balloons',6]]}),does:[['hello',2.4,1]]},
  magnolia:{women:.85,pace:.8,near:['mrt','temple'],still:.3,idle:'hawk',odds:{slow:3,calm:3,cheerful:2},tall:.92,look:(r,one,w)=>({hair:'bun',hairHex:one(GREY),top:one([0x7f6a9a,0x4f7f74]),sleeve:'long',bottom:0x3a3f4a,shoe:0x4a3a34,gloves:0xf0e8d8,hat:['cone',0xe0c287],gear:[['basket',0xb98a55,0x3f7a4a]]}),does:[['hello',2,1]]},
  tickets:{women:.5,pace:.75,near:['mrt','night','temple'],still:.6,odds:{calm:3,cheerful:3,nosy:2},look:(r,one,w)=>({hair:w?'perm':'crop',hairHex:one([...GREY,...DARK]),top:one([0xd8a53a,0x5a7396]),bottom:0x3a3f4a,belly:.03,shoe:0x3a4148,hat:['cap',0xd8322f],gear:[['tickets']]}),does:[['hello',2,1],['look',2,1]]},
  firefighter:{women:.15,pace:1.35,still:.3,near:['hospital','mrt'],carry:'',odds:{calm:4,hurried:2,timid:0,hot:.6},look:(r,one,w)=>({hair:w?'bun':'crop',top:0x2a2f3a,sleeve:'long',bottom:0x2a2f3a,shoe:0x17181b,hat:['hard',0xd8322f],gloves:0x3a3d42,gear:[['vest',0x2a2f3a,0xe6e04a],['belt',0xc8a23a],['hose']]}),does:[['stretch',3,1],['look',2,1]]},
  soldier:{women:.2,pace:1.4,near:['mrt','night'],odds:{calm:3,cheerful:2,hurried:2},look:(r,one,w)=>({hair:w?'bun':'crop',top:0x5f6b48,sleeve:'long',bottom:0x59633f,shoe:0x1d1f1c,sole:0x1d1f1c,hat:['cap',0x59633f],gear:[['check',0x77805a],['belt',0x2f3424],['bigpack',0x4f5a3c,0x6b7550]]}),does:[['phone',6,0],['salute',1.6,1]]},
  scout:{women:.5,pace:1.2,kid:1,tall:.86,near:['park','school'],odds:{cheerful:4,calm:2,nosy:2},look:(r,one,w)=>({hair:w?'pony':'crop',top:0xb99a62,bottom:0x4a5a3c,legs:'short',socks:0x4a5a3c,sockTop:.36,shoe:0x5a3a26,hat:['round',0x6b5a38],gear:[['collar',0x2f7f5a],['tie',0x2f7f5a],['belt',0x5a3a26],['chest',0xd8b24a],['pack',0x5f6b48]]}),does:[['salute',1.6,1],['look',2,1]]},
  coach:{women:.4,pace:1.3,near:['school','park'],carry:'board',odds:{hot:3,cheerful:3,timid:0},look:(r,one,w)=>{const c=one([0x1f4f9a,0xb5302c,0x2f7f5a]);return {hair:w?'pony':'crop',top:c,sleeve:'long',bottom:c,shoe:0xf4f4f0,hat:['cap',0xf4f3ee],gear:[['sidestripe',0xf4f3ee],['whistle',0xd9486a],['board',0x8d9499,w?1:0]]};},does:[['point',2,1],['clap',2.4,1]]},
  chief:{women:.4,pace:1.05,near:['temple','night','park'],odds:{cheerful:5,nosy:5,timid:0},look:(r,one,w)=>({hair:w?'perm':'short',hairHex:one([...GREY,...DARK]),top:0xf3f2ec,belly:.04,bottom:0x3a3f4a,shoe:0x2a2320,glasses:r()<.5?0x22242a:0,gear:[['vest',0xb5302c,0xb5302c],['sash',0xe0b83a,0xb5302c],['collar',0xf3f2ec]]}),does:[['hello',2.2,1],['tell',4,1],['thanks',1.6,1]]},
  muscle:{women:.15,pace:1.15,still:.5,idle:'curl',carry:'dumbbells',near:['park'],odds:{hot:2,cheerful:3,timid:0},tall:1.03,look:(r,one,w)=>({hair:w?'pony':'crop',top:one([0x1d1f23,0xd8322f,0x3f6fb0]),sleeve:'none',loose:.022,bottom:0x24272c,legs:'short',shoe:one([0xd6f25a,0xf4f4f0]),gloves:0x24272c,hat:['band',one([0xd8322f,0xf4f4f0])],gear:[['dumbbells']]}),does:[['stretch',3,1]]},
  yogi:{women:.85,pace:1.05,still:.6,idle:'yoga',near:['park'],carry:'',odds:{calm:7,dreamy:2,hot:0},look:(r,one,w)=>({hair:w?'bun':'short',top:one([0x5fa8a0,0xb87fa8,0x6a7fc0]),sleeve:'none',tight:1,bottom:0x2b2d3a,shoe:0xe8b693,sole:0xe8b693,gear:[]}),does:[['stretch',3,1]]},
  cheerleader:{women:.8,pace:1.3,still:.6,idle:'steps',carry:'pompoms',near:['school','night','mrt'],odds:{cheerful:6,timid:.2},look:(r,one,w)=>{const c=one([0xd8322f,0x2f5fa8,0xe88a2c]);return {hair:w?'pony':'short',hairHex:one(DYED),top:c,sleeve:w?'none':'short',bottom:0xf4f3ee,legs:w?'skirt':'long',hem:.62,flare:.24,socks:0xf4f4f0,sockTop:.2,shoe:0xf4f4f0,gear:[['stripes',0xf4f3ee],['pompoms',one([0xf2c12b,0xf4f3ee,c])]]};},does:[['cheer',2.4,1]]},
  streamer:{women:.6,pace:.95,near:['night','temple','mrt','park'],odds:{cheerful:5,nosy:5,hot:.4},look:(r,one,w)=>({hair:w?'long':'short',hairHex:one([0xb03a6a,0x3f7fb0,0xc9a24a]),top:one([0xf0a7b5,0x9ad1c9,0x2b2d33]),loose:.012,untucked:1,bottom:one([0xf2f0ea,0x34476b]),legs:r()<.4?'short':'long',shoe:0xf4f4f0,hat:r()<.4?['beanie',0xf2c12b]:null,gear:[['sash',0x2b2d33]]}),does:[['film',9,.7],['hello',2,1],['tell',4,1]]},
  cosplayer:{women:.6,pace:1,still:.35,idle:'salute',near:['mrt','night'],rain:'none',odds:{cheerful:5,dreamy:3},look:(r,one,w)=>{const c=one([0x5a3f9a,0x1f6f8a,0xa82f4a]);return {hair:'none',top:0xf4f1ea,sleeves:c,sleeve:'long',bottom:c,legs:w?'skirt':'long',hem:.56,flare:.24,tights:0xf4f1ea,shoe:0x2a2030,gloves:0xf4f1ea,hat:['wig',one([0x6fd0d8,0xe88fc0,0xf2d25a,0xb0a0e8])],gear:[['cape',c],['belt',0xd8b24a],['wand',0xf2d25a]]};},does:[['twirl',3,1],['photo',3,1]]},
  shuttler:{women:.5,pace:1.35,near:['park','school'],carry:'briefcase',odds:{cheerful:4,hurried:2},look:(r,one,w)=>{const c=one([0x3fa0d0,0xe0553a,0xf4f3ee]);return {hair:w?'pony':'crop',top:c,bottom:0x24365c,legs:'short',shoe:0xf4f4f0,socks:0xf4f4f0,sockTop:.24,hat:r()<.4?['band',0xf4f4f0]:null,gear:[['sidestripe',0xf4f3ee],['racket',0xd8f0e8]]};},does:[['swat',1.1,1],['stretch',3,1]]},
  striker:{women:.35,pace:1.5,near:['school','park'],odds:{cheerful:3,hot:2.5,slow:.1},look:(r,one,w)=>{const c=one([0x2f8a4a,0xd8322f,0xf2c12b]);return {hair:w?'pony':'short',top:c,bottom:0xf4f3ee,legs:'short',socks:c,sockTop:.42,shoe:0x1d1f23,gear:[['number',0xf4f3ee,1+Math.floor(r()*30)],['pack',0x24272c]]};},does:[['kick',1,1],['stretch',3,1]]},
  caregiver:{women:.95,pace:1.05,near:['hospital','park','night'],carry:'bags',odds:{calm:4,cheerful:4,hot:.2},look:(r,one,w)=>({hair:'none',top:one([0x7f9a8a,0xb08a9a,0x6a7fa8]),sleeve:'long',untucked:1,loose:.01,bottom:0x3a3f4a,shoe:0x5a4a44,hat:['scarf',one([0xe3c9cf,0x9fb8c8,0xd8c9a0,0x5a4a6a])],gear:[['bags',0xf2f0ea,one([0xd8443c,0x5a9ad0]),1]]}),does:[['look',2,1]]},
  painter:{women:.5,pace:.9,still:.8,idle:'paint',near:['park','temple'],rain:'none',odds:{dreamy:5,calm:4,hot:.2},look:(r,one,w)=>({hair:w?'bob':'short',hairHex:one([...GREY,...DYED]),top:one([0x4a5a78,0x7a5a48]),sleeve:'long',untucked:1,bottom:0x5a5248,shoe:0x5a3a26,beard:!w&&r()<.6?0x6f6d6b:0,hat:['beret',one([0x9c2f3a,0x2b2d33])],gear:[['apron',0xd8cdb8,0x8a7a5a],['palette'],['easel']]}),does:[]},
  skater:{women:.35,pace:1.3,near:['park','night','mrt'],carry:'cooler',odds:{cheerful:3,dreamy:3,hot:1.5},look:(r,one,w)=>({hair:w?'long':'short',hairHex:one(DYED),top:one([0xf2f0ea,0x2b2d33,0x9ad1c9]),loose:.022,untucked:1,bottom:one([0x4a4f3c,0x34476b]),legs:r()<.5?'short':'long',shoe:0x2b2d33,hat:['cap',one([0xe0553a,0x2b2d33]),{flip:true}],gear:[['deck',one([0xe0553a,0x3fa0d0,0x5ab04a])]]}),does:[['phone',7,0]]},
  recycler:{women:.5,pace:.7,near:['night','temple'],carry:'scrap',odds:{slow:3,calm:3,hurried:0},stoop:.12,tall:.94,look:(r,one,w)=>({hair:w?'perm':'crop',hairHex:one(GREY),top:one([0x6b7a62,0x7a6a5a]),sleeve:'long',bottom:0x46505e,shoe:0x3a3a3e,gloves:0xe9e6df,hat:['cone',0xd8b878],gear:[['scrap',0xb98a55],['towel',0xf3f2ec]]}),does:[['back',3,1]]},
  bride:{women:1,pace:.8,still:.6,near:['park','temple','palace'],rain:'none',odds:{cheerful:6,dreamy:3,hot:.6,hurried:.3},look:(r,one)=>({hair:'bun',top:0xfafaf6,sleeve:'none',tight:1,bottom:0xfafaf6,legs:'skirt',hem:.3,flare:.3,shoe:0xf4f4f0,gear:[['gown',0xfafaf6]]}),does:[['twirl',3,1],['hello',2,1]]},
  barista:{women:.5,pace:1.15,still:.5,carry:'tray',near:['mrt','night'],odds:{cheerful:4,calm:3},look:(r,one,w)=>({hair:w?'bun':'short',hairHex:one(DYED),top:0x24272c,bottom:0x3a3f4a,shoe:0x24272c,beard:!w&&r()<.4?0x3a2a22:0,gear:[['apron',0x5a3a26,0xd8b48a],['tray']]}),does:[['hello',2,1]]},
  steward:{women:.7,pace:1.5,near:['mrt'],odds:{hurried:3,calm:4,cheerful:2,hot:.3},look:(r,one,w)=>{const c=one([0x24365c,0x6a2f4a]);return {hair:w?'bun':'short',top:0xf4f3ee,sleeves:c,sleeve:'long',bottom:c,legs:w?'skirt':'long',hem:.48,flare:.18,tights:0xc99d80,shoe:0x17181b,heels:w?1:0,gear:[['jacket',c],['tie',0xd8b24a],['suitcase',0x2a2d33]]};},does:[['watch',1.6,1]]},
  drummer:{women:.25,pace:1.1,still:.5,idle:'beat',near:['temple'],odds:{cheerful:4,hot:3,timid:.1},look:(r,one,w)=>({hair:w?'pony':'crop',top:0xf2c12b,bottom:0x1d1f23,shoe:0xf4f4f0,hat:['band',0xc8322f],gear:[['belt',0xc8322f],['drum',0xc8322f]]}),does:[['beat',4,1]]},
  prince:{women:.2,pace:1.15,still:.65,idle:'dance',near:['temple','night'],rain:'none',odds:{cheerful:9,hot:1,timid:0,slow:0},look:(r,one)=>{const c=one([0xc8322f,0x2f6fb0,0x7a3fa0]);return {hair:'none',big:1.45,top:c,sleeve:'long',loose:.03,bottom:0xf2c12b,shoe:0xf4f4f0,gloves:0xf6f6f2,hat:['prince',0xe0b83a],gear:[['apron',0xf2c12b,c],['banners',c],['chest',0xf2c12b]]};},does:[['cheer',2,1]]}
});
// In the order they join: whoever is on a phone's shorter list still meets every kind.
const DECK='baseball kid student slipper pupil college parent bobcut ol dogwalker office elder bro postie monk junior teacher graduate granny inked mascot uncle realtor housewife vendor magnolia cook tickets drinks firefighter sis runner insurer worker scout nurse coach troupe guide chief cleaner muscle tourist yogi boss dancer cheerleader hooper streamer taichi cosplayer hiphop mechanic shuttler mover striker pilgrim caregiver passer busker painter guard skater shopper recycler bro stylist bride angler barista steward drummer slipper prince troupe student ol kid office granny soldier shopper uncle student balloons parent vendor dogwalker plumber ol pupil passer student passer passer passer passer passer passer'.split(' ');
export const kindAt=id=>DECK[id%DECK.length];
// Who is about when. A kind not named here at any hour; outside its hours only now and then.
const school=()=>onWorkdays()&&(during(390,480)||during(960,1140)),work=()=>onWorkdays()&&(during(420,540)||during(1020,1200));
const early=()=>during(300,660),after=()=>during(900,180),walkies=()=>during(360,540)||during(1020,1320);
export const ABOUT=Object.freeze({student:school,junior:school,pupil:school,teacher:school,office:work,ol:work,granny:early,elder:early,taichi:early,angler:early,bro:after,slipper:after,troupe:after,boss:after,inked:after,sis:after,dogwalker:walkies,vendor:()=>during(300,840)||during(960,60),cleaner:()=>during(300,1080),runner:walkies,drinks:()=>during(600,1380),busker:()=>during(960,1380),balloons:()=>during(960,1320),guide:()=>school(),dancer:()=>early()||during(1140,1320)});

// ---- What they say, a few words over their head. By what happened and how they are; a kind
// can have words of its own.
export const WORDS=Object.freeze({
  horn:{calm:['好好好，讓你','慢慢來'],timid:['嚇我一跳！','對不起！'],hot:['叭什麼叭！','按夠了沒！','很急喔？'],hurried:['我也很急！','走了走了'],slow:['蛤？','少年仔，等一下'],dreamy:['咦？叫我？','…嗯？'],nosy:['什麼事什麼事？','誰在按喇叭？'],cheerful:['嗨！','你好～']},
  near:{calm:['開慢一點喔','小心開車'],timid:['好可怕…','嗚哇！'],hot:['會不會開車啊！','看路啦！'],hurried:['差點遲到還差點被撞！','喂！'],slow:['夭壽喔','我的心臟…'],dreamy:['剛剛…發生什麼事？','咦？'],nosy:['有人看到嗎？','車號我記住了'],cheerful:['哇，好險！','差一點點！']},
  fall:{calm:['沒事，我沒事','下次小心'],timid:['不要過來！','我要回家…'],hot:['你給我下車！','有沒有搞錯！'],hurried:['我沒時間跟你計較！','要遲到了啦！'],slow:['哎喲，我的腰','扶我一下好嗎'],dreamy:['我在哪裡？','星星好多…'],nosy:['剛剛誰有錄到？','我要看監視器'],cheerful:['沒事沒事！','我很耐摔的！']},
  see:{calm:['還好嗎？'],timid:['我不敢看…'],hot:['怎麼開車的！'],hurried:['又塞住了…'],slow:['唉喲喂呀'],dreamy:['在拍片嗎？'],nosy:['來喔來喔，快看！','我錄到了！'],cheerful:['加油，站起來！']},
  trouble:{calm:['繞路好了'],timid:['快走快走！'],hot:['不要在這裡打啦！'],hurried:['借過借過！'],slow:['少年仔火氣真大'],dreamy:['在拍戲嗎？'],nosy:['打起來了！','我錄到了！'],cheerful:['先閃先閃～']},
  chat:['吃飽沒？','最近好嗎？','那家排好久','今天好熱','晚上去夜市？','真的假的！','改天一起吃飯','你要去哪？','聽說又要下雨'],
  quarrel:['你講那什麼話！','不是我啦！','你才奇怪！'],
  fire:{calm:['有人打一一九了嗎？'],timid:['失火了！快離遠一點！'],hot:['消防車怎麼還沒到！'],hurried:['失火了！失火了！'],slow:['唉唷，火燒厝喔'],dreamy:['怎麼有燒焦味…？'],nosy:['失火了！快來看！','火好大！'],cheerful:['大家退後一點！']},
  saved:['滅了滅了！','消防員好帥！','還好沒人受傷','謝謝消防員！'],
  queue:['這台我追好久了','老闆，還有嗎？','聞起來好香','前面那個點好多…','我要加辣','排多久了？'],
  kind:{student:{near:['我還要考試欸！'],fall:['我的作業！'],horn:['等我背完這個單字','下星期段考啦'],chat:['這題你會嗎？','等等去補習','數學考卷借我看','放學去吃雞排']},junior:{near:['差點就遲到變住院！','我閃！'],horn:['欸欸欸有車！','叭屁啊（跑走）'],chat:['你超遜的啦！','等我一下啦！','下課去打球','老師來了快走'],see:['哇塞！']},college:{near:['我報告還沒交欸'],horn:['早八誰起得來…','我耳機沒電了'],fall:['我的飲料！'],chat:['期中報告分組了沒？','等等揪宵夜？']},bobcut:{near:['欸！我剛剪的頭髮！'],horn:['嘿！等我拍完這張'],fall:['我的相機！'],chat:['這間店超可愛','剪短真的好涼']},hiphop:{near:['喲喲喲，慢一點 bro'],horn:['這喇叭可以取樣喔','喲，節拍不對！'],fall:['這個地板動作沒練過…'],chat:['我新寫的一段，聽聽看','三重蘆洲，站起來！','一二、一二，麥克風試音']},insurer:{near:['先生，你需要第三責任險！'],horn:['您好！保單健檢了嗎？'],fall:['還好我有保意外險'],chat:['耽誤您三分鐘就好','穩穩人壽，您好～','這張保本又保平安'],see:['這個有理賠喔']},housewife:{near:['夭壽喔，我的蛋！'],horn:['叭什麼，我菜還沒買完'],fall:['我的青菜！'],chat:['高麗菜又漲價了','垃圾車來了沒？','晚上煮什麼好？','那攤比較便宜啦'],see:['唉唷，要不要緊啊？']},realtor:{near:['這路口，黃金地段！'],horn:['看房子嗎？就在前面！'],fall:['我的看板！'],chat:['兩房有陽台，考慮一下？']},plumber:{near:['差點水管變鋼管'],horn:['馬上到馬上到！'],fall:['電線不要亂碰喔'],chat:['先關總開關啦','這個要整條換']},baseball:{near:['安全上壘！'],fall:['觸身球！']},office:{horn:['開會要遲到了'],fall:['我的簡報！']},postie:{near:['掛號信差點飛了'],horn:['掛號，要蓋章喔！'],fall:['信都還在…']},teacher:{near:['同學，要遵守交通規則'],horn:['這位同學，不要急'],fall:['罰你寫一百遍！'],chat:['考卷還有三疊沒改','明天小考，記得唸書']},granny:{horn:['我老人家走不快啦'],near:['夭壽喔，開這麼快']},vendor:{horn:['要買什麼？'],see:['先來一碗壓壓驚']},runner:{near:['破紀錄了！'],fall:['我的配速！']},hooper:{near:['晃過去！'],fall:['犯規！罰兩球！']},guide:{horn:['慢！慢！','停車再開喔'],near:['紅單伺候喔']},tourist:{horn:['請問夜市怎麼走？'],near:['好刺激！']},nurse:{fall:['我自己會包紮'],see:['讓一讓，我看看']},cook:{horn:['水餃還要五分鐘'],near:['我的湯！']},taichi:{horn:['心靜，自然涼'],near:['四兩撥千斤'],fall:['下盤不夠穩…']},busker:{horn:['這個音不準喔'],near:['差點變絕唱']},angler:{horn:['噓，魚會跑掉'],near:['好險，竿子沒斷']},mover:{horn:['沒看到我在搬喔！'],fall:['箱子裡是碗盤…']},ol:{near:['我的高跟鞋！'],horn:['催什麼催']},kid:{horn:['哇，好大聲！'],near:['我跳得比較快！']},pupil:{horn:['老師說不能亂按喇叭'],near:['好險好險！']},dogwalker:{horn:['別嚇到牠！'],near:['牠比你會看路']},graduate:{horn:['我畢業了！'],fall:['我的帽子！']},mascot:{horn:['（揮手）'],near:['（抱頭）'],fall:['（躺平）']},monk:{horn:['阿彌陀佛'],near:['施主，慢一點'],fall:['緣分啊…']},chief:{horn:['里民服務，請說'],near:['這裡要裝減速墊！']},streamer:{horn:['各位觀眾，有人按我喇叭'],near:['這段會爆紅！'],fall:['直播中斷！'],see:['觀眾朋友快看！']},tickets:{horn:['要刮一張嗎？'],near:['今天運氣不錯']},magnolia:{horn:['玉蘭花，一串五十'],near:['花都掉了…']},muscle:{horn:['再一下！'],fall:['核心不夠穩']},prince:{horn:['電音，下！'],near:['神明有保庇！']},firefighter:{horn:['救火車才能這樣按'],see:['讓開，我來']},bride:{near:['我的婚紗！'],horn:['謝謝祝福！']},soldier:{horn:['報告，收到！'],fall:['報告，我沒事！']},painter:{horn:['畫歪了！']},parent:{horn:['寶寶在睡！'],near:['有小孩耶！']},bro:{horn:['叭三小！','叭屁喔！'],near:['你給我下來！'],fall:['你知道我混哪的嗎？'],see:['需要喬一下嗎？']},slipper:{horn:['是在叭幾點的？'],near:['我的拖鞋！'],fall:['拖鞋飛去哪了…']},troupe:{horn:['神明先過啦！'],near:['有神明保庇'],fall:['扛轎都沒這麼痛']},boss:{horn:['年輕人，火氣不要大'],near:['車牌我記起來了'],fall:['叫你大哥來講']},inked:{horn:['再叭一次試試看'],near:['衝三小！'],fall:['刺青有沒有刮到？']},sis:{horn:['叭什麼叭，沒看過美女喔'],near:['會不會開車啊你！'],fall:['我的珍奶！']}}
});

// Which hand is free, 1 the right, -1 the left, 0 none, by how things are carried. Whoever has no
// hand for it looks instead of filming.
const FREE={boombox:1,cane:-1,clutch:1,tray:-1,leash:1,cooler:1,pram:0,dumbbells:0,pompoms:0,scrap:0,briefcase:-1,toolbox:-1,trolley:-1,cup:-1,flag:-1,bat:0,bags:0,carton:0,broom:0,guitar:0,rod:0};
const NOHAND={film:'point',phone:'look',hello:'nodding'};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// What a temperament does to the way someone walks: long or short steps, a spring in them,
// arms close or wide, bent or upright, straight or wandering.
function gaitOf(t,kind,r){
  const g={off:r()*9,step:.9+r()*.12+t.haste*.12,bounce:r()*.012,swing:.75+t.haste*.5,wide:0,stoop:kind.stoop??0,lean:t.haste*.07,sway:0,nod:0,swagger:1,elbow:0};
  return Object.assign(g,{calm:{},timid:{step:.74,elbow:.75,stoop:g.stoop+.13,nod:.2,swing:.35},hot:{wide:.2,swagger:2.6,step:1.12,swing:1.35,lean:.05,sway:.02},hurried:{lean:.13,elbow:.55,step:1.08},slow:{step:.76,stoop:g.stoop+.1,swing:.5,sway:.035},dreamy:{sway:.03,nod:.22,swing:.45,step:.88},nosy:{step:.9},cheerful:{bounce:.045,swing:1.45,swagger:1.8,nod:-.07}}[t.name],kind.strut?{wide:.2*kind.strut,swagger:1+2*kind.strut,sway:.035*kind.strut,stoop:0,nod:-.1,lean:-.03}:{});
}
const HORN={calm:['hello',1.5],timid:['cower',1.3],hot:['fist',2.8],hurried:['arms',.8],slow:['confused',2],dreamy:['startle',.8],nosy:['peek',2.6],cheerful:['hello',2.4]};
const NEAR={calm:['headshake',2],timid:['cower',1.8],hot:['fist',3.6],hurried:['arms',1.1],slow:['chest',3],dreamy:['confused',2.6],nosy:['point',2.8],cheerful:['laugh',2.4]};
const UP={calm:['dust',2.4],timid:['cower',1],hot:['scold',4.2],hurried:['watch',1.2],slow:['back',3.6],dreamy:['confused',3],nosy:['film',4],cheerful:['hello',2.6]};
const SEE={calm:['look',2],timid:['gasp',2],hot:['scold',2.6],hurried:['watch',1.4],slow:['chest',2.4],dreamy:['confused',2],nosy:['film',7],cheerful:['hello',2]};
const WAITING={calm:'folded',timid:'look',hot:'stamp',hurried:'watch',slow:'back',dreamy:'phone',nosy:'look',cheerful:'nodding'};
const FLEE={timid:[2.3,5],hurried:[1.7,4]};

// landmarks: [{x, z, kind}]. chance: the die for what happens (people on foot have their own,
// so the traffic drives as it would without them).
export function makeCast({landmarks=[],chance=Math.random,talk=true,small=false}={}){
  const gore=makeGore({small}),trouble=[];
  const words=[];let serial=0,rain=false,time=0,quiet=0,fallen=[],about=[];
  const pick=l=>l[Math.floor(chance()*l.length)];
  function say(w,what,odds=1){
    const m=w.mind;if(!talk||quiet>time||m.spoke>time||chance()>odds)return;
    const own=WORDS.kind[m.kind]?.[what],text=pick(own&&chance()<.6?own:Array.isArray(WORDS[what])?WORDS[what]:WORDS[what][m.temper.name]);
    words.push({w,text,from:time,to:time+1.5+text.length*.13});m.spoke=time+7;quiet=time+.8;
  }
  // A line of their own, for whoever has something to say about the game.
  function tell(w,text){if(!talk||!w.on||w.fall)return;const old=words.findIndex(o=>o.w===w);if(old>=0)words.splice(old,1);words.push({w,text,from:time,to:time+1.6+text.length*.14});w.mind.spoke=time+5;}
  // From the saddle.
  function shout(v,text){if(talk&&quiet<time&&!words.some(o=>o.w===v)){words.push({w:v,text,from:time,to:time+1.6+text.length*.14});quiet=time+.8;}}
  // go: how fast on the way, 0 stops. face: somebody or something with x and z to turn to.
  function act(w,name,len,{go=0,face=null,then=null}={}){const m=w.mind;if(!m.hand)name=NOHAND[name]??name;m.act=name;m.t=0;m.len=len;m.face=face;m.then=then;w.go=go;}
  function done(w){const m=w.mind,next=m.then;m.act=null;m.face=null;m.then=null;w.go=m.dash>time?m.rush:1;w.face=undefined;if(next)next();}
  const part=w=>{const o=w.mind.chat;if(!o)return;w.mind.chat=null;o.mind.chat=null;w.mind.social=o.mind.social=time+22;for(const p of [w,o])if(p.mind.act)done(p);};
  const flee=w=>{const f=FLEE[w.mind.temper.name];if(f){w.mind.rush=f[0];w.mind.dash=time+f[1];w.go=f[0];}};
  function react(w,table,what,face,odds=1){
    const m=w.mind;part(w);const [name,len]=table[m.temper.name];act(w,name,len*(.8+chance()*.4),{face,then:()=>flee(w)});say(w,what,odds);
  }
  // Everyday life between two events.
  function live(w,player,d,speed){
    const m=w.mind,t=m.temper,kind=KINDS[m.kind];
    if(w.mode==='wait'){act(w,kind.jog?'jog':m.wet?'look':WAITING[t.name],2+chance()*3);return;}
    if(w.mode==='cross'){
      // A nod to a driver who waits.
      if(!m.nodded&&d<13&&speed<1.5&&t.heat<.4&&t.heed>.3){m.nodded=true;act(w,t.name==='cheerful'?'hello':'thanks',1.3,{go:.8});}
      return;
    }
    m.nodded=false;
    if(d<7.5&&speed<2.5&&m.greet<time&&(t.name==='cheerful'||t.name==='nosy')){m.greet=time+25;act(w,t.name==='cheerful'?'hello':'peek',2.2,{face:player});return;}
    if(m.next>time)return;m.next=time+(5+chance()*14)*(1.3-t.heed*.5);
    if(rain&&!m.wet){if(t.name==='cheerful')act(w,'twirl',2.4,{go:.8});else if(t.name==='dreamy'||t.name==='slow')act(w,'skyward',2.2);return;}
    const k=chance();
    if(kind.does.length&&k<.5){const [name,len,stop]=pick(kind.does);if(!(m.wet&&(name==='photo'||name==='stretch')))act(w,name,len*(.7+chance()*.6),{go:stop?0:.75});return;}
    if(w.still)return;
    if(t.name==='dreamy')act(w,'phone',6+chance()*8,{go:.62});else if(t.name==='hurried'){act(w,'watch',1.2,{then:()=>{m.rush=1.55;m.dash=time+5;w.go=1.55;}});}
    else if(t.name==='nosy')act(w,'look',2.5,{go:.45});else if(t.name==='slow')act(w,chance()<.5?'back':'stretch',2.8);else if(t.name==='timid')act(w,'look',1.6,{go:.8});else if(t.name==='hot')act(w,'arms',1.4,{go:1});else if(t.name==='cheerful'&&!m.hands)act(w,'nodding',3,{go:1.05});
  }
  // Two who meet stop for a word; two hotheads argue.
  function meet(w,walkers){
    const m=w.mind;if(m.act||m.chat||m.social>time||w.mode!=='walk'||m.dash>time||rain&&!m.wet)return;
    for(const o of walkers){
      const n=o.mind;if(o===w||!o.on||o.fall||n.chat||n.act||n.social>time||o.mode!=='walk'||o.run||w.still&&o.still)continue;
      const d=Math.hypot(o.x-w.x,o.z-w.z);if(d<.75||d>1.7)continue;
      const warm=p=>({cheerful:.95,nosy:.9,slow:.7,calm:.5,dreamy:.25,hot:.5,timid:.12,hurried:.08})[p.mind.temper.name];
      if(chance()>warm(w)*warm(o)*1.5){m.social=time+4;continue;}
      const len=5+chance()*7;m.chat=o;n.chat=w;m.row=n.row=m.temper.name==='hot'&&n.temper.name==='hot';m.turn=true;n.turn=false;act(w,m.row?'scold':'tell',len,{face:o});act(o,m.row?'arms':'listen',len,{face:w});say(w,m.row?'quarrel':'chat',.8);return;
    }
  }
  // ---- Blows. Nobody under age is ever hit, whatever asks for it.
  // What somebody has in the hand and how they look for it: arm (turf.js), harm 0 to 3, cut, patch.
  function wear(w,more){const m=w.mind;if(!m||w.nimble)return;m.bare??=w.wears.gear;const o=m.outfit=Object.assign(m.outfit??{arm:'',harm:0,cut:false,patch:0},more);m.arm=o.arm;if(more.patch!==undefined){o.patch=more.patch?Math.max(o.patch,o.harm):0;o.harm=0;o.cut=false;}
    w.wears={...w.wears,gear:[...m.bare,...(o.arm?[o.arm==='bat'?['bat',0xc89a5e]:[o.arm]]:[]),...(o.harm?[['hurt',o.harm,o.cut?1:0]]:[]),...(o.patch?[['patch',o.patch]]:[])]};}
  function harm(w,level,cut=false){const o=w.mind?.outfit;if(!o||level>o.harm||cut&&!o.cut)wear(w,{harm:Math.max(level,o?.harm??0),cut:cut||o?.cut||false});}
  const spill=(w,dx,dz,force,y=1.42)=>{if(!w.nimble)gore.spill(w.x,(w.y??0)+y*(w.tall??1),w.z,dx,dz,force);};
  // Somebody fights close by: most turn round and walk away fast, the curious film it from afar.
  function shun(w){
    const m=w.mind,far=w.nimble?24:10,q=trouble.find(o=>Math.hypot(o.x-w.x,o.z-w.z)<o.r+far);if(!q)return;const dx=q.x-w.x,dz=q.z-w.z,d=Math.hypot(dx,dz),near=d<q.r+(w.nimble?18:3),inward=-Math.sin(w.yaw)*dx-Math.cos(w.yaw)*dz>0;
    if(m.shunned>time&&!(near&&(w.still||w.mode==='wait'||inward&&m.shunned-time<8)))return;part(w);
    if(!near&&(w.still||m.temper.name==='nosy'&&!w.nimble)){m.shunned=time+6+chance()*4;act(w,m.temper.name==='nosy'?'film':'gasp',5,{face:q});say(w,'trouble',.6);return;}
    // No way out on this side: over the road, looking or not.
    const end=w.path&&!w.still?w.s<1.2?0:w.s>w.path.length-1.2?1:-1:-1;
    if(end>=0&&m.flips&&time-m.flips<9&&w.path.twin){m.flips=0;m.shunned=time+8;if(m.act)done(w);Object.assign(w,{mode:'cross',end,cross:0,spot:null});m.rush=2.2;m.dash=time+6;w.go=2.2;return;}
    m.flips=time;m.shunned=time+9.5;if(m.act)done(w);if(w.still){w.still=false;m.idle='';}if(w.mode==='wait'){w.mode='walk';w.dir*=-1;}else if(inward)w.dir*=-1;m.rush=2.2;m.dash=time+6;w.go=2.2;say(w,'trouble',.5);
  }
  return {
    gore,trouble,wear,harm,spill,patch:w=>wear(w,{patch:true}),
    words,get time(){return time;},get rain(){return rain;},set rain(on){rain=on;},say,tell,shout,act,react,
    // Whoever has gone round the corner comes back as somebody else.
    renew(w){part(w);Object.assign(w,this.make(++serial));},
    reset(n){serial=n;gore.clear();trouble.length=0;},
    // Everything about person number id that never changes.
    make(id,as){
      const r=dice(id),one=l=>l[Math.floor(r()*l.length)],kind=as??kindAt(id),k=KINDS[kind],woman=r()<k.women,temper=temperOf(id*7+3,k.odds),still=r()<(k.still??0),cover=k.rain??(['guide','cleaner','worker','courier','mover','runner'].includes(kind)?'poncho':'umbrella');
      const look={woman,skin:one(SKIN),hairHex:one(PLAIN.has(kind)?DARK:HAIR),...k.look(r,one,woman)};look.gear=[...(look.gear??[])];if(k.kid)look.big??=k.tall<.7?1.3:1.16;else if(id%9===4&&DARK.includes(look.hairHex)&&!PLAIN.has(kind))look.hairTips=[0xb98a52,0xc96f9a,0x4f8fb8,0xd8d2c6][id%4];
      if(cover==='umbrella')look.gear.push(['umbrella',one(BROLLY)]);else if(cover==='poncho')look.gear.push(['poncho',one(COATS)]);
      const hand=FREE[look.carry??k.carry]??(['guitar','broom'].includes(k.idle)?0:1);if(hand)look.gear.push(['phone',hand,woman?1:0]);
      const slow=k.jog?1:.76+temper.haste*.5;
      return {still,nimble:Boolean(k.kid||k.minor),wears:look,tall:(woman?.925:.99)*(k.tall??1)*(.965+r()*.07),pace:k.pace*slow*(.94+r()*.12),lane:temper.name==='timid'?.9+r()*.1:.02+r()*.9,alert:.05+(1-temper.heed)*.5,wary:1+temper.heed*.35-.1,quick:.75+(1-temper.nerve)*.5+temper.haste*.2,go:1,
        mind:{kind,temper,gait:gaitOf(temper,k,r),carry:look.carry??k.carry??'',idle:still?k.idle??'':'',cover,prepared:cover==='none'||r()<.3+temper.heed*.75,off:r()*30,hands:Boolean(look.carry??k.carry),hand}};
    },
    // Would this person stand or walk here? Asked again and again until a place suits.
    suits(w,path,p){
      const k=KINDS[w.mind.kind];if(ABOUT[w.mind.kind]&&!ABOUT[w.mind.kind]()&&chance()<.9)return false;if(w.mind.kind!=='passer'&&about.filter(o=>o!==w&&o.on&&!o.play&&o.mind.kind===w.mind.kind&&Math.hypot(o.x-p.x,o.z-p.z)<40).length>1)return false;if((k.kid||k.minor)&&trouble.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<o.r+34))return false;if(k.spot==='market'&&path.look!=='market')return chance()<.04;if(w.still&&k.spot!=='market'&&(path.look==='market'?chance()<.75:path.look==='main'&&chance()<.35))return false;
      if(!k.near)return true;return chance()<.3||landmarks.some(l=>k.near.includes(l.kind)&&Math.hypot(l.x-p.x,l.z-p.z)<170);
    },
    corner:w=>KINDS[w.mind.kind].corner,
    settle(w){part(w);Object.assign(w.mind,{act:null,then:null,face:null,chat:null,row:false,shunned:0,flips:0,tumble:false,t:0,len:0,x:w.x,z:w.z,v:0,phase:w.mind.off,ran:false,fell:false,spoke:0,social:time+chance()*12,next:time+chance()*8,greet:0,dash:0,rush:1,wet:rain&&w.mind.prepared,wetAt:0,seen:null,home:w.yaw,gaze:0});w.go=1;w.face=undefined;},
    // Once a step, before anyone moves.
    begin(dt,walkers,riders){time+=dt;about=walkers;gore.step(dt,rain);fallen=[...walkers,...riders].filter(w=>w.on&&w.fall);for(let i=words.length-1;i>=0;i--)if(words[i].to<time||!words[i].w.on)words.splice(i,1);},
    step(w,dt,player,walkers,n){
      const m=w.mind,t=m.temper,speed=Math.hypot(player.vx,player.vz),d=Math.hypot(w.x-player.x,w.z-player.z);
      const far=Math.hypot(w.x-m.x,w.z-m.z)/dt;m.x=w.x;m.z=w.z;m.v+=((far<6?far:0)-m.v)*Math.min(1,dt*12);m.phase+=strideRate(m.v,m.gait)*dt;
      if(w.fall){if(!m.fell){part(w);m.act=null;m.then=null;w.go=1;w.face=undefined;m.fell=true;}return;}
      if(m.fell){m.fell=false;m.ran=false;if(m.tumble)m.tumble=false;else react(w,UP,'fall',player);}
      m.t+=dt;if(m.act&&(m.t>=m.len||m.chat&&!m.chat.on)){if(m.chat)part(w);else done(w);}
      if(!m.act&&m.dash&&m.dash<time){m.dash=0;w.go=1;}
      // Out of the way first, the rest afterwards.
      if(w.run){if(!m.ran){m.ran=true;part(w);act(w,'startle',.7,{go:1});}return;}
      if(m.ran){m.ran=false;if(speed>2)react(w,NEAR,'near',player,.75);}
      if(w.play){const a=d<14&&(t.name==='nosy'||speed>5)?wrap(Math.atan2(-(player.x-w.x),-(player.z-w.z))-w.yaw):9;m.gaze+=((Math.abs(a)<1.2&&!w.moves?a:0)-m.gaze)*Math.min(1,dt*4);if(m.face)w.yaw+=wrap(Math.atan2(-(m.face.x-w.x),-(m.face.z-w.z))-w.yaw)*Math.min(1,dt*6)*(w.seat===undefined&&!w.snap?1:0);return;}
      // An umbrella goes up a moment after the first drops, if there is one.
      if(rain!==m.wet&&(m.prepared||!rain)){m.wetAt||=time+.4+chance()*3;if(time>m.wetAt){m.wet=rain;m.wetAt=0;}}else m.wetAt=0;
      if(rain&&!m.prepared&&!w.still&&!m.act&&(t.haste>.4||t.name==='timid'))w.go=m.soaked=1.7;else if(m.soaked&&!rain){m.soaked=0;w.go=1;}
      if((n+Math.floor(time*60))%12===0){
        if(trouble.length&&(w.mode==='walk'||w.mode==='wait'))shun(w);
        // Somebody fell over near here.
        const f=fallen.find(o=>o!==w&&Math.hypot(o.x-w.x,o.z-w.z)<14);
        if(f&&m.seen!==f.fall&&w.mode!=='cross'){m.seen=f.fall;if(m.act!=='startle'&&chance()<.35+t.heed*.6)react(w,SEE,'see',f,.35);}
        if(!m.act&&w.mode!=='return'){live(w,player,d,speed);if(!m.act&&n%2===0)meet(w,walkers);}
        else if(m.act&&m.chat&&m.t>1.6&&chance()<.13&&m.turn){const o=m.chat;m.turn=false;o.mind.turn=true;m.act=m.row?'arms':'listen';o.mind.act=m.row?'scold':chance()<.25?'laugh':'tell';say(o,m.row?'quarrel':'chat',.35);}
      }
      if(m.face)w.face=Math.atan2(-(m.face.x-w.x),-(m.face.z-w.z));else if(w.still)w.face=m.home;
      // Heads turn after what is interesting: everybody's a little, some people's a lot.
      let to=0;if(d<16&&(t.name==='nosy'||speed>5&&t.heed>.45||speed<3&&d<6&&t.heed>.3)){const a=wrap(Math.atan2(-(player.x-w.x),-(player.z-w.z))-w.yaw);if(Math.abs(a)<1.9)to=clamp(a,-1.15,1.15);}m.gaze+=(to-m.gaze)*Math.min(1,dt*5);
    },
    // The horn: heard by those close by, first of all by whoever is in front.
    hoot(w,player){
      const m=w.mind,dx=w.x-player.x,dz=w.z-player.z,d=Math.hypot(dx,dz);if(w.fall||w.run||d>17||m.act&&m.act!=='phone'&&!m.chat&&d>6)return;
      const ahead=(dx*player.fx+dz*player.fz)/(d||1)>.4;if(!ahead&&d>7||chance()<(ahead?.12:.45))return;
      if(w.mode==='cross'){
        // Most hurry on; a hothead stops in the middle to make a point.
        if(m.temper.name==='hot'){react(w,HORN,'horn',player);m.len=1.7;}else{act(w,m.temper.name==='slow'?'back':'startle',.8,{go:1});w.cross+=m.temper.name==='slow'?.1:.6;say(w,'horn',.6);}
        return;
      }
      react(w,HORN,'horn',player,ahead?.9:.4);
    }
  };
}
