// What 中 and 高 add to the picture, in a file of its own so 低 never pays for it. 中 works inside
// the materials that are there anyway, with no extra pass: a film curve, more sun against less sky,
// haze that catches the sun, glass and paint that mirror a sky and a skyline, soft shade where walls
// meet the ground and under everything that stands on it. 高 draws into a target with room above
// white and adds real shadows near the car, shade in corners, glow round lamps and a wet road that
// mirrors the street. Nothing here knows the rules of the game.
import * as THREE from 'three';
import {DEEP,GLOW,MIX,pass} from './lens.js';
import {refine,round} from './refine.js';
import {finerBlob,leafyTree,parkedScooter} from './leaves.js';
import {useBlob} from '../sanchong/meshKit.js';
import {useScooter} from '../sanchong/StreetScene.js';
import {useTrees} from './trees.js';
import {useHouse} from './houses.js';
import {fineHouses} from './fineHouses.js';

// Film curve (Narkowicz' fit of ACES, CC0) with a little colour put back.
const FILM='vec3 film(vec3 c){c=clamp((c*(2.3*c+.1))/(c*(2.25*c+.66)+.13),0.,1.);float g=dot(c,vec3(.2126,.7152,.0722));return clamp(mix(vec3(g),c,1.16)+vec3(.012,.0,-.012)*smoothstep(.25,.9,g)+vec3(-.006,0.,.01)*smoothstep(0.,.05,g)*(1.-smoothstep(.05,.3,g)),0.,1.);}';
THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/,FILM+'\nvec3 CustomToneMapping(vec3 color){return film(color*toneMappingExposure);}');

const COMMON=`
uniform vec3 uSunV;uniform vec3 uSunW;uniform vec3 uSunC;uniform vec2 uRes;uniform vec2 uTan;uniform vec3 uTopS;uniform vec3 uLowS;uniform float uDarkS;uniform vec3 uNearS;
// What a smooth thing mirrors: sky, a skyline of houses, the sun, the street below.
vec3 mirrored(vec3 r){
  float up=max(r.y,0.),a=atan(r.z,r.x)*4.2,i=floor(a),f=fract(a),h=fract(sin(i*91.7)*437.5),top=.2+.3*h;
  vec3 c=mix(uLowS*1.06,uTopS,smoothstep(0.,.65,up)),house=mix(uLowS,vec3(dot(uLowS,vec3(.33))),.4)*(.3+.22*fract(h*7.3));
  vec2 g=vec2(f*5.,r.y*22.);float pane=step(.3,fract(g.x))*step(.35,fract(g.y));house=mix(house,house*.55,pane)+uDarkS*pane*step(.55,fract(sin(dot(floor(g)+i*13.,vec2(12.9,78.2)))*437.5))*vec3(.8,.5,.22)*.7;
  c=mix(c,house,1.-smoothstep(top-.012,top+.012,r.y));c=mix(c,uLowS*.17,1.-smoothstep(-.06,.03,r.y));
  return c+uSunC*pow(max(dot(r,uSunW),0.),260.)*4.*step(top,r.y);
}`;
// Thin near, thick far, and warmer toward the sun.
const HAZE=`
// One broken point would spread into a white or black patch with the glow.
if(!(dot(gl_FragColor.rgb,vec3(1.))<200.))gl_FragColor.rgb=vec3(0.);gl_FragColor.rgb=max(gl_FragColor.rgb,vec3(0.));
#ifdef USE_FOG
{
  float far_=vFogDepth/fogFar,thick=max(smoothstep(fogNear,fogFar,vFogDepth),1.-exp(-far_*far_*.75));vec3 ray=normalize(vec3((gl_FragCoord.xy/uRes*2.-1.)*uTan,-1.));
  float toward=max(dot(ray,uSunV),0.);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor+uSunC*(.16*pow(toward,5.)+.05*toward),min(thick,1.));
}
#endif`;
// The last thing in every surface that is lit: bumps from the pattern already drawn on it.
const BUMP=`#include <normal_fragment_maps>
#ifndef STREET_ROOM
{
  float d=length(vViewPosition),k=1.-smoothstep(9.,FINE>1?34.:22.,d);
  if(k>0.){vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),R1=cross(Y,normal),R2=cross(normal,X);float det=dot(X,R1);vec2 dh=vec2(dFdx(relief),dFdy(relief))*.02*k;vec3 bent_=abs(det)*normal-sign(det)*(dh.x*R1+dh.y*R2);float long_=dot(bent_,bent_);if(long_>1e-16)normal=bent_/sqrt(long_);}
}
#endif`;
const GROUND=`
  vec4 cast_=texture2D(uShade,(vStreet.xz-uRect.xy)*uRect.zw);float flatness=smoothstep(.5,.9,ln.y),inShade=cast_.r*uShadow*flatness*(1.-smoothstep(.3,1.2,vStreet.y));
#if FINE>1
  // Close by the real shadows take over from the drawn ones.
  inShade*=smoothstep(uNearS.z*.82,uNearS.z*.97,max(abs(vStreet.x-uNearS.x),abs(vStreet.z-uNearS.y)));
#endif
  diffuseColor.rgb*=mix(vec3(1.),vec3(.47,.51,.58),inShade);
  diffuseColor.rgb*=1.-.5*cast_.g*flatness*(1.-smoothstep(.25,.7,vStreet.y));`;
// A spray of leaves is one card: close by, single leaves are cut out of it on both sides of a twig.
const LEAF=`
#if FINE>1
  if(kind==22){
    float x=clamp(vAcross/120.,-1.,1.),y=clamp((1.-length(vStreetN)/.866)/.4545,0.,1.),px=fwidth(x)+fwidth(y),on=step(.01,abs(x)+y)*(1.-smoothstep(.18,.34,px));
    float s=x*2.5-y*.9,f=abs(fract(s)-.5)*2.,t=y/(1.02-abs(x));if(on>.5&&y>.05&&f>.2+.8*sqrt(max(0.,1.-t*t)))discard;
    tone*=mix(1.,(.78+.44*streetHash(vec2(floor(s),step(0.,x))))*(1.-.3*smoothstep(.75,.95,1.-f)),on);
  }
#endif
`;
// Worn asphalt: big stains, mended squares, fine cracks, a grain that shows from close up.
const ROAD=`
#if !defined(STREET_NEAR)&&!defined(STREET_FAR)&&!defined(STREET_ROOM)
  if(abs(n.y)>.5){
    float px=length(fwidth(p));tone*=.82+.34*streetNoise(p*.11+3.);tone=mix(tone,vec3(dot(tone,vec3(.33)))*vec3(1.04,1.,.95),.75)*1.45;tone*=mix(1.,.88+.24*streetHash(floor(p*55.)),1.-smoothstep(.008,.05,px));
    vec2 c=floor(p/vec2(5.7,8.3)),q=fract(p/vec2(5.7,8.3));float h=streetHash(c);vec2 a=vec2(.12,.1)+.2*vec2(h,fract(h*9.)),b=a+vec2(.25,.3)+.3*vec2(fract(h*23.),fract(h*57.));
    float in_=step(a.x,q.x)*step(q.x,b.x)*step(a.y,q.y)*step(q.y,b.y)*step(.72,fract(h*131.));tone*=1.-.09*in_;
    float line=abs(streetNoise(p*.7+20.)+.35*streetNoise(p*2.9)-.66);tone*=1.-.17*(1.-smoothstep(.0,.004+px*.5,line))*smoothstep(.62,.72,streetNoise(p*.06+9.))*(1.-smoothstep(.05,.25,px));
    relief=streetHash(floor(p*55.))*.3*(1.-smoothstep(.006,.03,px));
  }
#endif`;

export function makeFinish({renderer,scene,camera,city,agents,folk,life,car,rides,touch,models,marker,pets=null}){
  const V=(x,y,z)=>new THREE.Vector3(x,y,z),U={uSunV:{value:V()},uSunW:{value:V(0,1,0)},uSunC:{value:new THREE.Color()},uRes:{value:new THREE.Vector2(1,1)},uTan:{value:new THREE.Vector2(1,1)},uTopS:{value:new THREE.Color()},uLowS:{value:new THREE.Color()},uDarkS:{value:0},uNearS:{value:V(0,0,1)},uGlass:{value:null},uGlassOn:{value:0},uSway:{value:0}};
  const light=city.light.uniforms,sky=city.light.sky.material,wall=city.horizon.mesh.material,sun=city.sun,NEAR=touch?34:62;
  let level='low',depth=0;
  // ---- Every material gets a second, finer version of its program; which one is used hangs on a define.
  const dressed=new WeakSet();
  function dress(m){
    if(dressed.has(m)||m.isRawShaderMaterial||m.fog===false&&!m.isMeshStandardMaterial||m.isShaderMaterial&&m!==sky&&m!==wall)return;dressed.add(m);
    const own=m.onBeforeCompile,key=m.customProgramCacheKey.bind(m),kind=m.userData.street?'street':key().startsWith('street-agents')?'cars':key().startsWith('street-crowd')?'folk':m.isShaderMaterial?'sky':'plain',street=key();
    m.onBeforeCompile=(s,r)=>{own.call(m,s,r);if(m.defines?.FINE)finer(s,kind);};m.customProgramCacheKey=()=>street+(m.defines?.FINE?'|fine-'+kind:'');
  }
  function finer(s,kind){
    Object.assign(s.uniforms,U);
    const put=(a,b)=>{if(!s.fragmentShader.includes(a))console.warn('finish: '+kind+' has no '+a.slice(0,40));s.fragmentShader=s.fragmentShader.replace(a,()=>b);};
    if(kind==='sky'){
      put('void main(){',COMMON+'\nvoid main(){');
      // The ring of hills only needs the curve; the dome gets the sun and its glow.
      put('gl_FragColor=vec4(c,1.);',s.fragmentShader.includes('uStars')?`
#if FINE>1
  c=pow(max(c,vec3(0.)),vec3(2.5))*.85;
#endif
  float s_=max(dot(d,uSunW),0.);c+=uSunC*(.3*pow(s_,8.)+.5*pow(s_,90.)+9.*smoothstep(.99955,.9998,s_)*(1.-.8*cloud))*(1.-uVeil)*(1.-uStorm*.9);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>`:'gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>');return;
    }
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+COMMON).replace('#include <fog_fragment>',HAZE);
    // Shop interiors are worked out whole by a program of their own: only the haze is new there.
    if(kind==='street'&&s.fragmentShader.includes('vec3 roomView('))return;
    if(kind==='street'){
      // Leaves and grass move a little; awnings and washing hang still.
      s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
int what=int(color.a*255.+.5);if(what==22){float k=smoothstep(1.,7.,position.y);transformed.xz+=vec2(sin(uSway*1.3+position.x*.7+position.y),cos(uSway*1.1+position.z*.8+position.y*.7))*.05*k;}`).replace('#include <common>','#include <common>\nuniform float uSway;');
      put('vec3 tone=pow(vColor.rgb,vec3(2.2));','vec3 tone=pow(vColor.rgb,vec3(2.2));float base_=dot(tone,vec3(.33))+.02,relief=0.;');
      put('  // Rain streaks and grime on walls',LEAF+'  if(kind==22)tone=mix(vec3(dot(tone,vec3(.3,.6,.1))),tone,.66)*vec3(1.02,.9,.9);\n  relief=clamp(dot(tone,vec3(.33))/base_,0.,1.6);'+ROAD+'\n  // Rain streaks and grime on walls');
      put('vec3 glass=mix(vec3(.035,.05,.06),uSky,.34*(1.-.85*uNight)*(.55+.45*fract(pick*7.3)));',`vec3 n_=normalize(vStreetN),e_=normalize(vStreet-cameraPosition);n_.xz+=(vec2(pick,fract(pick*5.1))-.5)*.05;
  vec3 glass=mix(vec3(.03,.042,.05),mirrored(reflect(e_,normalize(n_))),.16+.7*pow(max(0.,1.-abs(dot(e_,normalize(n_)))),3.));`);
      // Windows sit back in the wall: shade under the lintel and down one side, light on the sill.
      put('streetLit*=1.-rail;return mix(glass,frame,rail);','streetLit*=1.-rail;vec3 pane_=mix(glass,frame,rail);float deep=max(smoothstep(h.y-.2,h.y-.02,q.y),.7*smoothstep(h.x-.13,h.x-.01,q.x*(uSunW.x>0.?1.:-1.)))*(1.-smoothstep(.02,.16,w.x));return pane_*(1.-.6*deep)+.07*(1.-smoothstep(-h.y+.02,-h.y+.07,q.y))*(1.-smoothstep(.01,.06,w.y));');
      if(s.fragmentShader.includes('float fresnel=.18+'))put('tone=mix(tone,uSky,fresnel*mix(.35,1.,up)*(1.-.75*uNight));','tone=mix(tone,mirrored(reflect(-v,n)),min(1.,fresnel));relief=1.;');
      put('  // Cast shadow on the ground and a little way up what stands on it.\n  float inShade=texture2D(uShade,(vStreet.xz-uRect.xy)*uRect.zw).r*uShadow*smoothstep(.5,.9,ln.y)*(1.-smoothstep(.3,1.2,vStreet.y));\n  diffuseColor.rgb*=mix(vec3(1.),vec3(.68,.74,.84),inShade);',GROUND);
      put('uniform float uWet;','uniform float uWet;uniform sampler2D uGlass;uniform float uGlassOn;');
      // The street upside down in a wet road, broken up by its ripples.
      put('totalEmissiveRadiance+=uSky*shine*1.05+',`float still=mix(.2,1.,puddle);vec2 at_=gl_FragCoord.xy/uRes+(vec2(streetNoise(vStreet.xz*1.3),streetNoise(vStreet.zx*1.1+4.))-.5)*vec2(.012,.03)*(1.4-still);
#if FINE>1
    // Rough asphalt smears what it mirrors up and down, a puddle hardly does.
    vec3 wet_=vec3(0.);float smear=mix(.1,.014,still)*min(1.,12./far_+.35),j_=streetHash(gl_FragCoord.xy);for(int i=0;i<6;i++)wet_+=min(texture2D(uGlass,at_+vec2(0.,(float(i)+j_-3.)*smear/3.)).rgb,vec3(3.));
    vec3 seen_=mix(uSky*1.05,wet_/6.*2.,uGlassOn);
#else
    vec3 seen_=uSky*1.05;
#endif
    shine=min(.85,soaked*(.45+.55*puddle)*(.09+.91*pow(1.-view.y/far_,3.4))*mix(1.,1.3,uGlassOn));totalEmissiveRadiance+=seen_*shine+`);
      put('#include <normal_fragment_maps>',BUMP.replaceAll('relief','relief_'));
      s.fragmentShader=s.fragmentShader.replace('float streetLit=0.;','float streetLit=0.;float relief_=0.;').replace('  // Rain streaks and grime on walls','  relief_=relief;\n  // Rain streaks and grime on walls');
      return;
    }
    if(kind==='cars'||kind==='folk'){
      // Darker in the shade of a house, and paint and windows that mirror the street.
      Object.assign(s.uniforms,{uShade:light.uShade,uRect:light.uRect,uShadow:light.uShadow});
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;varying float vPaint;').replace('#include <project_vertex>',`#include <project_vertex>\nvAt=transformed;vPaint=${kind==='cars'?'part==20?1.:part<19&&dot(color.rgb,vec3(.33))<.19&&position.y>.72?2.:0.':'0.'};`);
      put('#include <common>','#include <common>\nvarying vec3 vAt;varying float vPaint;uniform sampler2D uShade;uniform vec4 uRect;uniform float uShadow;');
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
{
#if FINE<2
  float shade_=texture2D(uShade,(vAt.xz-uRect.xy)*uRect.zw).r*uShadow*(1.-smoothstep(2.,4.,vAt.y));
#else
  float shade_=0.;
#endif
  outgoingLight*=mix(vec3(1.),vec3(.52,.6,.74),shade_);
  if(vPaint>.5){vec3 N=inverseTransformDirection(normal,viewMatrix),e=normalize(vAt-cameraPosition);float f=pow(1.-clamp(-dot(e,N),0.,1.),4.);outgoingLight=mix(outgoingLight,mirrored(reflect(e,N)),vPaint>1.5?.16+.7*f:.05+.55*f);}
}
#include <opaque_fragment>`);
    }
  }
  // Bodies that the vertex program bends need the same bend where their shadow is drawn.
  function shadowOf(mesh){
    if(mesh.customDepthMaterial)return;const m=mesh.material,d=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,vertexColors:true}),own=m.onBeforeCompile,name=mesh.name;
    d.onBeforeCompile=(s,r)=>{s.vertexShader=s.vertexShader.replace(/#ifdef USE_DISPLACEMENTMAP\s*(#include <beginnormal_vertex>[\s\S]*?)#endif/,'$1');own.call({defines:{}},s,r);};d.customProgramCacheKey=()=>'shadow-'+name;mesh.customDepthMaterial=d;
  }

  // ---- Soft shade under everything that moves, one call for all of it.
  const ROOM=touch?120:260,disc=new THREE.PlaneGeometry(2,2);disc.rotateX(-Math.PI/2);
  const shadeMaterial=new THREE.MeshBasicMaterial({color:0x05070b,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  shadeMaterial.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 how;varying vec3 vHow;varying vec2 vP;varying vec2 vSize;').replace('#include <begin_vertex>','#include <begin_vertex>\nvHow=how;vP=position.xz;vSize=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));');
    // how: darkness, softness in metres, corner radius.
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vHow;varying vec2 vP;varying vec2 vSize;').replace('#include <color_fragment>','vec2 q=abs(vP)*vSize-vSize+vHow.y+vHow.z;float d=length(max(q,0.))-vHow.z;diffuseColor.a*=vHow.x*(1.-smoothstep(-vHow.y*.6,vHow.y,d));');
  };
  shadeMaterial.customProgramCacheKey=()=>'soft-shade';
  const shade=new THREE.InstancedMesh(disc,shadeMaterial,ROOM),how=new THREE.InstancedBufferAttribute(new Float32Array(ROOM*3),3);shade.geometry.setAttribute('how',how);shade.frustumCulled=false;shade.visible=false;shade.renderOrder=1;scene.add(shade);
  const o3=new THREE.Object3D(),face=V();
  function underfoot(player,sunny){
    let n=0;const add=(x,z,yaw,w,l,dark,soft,round,y=.036)=>{if(n>=ROOM)return;o3.position.set(x,y,z);o3.rotation.y=yaw;o3.scale.set(w,1,l);o3.updateMatrix();shade.setMatrixAt(n,o3.matrix);how.setXYZ(n++,dark,soft,round);};
    camera.getWorldDirection(face);const eye=camera.position,seen=(x,z,far)=>{const dx=x-eye.x,dz=z-eye.z;return dx*dx+dz*dz<far*far&&dx*face.x+dz*face.z>-4;},far=touch?46:80,s=U.uSunW.value,run=sunny&&level==='mid'?Math.min(1,Math.hypot(s.x,s.z)/Math.max(.2,s.y)):0,hx=-s.x/Math.hypot(s.x,s.z),hz=-s.z/Math.hypot(s.x,s.z);
    // Where the sun gets through, a longer and paler patch lies on the side away from it.
    const thing=(x,z,yaw,w,l,h,k=1,y)=>{add(x,z,yaw,w+.22,l+.22,.62*k,.34,.2,y);if(run){const r=h*run,c=Math.abs(Math.cos(yaw)*hx-Math.sin(yaw)*hz),d=Math.abs(Math.sin(yaw)*hx+Math.cos(yaw)*hz);add(x+hx*r*.5,z+hz*r*.5,yaw,w+.05+c*r*.5,l+.05+d*r*.5,.24*k*sunny,.22,.3,y);}};
    const half=rides.spec.half,up=Math.max(0,car.position.y-.74);thing(player.x,player.z,player.yaw,half[0],half[2],rides.id==='van'?2:1.15,1/(1+up*2.2));
    for(const v of life.cars)if(v.on&&seen(v.x,v.z,far))thing(v.x,v.z,Math.atan2(-v.fx,-v.fz),(v.width??1.7)/2,(v.length??4)/2,v.kind==='bus'?3:v.kind==='scooter'?1.1:1.35);
    for(const w of life.walkers)if(w.on&&!(w.y>.3)&&seen(w.x,w.z,far*.6)){add(w.x,w.z,0,.42,.42,.5,.3,.2);if(run)add(w.x+hx*.8*run,w.z+hz*.8*run,Math.atan2(hx,hz),.2,.85*run,.3*sunny,.14,.16);}
    for(const p of pets?.()??[])if((p.kind==='dog'||p.kind==='cat')&&p.y<.1&&!p.high&&seen(p.x,p.z,far*.5))add(p.x,p.z,p.yaw,p.size*.34,p.size*.8,.5,.16,.1);
    shade.count=n;shade.visible=n>0;shade.instanceMatrix.needsUpdate=true;how.needsUpdate=true;
  }

  // ---- Something for the player's own paint and chrome to mirror.
  const pmrem=new THREE.PMREMGenerator(renderer),room=new THREE.Scene(),dome=new THREE.Mesh(new THREE.SphereGeometry(10,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,toneMapped:false,uniforms:U,vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:COMMON+'varying vec3 vD;void main(){gl_FragColor=vec4(min(mirrored(normalize(vD)),vec3(6.)),1.);}'}));room.add(dome);let around=null,tone='';
  function surroundings(){around?.dispose();around=pmrem.fromScene(room,0,.1,30);scene.environment=around.texture;scene.environmentIntensity=.75;}

  // ---- 高: targets and passes.
  let wide=null,half=null,corner=null,steps=null,still=null;const size=new THREE.Vector2(),eye=new THREE.PerspectiveCamera(),load={calls:0,triangles:0};
  function free(){for(const t of [wide,half,corner,still,...steps??[]]){t?.depthTexture?.dispose();t?.dispose();}wide=half=corner=steps=still=null;}
  function resize(){
    renderer.getDrawingBufferSize(size);U.uRes.value.copy(size);if(level!=='high'){free();return;}
    const w=Math.max(2,size.x),h=Math.max(2,size.y);if(wide?.width===w&&wide.height===h)return;free();
    const target=(w,h,o={})=>new THREE.WebGLRenderTarget(Math.max(1,w|0),Math.max(1,h|0),{type:THREE.HalfFloatType,depthBuffer:false,...o});
    wide=target(w,h,{samples:4,depthBuffer:true});wide.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);
    corner=target(w/2,h/2,{type:THREE.UnsignedByteType});steps=[1,2,3,4,5].map(i=>target(w/2**i,h/2**i));still=target(w/2,h/2,{depthBuffer:true});
  }
  const count=()=>{load.calls+=renderer.info.render.calls;load.triangles+=renderer.info.render.triangles;};
  // The street seen from under the road, for a wet one.
  const black=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);black.needsUpdate=true;U.uGlass.value=black;
  function upsideDown(wet){
    U.uGlassOn.value=0;if(wet<.05||!still)return;
    eye.copy(camera,false);eye.position.y=-camera.position.y;const q=camera.quaternion;eye.quaternion.set(-q.x,q.y,-q.z,q.w);eye.updateMatrixWorld();
    // Turned over instead of mirrored, so front faces stay front faces: the picture is read upside down.
    U.uGlass.value=black;const out=[];for(const c of city.cells.values())for(const m of c.group.children)if(m.visible&&m.name==='detail'){m.visible=false;out.push(m);}if(shade.visible){shade.visible=false;out.push(shade);}
    const was=renderer.getRenderTarget();renderer.setRenderTarget(still);renderer.render(scene,eye);renderer.setRenderTarget(was);for(const m of out)m.visible=true;U.uGlass.value=still.texture;U.uGlassOn.value=Math.min(1,wet*1.4);
  }
  let clock=0,frame=0;const step=V();
  function shadows(player){
    // The box of light moves in whole points of its own picture, or edges would crawl.
    const d=U.uSunW.value,n=sun.shadow.mapSize.x,texel=NEAR*2/n;step.set(player.x+player.fx*NEAR*.45,0,player.z+player.fz*NEAR*.45);
    const right=V(d.z,0,-d.x).normalize(),up=V().crossVectors(d,right),a=Math.round(step.dot(right)/texel)*texel,b=Math.round(step.dot(up)/texel)*texel,c=step.dot(d);step.copy(right).multiplyScalar(a).addScaledVector(up,b).addScaledVector(d,c);
    sun.target.position.copy(step);sun.position.copy(step).addScaledVector(d,160);sun.target.updateMatrixWorld();U.uNearS.value.set(step.x,step.z,NEAR*.72);
  }
  const lit=()=>{for(const g of [...city.cells.values(),...city.tiles.values()])for(const m of g.group.children)if(!m.castShadow&&m.isMesh&&m.material!==city.materials.letters&&m.material!==city.materials.road){m.castShadow=m.name!=='names'&&m.name!=='lit'&&m.name!=='glow';m.receiveShadow=true;}else if(m.material===city.materials.road)m.receiveShadow=true;};

  // ---- Changing over.
  const walk=()=>{for(const root of [scene])root.traverse(o=>{for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[])if(m!==shadeMaterial){dress(m);const want=depth||undefined;if(dressed.has(m)&&m.defines?.FINE!==want){m.defines={...m.defines};if(want)m.defines.FINE=want;else delete m.defines.FINE;m.needsUpdate=true;}}});};
  function state(to){
    level=to;depth={low:0,mid:1,high:2}[to];walk();renderer.toneMapping=to==='mid'?THREE.CustomToneMapping:THREE.NoToneMapping;
    const real=to==='high';renderer.shadowMap.enabled=real;renderer.shadowMap.autoUpdate=false;sun.castShadow=real;
    Object.assign(city.tune,to==='low'?{hemi:1,sun:1,lit:1}:real?{hemi:.95,sun:2.25,lit:2.4}:{hemi:.69,sun:1.55,lit:1.15});
  }
  sun.shadow.mapSize.setScalar(touch?1024:2048);{const c=sun.shadow.camera;c.left=c.bottom=-NEAR;c.right=c.top=NEAR;c.near=20;c.far=300;c.updateProjectionMatrix();}sun.shadow.normalBias=.06;sun.shadow.bias=-.0004;sun.shadow.radius=2.2;renderer.shadowMap.type=THREE.PCFSoftShadowMap;scene.add(sun.target);
  const scooters={},shapes=refine({car,rides,agents});
  return {
    load,U,get level(){return level;},shade,
    // Programs for a level are made ready while the old picture is still on screen.
    async ready(to,now){
      if(now||to===level)return;const was=level;state(to);renderer.compile(scene,camera);state(was);await new Promise(r=>setTimeout(r,900));
    },
    use(to){
      state(to);tone='';resize();
      light.uFine=to!=='low';city.light.fine?.(to!=='low');shade.visible=false;useHouse(to==='low'?null:fineHouses(to==='high'&&!touch?2:1));useTrees(to==='low'?null:leafyTree,to==='high'?touch?1.3:2:1);useBlob(to==='high'||to==='mid'&&!touch?finerBlob:null);useScooter(to==='low'?null:scooters[to]??=parkedScooter(models,round,to==='high'&&!touch?2:1));if(marker)marker.opacity=to==='high'?.13:.28;shapes.use({low:0,mid:1,high:2}[to]);
      if(to==='low'){scene.environment=null;around?.dispose();around=null;U.uGlassOn.value=0;U.uGlass.value=black;const p=sun.position.clone().sub(sun.target.position);sun.target.position.set(0,0,0);sun.target.updateMatrixWorld();sun.position.copy(p);}
      if(to==='high')for(const m of [agents.pool?.mesh,folk.pool?.mesh])if(m){shadowOf(m);m.castShadow=m.receiveShadow=true;}
      for(const r of [car.visualRoot,...car.wheelInstances])r.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.castShadow=o.receiveShadow=to==='high';});
    },
    resize,
    // draw: how the game itself draws its frame, from behind or from the seat.
    draw(draw,dt,{player,sky:w,mode,dry}){
      if(level==='low'){draw();load.calls=renderer.info.render.calls;load.triangles=renderer.info.render.triangles;return;}
      if(++frame%40===1)walk();
      const key=mode+w.name+level,p=sun.position,t=sun.target.position;
      if(key!==tone){
        // setTimeOfDay has just put the sun where the clock has it, seen from the middle of the map.
        tone=key;U.uSunW.value.copy(city.sunAt??p).normalize();U.uSunC.value.copy(sun.color).multiplyScalar(mode==='night'?0:(1-w.sun)*(mode==='evening'?1.25:.9));
        U.uTopS.value.copy(sky.uniforms.uTop.value);U.uLowS.value.copy(sky.uniforms.uLow.value);U.uDarkS.value=city.view.dark;surroundings();
        sun.shadow.intensity=mode==='night'?0:1;
      }
      U.uSway.value=clock+=Math.min(dt,.1)*(1+(w.wind?4:0));
      U.uTan.value.y=Math.tan(camera.fov*Math.PI/360);U.uTan.value.x=U.uTan.value.y*camera.aspect;camera.updateMatrixWorld();U.uSunV.value.copy(U.uSunW.value).transformDirection(camera.matrixWorldInverse);
      underfoot(player,mode==='night'?0:Math.max(0,1-w.sun*1.3));
      if(level==='mid'){draw();load.calls=renderer.info.render.calls;load.triangles=renderer.info.render.triangles;return;}
      load.calls=load.triangles=0;const auto=renderer.info.autoReset;renderer.info.autoReset=true;lit();
      for(const m of scene.children)if((m.name.startsWith('Ride-')||m.name==='fine')&&m.visible&&!m.castShadow)m.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
      for(const m of scene.children)if(m.name==='pets'&&!m.castShadow){shadowOf(m);m.castShadow=m.receiveShadow=true;}
      if(sun.shadow.intensity&&(!touch||frame%2)){shadows(player);renderer.shadowMap.needsUpdate=true;}
      upsideDown(w.wet*(1-dry));if(U.uGlassOn.value)count();
      const inside=camera.near<.2;renderer.setRenderTarget(wide);draw();count();renderer.info.autoReset=true;
      // Corners, then glow: bright spots go down the steps and are added up again on the way back.
      if(!inside){pass(renderer,DEEP,corner,{tDepth:wide.depthTexture,uNear:camera.near,uFar:camera.far,uTan:U.uTan.value,uStep:[1/corner.width,1/corner.height]});count();}
      const night=city.view.dark;GLOW.down.uniforms.uFrom.value=night>.5?.85:1.15;
      for(let i=0;i<steps.length;i++){const from=i?steps[i-1]:wide;pass(renderer,GLOW.down,steps[i],{tPicture:from.texture,uStep:[1/from.width,1/from.height],uFirst:i?0:1});count();}
      for(let i=steps.length-1;i>0;i--){pass(renderer,GLOW.up,steps[i-1],{tPicture:steps[i].texture,uStep:[1/steps[i].width,1/steps[i].height]});count();}
      renderer.setRenderTarget(null);pass(renderer,MIX(FILM),null,{tPicture:wide.texture,tGlow:steps[0].texture,tCorner:corner.texture,uCorner:inside?0:1,uStep:[1/corner.width,1/corner.height],uGlow:night>.5?.16:.07,uTime:clock});count();renderer.info.autoReset=auto;
    }
  };
}
