// Vehicles that stop for work. The snack truck parks at the kerb, puts up its hatch and sells:
// whoever walks by queues, is served, eats on the way. The postman leaves his scooter at the kerb,
// walks to a letterbox and back. arcade(house): how deep its covered walk is. Plain numbers only, so it runs under node.
import {distance} from '../sanchong/courses.js';
import {CURB_DEPTH} from '../sanchong/layout.js';
import {POSTMAN} from './cast.js';
import {facing,inSight,makeBorrow} from './borrow.js';

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const CRY=['好吃的來喔！熱的！','大腸包小腸，現烤的！','要什麼醬自己說喔','今天的雞蛋糕快沒了！'],SERVE=['好了，小心燙！','加辣的好了！','找你二十，謝謝！','多送你一塊～'],SHUT=['賣完收攤囉，明天再來！','換下一條街囉！'],LATE=['蛤～賣完了喔','排這麼久…'],MAIL=['掛號！有人在家嗎？','信放信箱喔！','這張是罰單，加油','包裹，簽收一下～'],FOOD=[0xc98a45,0xe0a03a,0xd9543f,0xb9743a];
// Where the counter is: metres behind the middle of the truck, and out to its right.
const COUNTER=.7,GAP=.82;

export function makeErrands({cars,walkers,knocks,cast,world,layout,reach,rand,stepAside,arcade=()=>0,small=false}){
  const people=makeBorrow({walkers,knocks,cast,stepAside}),shops=new Map(),rounds=new Map(),props=[],pick=l=>l[Math.floor(rand()*l.length)],most=small?4:7;let time=0;
  const beside=(v,back,out)=>({x:v.x-v.fx*back-v.fz*out,z:v.z-v.fz*back+v.fx*out});
  const solid=(x,z,r)=>{if(world?.poles?.(x,z,r)?.some(o=>Math.hypot(o.x-x,o.z-z)<r))return true;return Boolean(world?.near(x,z,r+.2).some(b=>{const c=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0),dx=x-b.x,dz=z-b.z;return Math.abs(dx*c-dz*n)<(b.hw??b.w/2)+r&&Math.abs(dx*n+dz*c)<(b.hl??b.d/2)+r;}));};

  // In a house, deep metres in front of one counted in, or its arcade left out.
  const within=(b,p,deep=0)=>{const c=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0),dx=p.x-b.x,dz=p.z-b.z,z=dx*n+dz*c;return Math.abs(dx*c-dz*n)<b.w/2+(deep>0?.1:0)&&z>-b.d/2&&z<b.d/2+deep;};
  // Free to stand on: also the covered walk under the houses, and the pavement in front where no scooters are parked.
  const taken=(x,z,r,houses)=>{const p={x,z};return solid(x,z,r)&&!(houses.some(b=>within(b,p,b.strip==='scooters'?0:(b.apron??(b.curb?CURB_DEPTH:0))+r)&&!within(b,p,r-arcade(b)))&&!world?.poles?.(x,z,r)?.some(o=>distance(o,p)<r));};
  const round=(v,far)=>(layout?.buildings??[]).filter(b=>Math.abs(b.x-v.x)<40&&Math.abs(b.z-v.z)<40&&distance(b,v)<far+(b.w+b.d)/2);

  // ---- The snack truck.
  function openUp(v,player){
    // The side of the queue: along the truck where the pavement is free, towards its back.
    const houses=round(v,9);let best=null;
    // Round a pole or a parked scooter the queue leaves a gap.
    for(const out of [1.95,1.7,2.3,2.8,3.3])for(const way of [1,-1]){const at=[];for(let i=0;i<most+3&&at.length<most&&(at.length||i<2);i++)if(!taken(...Object.values(beside(v,COUNTER+way*i*GAP,out)),.26,houses))at.push(i);if(!best||at.length>best.n)best={n:at.length,out,way,at};}
    // No room to queue: on to the next kerb.
    if(best.n<3){v.halt.stage='out';v.halt.t=0;v.errand=5;return null;}v.open=true;
    const s={v,...best,line:[],next:.4,serve:0,cry:1,t:0,shown:0};shops.set(v,s);
    // Nobody is looking: then some are waiting already.
    if(!inSight(v,player,reach))for(const w of walkers.filter(w=>people.able(w)&&!inSight(w,player,reach)&&!w.still).sort((a,b)=>distance(a,v)-distance(b,v)).slice(0,Math.min(s.n-1,small?2:4))){join(s,w);Object.assign(w,spot(s,s.line.length-1));}
    return s;
  }
  const spot=(s,i)=>({...beside(s.v,COUNTER+s.way*s.at[i]*GAP,s.out+(i%2)*.1),yaw:i?facing(s.v.fx*s.way,s.v.fz*s.way):facing(s.v.fz,-s.v.fx)});
  function join(s,w){people.take(w,{horn(){if(rand()<.5)cast.say(w,'horn');}});w.queue=s;w.since=0;s.line.push(w);}
  function shut(s,sold){
    const {v}=s;v.open=false;shops.delete(v);if(sold)cast.shout(v,pick(SHUT));
    for(const [i,w] of s.line.entries()){w.queue=null;if(w.play)people.free(w);if(sold&&i===0)cast.tell(w,pick(LATE));}s.line.length=0;
  }
  function sell(s,dt){
    const {v,line}=s;s.t+=dt;for(let i=line.length-1;i>=0;i--)if(line[i].queue!==s||!line[i].play||!line[i].on){line[i].queue=null;line.splice(i,1);}
    const left=v.halt?v.halt.stay-v.halt.t:0;
    if((s.next-=dt)<0&&line.length<s.n&&left>8){
      s.next=1.2+rand()*2.4;let best=null,near=34;
      for(const w of walkers){if(!people.able(w)||w.still&&rand()<.8)continue;const dx=w.x-v.x,dz=w.z-v.z,d=Math.hypot(dx,dz),out=-dx*v.fz+dz*v.fx;if(out<.4||out>10||d>=near)continue;if(w.mind.ate>time)continue;near=d;best=w;}
      if(best)join(s,best);
    }
    line.forEach((w,i)=>{const p=spot(s,i);w.since+=dt;w.to={...p,speed:w.there?1:1.5,move:i?['look','folded','phone','peek','tally','nodding'][(w.id+Math.floor((time+w.id)/6))%6]:s.serve>0?'pay':'point',clock:i?time+w.id:s.serve,len:3.2};if(w.to.move==='phone')w.to.move='sip';});
    const first=line[0];
    if(first?.there){s.serve+=dt;if(s.serve>3.4){
      s.serve=0;s.shown++;line.shift();first.queue=null;people.free(first);first.mind.ate=time+240;
      // A skewer in the hand, if there is a hand for it.
      if(!first.mind.hands&&first.mind.hand>0&&!first.mind.arm){const gear=first.wears.gear.filter(([n])=>n!=='phone');first.wears={...first.wears,gear:[...gear,['snackbag',pick(FOOD),first.wears.woman?1:0]]};first.mind.hand=0;first.mind.carry='cup';first.mind.meal=time+18+rand()*14;eaters.push({w:first,mind:first.mind,wears:first.wears,was:{...first.wears,gear}});}
      cast.shout(v,pick(SERVE));}}else s.serve=0;
    if((s.cry-=dt)<0){s.cry=7+rand()*7;if(line.length>1&&rand()<.5)cast.say(pick(line),'queue');else cast.shout(v,pick(CRY));}
  }
  // Whoever has something to eat eats it as they go; then the hand is free again.
  const eaters=[];
  function eat(){for(let i=eaters.length-1;i>=0;i--){const o=eaters[i],{w}=o;if(w.mind!==o.mind||!w.on||w.fall){eaters.splice(i,1);continue;}if(time>o.mind.meal){if(w.wears===o.wears)w.wears=o.was;w.mind.carry='';w.mind.hand=1;if(w.mind.act==='eat')w.mind.act=null;eaters.splice(i,1);}
    else if(!w.play&&w.mode==='walk'&&!w.mind.act&&(time+w.id)%4<.02)cast.act(w,'eat',3,{go:.85});}}

  // ---- The postman.
  function setOff(v){
    // Straight across the pavement, under the arcade if there is one, to the front of the house.
    const near=round(v,14);let wall=null,house=null;
    for(let d=v.width/2+.7;d<10.5&&!house;d+=.2){
      const p=beside(v,0,d);if(world?.poles?.(p.x,p.z,.3)?.some(o=>distance(o,p)<.3))return;house=near.find(b=>within(b,p,-arcade(b)))??null;wall=d;
      if(!house&&solid(p.x,p.z,.05)&&!near.some(b=>within(b,p,(b.apron??(b.curb?CURB_DEPTH:0))+.1)))return;
    }
    if(!house||wall<1.3)return;const yaw=facing(v.fz,-v.fx)+Math.PI,door=beside(v,0,wall-.62);
    // A shop takes its post over the counter.
    const shop=house.sign>=0||house.shops?.length,box={on:true,...beside(v,0,wall-.04),y:0,yaw,tilt:0,wears:{prop:'letterbox',with:[rand()<.6?0xb8322c:0x2f6f5a]}};
    // A prop looks the way its front does: to the street.
    box.yaw=facing(v.fz,-v.fx);if(!shop){props.push(box);if(props.length>6)props.shift();}
    const w={rider:true,crew:true,on:true,...beside(v,-.1,v.width/2+.25),yaw,wears:POSTMAN,tint:0xffffff,tall:1,phase:0,pace:1.5,mode:'crew',still:false,fall:null,mind:{}};
    knocks.riders.push(w);v.away=true;v.halt.stay=1e9;rounds.set(v,{v,w,door,yaw,box,stage:'go',t:0});if(rand()<.6)cast.tell(w,pick(MAIL));
  }
  function back(r){const i=knocks.riders.indexOf(r.w);if(i>=0)knocks.riders.splice(i,1);r.w.on=false;r.v.away=false;rounds.delete(r.v);if(r.v.halt)Object.assign(r.v.halt,{stage:'out',t:0});}
  function deliver(r,dt){
    const {v,w}=r;r.t+=dt;if(!v.on||v.knock||v.model!=='post'||!v.halt)return back(r);
    const go=to=>{const d=distance(w,to);if(d<.16)return true;const s=Math.min(d,1.7*dt);w.x+=(to.x-w.x)/d*s;w.z+=(to.z-w.z)/d*s;w.yaw+=wrap(facing(to.x-w.x,to.z-w.z)-w.yaw)*Math.min(1,dt*9);w.phase+=s*4.1;w.moves=null;return false;};
    if(r.stage==='go'){if(go(r.door)||r.t>9){r.stage='post';r.t=0;}}
    else if(r.stage==='post'){w.yaw+=wrap(r.yaw-w.yaw)*Math.min(1,dt*8);w.moves=r.t<2.1?{name:'letter',t:r.t,len:3}:{name:'pay',t:r.t-2.1,len:1.3};if(r.t>3.3){r.stage='home';r.t=0;}}
    else if(go(beside(v,-.1,v.width/2+.3))||r.t>9)back(r);
  }
  return {
    props,shops,rounds,people,
    clear(){for(const s of [...shops.values()])shut(s,false);for(const r of [...rounds.values()])back(r);people.clear();props.length=0;eaters.length=0;},
    step(dt,player){
      time+=dt;
      for(const v of cars){
        if(!v.on||v.knock)continue;const stands=v.halt?.stage==='stand'&&v.v<.1;
        if(v.model==='snack'&&stands&&!shops.has(v)&&!v.halt.tried){v.halt.tried=true;openUp(v,player);}
        else if(v.model==='post'&&stands&&!rounds.has(v)&&!v.halt.tried){v.halt.tried=true;setOff(v);}
      }
      for(const s of [...shops.values()]){const {v}=s;if(!v.on||v.knock||v.model!=='snack'||v.halt?.stage!=='stand'||cast.rain&&s.t>6)shut(s,v.on&&!v.knock&&v.model==='snack');else sell(s,dt);}
      for(const r of [...rounds.values()])deliver(r,dt);
      people.step(dt,player);eat();
      for(let i=props.length-1;i>=0;i--)if(distance(props[i],player)>reach)props.splice(i,1);
    },
    drain:()=>[]
  };
}
