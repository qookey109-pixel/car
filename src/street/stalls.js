// Who stands at the market stalls, sits round the red tables of the late kitchens and works in the
// small workshops. The places come from city/markets.js, the scenes are played by play.js like
// those in the parks. Grown-ups drink; children only come along to the market. Plain numbers only.
import {ACTS,P} from './poses.js';

const TAU=Math.PI*2,facing=(dx,dz)=>Math.atan2(-dx,-dz),ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const frameOf=t=>{const c=Math.cos(t.yaw),s=Math.sin(t.yaw);return (x,z)=>({x:t.x+x*c+z*s,z:t.z-x*s+z*c});};
const arm=(q,side,swing,elbow,out=.07,turn=0)=>{const k=side<0?P.swingL:P.swingR;q[k]=swing;q[k+1]=elbow;q[k+2]=out;q[k+3]=turn;};
// Deeds of their own: seated ones start from sitting down.
Object.assign(ACTS,{
  eat(q,t){ACTS.sit(q,t);const k=ease((t%2.4)/.5)*(1-ease((t%2.4-1)/.5));arm(q,1,.62+.5*k,1.25+.85*k,.1,.3);arm(q,-1,.72,1.35,.08,.4);q[P.bend]=.2+.06*k;q[P.nod]=.32-.1*k;q[P.look]=0;},
  toast(q,t){ACTS.sit(q,t);const c=t%5,up=ease(c/.5)*(1-ease((c-1.5)/.4)),sip=ease((c-1.8)/.4)*(1-ease((c-3.2)/.5));arm(q,1,.6+.75*up+.5*sip,1.1-.75*up+.95*sip,.08,.15+.15*sip);q[P.bend]=.06+.16*up-.12*sip;q[P.nod]=-.1*up-.28*sip;},
  cheersit(q,t){ACTS.sit(q,t);const a=Math.abs(Math.sin(t*6));q[P.bend]=.1-.16*a;q[P.nod]=-.18*a;arm(q,1,1.5+.5*a,.7,.3);arm(q,-1,.7,1.1,.1,.3);},
  chop(q,t){const k=Math.max(0,Math.sin(t*8.5));arm(q,1,.72+.42*k,1.2+.3*k,.06,.2);arm(q,-1,.7,1.15,.05,.45);q[P.bend]=.16;q[P.nod]=.42;},
  bagup(q,t){const k=Math.sin(t*3.1);arm(q,1,.85+.15*k,.9,.08,.25);arm(q,-1,.85-.15*k,.9,.08,.25);q[P.bend]=.2+.05*k;q[P.nod]=.35;},
  hand(q,t){const k=ease((t%3.6)/.5)*(1-ease((t%3.6-1.5)/.6));arm(q,1,.6+.75*k,1.2-.95*k,.05,.1);q[P.bend]=.05+.12*k;q[P.nod]=.1;},
  weld(q,t){ACTS.crouch(q);q[P.lift]=-.5;q[P.bend]=.42;q[P.nod]=.3;arm(q,1,1.15+Math.sin(t*1.9)*.05,.55,.05,.3);arm(q,-1,1.05,.7,.1,.35);},
  hammer(q,t){const c=t%1.1,up=ease(c/.55),go=ease((c-.55)/.14);arm(q,1,.8+1.15*up-1.2*go,1.5-.2*up-.6*go,.08,.15);arm(q,-1,.8,.95,.06,.35);q[P.bend]=.24-.1*up+.18*go;q[P.nod]=.32;},
  feedin(q,t){const k=.5+.5*Math.sin(t*2.2);arm(q,1,.9+.3*k,.9-.55*k,.05,.15);arm(q,-1,.9+.3*k,.9-.55*k,.05,.15);q[P.bend]=.14+.12*k;q[P.nod]=.3;}
});
const CALLS={morning:['來喔！現採的啦！','一把二十，三把五十！','阿姨，今天魚很新鮮','蔥薑送你啦','俗俗賣，賣完要收攤了','高麗菜甜喔！','這個我自己種的'],night:['來喔來喔，剛炸好的！','帥哥，要不要辣？','內用還外帶？','最後兩份喔！','排隊排這邊！','加九層塔嗎？','先試吃沒關係！'],dusk:['收攤價，通通五十！','下班順便帶回去啦','最後一條魚喔！','煮好的，回家就能吃']};
const ASK={morning:['老闆，算便宜一點啦','這個怎麼賣？','幫我挑甜的','蔥呢？','昨天才三十欸'],night:['我要大辣！','好香喔…','一份雞排不要切','還要排多久？','先拍照先拍照','這攤有上電視嗎？'],dusk:['晚餐就吃這個好了','剩下的都給我','這個怎麼賣？']};
const TABLE=['乾啦！','再來一手！','老闆，加湯！','這攤我請！','今天不醉不歸','你養金魚喔？','明天還要上班欸…','這個夠味！','我跟你講一個秘密…','喝完這杯再說'],DUCK=['湯頭很補喔','老闆，加麵線！','手腳都熱起來了','再切一盤米血','薑味夠！'];
const SHOP=['這批下午要出貨','幫我扶一下','戴護目鏡啦！','機器又卡住了','三點喝個涼的','尺寸再量一次'];
const PEOPLE={morning:['shopper','granny','uncle','shopper','passer','elder','ol'],night:['college','student','passer','tourist','shopper','ol','bro','streamer'],dusk:['ol','office','shopper','passer','granny','parent']};
const CUTS=new Set(['meat','poultry','fish','squid']),STIRS=new Set(['cutlet','tofu','sausage','oyster','soup','dumpling','potato','corn']);
const NO=['trolley','stroller','suitcase','umbrella'];

export const SCENES={
  stall(s,t){
    const at=frameOf(t),w=t.w,pile=PEOPLE[t.when],n=s.small?Math.floor(s.r()*2):1+Math.floor(s.r()*2.4),cook=STIRS.has(t.sells),seller=s.join(cook&&s.r()<.5?'cook':'vendor',{hands:0}),spot=at(...t.man),work=cook?'stir':CUTS.has(t.sells)?'chop':'bagup';
    const who=Array.from({length:n},(_,i)=>({p:at(((i+.5)/n-.5)*w*.95,.98+s.r()*.22),w:s.join(s.pick(pile),{drop:NO}),off:s.r()*11}));let next=1+s.r()*9;
    return ()=>{
      const c=(s.t+t.id%7)%14;seller.to={...spot,yaw:t.yaw+Math.PI,speed:1.1,move:c<5?'hawk':c<11?work:'hand',clock:s.t};
      for(const o of who){const k=(s.t+o.off)%16,d={x:t.x-o.p.x,z:t.z-o.p.z};o.w.to={...o.p,yaw:facing(d.x,d.z),speed:1.1,move:k<5?'look':k<8?'hand':k<12?'tell':'phone',clock:s.t+o.off};}
      if(s.t>next){next=s.t+9+s.r()*16;const a=s.r()<.55||!who.length;s.say(a?seller:s.pick(who).w,s.pick((a?CALLS:ASK)[t.when]));}
    };
  },
  // Red tables, beer and a full wok, or a pot of duck in ginger; the cook goes round with plates
  // and sets them down between two seats, never on a guest.
  supper(s,t){
    const seats=[],tables=s.small?t.tables.slice(0,1):t.tables.slice(0,3),duck=t.what==='duck';
    for(const q of tables){const n=s.small?3:2+Math.floor(s.r()*2.9),from=s.r()*TAU;q.from=from;for(let i=0;i<n;i++){const a=from+i/4*TAU,p={x:q.x+Math.sin(a)*.8,z:q.z+Math.cos(a)*.8};seats.push({p,yaw:facing(q.x-p.x,q.z-p.z),q,i,off:s.r()*20,w:s.join(s.pick(['uncle','worker','office','bro','passer','slipper','ol','college','chief']),{seat:1,drop:['hard','toolbox','phone']})});}}
    const cook=s.join('cook',{hands:0}),at=frameOf(t),way=[at(-t.w/2+.7,-t.deep*.5+.5),...tables.map(q=>{const back=t.yaw+Math.PI,a=q.from+TAU/8+Math.round((back-q.from-TAU/8)/(TAU/4))*TAU/4,p={x:q.x+Math.sin(a)*.98,z:q.z+Math.cos(a)*.98};return {...p,yaw:facing(q.x-p.x,q.z-p.z)};})];let next=2+s.r()*5;
    return ()=>{
      for(const o of seats){const round=Math.floor(s.t/7+(o.q.x+o.q.z)%3),c=(s.t+o.off)%22,all=s.t%21<5;o.w.to=o.w.here?{...o.p,yaw:o.yaw,seat:.45,rail:true,move:all?'toast':c<9?'eat':c<14?'sitchat':c<17?'cheersit':c<20?'sitphone':'sit',clock:all?s.t%21:s.t+o.off,round}:{...o.p,yaw:o.yaw,speed:1.2};}
      const c=s.t%(way.length*6),k=Math.floor(c/6),p=way[k];cook.to={...p,yaw:p.yaw??t.yaw,speed:1.3,move:k?'hand':'stir',clock:s.t};
      if(s.t>next){next=s.t+6+s.r()*9;const o=s.pick(seats);s.say(o.w,s.pick(duck&&s.r()<.5?DUCK:TABLE));}
    };
  },
  works(s,t){
    const at=frameOf(t),who=[{p:at(-t.w*.22,.35),yaw:t.yaw,move:t.what==='weld'?'weld':'feedin',kind:'mechanic'},...(s.small?[]:[{p:at(t.w*.24,.3),yaw:t.yaw+.5,move:s.r()<.5?'hammer':'fix',kind:s.r()<.5?'worker':'mechanic'}])].map(o=>({...o,w:s.join(o.kind,{hands:0,gear:g=>!['toolbox','wrench'].includes(g)})}));let next=4+s.r()*9;
    return ()=>{
      for(const [i,o] of who.entries()){const rest=(s.t+i*9)%31>26;o.w.to={...o.p,yaw:o.yaw+(rest?Math.PI:0),speed:1.1,move:rest?'stretch':o.move,clock:s.t};}
      if(s.t>next){next=s.t+14+s.r()*20;s.say(s.pick(who).w,s.pick(SHOP));}
    };
  }
};

// The places as play.js wants them. Each keeps its own object, so a scene goes on while one stays near.
export function stallSpots(markets){
  const made=new Map(),keep=(o,key,make)=>{const k=o.id+key;if(!made.has(k))made.set(k,make());return made.get(k);};
  return (p,reach)=>{
    const out=[],near=o=>Math.hypot(o.x-p.x,o.z-p.z)<reach;
    for(const s of markets.near(p,reach))if(s.open)for(const o of s.stalls)if(near(o))out.push(keep(o,s.open,()=>({x:o.x,z:o.z,yaw:o.yaw,w:o.w,man:o.man,id:o.id,when:s.open,sells:o.sells[s.open],kind:'stall',r:1.2,n:3,weight:1,roof:true})));
    for(const o of markets.late(p,reach))out.push(keep(o,'s',()=>({x:o.x,z:o.z,yaw:o.yaw,w:o.w,deep:o.deep,tables:o.tables,id:o.id,what:o.kind,kind:'supper',r:1.6,n:7,weight:0,roof:true})));
    for(const o of markets.busy(p,reach))out.push(keep(o,'w',()=>({x:o.x,z:o.z,yaw:o.yaw,w:o.w,deep:o.deep,id:o.id,what:o.kind,kind:'works',r:1.6,n:2,weight:1,roof:true})));
    return out;
  };
}
