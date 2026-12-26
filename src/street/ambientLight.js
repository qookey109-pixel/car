// Light that lies on the street without costing a draw call: a map from above of
// lamp and shop glow for the night, one of building shadows for the day, and a sky.
import * as THREE from 'three';

const NIGHT='night';
// Everything that shines on the ground: street lamps, open shops, stalls, temples.
export function glowSpots(layout){
  const spots=[];
  layout.poles.forEach((p,i)=>{if(i%2===0){const x=p.x-p.nx*2,z=p.z-p.nz*2;spots.push({x,z,r:12,hex:'255,206,140',a:.85,lamp:true});}});
  for(const b of layout.buildings){
    const open=b.look==='market'||b.sign>=0&&!b.shutter;
    if(!open)continue;
    const reach=b.d/2+(b.look==='market'?2:1.2);
    spots.push({x:b.x+Math.sin(b.yaw)*reach,z:b.z+Math.cos(b.yaw)*reach,r:b.look==='market'?6.5:5,hex:b.look==='market'?'255,170,80':'255,214,160',a:b.look==='market'?.42:.24});
  }
  for(const lot of [layout.landmark,...(layout.landmarks??[])])if(lot&&lot.kind!=='school')spots.push({x:lot.x+Math.sin(lot.yaw)*lot.d/2,z:lot.z+Math.cos(lot.yaw)*lot.d/2,r:Math.max(10,lot.w*.7),hex:'255,120,60',a:.6});
  return spots;
}

export const hull=points=>{
  const p=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]),turn=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const half=list=>{const h=[];for(const q of list){while(h.length>1&&turn(h.at(-2),h.at(-1),q)<=0)h.pop();h.push(q);}h.pop();return h;};
  return [...half(p),...half(p.reverse())];
};
export const buildingHeight=b=>3.6+Math.max(0,(b.floors??1)-1)*3;

// Dome with a gradient, thin cloud by day and stars at night.
export function makeSky(){
  const sky=new THREE.Mesh(new THREE.SphereGeometry(190,24,12,0,Math.PI*2,0,Math.PI*.56),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,fog:false,
    uniforms:{uTop:{value:new THREE.Color()},uLow:{value:new THREE.Color()},uStars:{value:0},uStorm:{value:0},uVeil:{value:0},uFlash:{value:0},uBolt:{value:new THREE.Vector3(0,.3,-1)}},
    vertexShader:'varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 vDir;uniform vec3 uTop;uniform vec3 uLow;uniform float uStars;uniform float uStorm;uniform float uVeil;uniform float uFlash;uniform vec3 uBolt;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){
  vec3 d=normalize(vDir);float up=max(d.y,0.);
  vec3 c=mix(uLow,uTop,smoothstep(.02,.62,up));
  vec2 p=d.xz/(up+.22)*2.;
  // Storm cloud closes the gaps and turns from white to dark.
  float cloud=smoothstep(.5-.32*uStorm,.82-.12*uStorm,n(p)*.55+n(p*2.3)*.3+n(p*5.1)*.15)*smoothstep(.05,.3,up);
  c=mix(c,mix(mix(uLow,vec3(1.),.55),uTop*.5,smoothstep(.1,.7,uStorm)),cloud*.75*(1.-uStars*.94));c=mix(c,uLow,uVeil);
  c+=uFlash*vec3(.42,.46,.62)*(.25+cloud)*(.18+.82*pow(max(dot(d,uBolt),0.),5.));
  vec2 g=vec2(atan(d.z,d.x)*60.,d.y*70.),s=floor(g);
  c+=uStars*step(.986,h(s))*smoothstep(.4,.0,length(fract(g)-.5))*.8*smoothstep(.1,.4,up);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`}));
  sky.renderOrder=-10;sky.frustumCulled=false;
  return sky;
}

export function buildAmbientLight(layout,area,{size=1024}={}){
  const pad=12,rect={x:area.minX-pad,z:area.minZ-pad,w:area.maxX-area.minX+pad*2,d:area.maxZ-area.minZ+pad*2};
  const surface=()=>{const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,size,size);return {c,g};};
  const px=x=>(x-rect.x)/rect.w*size,pz=z=>(z-rect.z)/rect.d*size;
  const texture=c=>{const t=new THREE.CanvasTexture(c);t.flipY=false;t.generateMipmaps=false;t.minFilter=t.magFilter=THREE.LinearFilter;return t;};
  const glow=surface(),shade=surface(),glowMap=texture(glow.c),shadeMap=texture(shade.c);
  glow.g.globalCompositeOperation='lighter';
  for(const s of glowSpots(layout)){
    glow.g.save();glow.g.translate(px(s.x),pz(s.z));glow.g.scale(s.r/rect.w*size,s.r/rect.d*size);
    const f=glow.g.createRadialGradient(0,0,0,0,0,1);
    f.addColorStop(0,`rgba(${s.hex},${s.a})`);f.addColorStop(.45,`rgba(${s.hex},${s.a*.38})`);f.addColorStop(1,`rgba(${s.hex},0)`);
    glow.g.fillStyle=f;glow.g.fillRect(-1,-1,2,2);glow.g.restore();
  }
  const uniforms={uGlow:{value:glowMap},uShade:{value:shadeMap},uRect:{value:new THREE.Vector4(rect.x,rect.z,1/rect.w,1/rect.d)},uShadow:{value:0},uCar:{value:new THREE.Vector4(0,0,0,-1)}};
  const sky=makeSky();
  return {
    uniforms,sky,rect,
    // sun: direction toward the sun. Shadows fall the other way, h/tan(elevation) long.
    set(mode,sun,top,low){
      sky.material.uniforms.uTop.value.setHex(top);sky.material.uniforms.uLow.value.setHex(low);sky.material.uniforms.uStars.value=mode===NIGHT?1:0;
      uniforms.uShadow.value=mode===NIGHT?0:1;
      if(mode===NIGHT)return;
      const g=shade.g,run=Math.hypot(sun[0],sun[2])/sun[1],l=Math.hypot(sun[0],sun[2]);
      g.fillStyle='#000';g.fillRect(0,0,size,size);g.fillStyle='#fff';
      for(const b of layout.buildings){
        const h=Math.min(16,buildingHeight(b))*run,dx=-sun[0]/l*h,dz=-sun[2]/l*h,s=Math.sin(b.yaw),c=Math.cos(b.yaw),pts=[];
        for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const x=b.x+c*i*b.w/2+s*j*b.d/2,z=b.z-s*i*b.w/2+c*j*b.d/2;pts.push([px(x),pz(z)],[px(x+dx),pz(z+dz)]);}
        g.beginPath();hull(pts).forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.fill();
      }
      shadeMap.needsUpdate=true;
    },
    dispose(){glowMap.dispose();shadeMap.dispose();}
  };
}

// Shared shader text: put after the surface colour is known.
export const LIGHT_HEAD='uniform sampler2D uGlow;uniform sampler2D uShade;uniform vec4 uRect;uniform float uShadow;uniform vec4 uCar;uniform float uWet;';
export const LIGHT_BODY=`
{
  vec3 ln=normalize(vStreetN);
  vec2 lp=(vStreet.xz+ln.xz*1.4-uRect.xy)*uRect.zw;
  float low=1.-smoothstep(1.,9.,vStreet.y);
  // Cast shadow on the ground and a little way up what stands on it.
  float inShade=texture2D(uShade,(vStreet.xz-uRect.xy)*uRect.zw).r*uShadow*smoothstep(.5,.9,ln.y)*(1.-smoothstep(.3,1.2,vStreet.y));
  diffuseColor.rgb*=mix(vec3(1.),vec3(.68,.74,.84),inShade);
  vec3 pool=texture2D(uGlow,lp).rgb;pool*=sqrt(pool+.02);
  vec2 to=vStreet.xz-uCar.xy;float along=dot(to,uCar.zw),off=abs(to.x*uCar.w-to.y*uCar.z);
  float spread=off/(1.1+max(along,0.)*.2),beam=smoothstep(1.2,6.,along)*(1.-smoothstep(5.,34.,along))*exp(-spread*spread*1.6)*(1.-smoothstep(.5,2.6,vStreet.y));
  totalEmissiveRadiance+=(diffuseColor.rgb+.045*step(.9,ln.y))*(pool*low*2.6+vec3(1.,.93,.78)*beam*2.1)*uNight;
  // A wet road mirrors the sky and smears the lamps toward the eye, most of all in puddles.
  if(uWet>0.&&ln.y>.9&&vStreet.y<.3){
    vec3 view=cameraPosition-vStreet;float far_=length(view),puddle=smoothstep(.5,.72,streetNoise(vStreet.xz*.27));
    float shine=uWet*(.3+.7*puddle)*(.06+.94*pow(1.-view.y/far_,4.));
    diffuseColor.rgb*=1.-.45*uWet*puddle;
    totalEmissiveRadiance+=uSky*shine*1.05+texture2D(uGlow,lp-view.xz/far_*7.*uRect.zw).rgb*vec3(1.,.8,.55)*shine*uNight*1.1;
  }
}`;
