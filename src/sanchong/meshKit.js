// Shared street-mesh helpers: merged quads with packed attributes, and one
// material that draws tiles, brick, sheet metal, asphalt and glass in the shader.
// Surfaces cost no textures, no downloads and no extra draw calls.
import * as THREE from 'three';
import {LIGHT_BODY,LIGHT_HEAD} from '../street/ambientLight.js';

export const SURF=Object.freeze({plain:0,tile:1,rib:2,brick:3,asphalt:4,pave:5,stain:6,sheet:7,glass:8,windows:9,canvas:10,barred:11,slim:12,facade:13,cement:14,window:15,caged:16,shutter:17,modern:18,room:19,gutter:20,side:21,leaf:22,grass:23});
// Kinds whose picture is laid out across the quad itself: columns from its left to its right edge.
const FITTED=new Set([13,15,16,18,19,20,21]);

const unlit=new THREE.Color();
export class Buffer{
  constructor(uv=false,{linear=false}={}){this.position=[];this.normal=[];this.color=[];this.uv=uv?[]:null;this.surf=0;this.linear=linear;}
  // Four world points, counter-clockwise seen from the visible side.
  quad(p,hex,uv){
    const ax=p[1][0]-p[0][0],ay=p[1][1]-p[0][1],az=p[1][2]-p[0][2],bx=p[3][0]-p[0][0],by=p[3][1]-p[0][1],bz=p[3][2]-p[0][2];
    let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const l=Math.hypot(nx,ny,nz)||1;nx=nx/l*127;ny=ny/l*127;nz=nz/l*127;
    if(this.linear)hex=unlit.setHex(hex).getHex(THREE.LinearSRGBColorSpace);
    const r=hex>>16&255,g=hex>>8&255,b=hex&255,columns=!this.uv&&FITTED.has(this.surf)?this.surf===13||this.surf===18||this.surf===21?Math.min(120,Math.max(1,Math.round(Math.hypot(ax,az)/2.9))):this.surf===20?Math.max(1,Math.round(Math.hypot(ax,az)/.6)):this.columns??1:0;
    for(const i of [0,1,2,0,2,3]){
      this.position.push(p[i][0],p[i][1],p[i][2]);this.normal.push(nx,ny,nz,i===1||i===2?columns:0);this.color.push(r,g,b,this.uv?255:this.surf);
      if(this.uv)this.uv.push(...uv[i]);
    }
  }
  // 20 bytes a vertex: colours stay sRGB, the surface kind rides in the alpha and the
  // place across a fitted quad in the spare byte of the normal.
  mesh(material){
    if(!this.position.length)return null;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.position,3));
    const n=new THREE.InterleavedBuffer(new Int8Array(this.normal),4);g.setAttribute('normal',new THREE.InterleavedBufferAttribute(n,3,0,true));if(!this.uv)g.setAttribute('across',new THREE.InterleavedBufferAttribute(n,1,3,true));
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
// A rounded crown for trees, bushes and lanterns. A finer picture brings its own (city/leaves.js).
let rounder=null;export const useBlob=f=>{rounder=f;};
export function blob(buffer,at,cx,cy,cz,r,h,hex,sides=6,base=true){
  if(rounder&&buffer.fine&&!buffer.lite&&rounder(buffer,at,cx,cy,cz,r,h,hex,base))return;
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
varying vec3 vStreet;varying vec3 vStreetN;varying float vAcross;
uniform vec3 uSky;uniform float uNight;
float streetHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float streetNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(streetHash(i),streetHash(i+vec2(1,0)),f.x),mix(streetHash(i+vec2(0,1)),streetHash(i+1.),f.x),f.y);}
// Joint lines of a grid that fade out before they shimmer.
float streetJoint(vec2 p,vec2 size,float width){
  vec2 q=p/size,w=fwidth(q)+1e-5,d=(.5-abs(fract(q)-.5))*size;
  vec2 line=1.-smoothstep(vec2(width),vec2(width)+fwidth(p)*1.2,d);
  return max(line.x*(1.-smoothstep(.25,.6,w.x)),line.y*(1.-smoothstep(.25,.6,w.y)));
}
// How much of a pixel a rectangle covers; p and its pixel size w are in metres.
float streetRect(vec2 p,vec2 mid,vec2 half_,vec2 w){vec2 d=clamp((half_-abs(p-mid))/w+.5,0.,1.);return d.x*d.y;}
// Upright bars that melt into an even shade before they shimmer.
float streetBars(float x,float gap,float wide,float w){float d=abs(fract(x/gap)-.5)*gap;return mix(1.-smoothstep(wide,wide+w,d),wide*2./gap,smoothstep(gap*.3,gap*.9,w));}
// Small wall tiles laid in brick bond, or square mosaic.
vec3 streetTiles(vec3 tone,vec2 p,vec2 size){vec2 px=fwidth(p);if(max(px.x/size.x,px.y/size.y)>1.)return tone;vec2 b=vec2(p.x+step(.5,fract(p.y/size.y*.5))*size.x*.5,p.y),w=fwidth(p)/size;float far_=smoothstep(.3,1.,max(w.x,w.y));tone*=mix(.88+.24*streetHash(floor(b/size)),1.,far_);return mix(tone,tone*.55+.1,.6*streetJoint(b,size,.004));}
float streetLit=0.;
// A pane with a frame, a sliding middle rail, a curtain now and then and a lamp at night.
vec3 streetPane(vec2 q,vec2 h,vec2 w,float pick,vec3 frame,vec3 seen){
  vec3 glass=mix(vec3(.035,.05,.06),uSky,.34*(1.-.85*uNight)*(.55+.45*fract(pick*7.3)));
  if(fract(pick*13.7)>.62)glass=mix(glass,vec3(.42,.38,.31)*(1.-.8*uNight),.55*step(q.x*sign(pick-.5),h.x*.1));
  streetLit=uNight*step(.52,pick);if(streetLit>.5)glass=mix(vec3(1.,.58,.24),vec3(.62,.8,1.),step(.86,pick))*(.3+fract(pick*31.)*.5)*(.75+.35*q.y/h.y);
  float rail=max(1.-streetRect(q,vec2(0.),h-.07,w),streetRect(q,vec2(0.),vec2(.035,h.y),w));
  streetLit*=1.-rail;return mix(glass,frame,rail);
}`;
const BODY=`
{
  int kind=int(vColor.a*255.+.5);
  vec3 tone=pow(vColor.rgb,vec3(2.2));
  vec3 n=normalize(vStreetN);
  bool wall=abs(n.y)<.5;
  vec2 p=wall?vec2(dot(vStreet.xz,vec2(n.z,-n.x)),vStreet.y):vStreet.xz;
  if(false){}
#ifndef STREET_FAR
  else if(kind==1){tone*=1.-.3*streetJoint(p,vec2(.24),.01);tone*=.95+.1*streetHash(floor(p/.24));}
#endif
  else if(kind==2){float f=fract(p.y/.16),k=1.-smoothstep(.2,.7,fwidth(p.y/.16));tone*=mix(.9,.72+.36*f,k);}
#ifndef STREET_FAR
  else if(kind==3){vec2 b=vec2(p.x+step(.5,fract(p.y/.24))*.16,p.y);tone*=.86+.26*streetHash(floor(b/vec2(.32,.12)));tone=mix(tone,vec3(.42,.4,.37),.7*streetJoint(b,vec2(.32,.12),.008));}
#ifndef STREET_NEAR
  else if(kind==4){tone*=.86+.2*streetNoise(p*.35)+.12*streetNoise(p*9.)*(1.-smoothstep(.02,.2,fwidth(p.x)));}
#endif
#endif
  else if(kind==5){vec2 c=floor(p/.3);tone*=.9+.18*streetHash(c);tone*=1.-.35*streetJoint(p,vec2(.3),.01);}
  else if(kind==7){float f=fract(p.x/.24),k=1.-smoothstep(.2,.7,fwidth(p.x/.24));tone*=mix(.95,.78+.34*abs(f*2.-1.),k);}
#ifndef STREET_FAR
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
#endif
#if defined(STREET_NEAR)||defined(STREET_FAR)
  else if(kind==12)tone=streetTiles(tone,p,vec2(.23,.065));
  else if(kind==14){tone*=.9+.16*streetNoise(p*.8);tone*=1.-.12*streetJoint(vec2(p.x,p.y-.4),vec2(40.,3.),.02);}
  else if(kind==22){
    // Leaves: clumps with dark gaps between them, single sprays close by. Two upright planes
    // together, so no side of a crown shows stretched streaks.
    vec3 q=vStreet;float w=length(fwidth(q)),clump=streetNoise(q.xy*2.1+q.z*.6)*.5+streetNoise(q.zy*2.1-q.x*.6+7.)*.5,fine=abs(streetNoise(q.xy*15.+q.z*5.)-streetNoise(q.zy*15.-q.x*5.));
    clump=smoothstep(.2,.72,clump);tone*=mix(1.12,.6+.62*clump+1.1*mix(fine,.27,smoothstep(.05,.22,w)),1.-smoothstep(.3,1.4,w));tone=mix(tone,tone*vec3(1.3,1.14,.7),.45*clump);
  }
  else if(kind==23){float w=fwidth(p.x)+fwidth(p.y);tone*=.84+.3*streetNoise(p*.42);tone*=mix(1.,.8+.4*streetNoise(p*vec2(9.,7.)),1.-smoothstep(.05,.3,w));tone=mix(tone,tone*vec3(1.35,1.1,.8),.5*smoothstep(.55,.8,streetNoise(p*.19+5.)));}
  else if(kind==17){float f=fract(p.y/.09),k=1.-smoothstep(.2,.7,fwidth(p.y/.09));tone*=mix(.92,.78+.3*f,k);tone*=.86+.22*streetNoise(p*vec2(5.,.6));}
#ifdef STREET_NEAR
  else if(kind==15||kind==16){
    // A window drawn on one quad: its storey starts at 3.4 m, sill at .9.
    float y=fract((vStreet.y-3.4)/3.)*3.,u=fract(vAcross),side=dot(vViewPosition,(viewMatrix*vec4(n.z,0.,-n.x,0.)).xyz),wide=length(vec2(dFdx(side),dFdy(side)))/max(length(vec2(dFdx(vAcross),dFdy(vAcross))),1e-5);
    vec2 q=vec2((u-.5)*wide,y-1.6),w=vec2(fwidth(side),fwidth(vStreet.y))+1e-4;float pick=streetHash(floor(vec2(vAcross,vStreet.y/3.))+floor(p.x*.11));
    vec3 frame=tone;tone=streetPane(q,vec2(wide*.5,.7),w,pick,frame,tone);
    totalEmissiveRadiance+=tone*streetLit*.8;
    if(kind==16&&w.x<.12){float bars=max(streetBars(q.x,.13,.011,w.x),streetBars(q.y+.1,.5,.016,w.y));tone=mix(tone,frame*.9,bars);}
  }
  else if(kind==21){
    // The side of a house nobody was meant to see: bare cement or sheet metal, small windows
    // one above the other, a drain pipe, an air conditioner here and there.
    float seed=streetHash(vec2(floor(dot(vStreet.xz,n.xz)*2.+.25),floor(n.x*9.+n.z*31.))),y=vStreet.y-3.4,storey=floor(y/3.),fy=y-storey*3.,c=floor(vAcross),pick=streetHash(vec2(c+seed*91.,seed*57.)),flat_=streetHash(vec2(c*3.+storey,seed*31.));
    vec2 q=vec2((fract(vAcross)-.5)*2.9,fy),w=vec2(fwidth(vAcross)*2.9,fwidth(y))+1e-4;bool clad=seed>.8;
    if(clad){float f=fract(p.x/.24),k=1.-smoothstep(.2,.7,w.x/.24);tone=(seed>.93?vec3(.42,.5,.47):seed>.86?vec3(.5,.55,.6):vec3(.6,.58,.5))*mix(.95,.78+.34*abs(f*2.-1.),k);}
    else{tone*=.9+.16*streetNoise(p*.8);tone*=1.-.12*streetJoint(vec2(p.x,p.y-.4),vec2(40.,3.),.02);tone=mix(tone,tone*.72+.05,smoothstep(.62,.9,streetNoise(vec2(p.x*3.,p.y*.25+seed*9.)))*.6);}
    if(pick>(clad?.7:.42)&&y>0.){
      vec2 h=pick>.82?vec2(.62,.55):vec2(.36,.4),mid=vec2(pick*1.2-.8,1.75);float inside=streetRect(q,mid,h,w);
      tone*=1.-.35*streetRect(q,mid-vec2(0.,h.y+.45),vec2(h.x*.8,.45),w)*streetNoise(vec2(p.x*9.,2.));
      vec3 pane=streetPane(q-mid,h,w,flat_,vec3(.55,.57,.55),tone);if(flat_>.45&&w.x<.1)pane=mix(pane,vec3(.45,.47,.46),max(streetBars(q.x,.13,.011,w.x),streetBars(q.y,.42,.014,w.y)));
      tone=mix(tone,pane,inside);totalEmissiveRadiance+=tone*streetLit*inside*.8;
      if(fract(flat_*17.)>.62){vec2 ac=mid+vec2(h.x+.62,-.35);float body=streetRect(q,ac,vec2(.4,.27),w);tone=mix(tone,mix(vec3(.6,.61,.58),vec3(.1),1.-smoothstep(.2,.2+w.y,length(q-ac+vec2(.1,0.)))),body);tone*=1.-.3*streetRect(q,ac-vec2(0.,.36),vec2(.4,.1),w);}
    }
    if(fract(pick*23.)>.6)tone=mix(tone,vec3(.5,.52,.5),streetRect(q,vec2(1.32,1.5),vec2(.055,1.6),w)*.9);
  }
  else if(kind==20){
    // Drain slabs end to end; every so often a steel grating.
    float slab=floor(vAcross),f=fract(vAcross),w=fwidth(vAcross),pick=streetHash(vec2(slab,floor(dot(vStreet.xz,vec2(.13,.17)))));
    tone*=.84+.3*pick;if(pick>.8)tone=mix(vec3(.13,.14,.15),vec3(.03),streetBars(f*.6,.075,.016,w*.6));
    tone*=1.-.7*(1.-smoothstep(.02,.02+w,min(f,1.-f)))*(1.-smoothstep(.2,.6,w));
  }
#endif
#ifdef STREET_FAR
  else if((kind==13||kind==18)&&wall){
    bool calm=kind==18;
    // A whole apartment front: every storey and column picks its own fittings.
    float seed=streetHash(vec2(floor(dot(vStreet.xz,n.xz)*2.+.25),floor(n.x*9.+n.z*31.)));
    float u=vAcross,c=floor(u),y=vStreet.y-3.4,storey=floor(y/3.),fy=y-storey*3.;
    vec2 q=vec2((fract(u)-.5)*2.9,fy),w=vec2(fwidth(u)*2.9,fwidth(y))+1e-4;
    float cell=streetHash(vec2(c+seed*91.,calm?0.:storey*3.+seed*17.)),column=streetHash(vec2(c*5.+3.,seed*57.)),third=fract(cell*17.3);
    vec3 wallTone=seed>.5?streetTiles(tone,p,vec2(.23,.065)):streetTiles(tone,p,vec2(.1));
    bool fine=max(w.x,w.y)<.16;vec3 iron=seed<.4?vec3(.5,.53,.52):seed<.7?vec3(.16,.3,.24):vec3(.62,.62,.58);
    if(y<0.){
      // Ground floor: shutters and dark shop fronts between piers, with a board above.
      float f=fract(vStreet.y/.12);vec3 shop=cell>.45?vec3(.34,.37,.38)*(.8+.3*f):mix(vec3(.05,.07,.08),vec3(1.,.72,.4),.55*uNight+.06);
      tone=mix(wallTone*.8,shop,streetRect(vec2(q.x,vStreet.y),vec2(0.,1.25),vec2(1.22,1.25),w));
      vec3 board=.5+.4*cos(6.283*(third+vec3(0.,.33,.67)));tone=mix(tone,mix(board*.6,vec3(.8,.74,.6),step(.5,column)),step(.35,cell)*streetRect(vec2(q.x,vStreet.y),vec2(0.,2.95),vec2(1.35,.32),w));
    }else{
      tone=wallTone;
      float glow=0.;float stair=step(.84,column),pick=streetHash(vec2(cell*63.,storey));
      if(stair>.5){
        // Stairwell: small panes half a storey out of step.
        vec2 z=vec2(q.x,mod(y+1.5,3.));float inside=streetRect(z,vec2(0.,1.5),vec2(.42,.5),w);tone=mix(tone,streetPane(z-vec2(0.,1.5),vec2(.42,.5),w,pick,vec3(.5),tone),inside);glow=streetLit*inside;
      }else{
        float roomy=.86+.36*streetHash(vec2(column,seed)),open=step(.76,column+cell*.18)*step(cell,.8);
        vec2 mid=vec2(0.,1.6),h=vec2(roomy,.7);
        if(open>.5){
          // Balcony: a parapet, a dark recess, glazing or washing behind it.
          vec3 room=streetPane(q-vec2(0.,1.65),vec2(1.3,.8),w,pick,vec3(.55),tone)*(third>.5?1.:.55);
          float cloth=streetHash(vec2(floor(q.x/.34),cell*40.));if(fine&&third<.35&&cloth>.4)room=mix(room,.25+.6*vec3(cloth,fract(cloth*7.),fract(cloth*13.)),(1.-.8*uNight)*streetRect(vec2(mod(q.x,.34),fy),vec2(.17,1.75),vec2(.12,.38),w));
          float inside=streetRect(q,vec2(0.,1.7),vec2(1.3,.78),w);tone=mix(tone,room,inside);glow=streetLit*inside;
          tone=mix(tone,tone*1.12+.02,streetRect(q,vec2(0.,.48),vec2(1.36,.46),w));tone*=1.-.45*streetRect(q,vec2(0.,2.42),vec2(1.3,.12),w);
        }else{
          float inside=streetRect(q,mid,h,w);tone=mix(tone,streetPane(q-mid,h,w,pick,vec3(.6,.62,.6),tone),inside);glow=streetLit*inside;
          tone*=1.-.3*streetRect(q,vec2(0.,.8),vec2(roomy+.08,.08),w);
        }
        if(!calm&&cell>.4&&(open<.5||third>.5)){
          // Iron cage with its sheet-metal hood and the shadow it throws.
          float cage=streetRect(q,vec2(0.,1.55),vec2(roomy+.2,.86),w),bars=fine?max(streetBars(q.x,.14,.012,w.x),streetBars(q.y,.55,.018,w.y)):.2;
          tone=mix(tone,iron*(1.-.75*uNight*.6),cage*bars);tone*=1.-.35*streetRect(q,vec2(.1,.56),vec2(roomy+.2,.12),w);
          tone=mix(tone,third<.3?vec3(.12,.36,.27):third<.6?vec3(.2,.34,.5):vec3(.5,.53,.52),streetRect(q,vec2(0.,2.52),vec2(roomy+.26,.09),w));
        }
        if(!calm&&fine&&fract(cell*29.)>.5){
          // Outdoor unit of an air conditioner under one corner of the window.
          vec2 ac=vec2((third>.5?1.:-1.)*(roomy-.2),.38);float body=streetRect(q,ac,vec2(.4,.27),w),fan=1.-smoothstep(.2,.2+w.y,length(q-ac-vec2(-.1,0.)));
          tone=mix(tone,mix(vec3(.62,.63,.6),vec3(.12),fan),body);tone*=1.-.3*streetRect(q,ac-vec2(0.,.36),vec2(.4,.1),w);
        }
      }
      totalEmissiveRadiance+=tone*glow*.8;
      tone=mix(tone,tone*.72,streetRect(vec2(0.,fy),vec2(0.,2.93),vec2(1.,.05),w));
      // Rain runs down from every sill.
      if(fine)tone*=1.-.3*smoothstep(.45,.95,streetNoise(vec2(p.x*7.,floor(y/3.)*9.+fy*.35)))*smoothstep(3.,.4,fy);
    }
  }
#endif
#endif
  // Rain streaks and grime on walls, and soft shade where a wall meets the ground.
  if(wall&&(kind==1||kind==3||kind==6||kind==9||kind>=12&&kind<=14||kind==18||kind==21)){
    tone*=.84+.22*streetNoise(vec2(p.x*1.7,p.y*.22));
    tone*=mix(.72,1.,smoothstep(0.,2.6,vStreet.y));
  }
  diffuseColor.rgb*=tone;
}`;

// Shop interiors have a program of their own, so no wall or road pays for them.
const ROOM_HEAD=`
// What is seen through an open shop front: a room behind the wall, worked out for every pixel,
// so it shifts as one drives by. p is metres along and up a surface, kind the sort of shop.
vec3 roomHue(float h){return clamp(vec3(.56,.48,.42)+vec3(.42,.36,.38)*cos(6.283*(h+vec3(0.,.13,.3))),0.,1.);}
vec3 roomGoods(vec2 p,vec2 size,float seed){
  vec2 f=fract(p/size);float h=streetHash(floor(p/size)+seed*37.);
  return mix(vec3(.07),mix(roomHue(h),vec3(.9),.6*step(.6,fract(h*13.)))*.8,step(.08,f.x)*step(f.x,.92)*step(f.y,.5+.42*fract(h*7.)));
}
float roomBox(vec2 q,vec2 mid,vec2 h){vec2 d=step(abs(q-mid),h);return d.x*d.y;}
float roomDisc(vec2 q,vec2 mid,float r){return step(length(q-mid),r);}
vec3 roomWall(int kind,vec2 p,float seed,bool back){
  vec3 c=vec3(.78,.74,.66);float cell,f;
  if(kind==0)return p.y<2.05?roomGoods(p,vec2(.24,.37),seed):c;
  if(kind==1)return p.y<1.95?roomGoods(p,vec2(.17,.32),seed)*1.25:p.y<2.3?roomHue(seed):vec3(.95);
  if(kind==2){
    // Tiled dado, and the dishes written on strips of paper.
    c=p.y<1.15?vec3(.74,.78,.74)*(1.-.15*step(.93,fract(p.x/.2))):c;cell=floor(p.x/.3);f=fract(p.x/.3)*.3;
    return mix(c,mix(vec3(.82,.18,.12),vec3(.95,.9,.78),step(.55,streetHash(vec2(cell,seed)))),step(.3,streetHash(vec2(cell+9.,seed)))*roomBox(vec2(f,p.y),vec2(.15,1.8),vec2(.1,.34)));
  }
  if(kind==3){
    cell=floor(p.x/.85);f=fract(p.x/.85)*.85;c=p.y<1.3?vec3(.62,.65,.67)*(1.-.3*step(.95,fract(p.x/.6))):vec3(.5,.42,.36);
    float card=roomBox(vec2(f,p.y),vec2(.425,2.),vec2(.38,.33));return mix(c,mix(vec3(1.,.95,.84),roomHue(streetHash(vec2(cell,seed)))*.5,step(.55,fract(p.y/.11))*step(.12,f)*step(f,.6)),card);
  }
  if(kind==4){
    // Tyres on pegs over shelves of parts.
    c=vec3(.4,.4,.38);if(p.y<1.1)return roomGoods(p,vec2(.3,.36),seed)*.45;
    vec2 q=vec2(fract(p.x/.62)-.5,p.y/.62-2.7);float r=length(q);return mix(c,vec3(.05),step(.24,r)*step(r,.46)*step(.25,streetHash(vec2(floor(p.x/.62),seed))));
  }
  if(kind==5){
    c=p.y<.9?mix(vec3(.62,.72,.74),roomHue(seed),.25):vec3(.92,.93,.9);cell=floor(p.x/.95);f=fract(p.x/.95)*.95;
    return mix(c,mix(roomHue(streetHash(vec2(cell,seed+3.))),vec3(.95),.55),roomBox(vec2(f,p.y),vec2(.47,1.62),vec2(.27,.36)));
  }
  if(kind==6){f=fract(p.x/1.15)*1.15;c=mix(vec3(.85,.82,.8),roomHue(seed),.15);c=mix(c,vec3(.16),roomBox(vec2(f,p.y),vec2(.57,1.45),vec2(.42,.62)));return mix(c,vec3(.6,.72,.78)*(.7+.3*p.y/2.),roomBox(vec2(f,p.y),vec2(.57,1.45),vec2(.37,.57)));}
  if(kind==7){
    c=mix(vec3(.42,.06,.04),vec3(.85,.6,.18),step(.94,fract(p.y/.9)));if(!back)return c;
    c=mix(c,vec3(.9,.66,.2)*(.6+.4*streetHash(floor(p/.07))),roomBox(p,vec2(0.,1.5),vec2(.95,.6)));
    return mix(c,vec3(.95,.2,.1),max(roomDisc(vec2(abs(p.x),p.y),vec2(1.15,1.7),.14),roomDisc(p,vec2(0.,1.45),.2)));
  }
  if(kind==8)return p.y<1.2?vec3(.82,.84,.8)*(1.-.12*step(.92,fract(p.x/.2))):p.y<2.1?roomGoods(p,vec2(.15,.3),seed):c;
  if(kind==10)return p.y<1.1?vec3(.6,.58,.52):c;
  c=mix(vec3(.88,.86,.82),roomHue(seed),.12);cell=floor(p.x/.16);f=fract(p.x/.16);float long_=.35+.5*streetHash(vec2(cell,seed+1.));
  c=mix(c,roomHue(streetHash(vec2(cell,seed)))*.6+.12,step(1.75-long_,p.y)*step(p.y,1.75)*step(.1,f));return mix(c,vec3(.3),step(abs(p.y-1.78),.02));
}
vec4 roomPerson(vec2 q,float x,float seed){
  float body=roomBox(q,vec2(x,1.12),vec2(.2,.3)),head=roomDisc(q,vec2(x,1.56),.115),hair=head*step(1.58,q.y);
  return vec4(mix(mix(roomHue(seed)*.55+.15,vec3(.72,.5,.38),head),vec3(.05),hair),max(body,head));
}
// Things standing in the room, on an upright sheet z metres in. rgb and how solid it is.
vec4 roomThing(int kind,int row,vec2 q,float wide,float seed){
  vec4 none=vec4(0.),who;float side=seed>.5?1.:-1.,f;
  if(kind==0)return row==0?vec4(roomGoods(q,vec2(.22,.33),seed+2.),roomBox(q,vec2(side*wide*.12,.66),vec2(wide*.2,.68))):none;
  if(kind==1){if(row==0){who=roomPerson(q,-side*wide*.36,seed);return who.a>.5&&q.y>1.?who:vec4(mix(vec3(.9),roomHue(seed),.5),roomBox(q,vec2(-side*wide*.36,.5),vec2(wide*.13,.5)));}return vec4(roomGoods(q,vec2(.15,.28),seed+2.)*1.2,roomBox(q,vec2(side*wide*.14,.62),vec2(wide*.27,.64)));}
  if(kind==2){
    f=(fract(q.x/1.45+seed)-.5)*1.45;who=roomPerson(q-vec2(0.,-.28),(floor(q.x/1.45+seed)+.5-seed)*1.45+.5,fract(seed*7.)+float(row)*.3);
    if(who.a>.5&&streetHash(vec2(floor(q.x/1.45+seed),float(row)+seed))>.45)return who;
    float top=roomBox(vec2(f,q.y),vec2(0.,.73),vec2(.42,.03)),leg=roomBox(vec2(abs(f),q.y),vec2(.33,.36),vec2(.02,.36)),stool=roomBox(vec2(abs(f),q.y),vec2(.58,.22),vec2(.13,.22));
    return vec4(mix(mix(vec3(.75,.77,.78),vec3(.3),leg),mix(vec3(.75,.14,.1),vec3(.12,.3,.55),step(.6,seed)),stool),max(top,max(leg,stool)));
  }
  if(kind==3){
    if(row==1)return roomPerson(q,side*wide*.15,seed);
    if(q.y<1.02)return vec4(mix(roomHue(seed)*.5+.25,vec3(.7,.72,.73),step(.95,q.y)),1.);
    f=fract(q.x/.13)-.5;return vec4(mix(vec3(.9),roomHue(streetHash(vec2(floor(q.x/.13),1.))),.6),step(abs(f),.32)*step(q.y,1.2)*step(.35,fract(q.x/1.1)));
  }
  if(kind==4||kind==10){
    // A scooter up on its stand, a tool trolley beside it.
    if(row==1&&kind==10)return vec4(vec3(.42,.3,.2),roomBox(q,vec2(-side*wide*.3,.55),vec2(.45,.55)));
    if(row==1)return vec4(vec3(.7,.12,.08)*(1.-.4*step(.85,fract(q.y/.16))),roomBox(q,vec2(side*wide*.3,.45),vec2(.32,.45)));
    vec2 b=vec2((q.x+side*wide*.16)*side,q.y-.12);float wheel=max(roomDisc(b,vec2(-.6,.25),.25),roomDisc(b,vec2(.6,.25),.25)),body=max(max(roomBox(b,vec2(-.38,.55),vec2(.36,.17)),roomBox(b,vec2(.05,.28),vec2(.4,.06))),roomBox(b,vec2(.48,.62),vec2(.07,.34)));
    return vec4(mix(roomHue(seed)*.7,vec3(.05),wheel),max(wheel,body));
  }
  if(kind==5||kind==8&&row==1){
    if(row==1){who=roomPerson(q,side*wide*.14,seed);if(q.y>1.&&who.a>.5)return who;return vec4(mix(vec3(.62,.46,.3),vec3(.9),step(.97,q.y)),step(q.y,1.03)*step(abs(q.x-side*wide*.1),wide*.32));}
    f=fract(q.x/.55)-.5;return vec4(vec3(.2,.34,.5),step(abs(f),.42)*(step(abs(q.y-.4),.05)+step(abs(q.y-.65),.13))*step(q.x*side,-wide*.1));
  }
  if(kind==6){if(row==1)return none;f=(fract(q.x/1.15)-.5)*1.15;return vec4(vec3(.1,.09,.1),max(roomBox(vec2(f,q.y),vec2(0.,.75),vec2(.27,.36)),roomBox(vec2(f,q.y),vec2(0.,.2),vec2(.05,.2))));}
  if(kind==7)return row==0?vec4(mix(vec3(.75,.1,.06),vec3(.95,.75,.25),step(.82,q.y)),step(q.y,.95)*step(abs(q.x),.9)):none;
  if(kind==8){
    // Crates of fruit, one kind to a crate.
    vec2 c=vec2(floor(q.x/.52),floor(q.y/.36));vec2 g=fract(q/.12)-.5;vec3 fruit=roomHue(.02+.4*streetHash(c+seed));
    return vec4(mix(vec3(.2,.36,.2),fruit*1.1,step(length(g),.47)*step(.09,fract(q.x/.52))*step(.12,fract(q.y/.36))),step(q.y,.98)*step(.12,q.y));
  }
  return row==0?vec4(roomWall(9,q+vec2(0.,.28),seed+.3,false),roomBox(q,vec2(side*wide*.1,.95),vec2(wide*.22,.55))):none;
}
vec3 roomView(int kind,vec3 o,vec3 d,float wide,float seed){
  float deep=3.2+1.6*fract(seed*9.),high=2.75,tx=((d.x>0.?.5:-.5)*wide-o.x)/(abs(d.x)<1e-4?1e-4:d.x),ty=((d.y>0.?high:0.)-o.y)/(abs(d.y)<1e-4?1e-4:d.y),t=min(deep,min(tx,ty));
  // Front to back: what stands before a wall saves working out the wall.
  float near_=kind==3||kind==8?.35:1.15;vec4 a;
  if(near_<t){a=roomThing(kind,0,o.xy+d.xy*near_,wide,seed);if(a.a>.5)return a.rgb*.95;}
  if(near_+1.25<t){a=roomThing(kind,1,o.xy+d.xy*(near_+1.25),wide,seed);if(a.a>.5)return a.rgb*.8;}
  vec3 h=o+d*t,c;
  if(t==deep)c=roomWall(kind,h.xy,seed,true);
  else if(t==tx)c=roomWall(kind,vec2(h.z,h.y),seed+.37,false)*.82;
  else if(d.y>0.)c=vec3(.8,.8,.76)*.7+vec3(1.4)*step(abs(fract(h.z/1.6)-.5),.05)*step(abs(h.x),wide*.28);
  else c=(kind==4||kind==10?vec3(.3,.3,.29):vec3(.62,.58,.52))*(1.-.22*max(step(.95,fract(h.x/.5)),step(.95,fract(h.z/.5))));
  c*=mix(1.,.55,t/deep);
  return c;
}
`;
const ROOM_BODY=`
{
    vec3 tone,n=normalize(vStreetN);
    // red: sort of shop, green: its own number, blue: glazed or open to the street.
    int sort=int(vColor.r*255./16.);float seed=vColor.g,u=fract(vAcross),side=dot(vViewPosition,(viewMatrix*vec4(n.z,0.,-n.x,0.)).xyz),px=length(vec2(dFdx(side),dFdy(side))),wide=px/max(length(vec2(dFdx(vAcross),dFdy(vAcross))),1e-5);
    vec3 v=vStreet-cameraPosition,d=vec3(dot(v.xz,vec2(n.z,-n.x)),v.y,max(.02,-dot(v,n)));d/=d.z;d.xy=clamp(d.xy,-9.,9.);
    vec3 o=vec3((u-.5)*wide,vStreet.y,0.),c=mix(vec3(.34,.31,.27),roomHue(seed)*.4+.1,.3);
    // Far off the small things run together, and nobody can tell what is in there.
    if(px<.1)c=mix(roomView(sort,o,d,wide,seed),c,smoothstep(.025,.1,px));
    float open_=uNight*step(.12,fract(seed*5.7)),glow=mix(.62,.12+open_*(sort==1?1.15:.8),uNight);vec3 warm=mix(vec3(1.),sort==1||sort==5?vec3(.92,1.,1.06):vec3(1.12,.95,.74),uNight);
    totalEmissiveRadiance+=c*glow*warm;tone=c*.22;
    if(vColor.b>.5){
      float fresnel=.1+.6*pow(1.-abs(dot(normalize(v),n)),3.);totalEmissiveRadiance=mix(totalEmissiveRadiance,uSky*.7,fresnel*(1.-.8*uNight));
      vec2 w=vec2(px,fwidth(vStreet.y))+1e-4;float bar=max(1.-streetRect(vec2(o.x,vStreet.y),vec2(0.,1.3),vec2(wide*.5-.05,1.22),w),max(streetRect(vec2(o.x,vStreet.y),vec2(0.,1.3),vec2(.03,1.3),w),streetRect(vec2(o.x,vStreet.y),vec2(0.,2.12),vec2(wide,.03),w)));
      totalEmissiveRadiance*=1.-bar;tone=mix(tone,vec3(.5,.52,.53),bar);
    }
      diffuseColor.rgb*=tone;
}`;

// detail: 'near' adds the old flats' tiles and windows, 'far' keeps to what distant blocks
// use and draws whole fronts. Left out, only the kinds the two districts need.
export function streetMaterial({light,detail,...options}={}){
  const material=new THREE.MeshLambertMaterial({vertexColors:true,...options});
  if(detail)material.defines={['STREET_'+detail.toUpperCase()]:1};
  const uniforms={uSky:{value:new THREE.Color(0xc5e1f4)},uNight:{value:0},uDry:{value:1},...light?.uniforms};
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float across;varying vec3 vStreet;varying vec3 vStreetN;varying float vAcross;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvStreet=(modelMatrix*vec4(position,1.)).xyz;vStreetN=mat3(modelMatrix)*normal;vAcross=across*127.;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>'+HEAD+(detail==='room'?ROOM_HEAD:'')+(light?LIGHT_HEAD:'')).replace('#include <color_fragment>',(detail==='room'?ROOM_BODY:BODY)+(light?LIGHT_BODY:''));
  };
  material.customProgramCacheKey=()=>(light?'street-surface-lit-12':'street-surface-11')+(detail==='room'?'-room':'');
  material.userData.street=uniforms;
  return material;
}
// What a vertex of the street's vehicles and people is, carried in its colour's alpha
// (agents.js draws them, vehicles.js builds with them).
export const PART=Object.freeze({PAINT:20,HEAD:21,TAIL:22,LEFT:23,RIGHT:24,ARM_L:25,ARM_R:26,TAXI:27,COAT:28,CAPE:29,STRIPE:19,HELMET:30,RIDER:31,JACKET:32,BLINK_L:33,BLINK_R:34,LAMP_A:35,LAMP_B:36,CRANK:37,THIGH:38,SHIN:39});
// A bicycle and who pedals it, seen from the side as [y, z]: hip, crank, and the lengths of the
// crank arm, thigh and shin. The legs are built hanging straight down from the hip.
export const PEDAL=Object.freeze({hip:[.94,.2],crank:[.3,-.02],arm:.165,thigh:.44,shin:.45});
