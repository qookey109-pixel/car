// Draws everybody on foot in one go. Each person has a body of their own in one big mesh (a
// near and a far version); a small table in a texture says where they are and how they are
// bent, and the list of triangles holds only those in view. The words over their heads are a
// few sprites. Bodies: figures.js, poses: poses.js, behaviour: cast.js.
import * as THREE from 'three';
import {drawFigure} from './figures.js';
import {ACTS,CARRY,P,SHADER,SIZE,fallen,idle,walk} from './poses.js';

const COLS=8,NEAR=24,RIDERS=6,smooth=(q,to,k)=>{for(let i=0;i<SIZE;i++)q[i]+=(to[i]-q[i])*k;};
function material(uniforms){
  const m=new THREE.MeshLambertMaterial({vertexColors:true});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+SHADER+'\nvarying vec3 vTone;')
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(normal),bent=vec3(position);figure(bent,objectNormal);')
      .replace('#include <begin_vertex>','vec3 transformed=bent;vTone=pow(color.rgb,vec3(2.2));if(color.a>.5)vTone*=row(7).rgb;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTone;').replace('#include <color_fragment>','diffuseColor.rgb*=vTone;');
  };
  m.customProgramCacheKey=()=>'street-crowd-1';return m;
}
// The rider of a scooter that went down, on foot for a while.
const RIDER={skin:0xdca680,hair:'none',hairHex:0x1d1816,top:0xffffff,tint:1,sleeve:'long',bottom:0x343a44,shoe:0x26282c,hat:['helmet',0xe9e6dc]},CALM={off:0,step:1};

export function makeCrowd(scene,{walkers,riders,cast,touch=false}){
  let mesh=null,built=-1,ranges=[],table=null,data=null,list='',last=0;const uniforms={uFolk:{value:null}},paint=material(uniforms),want=new Float32Array(SIZE),forward=new THREE.Vector3(),tone=new THREE.Color();
  // One mesh for the people there are now; made anew only when there are more: fewer are
  // the first of the same people (person 7 is always person 7).
  function build(){
    built=walkers.length;const all=[...walkers.map(w=>w.wears),...Array(RIDERS).fill(RIDER)],pos=[],nor=[],col=[],who=[],index=[];let base=0,most=0;ranges=[];
    const add=(f,row)=>{const n=f.position.length/3,at=index.length;for(const v of f.position)pos.push(v);for(let i=0;i<n;i++){nor.push(f.normal[i*4],f.normal[i*4+1],f.normal[i*4+2],0);who.push(row,f.normal[i*4+3]);col.push(f.color[i*4],f.color[i*4+1],f.color[i*4+2],f.color[i*4+3]?255:0);}for(const i of f.index)index.push(i+base);base+=n;return [at,index.length-at];};
    all.forEach((look,row)=>{const r=[add(drawFigure(look,true),row),add(drawFigure(look,false),row)];most+=r[0][1];ranges.push(r);});
    if(mesh){scene.remove(mesh);mesh.geometry.dispose();table.dispose();}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));const n=new THREE.InterleavedBuffer(new Int8Array(nor),4);g.setAttribute('normal',new THREE.InterleavedBufferAttribute(n,3,0,true));g.setAttribute('color',new THREE.Uint8BufferAttribute(col,4,true));g.setAttribute('person',new THREE.Uint16BufferAttribute(who,2));
    g.setIndex(new THREE.Uint32BufferAttribute(new Uint32Array(most),1).setUsage(THREE.DynamicDrawUsage));g.setDrawRange(0,0);g.userData.all=new Uint32Array(index);
    // A plain texture with numbers in it, one row a person.
    data=new Float32Array(COLS*4*all.length);table=new THREE.Texture({data,width:COLS,height:all.length});table.isDataTexture=true;Object.assign(table,{format:THREE.RGBAFormat,type:THREE.FloatType,magFilter:THREE.NearestFilter,minFilter:THREE.NearestFilter,generateMipmaps:false,flipY:false,unpackAlignment:1});uniforms.uFolk.value=table;
    mesh=new THREE.Mesh(g,paint);mesh.frustumCulled=false;mesh.name='crowd';scene.add(mesh);list='';
  }
  const write=(row,x,y,z,yaw,q,hex,phone=0)=>{data[row*COLS*4+31]=phone;const o=row*COLS*4;data[o]=x;data[o+1]=y;data[o+2]=z;data[o+3]=yaw;data.set(q,o+4);tone.setHex(hex);data[o+28]=tone.r;data[o+29]=tone.g;data[o+30]=tone.b;};
  // How this person holds themselves right now.
  function pose(w,dt){
    const m=w.mind,g=m.gait,t=cast.time+m.off,q=m.pose??=new Float32Array(SIZE),moving=m.v>.12&&!w.fall;
    if(w.fall){want.fill(0);fallen(want,w.fall.pose);want[P.tall]=w.tall;want[P.wet]=m.wet?1:0;want[P.looseX]=.5;want[P.looseY]=.12;want[P.looseZ]=-.5;q.set(want);return q;}
    want.fill(0);want[P.looseX]=.3;want[P.looseY]=.95;want[P.looseZ]=-.12;
    if(moving)walk(want,m.phase,m.v,g);else idle(want,t,g);
    if(m.carry&&!(m.act==='startle'))CARRY[m.carry]?.(want);
    if(m.idle&&!m.act&&w.mode==='walk'&&!w.run&&m.v<.3)ACTS[m.idle]?.(want,t);
    if(m.act&&ACTS[m.act]){const legs=moving&&want.slice(P.legL,P.kneeR+1),lift=want[P.lift],right=m.hand<0&&want.slice(P.swingR,P.turnR+1);ACTS[m.act](want,m.t,Math.min(1,m.t/m.len));
      // The right hand is full: what it would do, the left one does.
      if(right){want.copyWithin(P.swingL,P.swingR,P.turnR+1);want.set(right,P.swingR);}if(legs){want.set(legs,P.legL);want[P.lift]=lift;}}
    else if(cast.rain&&!m.prepared&&moving&&m.v>1.5)ACTS.cover(want);
    if(m.wet&&m.cover==='umbrella')CARRY.umbrella(want);
    want[P.look]+=m.gaze*(m.act==='phone'?.2:1);want[P.tall]=w.tall;
    const k=1-Math.exp(-(moving?26:11)*dt),ball=[q[P.looseX],q[P.looseY],q[P.looseZ]];if(q[P.tall])smooth(q,want,k);else q.set(want);
    // A ball in the hand does not lag behind it.
    if(m.idle==='dribble'&&ball[1])for(let i=P.looseX;i<=P.looseZ;i++)q[i]=want[i];q[P.pitch]=0;q[P.wet]=m.wet?1:0;return q;
  }
  const loose=new Float32Array(SIZE);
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
    for(const b of bubbles){const o=b.said;if(!o)continue;const w=o.w,d=Math.hypot(w.x-at.x,w.z-at.z),k=.62+d*.062,a=Math.min(1,(cast.time-o.from)*7,(o.to-cast.time)*4);b.s.visible=a>0;b.s.position.set(w.x,(w.fall?.9:1.86*w.tall)+.04,w.z);b.s.scale.set(k*2.6*Math.max(.01,a),k*.57*Math.max(.01,a),1);b.s.material.opacity=Math.max(0,a);}
  }
  return {
    get mesh(){return mesh;},get shown(){return list?list.split(',').length:0;},bubbles,pose,
    setRain(on){cast.rain=on;},
    // camera: the eye itself; around: draw behind it too, for mirrors.
    update(camera,range,around=false){
      if(walkers.length>built)build();const at=camera.position,now=cast.time,dt=Math.min(.1,Math.max(0,now-last)),seen=[];last=now;
      camera.getWorldDirection(forward);const half=Math.atan(Math.tan((camera.fov??60)*Math.PI/360)*Math.max(1,camera.aspect??1))+.12,edge=Math.cos(Math.min(3,half)),fl=Math.hypot(forward.x,forward.z)||1;
      const inView=(x,z)=>{const dx=x-at.x,dz=z-at.z,d=Math.hypot(dx,dz);if(d>range)return 0;if(!around&&d>5&&(dx*forward.x+dz*forward.z)/fl<edge*d)return 0;return d<(touch?NEAR*.7:NEAR)?1:2;};
      for(let i=0;i<walkers.length;i++){
        const w=walkers[i];if(!w.on)continue;const k=inView(w.x,w.z);if(!k)continue;const q=pose(w,dt),f=w.fall;seen.push(i*2+k-1);
        const back=f?.85*Math.sin(f.pose[0]):0;write(i,w.x-Math.sin(w.yaw)*back,.02+(f?f.pose[1]+f.y:0),w.z-Math.cos(w.yaw)*back,w.yaw,q,0xffffff,!f&&(w.mind.act==='phone'||w.mind.act==='film')?1:0);
      }
      riders.slice(0,RIDERS).forEach((w,j)=>{
        const k=inView(w.x,w.z),i=built+j;if(!k)return;loose.fill(0);const f=w.fall;
        if(f)fallen(loose,f.pose);else if(w.mode==='lift'){idle(loose,0,CALM);loose[P.bend]=.75;loose[P.swingL]=loose[P.swingR]=1;loose[P.kneeL]=loose[P.kneeR]=.5;loose[P.legL]=loose[P.legR]=.45;loose[P.lift]=-.08;}else walk(loose,w.phase,1.4,CALM);
        loose[P.tall]=w.tall;const back=f?.85*Math.sin(f.pose[0]):0;write(i,w.x-Math.sin(w.yaw)*back,.02+(f?f.pose[1]+f.y:0),w.z-Math.cos(w.yaw)*back,w.yaw,loose,w.tint);seen.push(i*2+k-1);
      });
      table.needsUpdate=true;
      const key=seen.join();if(key!==list){list=key;const {index,userData:{all}}=mesh.geometry;let n=0;for(const s of seen){const [from,count]=ranges[s>>1][s&1];index.array.set(all.subarray(from,from+count),n);n+=count;}index.clearUpdateRanges();index.addUpdateRange(0,n);index.needsUpdate=true;mesh.geometry.setDrawRange(0,n);}
      mesh.visible=seen.length>0;speak(at,range);
    }
  };
}
