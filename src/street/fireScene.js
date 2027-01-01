// Draws fire.js: flames, smoke, sparks, the jet of water, the soot and the glow as one batch of
// small cards worked out in the shader from the clock alone, and the hose as a strip. Two draw
// calls while something burns, none otherwise. No textures.
import * as THREE from 'three';

const VERTEX=`attribute vec4 seed;uniform float uT,uHeat,uSmoke,uSoot,uSpray,uWide,uFlat;uniform vec3 uAt,uFrom;uniform vec2 uOut,uWind;
varying vec2 vU;varying vec4 vC;varying float vWhat,vLife,vSeed;
#include <fog_pars_vertex>
void main(){
  float a=seed.x,b=seed.y,c=seed.z,life=0.,size=0.,tall=1.;vec3 out3=vec3(uOut.x,0.,uOut.y),side=vec3(-uOut.y,0.,uOut.x),p=uAt;vC=vec4(0.);vWhat=seed.w;vSeed=a*17.+b*5.;bool card=false;vec2 u=position.xy;
  if(seed.w<.5){ // smoke, paler where water turns to steam
    life=fract(uT*(.13+.05*b)+a);float q=pow(life,.82);p+=out3*(.35+life*1.1)+side*(c-.5)*(uWide+life*3.4)+vec3(0.,.5+q*(18.+6.*b),0.);p.xz+=uWind*life*life*7.;size=(.55+life*3.3)*(.8+.4*c);
    float k=smoothstep(0.,.07,life)*pow(1.-life,1.25);vC=vec4(mix(vec3(.055,.05,.05),vec3(.3,.3,.31),life),k*.92*uSmoke);vC.rgb=mix(vC.rgb,vec3(.72,.75,.78),uSpray*.62);vC.rgb+=vec3(1.,.36,.07)*uHeat*pow(1.-life,7.)*.8;
  }else if(seed.w<1.5){ // flames
    life=fract(uT*(.95+.5*b)+a);float w=(c-.5)*2.;p+=side*w*uWide*(.75-.45*life)+out3*(.1+.42*life)+vec3(0.,-.35+life*(1.1+1.1*b)*(.45+.8*uHeat)*(1.-.45*w*w),0.);size=(.62-.44*life)*(.35+.75*uHeat);tall=1.75;
    vC=vec4(mix(vec3(1.,.83,.34),vec3(.95,.2,.03),smoothstep(.05,.8,life)),smoothstep(0.,.1,life)*(1.-life)*1.5*smoothstep(0.,.12,uHeat));
  }else if(seed.w<2.5){ // water: most of it on its way, some bouncing off
    vec3 to=uAt+vec3(0.,.1,0.),d=to-uFrom;if(c<.78){life=fract(uT*1.35+a);p=uFrom+d*life+vec3(0.,life*(1.-life)*(1.2+length(d)*.16),0.)+(vec3(b,fract(b*7.),fract(b*13.))-.5)*(.06+.75*life);size=.1+.26*life;vC=vec4(.86,.93,1.,(.85-.35*life)*uSpray);}
    else{life=fract(uT*1.7+a);p=to+out3*life*(.5+1.5*b)+side*(fract(a*9.)-.5)*3.*life+vec3(0.,life*.9-life*life*3.2,0.);size=.16+.4*life;vC=vec4(.86,.91,.95,(1.-life)*.5*uSpray);}
  }else if(seed.w<3.5){ // sparks
    life=fract(uT*(.3+.2*b)+a);p+=out3*(.3+life)+side*((c-.5)*2.*uWide+sin(uT*2.+a*30.)*.35*life)+vec3(0.,life*(3.+4.*b),0.);p.xz+=uWind*life*2.;size=.045;vC=vec4(1.,.62,.2,(1.-life)*uHeat);
  }else if(seed.w<4.5){ // glow
    card=true;size=2.7*(.5+.5*uHeat)*(1.+.07*sin(uT*17.)+.05*sin(uT*29.));p+=out3*.05;vC=vec4(1.,.42,.1,.42*uHeat);
  }else{card=true;size=uWide*(uFlat>.5?1.7:1.5);tall=uFlat>.5?1.:1.35;p+=uFlat>.5?vec3(0.,.07-uAt.y,0.):vec3(0.,1.15,0.)-out3*.24;vC=vec4(.03,.027,.025,.8*uSoot);}
  vLife=life;vU=u*2.;vec4 q;
  if(card){vec3 up=uFlat>.5&&seed.w>4.5?out3:vec3(0.,1.,0.);q=viewMatrix*vec4(p+side*u.x*2.*size+up*u.y*2.*size*tall,1.);}
  else{q=viewMatrix*vec4(p,1.);float r=seed.w<.5?a*6.3+uT*(b-.5)*.6:0.;vec2 v=vec2(u.x*cos(r)-u.y*sin(r),u.x*sin(r)+u.y*cos(r));q.xy+=v*2.*size*vec2(1.,tall);if(seed.w<.5)q.z+=size*.4;}
  vec4 mvPosition=q;gl_Position=projectionMatrix*q;if(seed.w>.5&&seed.w<1.5||card&&uFlat<.5){vec4 n=projectionMatrix*(q+vec4(0.,0.,1.2,0.));if(n.w>.2)gl_Position.z=n.z/n.w*gl_Position.w;}if(vC.a<.004)gl_Position=vec4(2.,2.,2.,1.);
  #include <fog_vertex>
}`,FRAGMENT=`uniform float uT,uLight;varying vec2 vU;varying vec4 vC;varying float vWhat,vLife,vSeed;
#include <fog_pars_fragment>
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){
  float r=length(vU),a=vC.a,add=0.;vec3 c=vC.rgb;
  if(vWhat<.5){float q=n(vU*2.1+vSeed)*.62+n(vU*4.7-vSeed)*.38;a*=smoothstep(1.,.25,r+(q-.5)*.75);c*=(.62+.7*q)*mix(.34,1.,uLight);}
  else if(vWhat<1.5){float q=n(vec2(vU.x*2.2+vSeed,vU.y*1.5-uT*3.2+vSeed));a*=smoothstep(.95,.2,length(vec2(vU.x*(1.15+.55*vU.y),vU.y))+(q-.5)*.8);c*=.98;add=.22;}
  else if(vWhat<2.5){a*=smoothstep(1.,.3,r);c*=mix(.45,1.,uLight);}
  else if(vWhat<3.5){a*=step(r,.9);c*=2.;add=1.;}
  else if(vWhat<4.5){a*=pow(max(0.,1.-r),1.7);add=1.;}
  else{float q=n(vU*3.+vSeed);a*=smoothstep(1.,.35,max(abs(vU.x),abs(vU.y)*.96)+(q-.5)*.6);}
  if(a<.004)discard;gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-add));
}`;

export function makeFireScene(scene,fires,{touch=false}={}){
  const counts=touch?[15,18,36,6,1,1]:[34,40,96,18,1,1],seed=[];let k=.37;const die=()=>(k=(k*9301+.49297)%1);
  // Soot and glow lie behind, then smoke, flames, water.
  for(const what of [5,0,4,1,3,2])for(let i=0;i<counts[what];i++)seed.push((i+die()*.6)/counts[what],die(),die(),what);
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('seed',new THREE.InstancedBufferAttribute(new Float32Array(seed),4));g.instanceCount=seed.length/4;
  const uniforms=THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{uT:{value:0},uHeat:{value:0},uSmoke:{value:0},uSoot:{value:0},uSpray:{value:0},uWide:{value:1},uFlat:{value:0},uLight:{value:1},uAt:{value:new THREE.Vector3()},uFrom:{value:new THREE.Vector3()},uOut:{value:new THREE.Vector2(0,1)},uWind:{value:new THREE.Vector2(.5,.3)}}]);
  const m=new THREE.ShaderMaterial({uniforms,vertexShader:VERTEX,fragmentShader:FRAGMENT,transparent:true,depthWrite:false,fog:true,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendEquation:THREE.AddEquation});m.forceSinglePass=true;
  const cards=new THREE.Mesh(g,m);cards.frustumCulled=false;cards.visible=false;cards.renderOrder=5;cards.name='fire';scene.add(cards);
  const MOST=24,at=new Float32Array(MOST*3*3),hg=new THREE.BufferGeometry(),index=[];for(let i=0;i<MOST-1;i++)for(const [p,q] of [[0,1],[1,2]])index.push(i*3+p,i*3+q,i*3+3+q,i*3+p,i*3+3+q,i*3+3+p);
  hg.setAttribute('position',new THREE.BufferAttribute(at,3));const nn=new Float32Array(MOST*9);for(let i=0;i<MOST*3;i++)nn[i*3+1]=1;hg.setAttribute('normal',new THREE.BufferAttribute(nn,3));hg.setIndex(index);
  const hose=new THREE.Mesh(hg,new THREE.MeshLambertMaterial({color:0xe6d28a,side:THREE.DoubleSide}));hose.frustumCulled=false;hose.visible=false;hose.name='hose';scene.add(hose);
  return {
    cards,hose,
    // light: 1 by day, towards 0 at night.
    update(dt,{light=1,wind=.4}={}){
      const f=fires.now,u=uniforms;cards.visible=Boolean(f&&(f.smoke>.01||f.soot>.01));hose.visible=Boolean(f?.hose);if(!f)return;
      u.uT.value=(u.uT.value+dt)%1000;u.uHeat.value=f.heat;u.uSmoke.value=f.smoke;u.uSoot.value=f.soot;u.uSpray.value=f.spray;u.uWide.value=f.wide;u.uFlat.value=f.kind==='ride'?1:0;u.uLight.value=light;u.uAt.value.set(f.x,f.y,f.z);u.uOut.value.set(f.ox,f.oz);u.uWind.value.set(.6*wind+.2,.4*wind+.1);if(f.from)u.uFrom.value.set(f.from.x,f.from.y,f.from.z);
      if(f.hose){const P=f.hose,n=Math.min(MOST,P.length);for(let i=0;i<n;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1,sx=-dz/l*.05,sz=dx/l*.05,p=P[i],o=i*9;at.set([p.x-sx,p.y-.03,p.z-sz,p.x,p.y+.045,p.z,p.x+sx,p.y-.03,p.z+sz],o);nn.set([-sx*16,.6,-sz*16,0,1,0,sx*16,.6,sz*16],o);}hg.attributes.position.needsUpdate=hg.attributes.normal.needsUpdate=true;hg.setDrawRange(0,(n-1)*12);}
    }
  };
}
