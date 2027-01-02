// What moves in the sky, as plain numbers: aircraft on the real approach to 松山, a helicopter,
// pigeons round their loft, egrets, kites, a camera drone, fireworks, shooting stars and, once in
// a long while, something nobody can explain. aloftScene.js draws it; this runs under node.
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),soft=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const chance=i=>{const s=Math.sin(i*127.1+3.7)*43758.5453;return s-Math.floor(s);};

// Runway 10 of 松山 on this map, from its published threshold (25°04.20'N 121°32.38'E) laid over the
// street plan like the lanes' names were. `out` points back along the approach, over 三重 and 蘆洲.
export const RUNWAY=Object.freeze({x:5997,z:417,out:[-.99923,-.0391],long:2570});
// Landing from the west: 3 degrees down to the runway, k metres before it. Taking off to the west
// an aircraft is well up by the time it gets here.
export const glide=k=>21+k*Math.tan(3*Math.PI/180),climb=k=>260+k*.085;
// No civil flights between eleven at night and six.
export const flying=minute=>{const m=minute%1440;return m>=360&&m<1380;};
// Most days they land over the town; on a day with west wind they take off over it.
export const westward=minute=>Math.floor(minute/1440)%4===3;

// What a weather and an hour allow. w: one of weather.js.
export function allowed(w,mode){
  const calm=!w.wind,dry=!w.drops[0],clear=w.veil<1,day=mode!=='night';
  return {jet:calm,heli:calm&&clear&&!w.thunder&&w.veil<.5,pigeon:calm&&dry&&clear&&day,egret:calm&&!w.thunder&&w.drops[0]<1000&&day,kite:calm&&dry&&clear&&day,drone:calm&&dry&&clear,fire:calm&&dry&&clear&&!day,star:calm&&!day&&w.grey<.5,ufo:calm&&clear&&!w.thunder};
}
// How far something in the sky can be made out, metres.
export const seen=w=>w.cap<1e8?w.cap*2.1:w.grey<.1?9000:w.grey<.5?5200:1700;

const INKS={jet:[0x1f7f86,0xd9772b,0x33508c,0x7c4a86,0x4c8a4a],kite:[0xe0452f,0xf0b82a,0x2f7fc4,0xc8409a,0x3f9f5c],heli:[0xc8352c,0xe08a1e,0x2a5f9e]};
const SPARK=[0xff5a48,0xffd070,0x49b8ff,0x62f07c,0xff6ad8,0xfff0c0];

// spots: where play.js has somebody holding a kite; who(spot): that person, when about.
// tops(x,z,r): the roofs near a point, {x,z,h,r}.
export function makeAloft({spots=[],who=()=>null,tops=()=>[],small=false,random=Math.random}={}){
  const r=(a,b)=>a+random()*(b-a),pick=l=>l[Math.floor(random()*l.length)];
  const wait={jet:0,heli:r(40,90),egret:r(8,25),drone:r(30,70),fire:6,star:r(4,12),ufo:r(240,1100)},level={};
  const jets=[],stars=[],shells=[],up=new Map();const face={x:0,z:-1};let t=0,heli=null,egrets=null,drone=null,show=null,ufo=null,bow=0,bowT=0,wet=false,nextBow=r(25,70),first=true,can={},range=9000;const heard=[];
  const ahead=(p,far,side=0)=>({x:p.x+p.fx*far-p.fz*side,z:p.z+p.fz*far+p.fx*side});
  // Where between the houses there is sky to be seen: the first way near straight on, out of some
  // to both sides, where no roof stands higher than `steep` (height over distance).
  const gap=(p,steep,spread,far=260)=>{
    let best=null;for(let i=0;i<9;i++){
      const a=(i%2?1:-1)*Math.ceil(i/2)/4*spread,c=Math.cos(a),q=Math.sin(a),fx=p.fx*c-p.fz*q,fz=p.fz*c+p.fx*q;let high=0;
      for(let s=14;s<far&&high<steep;s+=9)for(const b of tops(p.x+fx*s,p.z+fz*s,18))if(Math.hypot(b.x-p.x-fx*s,b.z-p.z-fz*s)<b.r+4)high=Math.max(high,(b.h-2.5)/s);
      if(!best||high<best.high-.02)best={x:p.x,z:p.z,fx,fz,high};if(high<steep*.8)break;
    }
    return best;
  };
  // Across the view, `far` metres in front, from one side to the other.
  const cross=(p,far,half)=>{const s=random()<.5?-1:1,a=ahead(p,far*r(.85,1.15),-half*s),b=ahead(p,far*r(.85,1.15),half*s),l=Math.hypot(b.x-a.x,b.z-a.z);return {x:a.x,z:a.z,dx:(b.x-a.x)/l,dz:(b.z-a.z)/l,l,s:0};};
  const call={
    jet(p,k){const west=p.minute!==undefined&&westward(p.minute);jets.push({west,prop:random()<.4,k:k??(west?0:9800),tint:pick(INKS.jet),off:r(0,9)});},
    heli(p){p=gap(p,.2,.5);heli={...cross(p,r(390,480),800),h:r(84,102),tint:pick(INKS.heli)};},
    egret(p){egrets={...cross(p,r(56,80),120),h:r(15,19.5),n:3+Math.floor(random()*(small?3:5))};},
    drone(p){p=gap(p,.2,.35,120);drone={...ahead(p,r(30,36),r(-2.5,2.5)),h:r(9.6,11),t:0,yaw:r(0,TAU)};},
    fire(p){const {fx,fz}=gap(p,.19,.5),d=r(430,540);show={x:p.x+fx*d,z:p.z+fz*d,t:0,next:0,left:small?12:18};},
    star(p){const yaw=Math.atan2(-p.fx,-p.fz)+r(-.55,.55),e=r(.2,.3),s=random()<.5?-1:1;stars.push({yaw,e,turn:s*r(.2,.42),drop:r(.06,.15),t:0,T:r(.7,1.2)});},
    ufo(p){p=gap(p,.2,.45,160);const far=r(105,135),q=ahead(p,far);ufo={x:q.x,z:q.z,h:r(27,33),t:0,stay:r(7,10),from:{x:p.fx*700+p.fz*500,z:p.fz*700-p.fx*500},turn:random()<.5?-1:1};}
  };
  const every={heli:[150,270],egret:[45,110],drone:[90,190],fire:[110,210],star:[22,60],ufo:[420,1500]};
  function burst(s){
    const kind=pick([0,0,2,3,0,3,2,1]),n=small?50:110,ink=pick(SPARK);
    shells.push({x:s.x+r(-40,40),z:s.z+r(-40,40),h:r(98,146),t:0,up:1.5,n,kind,ink,two:random()<.4?pick(SPARK):ink,v:r(85,135),T:kind===3?3.2:2.3,loud:false,id:Math.floor(random()*999)});
  }
  return {
    call,allowed:()=>can,get ufo(){return ufo;},get bow(){return bow*bow*(3-2*bow);},get jets(){return jets;},get show(){return show;},get shells(){return shells;},
    // p: {x,z,fx,fz,vx,vz}. Returns what there is to tell or to hear.
    step(dt,p,{minute,mode,weather}){
      t+=dt;p.minute=minute;face.x=p.fx;face.z=p.fz;can=allowed(weather,mode);range=seen(weather);heard.length=0;
      for(const k in can)level[k]=clamp((level[k]??(can[k]?1:0))+(can[k]?dt:-dt)*.7,0,1);
      if(!dt)return heard;
      // A rainbow by day, when the rain has just gone or while it only drizzles.
      {const rain=weather.drops[0]>0,day=mode!=='night'&&!weather.wind&&weather.veil<.5;if(wet&&!rain&&day)bowT=80;wet=rain;if(rain&&weather.drops[0]<1000&&day&&bowT<=0&&(nextBow-=dt)<=0){bowT=45;nextBow=r(70,160);}if(!day||weather.drops[0]>=1000)bowT=Math.min(bowT,0);bowT-=dt;bow=clamp(bow+(bowT>0?dt/4:-dt/9),0,1);}
      // Something is already on its way in when the game begins.
      if(can.jet&&flying(minute)&&(wait.jet-=dt)<=0){call.jet(p,first&&!westward(minute)?7600:undefined);wait.jet=r(80,140);first=false;}
      for(let i=jets.length-1;i>=0;i--){const j=jets[i];j.k+=(j.west?84:-69)*dt;if(j.k<-200||j.k>11000||!can.jet&&level.jet===0)jets.splice(i,1);}
      for(const k in every){const on={heli,egret:egrets,drone,fire:show,ufo}[k];if(can[k]&&!on&&(wait[k]-=dt)<=0){call[k](p);wait[k]=r(...every[k]);}}
      if(heli&&((heli.s+=46*dt)>heli.l||!can.heli&&level.heli===0))heli=null;
      if(egrets&&((egrets.s+=10.5*dt)>egrets.l||!can.egret&&level.egret===0))egrets=null;
      if(drone&&((drone.t+=dt)>26||!can.drone&&level.drone===0))drone=null;
      if(show){show.t+=dt;if((show.next-=dt)<=0&&show.left>0&&can.fire&&shells.length<4){burst(show);if(random()<.35)burst(show);show.left--;show.next=r(.5,1.5);}if(show.left<=0&&!shells.length||!can.fire)show=null;}
      for(let i=shells.length-1;i>=0;i--){const s=shells[i];s.t+=dt;const d=Math.hypot(s.x-p.x,s.z-p.z,s.h);if(!s.loud&&s.t>s.up+d/343){s.loud=true;heard.push({type:'boom',d,long:s.kind===3});}if(s.t>s.up+s.T)shells.splice(i,1);}
      for(let i=stars.length-1;i>=0;i--)if((stars[i].t+=dt)>stars[i].T+.35)stars.splice(i,1);
      if(ufo){
        ufo.t+=dt;const d=Math.hypot(ufo.x-p.x,ufo.z-p.z);
        // It does not let anybody come close.
        if(ufo.t>1.6&&ufo.t<1.6+ufo.stay&&d<48)ufo.stay=ufo.t-1.6;
        if(ufo.t>1.6+ufo.stay+1.5){ufo=null;heard.push({type:'ufo'});}
      }
      return heard;
    },
    // put(kind,{x,y,z,yaw,pitch,roll,size,a,b,tint}) for solid things, light(x,y,z,hex,metres,alpha,sharp)
    // for small lights, string(from,to) for the line of a kite. eye: where it is seen from.
    draw(eye,put,light,string,night){
      const haze=(x,y,z,k=1)=>Math.exp(-1.6*(Math.hypot(x-eye.x,y-eye.y,z-eye.z)/(range*k))**2),loud={jet:0,heli:0,ufo:0,worth:false},view=(x,z,y,low=.1)=>{const dx=x-eye.x,dz=z-eye.z,d=Math.hypot(dx,dz);if((dx*face.x+dz*face.z)/d>.86&&(y-eye.y)/d>low&&(y-eye.y)/d<.72)loud.worth=true;};
      // Project on the right axis before the renderer moves far objects closer.
      // Height keeps a sound directly overhead near the centre.
      const pan=(x,z,d)=>.86*((z-eye.z)*face.x-(x-eye.x)*face.z)/Math.max(1,d);
      for(const j of jets){
        const out=Math.abs(j.k),x=RUNWAY.x+RUNWAY.out[0]*out,z=RUNWAY.z+RUNWAY.out[1]*out,y=j.west?climb(j.k):glide(Math.max(0,j.k)),yaw=Math.atan2(RUNWAY.out[0],RUNWAY.out[1])+(j.west?Math.PI:0),a=haze(x,y,z)*level.jet;
        if(a>.4)view(x,z,y,.19);const d=Math.hypot(x-eye.x,y-eye.y,z-eye.z);const gain=level.jet*(260/d)**1.5*(j.prop?.6:1)*(j.west?1.25:1);
        if(gain>loud.jet){loud.jet=gain;loud.jetPan=pan(x,z,d);}
        const roll=Math.sin(t*.5+j.off)*.02;put(j.prop?'prop':'jet',{x,y,z,yaw,pitch:j.west?.12:.045,roll,size:1,a,b:j.prop?t*40:j.west?0:1,tint:j.tint});
        const c=Math.cos(yaw),s=Math.sin(yaw),at=(u,v,w)=>[x+u*c+w*s,y+v,z-u*s+w*c],far=haze(x,y,z,1.7)*level.jet,lit=night?1:.45,half=j.prop?13.4:17;
        light(...at(-half,.6,3),0xff3030,2.2,far*lit);light(...at(half,.6,3),0x30ff60,2.2,far*lit);const b=(t+j.off)%1.1;if(b<.09||b>.18&&b<.26)light(...at(0,.5,17),0xffffff,4.5,far);if((t+j.off)%1.3<.16)light(...at(0,-2,0),0xff2020,4,far);
        // Landing lights shine forward, so they are brightest to whoever it comes towards.
        const fore=(-(eye.x-x)*s-(eye.z-z)*c)/d;if(fore>0)for(const u of [-2.2,2.2])light(...at(u,-.6,-5),0xfff4d8,(night?6:3.5)*(.35+fore*fore),far*fore);
      }
      if(heli){
        const x=heli.x+heli.dx*heli.s,z=heli.z+heli.dz*heli.s,y=heli.h+Math.sin(t*.4)*3,yaw=Math.atan2(-heli.dx,-heli.dz),a=haze(x,y,z)*level.heli*soft(0,60,Math.min(heli.s,heli.l-heli.s)),d=Math.hypot(x-eye.x,y-eye.y,z-eye.z);
        if(a>.5)view(x,z,y);put('heli',{x,y,z,yaw,pitch:-.1,roll:Math.sin(t*.7)*.05,size:1.5,a,b:t*27,tint:heli.tint});loud.heli=level.heli*Math.min(1,(135/d)**1.25);
        loud.heliPan=pan(x,z,d);
        loud.rotor=1-46*((x-eye.x)*heli.dx+(z-eye.z)*heli.dz)/(343*d);
        if(t%1<.14)light(x,y-1.9,z,0xff2a20,3.2,a);light(x+heli.dx*-11,y+.9,z+heli.dz*-11,0xffffff,1.1,a*(night?.9:.2));if(night)light(x+heli.dx*5,y-1.6,z+heli.dz*5,0xfff2d0,3.4,a*.8);
      }
      // Racing pigeons go round and round above the roof they live on. One loft to every half kilometre.
      if(level.pigeon>0){
        const C=300,ci=Math.floor(eye.x/C),cj=Math.floor(eye.z/C),lofts=[];for(let i=ci-1;i<=ci+1;i++)for(let j=cj-1;j<=cj+1;j++){const id=i*57+j*131,x=(i+.2+.6*chance(id))*C,z=(j+.2+.6*chance(id+.5))*C;lofts.push({id,x,z,d:Math.hypot(x-eye.x,z-eye.z)});}
        for(const q of lofts.sort((a,b)=>a.d-b.d).slice(0,small?1:2)){
          const near=level.pigeon*(1-soft(260,330,q.d));if(!near)continue;
          const w=q.id%2?.27:-.27,a=t*w+q.id,R=46+14*Math.sin(t*.13+q.id),cx=q.x+Math.cos(a)*R,cz=q.z+Math.sin(a)*R,cy=33+6*Math.sin(t*.19+q.id),yaw=Math.atan2(Math.sin(a)*w,-Math.cos(a)*w),c=Math.cos(yaw),s=Math.sin(yaw),n=small?15:26;
          for(let i=0;i<n;i++){const u=(chance(i)-.5)*11+Math.sin(t*.9+i)*.8,v=(chance(i+.3)-.5)*4+Math.sin(t*1.3+i*2)*.4,o=(chance(i+.6)-.5)*13+Math.cos(t*.7+i*3)*.9,x=cx+u*c+o*s,z=cz-u*s+o*c,y=cy+v,rest=soft(.35,.75,Math.sin(t*.8+q.id+i*.06));
            put('pigeon',{x,y,z,yaw:yaw+Math.sin(t+i)*.08,pitch:.04,roll:w>0?-.38:.38,size:1.5,a:near*haze(x,y,z),b:.28*rest+(1-rest)*Math.sin(t*34+i*1.9)*.85,tint:[0x6f7a88,0x8a94a0,0xe9eaea,0x5c6470,0x9c8478][Math.floor(chance(i+.8)*5)]});}
        }
      }
      if(egrets){
        const yaw=Math.atan2(-egrets.dx,-egrets.dz),fade=level.egret*soft(0,25,Math.min(egrets.s,egrets.l-egrets.s));
        for(let i=0;i<egrets.n;i++){const m=Math.ceil(i/2),k=i%2?1:-1,along=egrets.s-m*2.9+Math.sin(t*.6+i)*.5,side=k*m*2.3+Math.sin(t*.5+i*2)*.4,x=egrets.x+egrets.dx*along-egrets.dz*side,z=egrets.z+egrets.dz*along+egrets.dx*side,y=egrets.h+Math.sin(t*.7+i)*.6;
          put('egret',{x,y,z,yaw,pitch:0,roll:0,size:1.45,a:fade*haze(x,y,z),b:.12+Math.sin(t*13-i*.8)*.62,tint:0xffffff});}
      }
      if(level.kite>0){
        let n=0;for(const q of spots){
          const d=Math.hypot(q.x-eye.x,q.z-eye.z);if(d>400||n>=(small?2:4))continue;const w=who(q),h=(up.get(q.id)??(d<70&&!w?0:1))+(d<70&&!w?-.03:.03),held=clamp(h,0,1);up.set(q.id,held);if(!held)continue;n++;
          const id=q.id*1.37,a=held*level.kite*(1-soft(320,400,d)),long=34+16*chance(id),x=q.x+long*.62+Math.sin(t*.43+id)*3.5+Math.sin(t*1.1+id)*.9,z=q.z+long*.5+Math.cos(t*.37+id)*3.5,y=long+Math.sin(t*.61+id)*2.2+Math.sin(t*1.7+id)*.5,hx=w?.x??q.x,hz=w?.z??q.z;
          put('kite',{x,y,z,yaw:Math.atan2(x-hx,z-hz)+Math.sin(t*.9+id)*.12,pitch:.62,roll:Math.sin(t*.8+id)*.25,size:1.6,a,b:Math.sin(t*5+id)*.5,tint:INKS.kite[q.id%5]});if(d<150)string({x:hx,y:1.35,z:hz},{x,y:y-.1,z},a);
        }
      }
      if(drone){
        const x=drone.x+Math.sin(t*.35)*3,z=drone.z+Math.cos(t*.3)*3,out=soft(22.5,26,drone.t),y=drone.h+Math.sin(t*1.1)*.25+(1-soft(0,3,drone.t))*16+out*30,a=level.drone*soft(0,1,drone.t)*(1-out),yaw=drone.yaw+Math.sin(t*.25)*1.1,c=Math.cos(yaw),s=Math.sin(yaw);
        put('drone',{x,y,z,yaw,pitch:Math.sin(t*.6)*.07,roll:Math.cos(t*.5)*.07,size:1.5,a,b:t*50,tint:0xffffff});for(const [u,w,ink] of [[-.63,-.63,0xff3a30],[.63,-.63,0xff3a30],[-.63,.63,0x40ff60],[.63,.63,0x40ff60]])light(x+u*c+w*s,y-.05,z-u*s+w*c,ink,night?.42:.22,a*(ink>0xf00000||t%1<.7?1:.15));
      }
      if(show&&shells.length)view(show.x,show.z,110);
      for(const s of shells){
        const u=s.t-s.up;
        if(u<0){const k=1-(1+u/s.up),e=1-k*k;for(let i=0;i<4;i++)light(s.x,s.h*e-i*3.2,s.z,0xffc890,2.6-i*.5,(.7-i*.16)*level.fire);continue;}
        // Sparks slow down in the air, then sink and go out one after another.
        const drag=1.75,path=u=>[(1-Math.exp(-u*drag))/drag,(s.kind===3?5.5:3.2)*u*u],tail=small?1:3,at=Array.from({length:tail},(_,j)=>path(Math.max(0,u-.075*j)));
        for(let i=0;i<s.n;i++){
          const q=chance(s.id+i*.37),h=1-2*(i+.5)/s.n,a=i*2.39996+s.id,ring=s.kind===1,l=ring?1:Math.sqrt(1-h*h),vy=ring?Math.sin(a+s.id)*.32:h,k=s.v*(ring?1:s.kind===2&&i%3===0?.5:.92+q*.12),end=s.T*(.68+.32*q),f=clamp((end-u)/(end*.6),0,1);if(!f)continue;
          const tw=s.kind===2&&u>.9?(Math.sin(u*40+i*7)>0?1:.25):1,hex=s.kind===3?0xffb850:i%2?s.ink:s.two;for(let j=0;j<tail;j++){const [go,sink]=at[j];light(s.x+Math.cos(a)*l*k*go,s.h+vy*k*go-sink,s.z+Math.sin(a)*l*k*go,hex,(small?8:5.8-j*1.3)*(.5+.5*f),f*tw*level.fire*(1-j*.33));}
        }
        if(u<.16)light(s.x,s.h,s.z,0xffffff,44*(1-u/.16),.8*level.fire);
      }
      // A bright head and a tail that thins out; so far away that it moves with the sky.
      for(const s of stars){const n=small?26:40;for(let i=0;i<n;i++){const u=s.t/s.T-i/n*.42;if(u<0||u>1)continue;const yaw=s.yaw+s.turn*(u-.5),e=s.e-s.drop*u,f=(1-i/n)**1.1*Math.sin(Math.PI*clamp(u*.9+.08,0,1)),D=5000;light(eye.x-Math.sin(yaw)*Math.cos(e)*D,eye.y+Math.sin(e)*D,eye.z-Math.cos(yaw)*Math.cos(e)*D,i?0xcfe4ff:0xffffff,i?52*(1-i/n*.75):100,f*level.star);}}
      if(ufo){
        // In like a stone, a while of looking about, and gone before one is sure.
        const u=ufo.t,inn=1-soft(0,1.6,u),gone=clamp((u-1.6-ufo.stay)/1.5,0,1)**3,wob=1-inn,k=inn*inn,jig=u<1.6?0:Math.sin((u-1.6)*1.7)*3.5*ufo.turn,x=ufo.x+ufo.from.x*(k+1.6*gone*ufo.turn)+jig,z=ufo.z+ufo.from.z*(k+1.2*gone),y=ufo.h+260*k+520*gone+Math.sin(u*2.1)*.7*wob,a=level.ufo*(1-soft(.75,1,gone)),beam=soft(2.4,3.4,u)*(1-soft(ufo.stay+.7,ufo.stay+1.5,u));
        if(a>.5)view(x,z,y);put('ufo',{x,y,z,yaw:0,pitch:Math.sin(u*1.3)*.1+gone*.5,roll:Math.cos(u*1.7)*.12,size:1,a,b:beam*(y-.3)/10,tint:0xffffff});
        for(let i=0;i<10;i++){const g=i/10*TAU+u*1.6;light(x+Math.cos(g)*6.1,y-.35,z+Math.sin(g)*6.1,[0x7dffb0,0x7fe3ff,0xffe27a][i%3],1.5,a*(.55+.45*Math.sin(u*7-i*1.3)));}light(x,y-1.3,z,0xc8fff0,6,a*.5);
        const d=Math.hypot(x-eye.x,y-eye.y,z-eye.z);
        loud.ufo=a*(1-gone)*(1-inn)*Math.min(1,(115/d)**1.6);
        loud.ufoPan=pan(x,z,d);loud.beam=beam;loud.depart=gone;
      }
      return loud;
    }
  };
}
