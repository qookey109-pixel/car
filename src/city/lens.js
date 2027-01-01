// The passes over the finished picture that 高 uses: shade in corners, glow, and the last mix.
import * as THREE from 'three';

const screen=new THREE.OrthographicCamera(-1,1,1,-1,0,1),plate=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)));plate.frustumCulled=false;const stage=new THREE.Scene();stage.add(plate);
const made=(uniforms,fragmentShader,more={})=>new THREE.ShaderMaterial({uniforms:Object.fromEntries(Object.entries(uniforms).map(([k,v])=>[k,{value:v}])),vertexShader:'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 vUv;'+fragmentShader,depthTest:false,depthWrite:false,toneMapped:false,...more});
const two=()=>new THREE.Vector2();
export function pass(renderer,material,target,values){
  for(const [k,v] of Object.entries(values)){const u=material.uniforms[k];if(Array.isArray(v))u.value.fromArray(v);else u.value=v;}
  plate.material=material;const clear=renderer.autoClear;renderer.autoClear=false;renderer.setRenderTarget(target);renderer.render(stage,screen);renderer.autoClear=clear;
}
// How much of the sky a spot is cut off from by what stands right beside it, from depth alone.
export const DEEP=made({tDepth:null,uNear:.35,uFar:600,uTan:two(),uStep:two()},`
uniform sampler2D tDepth;uniform float uNear;uniform float uFar;uniform vec2 uTan;uniform vec2 uStep;
float far_(vec2 p){float d=texture2D(tDepth,p).x;return uNear*uFar/(uFar-d*(uFar-uNear));}
vec3 at(vec2 p){float z=far_(p);return vec3((p*2.-1.)*uTan*z,-z);}
void main(){
  vec3 c=at(vUv);if(-c.z>90.){gl_FragColor=vec4(1.,1.,0.,1.);return;}
  vec3 r=at(vUv+vec2(uStep.x,0.)),l=at(vUv-vec2(uStep.x,0.)),u=at(vUv+vec2(0.,uStep.y)),d=at(vUv-vec2(0.,uStep.y));
  vec3 dx=abs(r.z-c.z)<abs(l.z-c.z)?r-c:c-l,dy=abs(u.z-c.z)<abs(d.z-c.z)?u-c:c-d,n=normalize(cross(dx,dy));
  float turn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,reach=.9,sum=0.;vec2 wide=reach/(-c.z*uTan)*.5;
  for(int i=0;i<10;i++){float k=(float(i)+.5)/10.,a=turn+float(i)*2.39996;vec2 o=vec2(cos(a),sin(a))*sqrt(k)*min(wide,vec2(.16));vec3 v=at(vUv+o)-c;float len=length(v);sum+=max(0.,dot(v,n)/(len+.001)-.12-.002*-c.z)*(1.-smoothstep(reach*.5,reach*1.3,len));}
  float shade=1.-clamp(sum/10.*2.1,0.,.85);gl_FragColor=vec4(mix(shade,1.,smoothstep(45.,90.,-c.z)),min(1.,-c.z/90.),0.,1.);
}`);
export const GLOW={
  down:made({tPicture:null,uStep:two(),uFirst:1,uFrom:1},`uniform sampler2D tPicture;uniform vec2 uStep;uniform float uFirst;uniform float uFrom;
vec3 get(vec2 o){vec3 c=min(texture2D(tPicture,vUv+o*uStep).rgb,vec3(12.));if(uFirst>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uFrom,uFrom+.9,l)/(1.+.25*l);}return c;}
void main(){gl_FragColor=vec4(get(vec2(0.))*.25+(get(vec2(-1.,-1.))+get(vec2(1.,-1.))+get(vec2(-1.,1.))+get(vec2(1.,1.)))*.125+(get(vec2(-2.,0.))+get(vec2(2.,0.))+get(vec2(0.,-2.))+get(vec2(0.,2.)))*.0625,1.);}`),
  up:made({tPicture:null,uStep:two()},`uniform sampler2D tPicture;uniform vec2 uStep;vec3 get(float x,float y){return texture2D(tPicture,vUv+vec2(x,y)*uStep).rgb;}
void main(){gl_FragColor=vec4((get(-1.,-1.)+get(1.,-1.)+get(-1.,1.)+get(1.,1.)+2.*(get(-1.,0.)+get(1.,0.)+get(0.,-1.)+get(0.,1.))+4.*get(0.,0.))/16.,1.);}`,{blending:THREE.AdditiveBlending,transparent:true})
};
let last=null;
export const MIX=film=>last??=made({tPicture:null,tGlow:null,tCorner:null,uCorner:1,uStep:two(),uGlow:.1,uTime:0},`uniform sampler2D tPicture;uniform sampler2D tGlow;uniform sampler2D tCorner;uniform float uCorner;uniform vec2 uStep;uniform float uGlow;uniform float uTime;
${film}
void main(){
  vec3 c=texture2D(tPicture,vUv).rgb;
  if(uCorner>.5){vec2 m=texture2D(tCorner,vUv).xy;float s=0.,k=0.;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 q=texture2D(tCorner,vUv+(vec2(x,y)+.5)*uStep).xy;float w=1./(.002+abs(q.y-m.y));s+=q.x*w;k+=w;}c*=mix(vec3(.02,.03,.05)+.0,vec3(1.),s/k);}
  c+=texture2D(tGlow,vUv).rgb*uGlow;
  vec2 v=vUv-.5;c*=1.-.34*dot(v,v);c=film(c);
  c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));
  gl_FragColor=vec4(c+(fract(sin(dot(gl_FragCoord.xy+uTime,vec2(12.9898,78.233)))*43758.5453)-.5)/255.,1.);
}`);
