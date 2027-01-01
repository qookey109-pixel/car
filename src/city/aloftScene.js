// Draws and sounds what aloft.js says is up there. One small batch for each sort, all lights in
// one. Far things are drawn nearer and smaller, in the same place of the picture, because the
// camera's own reach ends long before an aircraft does.
import * as THREE from 'three';
import {makeAloft} from './aloft.js';

const WHITE=0xf1f3f4,GREY=0x8d969d,DARK=0x23282e;
// Parts: 0 plain; 1 a wing that beats; 2 lit windows; 3 in its own colour; 4 always bright; 5 wheels,
// away when up; 6 a beam, as long as asked for; 7 a turning rotor. A nose points to -z.
function shape(){
  const pos=[],ink=[],part=[],c=new THREE.Color();
  const tri=(a,b,d,hex,p=0)=>{pos.push(...a,...b,...d);c.setHex(hex);for(let i=0;i<3;i++){ink.push(c.r,c.g,c.b);part.push(p);}},quad=(a,b,d,e,hex,p)=>{tri(a,b,d,hex,p);tri(a,d,e,hex,p);};
  // Rings along z: [z, radius, height of the middle].
  const tube=(rings,n,hex,p=0,x=0,tall=1)=>{const at=([z,r,y=0],i)=>{const a=(i+.5)/n*Math.PI*2;return [x+Math.sin(a)*r,y+Math.cos(a)*r*tall,z];};for(let k=1;k<rings.length;k++)for(let i=0;i<n;i++)quad(at(rings[k-1],i),at(rings[k-1],i+1),at(rings[k],i+1),at(rings[k],i),typeof hex==='function'?hex(k,i):hex,p);};
  const box=(x,y,z,w,h,d,hex,p)=>{const [a,b,e,f,g,i]=[x-w/2,x+w/2,y-h/2,y+h/2,z-d/2,z+d/2];quad([a,e,i],[b,e,i],[b,f,i],[a,f,i],hex,p);quad([b,e,g],[a,e,g],[a,f,g],[b,f,g],hex,p);quad([a,f,i],[b,f,i],[b,f,g],[a,f,g],hex,p);quad([a,e,g],[b,e,g],[b,e,i],[a,e,i],hex,p);quad([a,e,g],[a,e,i],[a,f,i],[a,f,g],hex,p);quad([b,e,i],[b,e,g],[b,f,g],[b,f,i],hex,p);};
  // A flat wing on both sides: [x, y, front, back] at the root and at the tip.
  const wings=(a,b,hex,p=0)=>{for(const s of [-1,1]){const P=([x,y,f],u)=>[x*s,y+u,f],Q=([x,y,,k],u)=>[x*s,y+u,k];for(const u of [0,.22])quad(P(a,u),Q(a,u),Q(b,u/3),P(b,u/3),hex,p);}};
  const fin=(a,b,hex,p=0)=>{for(const x of [-.14,.14])quad([x,a[0],a[1]],[x,a[0],a[2]],[x,b[0],b[2]],[x,b[0],b[1]],hex,p);};
  return {tri,quad,tube,box,wings,fin,build(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('ink',new THREE.Float32BufferAttribute(ink,3));g.setAttribute('part',new THREE.Float32BufferAttribute(part,1));g.computeVertexNormals();return g;}};
}
const SHAPES={
  jet(){
    const s=shape();s.tube([[-18.5,.1,-.35],[-17.6,1,-.2],[-15.5,1.75],[-12,1.98],[8,1.98],[13,1.5,.35],[17.8,.35,.9]],12,(k,i)=>i===5||i===6?0xb9c2c8:k===6?WHITE:WHITE);
    for(const x of [-1,1]){for(const [a,b] of [[-13.4,-2],[-1,10]])s.quad([x*1.99,.35,a],[x*1.99,.35,b],[x*1.93,.78,b],[x*1.93,.78,a],0x39444f,2);s.tube([[-4.2,.9,-1.9],[-3,1.15,-1.9],[-.4,.8,-1.8]],8,GREY,0,x*5.6);s.quad([x*4.9,-2.6,-4.25],[x*6.3,-2.6,-4.25],[x*6.3,-1.2,-4.25],[x*4.9,-1.2,-4.25],DARK);s.box(x*2.5,-2.9,1.6,.5,1.9,1.3,DARK,5);}
    s.quad([-.95,.55,-17.35],[.95,.55,-17.35],[.7,1.15,-16.5],[-.7,1.15,-16.5],DARK);s.box(0,-2.7,-13,.35,1.8,.8,DARK,5);
    s.wings([1.6,-.9,-5,3.4],[17,.55,4.4,6],0xc6cdd2);s.wings([.8,.9,13,16.8],[6.3,1.3,16.4,18.2],0xd6dbdf);s.fin([1.4,10.8,17],[8.2,16.4,19],WHITE,3);return s.build();
  },
  prop(){
    const s=shape();s.tube([[-13.3,.1,-.3],[-12.3,.9,-.15],[-10.3,1.4],[6,1.4],[11,.9,.35],[13.6,.25,.7]],10,(k,i)=>i===4||i===5?0xb9c2c8:WHITE);
    for(const x of [-1,1]){s.quad([x*1.41,.2,-9],[x*1.41,.2,6],[x*1.36,.55,6],[x*1.36,.55,-9],0x39444f,2);s.tube([[-4.9,.35,1.3],[-4,.75,1.2],[1.6,.4,1.3]],7,WHITE,3,x*4.05);s.box(x*1.9,-1.8,1,.45,1.2,1,DARK,5);for(let i=0;i<8;i++){const a=i/8*6.283,b=a+.42;s.tri([x*4.05,1.3,-5],[x*4.05+Math.cos(a)*1.95,1.3+Math.sin(a)*1.95,-5],[x*4.05+Math.cos(b)*1.95,1.3+Math.sin(b)*1.95,-5],0x6b7278);}}
    s.quad([-.8,.45,-12.2],[.8,.45,-12.2],[.6,.95,-11.4],[-.6,.95,-11.4],DARK);s.wings([0,1.55,-2.6,-.2],[13.5,1.7,-2,-.5],0xc6cdd2);s.fin([.8,8.4,12.6],[5.6,11.6,13.6],WHITE,3);s.wings([0,5.6,11.4,13.4],[3.6,5.6,11.9,13.3],0xd6dbdf);return s.build();
  },
  heli(){
    const s=shape();s.tube([[-4.1,.1,-.3],[-3.5,.8,-.15],[-2,1.25],[.8,1.25,.05],[2.6,.5,.45],[7.6,.2,.8]],9,(k,i)=>k===2&&i!==4?0x2c3a46:WHITE);s.tube([[-1.9,1.28,0],[-.9,1.3,0]],9,WHITE,3);s.tube([[3.4,.46,.52],[4.6,.38,.6]],9,WHITE,3);s.fin([.5,6.9,7.7],[2.5,7.9,8.5],WHITE,3);s.wings([.2,.8,6.3,6.9],[1.3,.8,6.4,6.9],WHITE);
    s.box(0,1.55,-.1,.5,.7,1.6,GREY);for(const x of [-1,1]){s.box(x*1.05,-1.75,-.3,.12,.12,4.2,DARK);for(const z of [-1.4,.8])s.box(x*.95,-1.35,z,.1,.8,.1,DARK);}
    for(let i=0;i<4;i++){const a=i*Math.PI/2,c=Math.cos(a),q=Math.sin(a),P=(u,v)=>[u*c-v*q,2,u*q+v*c];s.quad(P(.2,-.17),P(5.4,-.17),P(5.4,.17),P(.2,.17),0x2b3036,7);}return s.build();
  },
  bird(legs){
    const s=shape(),b=.055,white=0xffffff,tone=legs?white:0xc4cad0;
    const N=[0,.01,legs?-.34:-.17],T=[0,.005,.12],L=[-b,0,-.04],R=[b,0,-.04],U=[0,b,-.05],D=[0,-b,-.03];for(const e of [N,T]){s.tri(e,L,U,white,3);s.tri(e,U,R,white,3);s.tri(e,R,D,tone,3);s.tri(e,D,L,tone,3);}
    for(const x of [-1,1]){const A=[x*b*.8,.015,-.1],B=[x*b*.8,.015,.06],C=[x*.19,.03,.045],E=[x*.2,.03,-.13],F=[x*.37,.03,.02];s.quad(A,B,C,E,white,1);s.tri(E,C,F,legs?white:0x5a626c,1);}
    if(legs){s.tri([0,.01,-.33],[.012,0,-.3],[0,.01,-.44],0xd8a53a);s.tri([-.014,0,.1],[.014,0,.1],[0,0,.36],0x2a2a28);}else s.tri([0,.005,.1],[-.055,0,.21],[.055,0,.21],0x6b747e,3);return s.build().scale(legs?1.5:1.05,legs?1.5:1.05,legs?1.5:1.05);
  },
  kite(){
    const s=shape(),N=[0,.05,-.95],T=[0,0,.55];for(const x of [-1,1]){s.tri(N,T,[x*1.25,.16,.35],0xffffff,3);s.tri([0,.07,-.5],[0,.03,.3],[x*.6,.1,.22],0xfff3c8);for(let i=0;i<7;i++){const z=.3+i*.42,w=.045*(1-i/9),q=x*(.45+.05*Math.sin(i));s.quad([q-w,Math.sin(i*1.1)*.05,z],[q+w,Math.sin(i*1.1)*.05,z],[q+w,Math.sin(i*1.1+1.1)*.05,z+.42],[q-w,Math.sin(i*1.1+1.1)*.05,z+.42],i%2?0xffffff:0xffe27a,i%2?3:0);}}return s.build();
  },
  drone(){
    const s=shape();s.box(0,0,0,.24,.12,.36,0xdfe3e6);s.box(0,-.1,-.13,.09,.09,.09,DARK);for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]]){s.quad([x*.08,.03,z*.06],[x*.08,.03,z*.14],[x*.42,.05,z*.46],[x*.42,.05,z*.38],0x50585f);s.box(x*.42,.05,z*.42,.06,.1,.06,DARK);for(let i=0;i<8;i++){const a=i/8*6.283,b=a+.5;s.tri([x*.42,.11,z*.42],[x*.42+Math.cos(a)*.25,.11,z*.42+Math.sin(a)*.25],[x*.42+Math.cos(b)*.25,.11,z*.42+Math.sin(b)*.25],0x8a9299);}s.box(x*.14,-.15,z*.1,.02,.16,.02,DARK);}return s.build();
  },
  ufo(){
    const s=shape(),spin=(list,hex,p)=>{const n=20;for(let k=1;k<list.length;k++)for(let i=0;i<n;i++){const P=([r,y],j)=>[Math.cos(j/n*6.2832)*r,y,Math.sin(j/n*6.2832)*r];s.quad(P(list[k-1],i),P(list[k-1],i+1),P(list[k],i+1),P(list[k],i),typeof hex==='function'?hex(i):hex,p);}};
    spin([[0,2.9],[1.1,2.7],[1.9,2.05],[2.3,1.1]],0x9fe8dc,4);spin([[2.3,1.1],[4.4,.55],[6.2,0]],i=>i%2?0xaeb9c0:0xbcc6cc);spin([[6.2,0],[6.35,-.25],[6.1,-.5]],0x57636b);spin([[6.1,-.5],[3.6,-1.05],[1.7,-1.3]],i=>i%2?0x8b969d:0x98a3aa);spin([[1.7,-1.3],[0,-1.4]],0xd8fff2,4);spin([[1.5,-1.4],[4.6,-11.4]],0xaaffe6,6);return s.build();
  }
};
const VERTEX=`attribute vec3 ink;attribute float part;attribute vec2 state;varying vec3 vInk;varying vec3 vN;varying float vA;varying float vGlow;uniform float uNight;
void main(){vec3 p=position,n=normal;vInk=ink;vGlow=0.;vA=state.x;
if(part>6.5){float c=cos(state.y),s=sin(state.y);p=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c);}
else if(part>5.5){p.y=-1.4+(p.y+1.4)*state.y;vGlow=1.;vA*=.16*step(.01,state.y)*(1.-smoothstep(-1.4,-11.4,position.y)*.75);}
else if(part>4.5)p*=step(.5,state.y);
else if(part>3.5)vGlow=.85;
else if(part>2.5)vInk*=instanceColor;
else if(part>1.5){vGlow=uNight;vInk=mix(vInk,vec3(1.,.82,.5),uNight);}
else if(part>.5){float w=max(0.,abs(p.x)-.04);p.y+=w*state.y*1.25;p.x*=1.-abs(state.y)*.18;vInk*=instanceColor;}
vN=mat3(modelMatrix)*mat3(instanceMatrix)*n;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(p,1.);}`;
const FRAGMENT=`varying vec3 vInk;varying vec3 vN;varying float vA;varying float vGlow;uniform vec3 uAir;uniform vec3 uSun;uniform vec3 uTo;
void main(){if(vA<.012)discard;vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);vec3 c=vInk*mix(uAir*(.62+.38*n.y)+uSun*max(dot(n,uTo),0.),vec3(1.),vGlow);gl_FragColor=vec4(c,vA);
#include <colorspace_fragment>
}`;
const LIGHT={morning:[[.78,.86,.95],[.5,.46,.38],[.55,.66,-.38]],evening:[[.62,.5,.5],[.75,.42,.22],[-.85,.27,.44]],night:[[.12,.15,.22],[.06,.08,.12],[-.5,.78,.33]]};

export function makeSkyLife({scene,audio,touch=false,games=null,tops,pixel=()=>600}){
  const spots=(games?.spots??[]).filter(s=>s.kind==='kite'),aloft=makeAloft({spots,tops,who:q=>{const w=games.live.get(q)?.cast[0];return w?.on&&w.here?w:null;},small:touch});
  const uniforms={uNight:{value:0},uAir:{value:new THREE.Vector3(1,1,1)},uSun:{value:new THREE.Vector3()},uTo:{value:new THREE.Vector3(0,1,0)}},material=new THREE.ShaderMaterial({uniforms,vertexShader:VERTEX,fragmentShader:FRAGMENT,side:THREE.DoubleSide,transparent:true});material.forceSinglePass=true;
  const most={jet:4,prop:4,heli:1,pigeon:touch?15:52,egret:8,kite:4,drone:1,ufo:1},batches={};
  for(const k in most){
    const g=k==='pigeon'||k==='egret'?SHAPES.bird(k==='egret'):SHAPES[k](),m=new THREE.InstancedMesh(g,material,most[k]);g.setAttribute('state',new THREE.InstancedBufferAttribute(new Float32Array(most[k]*2),2));m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(most[k]*3),3);m.frustumCulled=false;m.visible=false;m.count=0;m.renderOrder=20;scene.add(m);batches[k]=m;
  }
  const MOST=touch?420:1900,at=new Float32Array(MOST*3),tone=new Float32Array(MOST*4),wide=new Float32Array(MOST),dots=new THREE.BufferGeometry();dots.setAttribute('position',new THREE.BufferAttribute(at,3));dots.setAttribute('tone',new THREE.BufferAttribute(tone,4));dots.setAttribute('wide',new THREE.BufferAttribute(wide,1));
  const size={value:600},lights=new THREE.Points(dots,new THREE.ShaderMaterial({uniforms:{uPixel:size},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:'attribute vec4 tone;attribute float wide;uniform float uPixel;varying vec4 vT;varying float vCore;void main(){vT=tone;vec4 q=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;float s=wide*uPixel/max(1.,-q.z);vCore=smoothstep(4.,22.,s);vT.a*=min(1.,s/2.4);gl_PointSize=clamp(s,2.4,90.);}',
    fragmentShader:'varying vec4 vT;varying float vCore;void main(){float r=length(gl_PointCoord-.5)*2.,k=max(0.,1.-r);gl_FragColor=vec4(mix(vT.rgb,vec3(1.),k*k*(.12+.7*vCore)),vT.a*min(1.,k*k*.9+smoothstep(.75,.2,r)*.7));}'}));lights.frustumCulled=false;lights.renderOrder=21;scene.add(lights);
  const SEG=8,cords=new Float32Array(4*SEG*6),cord=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(cords,3)),new THREE.LineBasicMaterial({color:0xe8e8e4,transparent:true,opacity:.45}));cord.frustumCulled=false;scene.add(cord);
  // The bow stands 42 degrees round the point opposite the sun; the second, fainter one is at 51,
  // its colours the other way about. Seen from wherever one is, so it goes along with the camera.
  const arc=[],band=[];for(const [from,to,k] of [[39.6,42.6,1],[50,54,.3]])for(let i=0;i<72;i++){const q=(i,d)=>{const a=(i/72-.5)*Math.PI*1.2,e=d*Math.PI/180;return [Math.sin(a)*Math.sin(e),Math.cos(a)*Math.sin(e),-Math.cos(e)];};for(const [j,u] of [[i,0],[i+1,0],[i+1,1],[i,0],[i+1,1],[i,1]]){arc.push(...q(j,u?to:from));band.push(k===1?u:1-u,k);}}
  const bow=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(arc,3)).setAttribute('band',new THREE.Float32BufferAttribute(band,2)),new THREE.ShaderMaterial({uniforms:{uK:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:'attribute vec2 band;varying vec3 vB;void main(){vec4 w=modelMatrix*vec4(position,1.);vB=vec3(band,normalize(w.xyz-cameraPosition).y);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`uniform float uK;varying vec3 vB;void main(){float u=vB.x;vec3 c=clamp(vec3(1.5-abs(u-1.)*3.6+max(0.,.16-u)*3.2,1.35-abs(u-.55)*3.4,1.4-abs(u-.2)*3.6),0.,1.);
gl_FragColor=vec4(mix(c,vec3(1.),.12),uK*vB.y*smoothstep(0.,.16,u)*smoothstep(1.,.84,u)*smoothstep(-.01,.12,vB.z));
#include <colorspace_fragment>
}`}));bow.material.forceSinglePass=true;bow.frustumCulled=false;bow.visible=false;bow.renderOrder=19;scene.add(bow);
  const dummy=new THREE.Object3D(),ink=new THREE.Color(),eye=new THREE.Vector3(),sound=makeSounds(audio);dummy.rotation.order='YXZ';let cap=400,n=0,c=0;
  // Same direction, same size in the picture, within the camera's reach.
  const near=(x,y,z)=>{const d=Math.hypot(x-eye.x,y-eye.y,z-eye.z),k=d>cap?cap/d:1;dummy.position.set(eye.x+(x-eye.x)*k,eye.y+(y-eye.y)*k,eye.z+(z-eye.z)*k);return k;};
  const put=(kind,o)=>{
    const m=batches[kind];if(o.a<.012||m.count>=most[kind])return;const i=m.count++,k=near(o.x,o.y,o.z);dummy.rotation.set(o.pitch,o.yaw,o.roll);dummy.scale.setScalar(o.size*k);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);ink.setHex(o.tint);m.setColorAt(i,ink);m.geometry.attributes.state.setXY(i,o.a,o.b);
  };
  const light=(x,y,z,hex,metres,alpha)=>{if(alpha<.01||n>=MOST)return;const k=near(x,y,z);at[n*3]=dummy.position.x;at[n*3+1]=dummy.position.y;at[n*3+2]=dummy.position.z;tone[n*4]=(hex>>16)/255;tone[n*4+1]=(hex>>8&255)/255;tone[n*4+2]=(hex&255)/255;tone[n*4+3]=Math.min(1,alpha);wide[n++]=metres*k;};
  const string=(a,b)=>{if(c>=4)return;const P=u=>[a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u-Math.sin(Math.PI*u)*2.2,a.z+(b.z-a.z)*u];for(let i=0;i<SEG;i++){cords.set(P(i/SEG),(c*SEG+i)*6);cords.set(P((i+1)/SEG),(c*SEG+i)*6+3);}c++;};
  return {
    aloft,batches,lights,bow,sound,worth:false,
    // Moves everything on by dt and draws it for this camera. quiet: paused.
    update(dt,camera,player,{minute,mode,weather,quiet=false}){
      const told=aloft.step(dt,player,{minute,mode,weather}),[air,sun,to]=LIGHT[mode]??LIGHT.night,g=weather.grey,dull=mode==='night'?1:1-g*.35;
      uniforms.uNight.value=mode==='night'?1:mode==='evening'?.5:weather.lamps;uniforms.uAir.value.set(...air).multiplyScalar(dull);uniforms.uSun.value.set(...sun).multiplyScalar(1-weather.sun);uniforms.uTo.value.set(...to).normalize();size.value=pixel()/(2*Math.tan(camera.fov*Math.PI/360));
      eye.copy(camera.position);cap=camera.far*.9;n=c=0;for(const k in batches)batches[k].count=0;
      const loud=aloft.draw(eye,put,light,string,mode==='night');this.worth=loud.worth;
      // By day the sun here stands higher than the 42 degrees a bow needs, so it counts as lower.
      if(bow.visible=aloft.bow>.01){bow.position.copy(eye);bow.scale.setScalar(cap);bow.rotation.set(-.42,Math.atan2(to[0],to[2]),0,'YXZ');bow.material.uniforms.uK.value=aloft.bow*.5*(1-g*.35);this.worth||=aloft.bow>.5&&-(player.fx*to[0]+player.fz*to[2])>.75*Math.hypot(to[0],to[2]);}
      for(const k in batches){const m=batches[k];m.visible=m.count>0;if(m.visible){m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=m.geometry.attributes.state.needsUpdate=true;}}
      lights.visible=n>0;dots.setDrawRange(0,n);if(n)for(const k of ['position','tone','wide']){const q=dots.attributes[k];q.clearUpdateRanges();q.addUpdateRange(0,n*q.itemSize);q.needsUpdate=true;}
      cord.visible=c>0;cord.geometry.setDrawRange(0,c*SEG*2);if(c)cord.geometry.attributes.position.needsUpdate=true;
      sound.update(loud,quiet);if(!quiet)for(const e of told)if(e.type==='boom')sound.boom(e.d,e.long);
      return told;
    }
  };
}

// A jet's rumble, the beat of a helicopter, the hum of the other thing, and fireworks. All soft:
// none of it is louder than the car one sits in.
function makeSounds(audio){
  let on=null;const out=()=>audio.bus?.street??audio.master;
  const start=()=>{const c=audio.ctx,layer=(type,hz,q)=>{const s=audio._loopNoise(),f=c.createBiquadFilter(),g=c.createGain();f.type=type;f.frequency.value=hz;f.Q.value=q;g.gain.value=0;s.connect(f);f.connect(g);g.connect(out());s.start(c.currentTime,Math.random()*1.5);return {f,g};},wave=(type,hz)=>{const o=c.createOscillator();o.type=type;o.frequency.value=hz;o.start();return o;};
    const jet=layer('lowpass',420,.3),chop=layer('lowpass',260,1.2),beat=c.createGain(),hum=c.createGain();beat.gain.value=0;wave('sawtooth',-13).connect(beat);beat.connect(chop.g.gain);hum.gain.value=0;const o=wave('sine',392),v=wave('sine',5.5),d=c.createGain();d.gain.value=34;v.connect(d);d.connect(o.frequency);o.connect(hum);hum.connect(out());on={jet,chop,beat,hum};};
  return {
    booms:0,
    update(l,quiet){
      const c=audio.ctx;if(!c||!audio.enabled)return;if(!on){if(quiet||l.jet+l.heli+l.ufo<.02)return;start();}
      const t=c.currentTime,k=quiet?0:1,j=Math.min(1,l.jet);on.jet.g.gain.setTargetAtTime(k*.2*j,t,.3);on.jet.f.frequency.setTargetAtTime(180+520*j,t,.4);on.chop.g.gain.setTargetAtTime(k*.13*l.heli,t,.2);on.beat.gain.setTargetAtTime(k*.13*l.heli,t,.2);on.hum.gain.setTargetAtTime(k*.018*l.ufo,t,.2);
    },
    boom(d,long){
      const c=audio.ctx;if(!c||!audio.enabled||!audio.noiseBuffer)return;this.booms++;const t=c.currentTime,k=Math.min(1,300/d);if(audio.real?.rocket(long,k,out()))return;
      for(const [type,hz,level,len] of [['lowpass',170,.5,.9],['bandpass',900,long?.05:.02,long?1.6:.5]]){const s=audio._loopNoise(),f=c.createBiquadFilter(),g=c.createGain();f.type=type;f.frequency.value=hz;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(level*k,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+len);s.connect(f);f.connect(g);g.connect(out());s.start(t,Math.random()*1.5);s.stop(t+len+.05);}
    }
  };
}
