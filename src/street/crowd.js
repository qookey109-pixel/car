// Draws everybody on foot in one go (pool.js): each person in view has a body of their own,
// made when they come into sight, in three versions from near to far; a small table says where
// they are and how they are bent. The words over their heads are a few sprites. Bodies:
// figures.js, poses: poses.js, behaviour: cast.js, what goes on in the parks: play.js.
import {quality} from '../city/quality.js';
import * as THREE from 'three';
import {drawFigure,drawProp} from './figures.js';
import {makePool} from './pool.js';
import {makeGoreScene} from './goreScene.js';
import {ACTS,CARRY,P,SHADER,SIZE,fallen,idle,walk} from './poses.js';

// Deeds that take the whole body, even on the move.
const FULL=new Set(['squat','jab','smash','slash','reel','swing','slide','climb','dance','kick','stride','pitch','grab','dunk','lionrear','lionlift']);
const PHONE=new Set(['phone','film','selfie']);
// Room for the fullest hands, with a weapon and wounds on top.
export const ROOM=4400;
const COLS=8,NEAR=24,smooth=(q,to,k)=>{for(let i=0;i<SIZE;i++)q[i]+=(to[i]-q[i])*k;};
function material(uniforms){
  const m=new THREE.MeshLambertMaterial({vertexColors:true});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+SHADER+'\nvarying vec3 vTone;')
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(normal),bent=vec3(position);figure(bent,objectNormal);')
      .replace('#include <begin_vertex>','vec3 transformed=bent;vTone=pow(color.rgb,vec3(2.2));if(color.a>.5)vTone*=row(7).rgb;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTone;').replace('#include <color_fragment>','diffuseColor.rgb*=vTone;');
  };
  m.customProgramCacheKey=()=>'street-crowd-2';return m;
}
// The rider of a scooter that went down, on foot for a while.
const RIDER={skin:0xdca680,hair:'none',hairHex:0x1d1816,top:0xffffff,tint:1,sleeve:'long',bottom:0x343a44,shoe:0x26282c,hat:['helmet',0xe9e6dc]},CALM={off:0,step:1};

export function makeCrowd(scene,{walkers,riders,cast,touch=false}){
  // Room for so many at a time, and so many triangles: whoever is nearest is drawn best.
  const SLOTS=touch?84:210,MOST=touch?22000:90000,FAR=touch?34:60,uniforms={uFolk:{value:null}},want=new Float32Array(SIZE),forward=new THREE.Vector3(),tone=new THREE.Color();let last=0;
  const pool=makePool(scene,{slots:SLOTS,room:ROOM,cols:COLS,most:MOST,name:'crowd'}),{data}=pool;uniforms.uFolk.value=pool.table;pool.use(material(uniforms));
  // Who has which stretch of the mesh. A stretch is given away once its owner is out of sight.
  const seat=new Map(),free=Array.from({length:SLOTS},(_,i)=>SLOTS-1-i),drawn=new Map();let turn=0;
  const bodyOf=look=>{const f=[0,1,2].map(level=>look.prop?drawProp(look,level):drawFigure(look,level)),out={position:[],normal:[],color:[],joint:[],lists:[]};
    for(const q of f){const base=out.position.length/3;for(const v of q.position)out.position.push(v);for(let i=0;i<q.position.length/3;i++){out.normal.push(q.normal[i*4],q.normal[i*4+1],q.normal[i*4+2],0);out.color.push(q.color[i*4],q.color[i*4+1],q.color[i*4+2],q.color[i*4+3]?255:0);out.joint.push(q.normal[i*4+3]);}out.lists.push(q.index.map(i=>i+base));}
    return out;};
  function seatFor(w,look){
    let s=seat.get(w);
    if(!s){
      if(!free.length)for(const [o,q] of seat)if(q.seen<turn){seat.delete(o);free.push(q.slot);break;}
      if(!free.length)return null;s={slot:free.pop(),look:null,seen:turn};seat.set(w,s);
    }
    s.seen=turn;s.ready=s.look===look;return s;
  }
  const write=(row,x,y,z,yaw,q,hex,phone=0)=>{const o=row*COLS*4;data[o]=x;data[o+1]=y;data[o+2]=z;data[o+3]=yaw;data.set(q,o+4);tone.setHex(hex);data[o+28]=tone.r;data[o+29]=tone.g;data[o+30]=tone.b;data[o+31]=phone;};
  // How this person holds themselves right now.
  function pose(w,dt){
    const m=w.mind,g=m.gait,t=cast.time+m.off,q=m.pose??=new Float32Array(SIZE),moving=m.v>.12&&!w.fall;
    if(w.fall){want.fill(0);fallen(want,w.fall.pose);want[P.tall]=w.tall;want[P.wet]=m.wet?1:0;want[P.looseX]=.5;want[P.looseY]=.12;want[P.looseZ]=-.5;q.set(want);return q;}
    want.fill(0);want[P.looseX]=.3;want[P.looseY]=.95;want[P.looseZ]=-.12;
    if(moving)walk(want,m.phase,m.v,g);else idle(want,t,g);
    if(m.carry&&!(m.act==='startle'))CARRY[m.carry]?.(want,t);
    if(m.idle&&!m.act&&w.mode==='walk'&&!w.run&&m.v<.3)ACTS[m.idle]?.(want,t);
    // Something they do of their own accord, or their part in a game (play.js).
    const deed=m.act?ACTS[m.act]&&{name:m.act,t:m.t,len:m.len}:w.moves&&ACTS[w.moves.name]?w.moves:null;
    if(deed){const legs=moving&&(m.act||!FULL.has(deed.name))&&want.slice(P.legL,P.kneeR+1),lift=want[P.lift],right=m.act&&m.hand<0&&want.slice(P.swingR,P.turnR+1);ACTS[deed.name](want,deed.t,Math.max(0,Math.min(1,deed.t/deed.len)));
      // The right hand is full: what it would do, the left one does.
      if(right){want.copyWithin(P.swingL,P.swingR,P.turnR+1);want.set(right,P.swingR);}if(legs){want.set(legs,P.legL);want[P.lift]=lift;}}
    else if(cast.rain&&!m.prepared&&moving&&m.v>1.5)ACTS.cover(want);
    if(m.wet&&m.cover==='umbrella')CARRY.umbrella(want);
    want[P.look]+=m.gaze*(m.act==='phone'?.2:1);want[P.tall]=w.tall;
    const k=1-Math.exp(-(moving||deed&&deed.len<2.5?26:11)*dt),ball=[q[P.looseX],q[P.looseY],q[P.looseZ]];if(w.seat!==undefined)want[P.lift]=w.seat-.86*w.tall;if(w.bend&&!m.act)w.bend(want);if(q[P.tall]&&!w.snap)smooth(q,want,k);else q.set(want);
    // A ball in the hand does not lag behind it.
    if(m.idle==='dribble'&&ball[1])for(let i=P.looseX;i<=P.looseZ;i++)q[i]=want[i];q[P.pitch]=w.tilt??0;q[P.wet]=m.wet?1:0;return q;
  }
  // A rider's shirt has the colour of the ride.
  const tinted=(w,look,kind)=>{if(kind!==1||!look.tint)return look;if(w.dyed?.from!==look||w.dyed.hex!==w.tint)w.dyed={from:look,hex:w.tint,look:{...look,top:w.tint??look.top,gear:look.gear??[]}};return w.dyed.look;};
  const loose=new Float32Array(SIZE),blood=cast.gore?makeGoreScene(scene,cast.gore,{touch}):null;
  // ---- Words.
  const bubbles=Array.from({length:touch?2:4},()=>{const c=document.createElement('canvas');c.width=512;c.height=112;const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=THREE.LinearFilter;const s=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,fog:false}));s.visible=false;s.renderOrder=6;s.center.set(.5,0);scene.add(s);return {s,c,map,said:null};});
  function letter(b,text){
    const g=b.c.getContext('2d'),W=512,H=112;g.clearRect(0,0,W,H);g.font='700 44px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';const w=Math.min(W-8,g.measureText(text).width+52),x=(W-w)/2;
    g.fillStyle='rgba(255,255,255,.95)';g.beginPath();g.roundRect(x,4,w,78,30);g.moveTo(W/2-15,80);g.lineTo(W/2,106);g.lineTo(W/2+15,80);g.fill();g.fillStyle='#1d2328';g.textAlign='center';g.textBaseline='middle';g.fillText(text,W/2,45,W-60);b.map.needsUpdate=true;
  }
  function speak(at,range){
    const said=cast.words.filter(o=>o.w.on&&Math.hypot(o.w.x-at.x,o.w.z-at.z)<Math.min(range,34)).slice(-bubbles.length);
    for(const b of bubbles)if(!said.includes(b.said)){b.said=null;b.s.visible=false;}
    for(const o of said)if(!bubbles.some(b=>b.said===o)){const b=bubbles.find(b=>!b.said);b.said=o;letter(b,o.text);}
    for(const b of bubbles){const o=b.said;if(!o)continue;const w=o.w,d=Math.hypot(w.x-at.x,w.z-at.z),k=.62+d*.062,a=Math.min(1,(cast.time-o.from)*7,(o.to-cast.time)*4);b.s.visible=a>0;b.s.position.set(w.x,(w.y??0)+(w.fall?.9:1.86*(w.tall??1)+(w.wears?.form==='lionhead'?.25:0))+.04,w.z);b.s.scale.set(k*2.6*Math.max(.01,a),k*.57*Math.max(.01,a),1);b.s.material.opacity=Math.max(0,a);}
  }
  // Finer people close by (fine.js): fetched once the level is not 低. ?plain leaves them out.
  let fine=null,asked=false;const finer=()=>{if(asked||quality.level==='low'||typeof document==='undefined'||new URLSearchParams(location.search).has('plain'))return;asked=true;import('./fine.js').then(m=>{fine=m.makeFine(scene,{touch,level:quality.level});}).catch(()=>{asked=false;});};
  finer();quality.on(l=>{if(fine)fine.setLevel(l);else finer();});
  return {
    get fine(){return fine;},
    pool,blood,get mesh(){return pool.mesh;},get shown(){return drawn.size;},bubbles,pose,
    setRain(on){cast.rain=on;},
    // 'low': nobody is modelled, 'mid': the nearest few, 'high': more, and further off.
    // camera: the eye itself; around: draw behind it too, for mirrors. props: balls and empty swings.
    update(camera,range,around=false,props=[]){
      const at=camera.position,now=cast.time,dt=Math.min(.1,Math.max(0,now-last)),seen=[];last=now;turn++;drawn.clear();
      camera.getWorldDirection(forward);const half=Math.atan(Math.tan((camera.fov??60)*Math.PI/360)*Math.max(1,camera.aspect??1))+.12,edge=Math.cos(Math.min(3,half)),fl=Math.hypot(forward.x,forward.z)||1;
      const add=(w,look,kind)=>{const dx=w.x-at.x,dz=w.z-at.z,d=Math.hypot(dx,dz);if(d>range||!around&&d>5&&(dx*forward.x+dz*forward.z)/fl<edge*d)return;seen.push({w,look,kind,d});};
      for(const w of walkers)if(w.on)add(w,w.wears,0);for(const w of riders)add(w,w.wears??RIDER,1);for(const w of props)if(w.on)add(w,w.wears,2);
      seen.sort((a,b)=>a.d-b.d);
      // New faces: a few milliseconds of them a frame, all at once after a jump to another place.
      let fresh=0;const list=[],who=[];for(const o of seen){const s=seatFor(o.w,o.look);if(!s)continue;who.push([o,s]);if(!s.ready)fresh++;}
      const until=fresh>14?Infinity:performance.now()+4;for(const [o,s] of who){if(!s.ready&&performance.now()<until){pool.set(s.slot,bodyOf(o.look));s.look=o.look;s.ready=true;}}
      let room=MOST,left=who.length;fine?.start(now);
      for(const [{w,look,kind,d},s] of who){
        left--;const f=w.fall,back=f?.85*Math.sin(f.pose[0]):0,y=.02+(f?f.pose[1]+f.y:w.y??0),x=w.x-Math.sin(w.yaw)*back,z=w.z-Math.cos(w.yaw)*back;let q=loose;
        if(kind===0)q=pose(w,dt);
        else{loose.fill(0);loose[P.tall]=1;
          if(kind===2){loose[P.pitch]=w.tilt??0;loose[P.roll]=w.roll??0;}
          else{if(f)fallen(loose,f.pose);else if(w.moves){idle(loose,0,CALM);ACTS[w.moves.name](loose,w.moves.t,Math.min(1,w.moves.t/(w.moves.len??3)));}else if(w.mode==='lift'){idle(loose,0,CALM);loose[P.bend]=.75;loose[P.swingL]=loose[P.swingR]=1;loose[P.kneeL]=loose[P.kneeR]=.5;loose[P.legL]=loose[P.legR]=.45;loose[P.lift]=-.08;}else walk(loose,w.phase,w.crew?2.2:1.4,CALM);loose[P.tall]=w.tall;}}
        const phone=kind===0&&!f&&PHONE.has(w.mind.act);
        if(kind<2&&fine?.put(w,tinted(w,look,kind),d,x,y,z,w.yaw,q,phone)){drawn.set(w,0);continue;}
        if(!s.ready)continue;

        // Far ones a little plainer when it is crowded, so that nobody has to go missing.
        let level=d<(touch?NEAR*.7:NEAR)?0:d<FAR?1:2;while(level<2&&pool.count(s.slot,level)>room-left*190)level++;const n=pool.count(s.slot,level);if(n>room)continue;room-=n;list.push([s.slot,level]);drawn.set(w,level);
        if(kind===2)write(s.slot,w.x,w.y??0,w.z,w.yaw??0,q,0xffffff);else write(s.slot,x,y,z,w.yaw,q,kind===0?0xffffff:w.tint,phone?1:0);
      }
      fine?.done();pool.draw(list);speak(at,range);blood?.update(at);
    }
  };
}
