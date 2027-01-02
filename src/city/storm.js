// What the weather puts in the air: rain, its splashes on the road, leaves torn off by a
// typhoon and lightning on the horizon. Four small batches, each drawn only when needed.
import * as THREE from 'three';
import {COVER_GLSL} from './cover.js';
import {leanOf} from './weather.js';
// The awnings, stalls, pavilions and trees that keep the rain off arrive with it.
export {addShelters} from './shelters.js';

const hash=i=>{const s=Math.sin(i*91.7)*43758.5453;return s-Math.floor(s);};
const WRAP=`uniform vec3 uEye;vec2 wrap(vec2 p,float r){return mod(p-uEye.xz+r,2.*r)-r+uEye.xz;}
float h(float n){return fract(sin(n*12.9898)*43758.5453);}`;
const DROPS=2400,SPLASHES=240,LEAVES=200,BOLTS=3;

// roofs: the uniforms of light.js that hold the picture of all roofs from above.
export function makeStormScene(scene,{touch=false,roofs}={}){
  const {uCover,uRect,uLean}=roofs,sky={uCover,uRect,uLean},eye={value:new THREE.Vector3()},tone={value:1},add=(mesh)=>{mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);return mesh;};
  const material=(uniforms,vertexShader,fragmentShader)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uEye:eye,uTone:tone,...uniforms},vertexShader:WRAP+vertexShader,fragmentShader:'uniform float uTone;'+fragmentShader});
  const points=(n,each,fill)=>{const v=new Float32Array(n*each*3);for(let i=0;i<n;i++)for(let k=0;k<each;k++)v.set(fill(i,k),(i*each+k)*3);return new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(v,3));};

  // A thin sliver per drop, never thinner than a pixel so it does not shimmer; it leans with
  // the wind and the field wraps around the camera. Those right at the lens are left out. A drop
  // that a roof would stop falls farther out instead, so from under a bridge the rain is seen
  // coming down outside; if that place is covered too it is not drawn.
  const fall={value:0},long={value:.7},slant={value:new THREE.Vector2()},ink={value:.35},time={value:0},pixel={value:600};
  const rain=add(new THREE.Mesh(points(touch?DROPS/2:DROPS,6,(i,k)=>[hash(i)*44,hash(i+.3)*18,hash(i+.6)*44]),material({uFall:fall,uLong:long,uSlant:slant,uInk:ink,uPixel:pixel,...sky},
    COVER_GLSL+`attribute vec2 corner;uniform float uFall;uniform float uLong;uniform vec2 uSlant;uniform float uPixel;varying float vEnd;void main(){
float low=mod(position.y-uFall,18.),show=1.;vec2 base=wrap(position.xz,22.);
if(roofed(base-uSlant*low,low,uSlant)>.5){base=wrap(position.xz*1.55+7.,34.);show=step(roofed(base-uSlant*low,low,uSlant),.5);}
float y=low+corner.y*uLong;vec2 p=base-uSlant*y;vec4 q=viewMatrix*vec4(p.x,y,p.y,1.);q.x+=corner.x*max(.007,-q.z*.6/uPixel)*step(2.2,-q.z)*show;vEnd=corner.y;gl_Position=projectionMatrix*q;}`,
    'uniform float uInk;varying float vEnd;void main(){gl_FragColor=vec4(vec3(.84,.9,.96)*uTone,uInk*(1.-.75*vEnd));}')));rain.material.side=THREE.DoubleSide;rain.material.forceSinglePass=true;
  {const n=touch?DROPS/2:DROPS,c=new Int8Array(n*12);for(let i=0;i<n;i++)c.set([-1,0,1,0,1,1,-1,0,1,1,-1,1],i*12);rain.geometry.setAttribute('corner',new THREE.BufferAttribute(c,2));}
  // Rings where drops land. Each lives a third of a second and comes back elsewhere.
  const splash=add(new THREE.Points(points(touch?SPLASHES/2:SPLASHES,1,i=>[hash(i+.1),hash(i+.7),i]),material({uTime:time,uPixel:pixel,uSlant:slant,...sky},
    COVER_GLSL+'uniform float uTime;uniform float uPixel;uniform vec2 uSlant;varying float vAge;void main(){float t=uTime*3.+position.x,n=floor(t);vAge=fract(t);vec2 p=wrap((vec2(h(position.y+n*.37),h(position.x+n*.71+position.z))-.5)*40.,20.);vec4 q=viewMatrix*vec4(p.x,.05,p.y,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(46.,uPixel*(.1+.34*vAge)/max(1.,-q.z));if(roofed(p,.05,uSlant)>.5)gl_Position=vec4(2.,2.,2.,1.);}',
    'varying float vAge;void main(){vec2 p=(gl_PointCoord-.5)*vec2(2.,5.);float r=length(p),ring=smoothstep(.55,.8,r)*(1.-smoothstep(.82,1.,r));gl_FragColor=vec4(vec3(.85,.9,.95)*uTone,ring*(1.-vAge)*.6);if(gl_FragColor.a<.02)discard;}')));
  // Leaves tumbling along with the gusts.
  const blown={value:new THREE.Vector2()};
  const leaves=add(new THREE.Mesh(points(touch?LEAVES/2:LEAVES,3,(i,k)=>[hash(i+.2),hash(i+.9),k+i*4]),material({uTime:time,uBlown:blown},
    `uniform float uTime;uniform vec2 uBlown;varying vec3 vInk;void main(){float k=mod(position.z,4.),s=position.x*6.28+uTime*(3.+4.*position.y),a=k*2.1+s;
vec2 p=wrap((position.xy-.5)*40.+uBlown*(.75+.5*position.x),20.);float y=.25+5.*position.y*position.y+.5*sin(uTime*2.3+position.x*40.),r=(.09+.13*position.x)*smoothstep(3.,6.,distance(vec3(p.x,y,p.y),uEye));
vInk=mix(vec3(.13,.24,.08),vec3(.34,.22,.08),step(.6,fract(position.x*7.)));vec3 c=vec3(p.x+cos(a)*r,y+sin(a)*r*cos(s*.7),p.y+sin(a)*r*sin(s*.7));gl_Position=projectionMatrix*viewMatrix*vec4(c,1.);}`,
    'varying vec3 vInk;void main(){gl_FragColor=vec4(vInk*uTone,1.);\n#include <colorspace_fragment>\n}')));leaves.material.side=THREE.DoubleSide;

  // Three jagged strokes in one strip of quads, one shown at a time far behind the houses.
  const v=[],ranges=[];
  for(let n=0;n<BOLTS;n++){
    let seed=n*50+3;const from=v.length/3,r=()=>hash(seed++)-.5;
    const limb=(x,y,end,wide,step,lean)=>{
      while(y>end){const nx=x+r()*step*1.5+lean*step,ny=Math.max(end,y-step*(.7+hash(seed++)*.6)),w=wide*(.45+.55*(y-end)/.5);v.push(x-w,y,0,x+w,y,0,nx+w*.8,ny,0,x-w,y,0,nx+w*.8,ny,0,nx-w*.8,ny,0);if(wide>.003&&hash(seed++)>.72)limb(nx,ny,Math.max(end,ny-.16),wide*.45,step*.8,r()>0?.9:-.9);x=nx;y=ny;}
    };
    limb(0,.62,-.02,.0042,.045,0);ranges.push([from,v.length/3-from]);
  }
  const bolt=add(new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3)),new THREE.MeshBasicMaterial({color:0xe9ecff,transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide,forceSinglePass:true})));bolt.renderOrder=11;
  let blowX=0,blowZ=0;
  return {
    rain,splash,leaves,bolt,
    // Sends a stroke down at a compass angle seen from p.
    strike(p,yaw,radius,shape){bolt.geometry.setDrawRange(...ranges[shape%BOLTS]);bolt.position.set(p.x-Math.sin(yaw)*radius,0,p.z-Math.cos(yaw)*radius);bolt.rotation.y=yaw;bolt.scale.setScalar(radius);},
    // w: the weather; wind: from gustAt; light 0..1; lite: fewer drops for a slow device.
    update(dt,at,w,{wind,light=1,height=600,lite=false,glow=0,age=9}){
      eye.value.copy(at);tone.value=light;const n=Math.round(w.drops[touch?1:0]*(lite?.5:1));
      rain.visible=splash.visible=n>0;leaves.visible=w.leaves;bolt.visible=glow>0&&age<.5;if(bolt.visible)bolt.material.opacity=Math.min(1,(.5-age)*3);
      if(n){
        rain.geometry.setDrawRange(0,n*6);fall.value=(fall.value+dt*w.fall)%18;long.value=w.long;ink.value=w.ink;
        const lean=leanOf(w,wind),steady=leanOf(w,wind,.5);slant.value.set(lean.x,lean.z);uLean.value.set(steady.x,steady.z);
        splash.geometry.setDrawRange(0,Math.round(n/DROPS*SPLASHES));pixel.value=height*.83;
      }
      time.value=(time.value+dt)%600;
      if(w.leaves){const s=(5+13*wind.k)*dt;blowX=(blowX+wind.x*s)%5200;blowZ=(blowZ+wind.z*s)%5200;blown.value.set(blowX,blowZ);}
    }
  };
}
