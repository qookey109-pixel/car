// One lamp per ride. There is a single spotlight for all, so a phone draws no more light than
// before; what differs is its colour, reach, width and a small picture it shines through,
// which makes one round beam, two side by side, or the rings of a flashlight.
import * as THREE from 'three';

// power in candela at night; reach in metres; wide: half angle in degrees; aim: how far ahead
// the middle of the beam meets the road; at: where the lamp sits, from the middle of the ride
// (lenses: from the ground, as the ride is drawn); turns: it is bolted to the fork.
export const LAMPS=Object.freeze({
  car:{name:'兩顆白光遠燈',color:0xeaf3ff,power:92,reach:72,fade:1.18,wide:29,aim:24,at:[0,.3,-1.95],beams:[[-.36,.02,.31,.33],[.36,.02,.31,.33]],spill:.2,cut:.1,lenses:{r:.34,list:[[-.57,.328,-1.8],[.57,.328,-1.8]]}},
  moto:{name:'一顆暖黃圓燈',color:0xffca7a,power:78,reach:52,fade:1.25,wide:17,aim:19,at:[0,.28,-1.1],beams:[[0,0,.8,.74]],spill:.1,cut:.34,turns:.36,lenses:{r:.3,list:[[0,.95,-.6]]}},
  scooter:{name:'一顆短而寬的冷白燈',color:0xbdd6ff,power:27,reach:26,fade:1.45,wide:39,aim:8,at:[0,.3,-1],beams:[[0,-.05,.9,.5]],spill:.16,cut:.16,turns:.36,lenses:{r:.24,list:[[0,.99,-.62]]}},
  van:{name:'兩顆分很開的橘黃燈',color:0xffa64d,power:60,reach:40,fade:1.35,wide:41,aim:13,at:[0,.05,-2.25],beams:[[-.5,-.04,.33,.42],[.5,-.04,.33,.42]],spill:.24,cut:.12,lenses:{r:.3,list:[[-.58,.7,-2.24],[.58,.7,-2.24]]}},
  skate:{name:'手電筒',color:0xf4fbff,power:46,reach:24,fade:1.3,wide:15,aim:8.5,at:[.1,.35,-.6],rings:true}
});
// Evening and bad weather use half the light, as before.
export const lampLevel=(mode,lamps)=>mode==='night'?1:mode==='evening'||lamps?.47:0;

const SIZE=128;
// The picture in front of the lamp, y pointing down: brightness 0..1.
export function beamAt(spec,x,y){
  const r=Math.hypot(x,y),rim=Math.max(0,Math.min(1,(1-r)/.12)),soft=(d,w)=>Math.exp(-(d*d)/(w*w));
  if(spec.rings){
    // Hot middle, dark ring, bright edge ring, as a cheap reflector throws it.
    return rim*Math.min(1,1.05*soft(r,.34)+.3*soft(r-.66,.13)+.17);
  }
  let v=spec.spill;for(const [bx,by,w,h] of spec.beams)v+=soft(Math.hypot((x-bx)/w,(y-by)/h),1)*(1-spec.spill);
  // Low beam: little light above the level line.
  const up=Math.max(0,Math.min(1,(-y-spec.cut)/.16));return rim*Math.min(1,v)*(1-.82*up);
}
function picture(spec){
  const data=new Uint8Array(SIZE*SIZE*4);
  // Textures start at the bottom row.
  for(let j=0;j<SIZE;j++)for(let i=0;i<SIZE;i++){const v=Math.round(255*beamAt(spec,(i+.5)/SIZE*2-1,1-(j+.5)/SIZE*2)),k=(j*SIZE+i)*4;data[k]=data[k+1]=data[k+2]=v;data[k+3]=255;}
  const t=new THREE.DataTexture(data,SIZE,SIZE);t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
function halo(){
  const n=32,data=new Uint8Array(n*n*4);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const r=Math.hypot((i+.5)/n*2-1,(j+.5)/n*2-1),v=Math.round(255*Math.min(1,Math.max(0,1-r)**2.6*1.5)),k=(j*n+i)*4;data[k]=data[k+1]=data[k+2]=v;data[k+3]=255;}
  const t=new THREE.DataTexture(data,n,n);t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}

export function makeHeadlights(car,rides,{calm=false}={}){
  const light=car.headlight,target=car.headlightTarget,pictures=new Map(),glows=new Map(),disc=halo(),hand=new THREE.Vector3();
  let id=null,level=0,time=0;light.penumbra=.12;
  const lens=(name,spec)=>{
    if(!spec.lenses||glows.has(name)||name!=='car'&&!rides.loaded)return;
    const material=new THREE.MeshBasicMaterial({map:disc,color:spec.color,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}),group=new THREE.Group(),shape=new THREE.PlaneGeometry(spec.lenses.r*2,spec.lenses.r*2);shape.rotateY(Math.PI);group.name='LampGlow';
    const model=name==='car'?null:rides.build(name),parent=model?model.fork??model.tilt:car.visualRoot;
    for(const at of spec.lenses.list){const m=new THREE.Mesh(shape,material);m.position.set(...at);if(model?.fork)m.position.sub(model.fork.position);m.frustumCulled=false;group.add(m);}
    parent.add(group);glows.set(name,group);
  };
  function show(){
    const spec=LAMPS[id];light.intensity=spec.power*level;for(const [n,g] of glows)g.visible=level>0&&n===id;
    if(id==='skate'&&rides.loaded)rides.build('skate').light(level>0);
  }
  return {
    get id(){return id;},get level(){return level;},
    use(next){
      id=LAMPS[next]?next:'car';const spec=LAMPS[id];if(!pictures.has(id))pictures.set(id,picture(spec));lens(id,spec);
      light.map=pictures.get(id);light.color.setHex(spec.color);light.distance=spec.reach;light.decay=spec.fade;light.angle=spec.wide*Math.PI/180;light.position.set(...spec.at);show();this.update(0);
    },
    set(value){if(value===level)return;level=value;if(id)show();},
    // steer: -1..1; spill: how far a two-wheeler has gone over; speed in m/s.
    update(dt,{steer=0,spill=0,speed=0}={}){
      if(!level||!id)return;const spec=LAMPS[id];time+=dt;let x=0,y=-.82,z=spec.at[2]-spec.aim;
      if(spec.turns)x-=Math.sin(steer*spec.turns*Math.max(.12,1-speed/22))*spec.aim;
      if(spec.lenses&&spec.turns){light.position.y=spec.at[1]-Math.abs(spill)*.62;x+=spill*2.4;}
      if(id==='skate'&&rides.loaded){
        // Held in the leading hand, so it bobs along with the rider.
        const torch=rides.build('skate').torch;torch.updateWorldMatrix(true,false);car.visualRoot.updateWorldMatrix(true,false);hand.set(0,0,-.13).applyMatrix4(torch.matrixWorld);car.visualRoot.worldToLocal(hand);light.position.copy(hand);
        if(!calm){const k=.25+Math.min(1,speed/8)*.75;x+=(Math.sin(time*2.3)*.34+Math.sin(time*5.9)*.1)*k;y+=Math.sin(time*4.6+1)*.16*k;}
      }
      target.position.set(x,y,z);
    }
  };
}
