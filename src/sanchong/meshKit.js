// Shared street-mesh helpers: merged quads with packed attributes, and one
// material that draws tiles, brick, sheet metal, asphalt and glass in the shader.
// Surfaces cost no textures, no downloads and no extra draw calls.
import * as THREE from 'three';
import {LIGHT_BODY,LIGHT_HEAD} from '../street/ambientLight.js';

export const SURF=Object.freeze({plain:0,tile:1,rib:2,brick:3,asphalt:4,pave:5,stain:6,sheet:7,glass:8,windows:9,canvas:10,barred:11});

const unlit=new THREE.Color();
export class Buffer{
  constructor(uv=false,{linear=false}={}){this.position=[];this.normal=[];this.color=[];this.uv=uv?[]:null;this.surf=0;this.linear=linear;}
  // Four world points, counter-clockwise seen from the visible side.
  quad(p,hex,uv){
    const ax=p[1][0]-p[0][0],ay=p[1][1]-p[0][1],az=p[1][2]-p[0][2],bx=p[3][0]-p[0][0],by=p[3][1]-p[0][1],bz=p[3][2]-p[0][2];
    let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const l=Math.hypot(nx,ny,nz)||1;nx=nx/l*127;ny=ny/l*127;nz=nz/l*127;
    if(this.linear)hex=unlit.setHex(hex).getHex(THREE.LinearSRGBColorSpace);
    const r=hex>>16&255,g=hex>>8&255,b=hex&255;
    for(const i of [0,1,2,0,2,3]){
      this.position.push(p[i][0],p[i][1],p[i][2]);this.normal.push(nx,ny,nz,0);this.color.push(r,g,b,this.uv?255:this.surf);
      if(this.uv)this.uv.push(...uv[i]);
    }
  }
  // 20 bytes a vertex: colours stay sRGB, the surface kind rides in the alpha.
  mesh(material){
    if(!this.position.length)return null;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.position,3));
    g.setAttribute('normal',new THREE.Int8BufferAttribute(this.normal,4,true));
    g.setAttribute('color',new THREE.Uint8BufferAttribute(this.color,4,true));
    if(this.uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    g.computeBoundingSphere();
    return new THREE.Mesh(g,material);
  }
}

// A round wheel face as three quads. put(a,b) places a point a across, b up from the hub.
export function wheelFace(buffer,put,r,hex,flip){
  const v=k=>put(Math.cos((k+.5)*Math.PI/4)*r,Math.sin((k+.5)*Math.PI/4)*r);
  for(const ids of [[0,1,2,3],[0,3,4,7],[4,5,6,7]])buffer.quad((flip?ids.slice().reverse():ids).map(v),hex);
}

// A closed side profile (z, y pairs, clockwise seen from +x) pulled out to a width.
export function extrude(buffer,at,profile,half,hex,top=half){
  const n=profile.length,cy=profile.reduce((s,p)=>s+p[1],0)/n,lo=Math.min(...profile.map(p=>p[1])),hi=Math.max(...profile.map(p=>p[1]));
  const w=y=>half+(top-half)*(y-lo)/(hi-lo||1),cz=profile.reduce((s,p)=>s+p[0],0)/n;
  for(let i=0;i<n;i++){
    const [z0,y0]=profile[i],[z1,y1]=profile[(i+1)%n];
    buffer.quad([at(-w(y0),y0,z0),at(-w(y1),y1,z1),at(w(y1),y1,z1),at(w(y0),y0,z0)],hex);
    buffer.quad([at(w(y0),y0,z0),at(w(y1),y1,z1),at(w(cy),cy,cz),at(w(cy),cy,cz)],hex);
    buffer.quad([at(-w(y1),y1,z1),at(-w(y0),y0,z0),at(-w(cy),cy,cz),at(-w(cy),cy,cz)],hex);
  }
}

// Local frame of a lot: +x along the street, +z toward the road.
export function frame(lot){
  const s=Math.sin(lot.yaw),c=Math.cos(lot.yaw);
  return (x,y,z)=>[lot.x+x*c+z*s,y,lot.z-x*s+z*c];
}
export function box(buffer,at,cx,cy,cz,sx,sy,sz,hex,{bottom=false,back=true,top=true}={}){
  const x0=cx-sx/2,x1=cx+sx/2,y0=cy-sy/2,y1=cy+sy/2,z0=cz-sz/2,z1=cz+sz/2;
  buffer.quad([at(x0,y0,z1),at(x1,y0,z1),at(x1,y1,z1),at(x0,y1,z1)],hex);
  buffer.quad([at(x1,y0,z1),at(x1,y0,z0),at(x1,y1,z0),at(x1,y1,z1)],hex);
  buffer.quad([at(x0,y0,z0),at(x0,y0,z1),at(x0,y1,z1),at(x0,y1,z0)],hex);
  if(back)buffer.quad([at(x1,y0,z0),at(x0,y0,z0),at(x0,y1,z0),at(x1,y1,z0)],hex);
  if(top)buffer.quad([at(x0,y1,z1),at(x1,y1,z1),at(x1,y1,z0),at(x0,y1,z0)],hex);
  if(bottom)buffer.quad([at(x0,y0,z0),at(x1,y0,z0),at(x1,y0,z1),at(x0,y0,z1)],hex);
}
export const front=(buffer,at,x0,x1,y0,y1,z,hex,uv)=>buffer.quad([at(x0,y0,z),at(x1,y0,z),at(x1,y1,z),at(x0,y1,z)],hex,uv);
export const flat=(buffer,cx,cz,yaw,width,length,y,hex,uv)=>{
  const at=frame({x:cx,z:cz,yaw});
  buffer.quad([at(-width/2,y,length/2),at(width/2,y,length/2),at(width/2,y,-length/2),at(-width/2,y,-length/2)],hex,uv);
};
// A rounded crown for trees, bushes and lanterns.
export function blob(buffer,at,cx,cy,cz,r,h,hex,sides=6,base=true){
  const ring=(y,k)=>Array.from({length:sides},(_,i)=>{const a=i/sides*Math.PI*2+y;return at(cx+Math.cos(a)*r*k,cy+y*h,cz-Math.sin(a)*r*k);});
  const low=ring(-.32,.82),high=ring(.28,.9),top=at(cx,cy+h*.62,cz),bottom=at(cx,cy-h*.55,cz);
  for(let i=0;i<sides;i++){
    const j=(i+1)%sides;
    buffer.quad([low[i],low[j],high[j],high[i]],hex);
    buffer.quad([high[i],high[j],top,top],hex);
    if(base)buffer.quad([low[j],low[i],bottom,bottom],hex);
  }
}

const HEAD=`
varying vec3 vStreet;varying vec3 vStreetN;
uniform vec3 uSky;uniform float uNight;
float streetHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float streetNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(streetHash(i),streetHash(i+vec2(1,0)),f.x),mix(streetHash(i+vec2(0,1)),streetHash(i+1.),f.x),f.y);}
// Joint lines of a grid that fade out before they shimmer.
float streetJoint(vec2 p,vec2 size,float width){
  vec2 q=p/size,w=fwidth(q)+1e-5,d=(.5-abs(fract(q)-.5))*size;
  vec2 line=1.-smoothstep(vec2(width),vec2(width)+fwidth(p)*1.2,d);
  return max(line.x*(1.-smoothstep(.25,.6,w.x)),line.y*(1.-smoothstep(.25,.6,w.y)));
}`;
const BODY=`
{
  int kind=int(vColor.a*255.+.5);
  vec3 tone=pow(vColor.rgb,vec3(2.2));
  vec3 n=normalize(vStreetN);
  bool wall=abs(n.y)<.5;
  vec2 p=wall?vec2(dot(vStreet.xz,vec2(n.z,-n.x)),vStreet.y):vStreet.xz;
  if(kind==1){tone*=1.-.3*streetJoint(p,vec2(.24),.01);tone*=.95+.1*streetHash(floor(p/.24));}
  else if(kind==2){float f=fract(p.y/.16),k=1.-smoothstep(.2,.7,fwidth(p.y/.16));tone*=mix(.9,.72+.36*f,k);}
  else if(kind==3){vec2 b=vec2(p.x+step(.5,fract(p.y/.24))*.16,p.y);tone*=.86+.26*streetHash(floor(b/vec2(.32,.12)));tone=mix(tone,vec3(.42,.4,.37),.7*streetJoint(b,vec2(.32,.12),.008));}
  else if(kind==4){tone*=.86+.2*streetNoise(p*.35)+.12*streetNoise(p*9.)*(1.-smoothstep(.02,.2,fwidth(p.x)));}
  else if(kind==5){vec2 c=floor(p/.3);tone*=.9+.18*streetHash(c);tone*=1.-.35*streetJoint(p,vec2(.3),.01);}
  else if(kind==7){float f=fract(p.x/.24),k=1.-smoothstep(.2,.7,fwidth(p.x/.24));tone*=mix(.95,.78+.34*abs(f*2.-1.),k);}
  else if(kind==8||kind==11){
    vec3 v=normalize(cameraPosition-vStreet);float up=clamp(reflect(-v,n).y*1.6+.25,0.,1.);
    float fresnel=.18+.62*pow(1.-abs(dot(v,n)),2.);
    tone=mix(tone,uSky,fresnel*mix(.35,1.,up)*(1.-.75*uNight));
    // Iron bars in front of the pane.
    if(kind==11)tone=mix(tone,vec3(.55,.57,.55),streetJoint(p,vec2(.26,.62),.022)*.9);
  }
  else if(kind==9){
    vec2 size=vec2(2.9,3.),c=floor(p/size),f=fract(p/size)*size;
    float pane=step(.45,f.x)*step(f.x,2.45)*step(.85,f.y)*step(f.y,2.35);
    if(wall){
      float pick=streetHash(c+floor(vStreet.xz.x*.02));
      vec3 glass=mix(vec3(.03,.05,.07),uSky,.3*(1.-uNight));
      vec3 lamp=pick>.62?vec3(1.,.68,.32)*(.5+pick*.7):vec3(0.);
      tone=mix(tone*(1.-.12*step(2.85,f.y)),glass+lamp*uNight,pane);
      tone*=1.-.2*step(abs(f.x-1.45),.05)*pane;
    }
  }
  else if(kind==10){float f=fract(p.x/.9);tone*=.88+.2*smoothstep(0.,1.,abs(f*2.-1.));}
  // Rain streaks and grime on walls, and soft shade where a wall meets the ground.
  if(wall&&(kind==1||kind==3||kind==6||kind==9)){
    tone*=.84+.22*streetNoise(vec2(p.x*1.7,p.y*.22));
    tone*=mix(.72,1.,smoothstep(0.,2.6,vStreet.y));
  }
  diffuseColor.rgb*=tone;
}`;

export function streetMaterial({light,...options}={}){
  const material=new THREE.MeshLambertMaterial({vertexColors:true,...options});
  const uniforms={uSky:{value:new THREE.Color(0xc5e1f4)},uNight:{value:0},...light?.uniforms};
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vStreet;varying vec3 vStreetN;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvStreet=(modelMatrix*vec4(position,1.)).xyz;vStreetN=mat3(modelMatrix)*normal;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>'+HEAD+(light?LIGHT_HEAD:'')).replace('#include <color_fragment>',BODY+(light?LIGHT_BODY:''));
  };
  material.customProgramCacheKey=()=>light?'street-surface-lit-1':'street-surface-1';
  material.userData.street=uniforms;
  return material;
}
