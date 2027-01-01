// Draws the animals of pets.js, all of them in one go (pool.js), and carries the lead from a
// hand to a collar. Fetched once the street is on screen, so it costs the first picture nothing.
import * as THREE from 'three';
import {makePool} from './pool.js';
import {BONES,BUILDS,FINE,makeBody} from './petShapes.js';
import {makePose,posePet} from './petPose.js';
import {makePets} from './pets.js';

// Three texels a bone, then the two ends of the lead.
const COLS=BONES*3+2;
const HEAD=`
uniform sampler2D uPets;attribute vec2 person;varying vec3 vTone;varying vec3 vFur;varying float vSoft;
vec4 row(int i){return texelFetch(uPets,ivec2(i,int(person.x+.5)),0);}
mat4x3 boneAt(int b){vec4 x=row(b*3),y=row(b*3+1),z=row(b*3+2);return mat4x3(x.x,y.x,z.x,x.y,y.y,z.y,x.z,y.z,z.z,x.w,y.w,z.w);}
void animal(inout vec3 v,inout vec3 n){
  int code=int(person.y+.5),a=code&31,b=(code>>5)&31;float w=float(code>>10)/63.;
  if(a==31){// The lead hangs a little; it has two sides and turns its edge to nobody.
    vec4 p=row(${BONES*3}),q=row(${BONES*3+1});if(p.w<.5){v=vec3(0.,-9.,0.);return;}
    vec3 d=q.xyz-p.xyz;vec3 at=p.xyz+d*v.y-vec3(0.,q.w*4.*v.y*(1.-v.y),0.),side=v.z<.5?normalize(cross(d,vec3(0.,1.,.01))):normalize(cross(d,cross(d,vec3(0.,1.,.01))));v=at+side*v.x*.008;n=vec3(0.,1.,0.);return;}
  mat4x3 m=boneAt(a);if(w>0.)m=m*(1.-w)+boneAt(b)*w;v=m*vec4(v,1.);n=normalize(mat3(m[0],m[1],m[2])*n);
}`;
export function petMaterial(uniforms){
  const m=new THREE.MeshLambertMaterial({vertexColors:true});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+HEAD)
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(normal),bent=vec3(position);animal(bent,objectNormal);')
      .replace('#include <begin_vertex>','vec3 transformed=bent;vTone=pow(color.rgb,vec3(2.2));vFur=position;vSoft=color.a;');
    // Hairs: short streaks along the body, gone before they could flicker in the distance.
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vTone;varying vec3 vFur;varying float vSoft;uniform float uFur;
float petHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float petNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(petHash(i),petHash(i+vec3(1,0,0)),f.x),mix(petHash(i+vec3(0,1,0)),petHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(petHash(i+vec3(0,0,1)),petHash(i+vec3(1,0,1)),f.x),mix(petHash(i+vec3(0,1,1)),petHash(i+1.),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>',`vec3 hair=vFur*vec3(230.,230.,75.);float near_=(1.-smoothstep(.25,.9,max(length(dFdx(hair)),length(dFdy(hair)))))*uFur;
diffuseColor.rgb*=vTone;if(near_>.01)diffuseColor.rgb*=1.+near_*(petNoise(hair)+.6*petNoise(hair*.37+4.)-.8)*.62;`);
  };
  m.customProgramCacheKey=()=>'street-pets-1';return m;
}
export const SETTINGS=Object.freeze({
  low:{fine:FINE.low,near:7,far:20,most:[7000,26000],fur:1},mid:{fine:FINE.mid,near:9,far:26,most:[14000,60000],fur:1},high:{fine:FINE.high,near:11,far:34,most:[30000,150000],fur:1}
});

export function makePetScene(scene,{life,layout,world,touch=false,level='low',perches=null}){
  const pets=makePets({life,layout,world,small:touch,perches}),SLOTS=pets.most+10,uniforms={uPets:{value:null},uFur:{value:1}};
  // The finest bodies need more room; the mesh is made for the setting in hand and made anew when it changes.
  let set=SETTINGS[level],pool=null,poses=new WeakMap();const seat=new Map(),free=[],bodies=new Map(),forward=new THREE.Vector3();
  function build(){
    if(pool){scene.remove(pool.mesh);pool.mesh.geometry.dispose();pool.mesh.material.dispose();pool.table.dispose();}
    bodies.clear();seat.clear();free.length=0;for(let i=SLOTS-1;i>=0;i--)free.push(i);
    pool=makePool(scene,{slots:SLOTS,room:{low:2300,mid:3500,high:7200}[level],cols:COLS,most:set.most[touch?0:1],name:'pets'});uniforms.uPets.value=pool.table;uniforms.uFur.value=set.fur;pool.use(petMaterial(uniforms));
  }
  // The same dog twice is drawn from the same numbers.
  function bodyOf(look){
    const key=JSON.stringify(look);let b=bodies.get(key);if(b)return b;b={position:[],normal:[],color:[],joint:[],lists:[]};
    for(const fine of set.fine){const s=makeBody(look,fine),base=b.position.length/3;for(const [k,list] of [['position',s.position],['normal',s.normal],['color',s.color],['joint',s.joint]])for(const v of list)b[k].push(v);b.lists.push(s.index.map(i=>i+base));}
    if(bodies.size>90)bodies.delete(bodies.keys().next().value);bodies.set(key,b);return b;
  }
  build();let last=0,turn=0,drawn=0;
  return {
    pets,get mesh(){return pool.mesh;},get shown(){return drawn;},get level(){return level;},
    setLevel(l){if(SETTINGS[l]&&l!==level){level=l;set=SETTINGS[l];build();}},
    step:(dt,player)=>pets.step(dt,player),
    // One moment of everybody, from where the camera stands; around: behind it too, for mirrors.
    update(camera,around=false){
      const at=camera.position,now=pets.time,dt=Math.min(.1,Math.max(0,now-last));last=now;turn++;camera.getWorldDirection(forward);
      const fl=Math.hypot(forward.x,forward.z)||1,edge=Math.cos(Math.min(3,Math.atan(Math.tan((camera.fov??60)*Math.PI/360)*Math.max(1,camera.aspect??1))+.15)),seen=[];
      for(const a of pets.list){const dx=a.x-at.x,dz=a.z-at.z,d=Math.hypot(dx,dz);if(d>pets.range||!around&&d>4&&(dx*forward.x+dz*forward.z)/fl<edge*d)continue;seen.push([a,d]);}
      seen.sort((p,q)=>p[1]-q[1]);const list=[],until=performance.now()+(seen.length>6&&seat.size===0?60:4);let room=set.most[touch?0:1],made=0;
      for(const [a,d] of seen){
        let s=seat.get(a);
        if(!s){if(!free.length)for(const [o,q] of seat)if(q.turn<turn-1){seat.delete(o);free.push(q.slot);break;}if(!free.length)continue;s={slot:free.pop(),look:null};seat.set(a,s);}
        s.turn=turn;if(s.look!==a.look){if(made++&&performance.now()>until)continue;pool.set(s.slot,bodyOf(a.look));s.look=a.look;s.pose=makePose(a.look.build);}
        // Small ones look far sooner.
        const k=d/Math.max(.55,Math.min(1,(a.look.show??BUILDS[a.look.build]?.size??.4)/.45)),l=k<set.near?0:k<set.far?1:2;let level_=l;while(level_<2&&pool.count(s.slot,level_)>room)level_++;const n=pool.count(s.slot,level_);if(n>room)continue;room-=n;
        posePet(s.pose,a,s.pose.fresh?1/60:Math.max(dt,s.skipped??0));s.skipped=0;const o=s.slot*COLS*4,b=s.pose.bones,D=pool.data;D.set(b,o);
        const e=o+BONES*12,lead=a.hand;if(lead){const c=s.pose.collar,len=Math.hypot(c[0]-lead[0],c[1]-lead[1],c[2]-lead[2]);D.set([...lead,1,...c,Math.max(.02,Math.min(.35,(1.75-len)*.3))],e);}else D[e+3]=0;
        list.push([s.slot,level_]);
      }
      drawn=list.length;pool.draw(list);
    }
  };
}
