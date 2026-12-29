// One lamp per ride. The street's own shader draws the light on the road (ambientLight.js) and
// a single spotlight catches people, cars and walls, so a phone draws no more light than
// before. What differs is colour, reach, width and shape: one beam, two side by side, or the
// round patch of a flashlight.
import * as THREE from 'three';

// On the road, in metres: reach; width [at the ride, more per metre]; lobes [apart, more per
// metre]; tint: red, green, blue, strength included. For the spotlight: color, power in
// candela at night, wide: half angle in degrees, at: from the middle of the ride. turns: it is
// bolted to the fork. lenses: where they glow, as the ride is drawn from the ground.
export const LAMPS=Object.freeze({
  car:{name:'兩道白光，照得最遠',tint:[2.5,2.85,3.1],reach:58,width:[.72,.075],lobes:[.95,.055],color:0xe4efff,power:46,wide:27,aim:24,at:[0,.3,-1.95],lenses:{r:.34,list:[[-.57,.328,-1.8],[.57,.328,-1.8]]}},
  moto:{name:'一道細長的暖黃光',tint:[2.9,1.95,.8],reach:42,width:[.62,.07],lobes:[0,0],color:0xffca7a,power:40,wide:15,aim:19,at:[0,.28,-1.1],turns:.36,lenses:{r:.3,list:[[0,.95,-.6]]}},
  scooter:{name:'一片短而寬的冷白光',tint:[1.25,1.75,2.5],reach:19,width:[1.5,.42],lobes:[0,0],color:0xbdd6ff,power:20,wide:38,aim:8,at:[0,.3,-1],turns:.36,lenses:{r:.24,list:[[0,.99,-.62]]}},
  van:{name:'兩道分得很開的橘黃光',tint:[2.9,1.5,.45],reach:32,width:[.8,.13],lobes:[.95,.15],color:0xffa64d,power:32,wide:40,aim:13,at:[0,.05,-2.25],lenses:{r:.3,list:[[-.58,.7,-2.24],[.58,.7,-2.24]]}},
  skate:{name:'手電筒，圓圓一圈',tint:[2.7,3,2.9],spot:{ahead:7.6,radius:2.3},reach:13,width:[0,0],lobes:[0,0],color:0xf4fbff,power:30,wide:14,aim:8.5,at:[.1,.35,-.6]}
});
// Evening and bad weather use half the light, as before.
export const lampLevel=(mode,lamps)=>mode==='night'?1:mode==='evening'||lamps?.47:0;

function halo(){
  const n=32,data=new Uint8Array(n*n*4);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const r=Math.hypot((i+.5)/n*2-1,(j+.5)/n*2-1),v=Math.round(255*Math.min(1,Math.max(0,1-r)**2.6*1.5)),k=(j*n+i)*4;data[k]=data[k+1]=data[k+2]=v;data[k+3]=255;}
  const t=new THREE.DataTexture(data,n,n);t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}

// u: the uniforms of the street's light.
export function makeHeadlights(car,rides,u,{calm=false}={}){
  const light=car.headlight,target=car.headlightTarget,glows=new Map(),disc=halo(),hand=new THREE.Vector3();
  let id=null,level=0,time=0;
  const lens=(name,spec)=>{
    if(!spec.lenses||glows.has(name)||name!=='car'&&!rides.loaded)return;
    const material=new THREE.MeshBasicMaterial({map:disc,color:spec.color,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}),group=new THREE.Group(),shape=new THREE.PlaneGeometry(spec.lenses.r*2,spec.lenses.r*2);shape.rotateY(Math.PI);group.name='LampGlow';
    const model=name==='car'?null:rides.build(name),parent=model?model.fork??model.tilt:car.visualRoot;
    for(const at of spec.lenses.list){const m=new THREE.Mesh(shape,material);m.position.set(...at);if(model?.fork)m.position.sub(model.fork.position);m.frustumCulled=false;group.add(m);}
    parent.add(group);glows.set(name,group);
  };
  function show(){
    light.intensity=LAMPS[id].power*level;for(const [n,g] of glows)g.visible=level>0&&n===id;
    if(id==='skate'&&rides.loaded)rides.build('skate').light(level>0);
  }
  return {
    get id(){return id;},get level(){return level;},
    use(next){
      id=LAMPS[next]?next:'car';const spec=LAMPS[id];lens(id,spec);
      u.uTint.value.setRGB(...spec.tint);u.uBeam.value.set(spec.reach,...spec.width,0);u.uLobe.value.set(...spec.lobes);u.uSpot.value.set(spec.spot?.ahead??0,0,spec.spot?.radius??0,0);
      light.color.setHex(spec.color);light.distance=spec.reach*1.3;light.angle=spec.wide*Math.PI/180;light.position.set(...spec.at);show();this.update(0);
    },
    set(value){if(value===level)return;level=value;if(id)show();},
    // steer: 1 to the left; spill: how far a two-wheeler has gone over; speed in m/s.
    update(dt,{steer=0,spill=0,speed=0}={}){
      if(!level||!id)return;const spec=LAMPS[id];time+=dt;let x=0,y=-.82;
      if(spec.turns){
        // A bike that lies down lights the kerb beside it.
        const bend=-Math.sin(steer*spec.turns*Math.max(.12,1-speed/22))+spill*.5;x=bend*spec.aim;u.uBeam.value.w=bend;light.position.y=spec.at[1]-Math.abs(spill)*.62;
      }
      if(spec.spot&&rides.loaded){
        // Held in the leading hand, so the patch wanders as the rider moves.
        const torch=rides.build('skate').torch,k=calm?0:.25+Math.min(1,speed/8)*.75,aside=(Math.sin(time*2.3)*.34+Math.sin(time*5.9)*.1)*k,far=Math.sin(time*4.6+1)*.5*k;
        torch.updateWorldMatrix(true,false);car.visualRoot.updateWorldMatrix(true,false);hand.set(0,0,-.13).applyMatrix4(torch.matrixWorld);car.visualRoot.worldToLocal(hand);light.position.copy(hand);
        x=aside+.1;u.uSpot.value.set(spec.spot.ahead+far,x,spec.spot.radius,0);
      }
      target.position.set(x,y,spec.at[2]-spec.aim);
    }
  };
}
