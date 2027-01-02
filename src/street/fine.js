// Finer people for close by: one skinned body each, put together from a kit (fineLook.js,
// in a worker, fineWorker.js) and
// bent by the same 24 numbers as the crowd (poses.js). The kit is fetched once the game is
// running and only then; until it is there, and for everybody further off, crowd.js draws them
// the plain way. setLevel('low'|'mid'|'high') follows the quality setting (crowd.js).
import * as THREE from 'three';
import {P,girth} from './poses.js';
import {makeSeats} from './fineSit.js';

const TREE={hips:null,spine:'hips',chest:'spine',neck:'chest',head:'neck',clavL:'chest',armL:'clavL',foreL:'armL',handL:'foreL',clavR:'chest',armR:'clavR',foreR:'armR',handR:'foreR',thighL:'hips',calfL:'thighL',footL:'calfL',thighR:'hips',calfR:'thighR',footR:'calfR'},EXTRA=['loose','phoneL','phoneR','wet','still'];
// Arms hang a little out and forward in the model; the poses count from straight down.
const OUT=.14,BENT=.17,X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(0,0,1),a=new THREE.Quaternion(),b=new THREE.Quaternion();
const turn=(bone,first,x,second,y)=>bone.quaternion.copy(a.setFromAxisAngle(second,y)).multiply(b.setFromAxisAngle(first,x));
// How many at once, how near, and which files. Somebody already there may stay a little longer.
// How somebody looks about, by temper.
const MOOD={cheerful:'smile',nosy:'smile',hot:'grump',hurried:'tired',slow:'tired',calm:'soft',dreamy:'soft',timid:'soft'};
export const LEVELS={low:null,mid:{kit:'mid',touch:{most:3,range:16},desk:{most:8,range:16}},high:{kit:'mid',touch:{most:6,range:20},desk:{most:20,range:26}}};

// How far out from the middle a sleeve is let in: men, women.
const SEAM=['.168','.138'];
function material(map,normalMap,tile){
  const m=new THREE.MeshLambertMaterial({map,normalMap,normalScale:new THREE.Vector2(1.6,1.6),vertexColors:true,side:THREE.DoubleSide});
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 deco;attribute vec3 more;varying vec4 vDeco;varying vec3 vMore,vRest;').replace('#include <begin_vertex>','#include <begin_vertex>\nvDeco=deco;vMore=more;vRest=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vDeco;varying vec3 vMore,vRest;').replace('#include <color_fragment>',`
      {vec3 ink=vColor*2.;float kind=vDeco.a*8.;
      if(kind>.5){
        float side=atan(vRest.x,-vRest.z)*.16,up=vRest.y;if(abs(vRest.x)>.185){side=vRest.z*1.1+.37;up+=.03;}
        if(kind<1.5){vec3 f=textureLod(map,vec2(${tile[0]},${tile[1]})+(fract(vec2(side,up)/.3)*.98+.01)*${tile[2]},0.).rgb;ink=mix(ink,ink*.45,smoothstep(.1,.6,f.b));ink=mix(ink,vDeco.rgb,smoothstep(.15,.5,f.r));ink=mix(ink,vMore,smoothstep(.3,.7,f.g));}
        else if(kind<2.5)ink=mix(ink,vDeco.rgb,smoothstep(.0,.04,abs(fract(up/.088)-.5)-.24));
        else if(kind<3.5){float h=smoothstep(.32,.36,abs(fract(up/.07)-.5)),v=smoothstep(.32,.36,abs(fract(side/.07)-.5));ink=mix(ink,vDeco.rgb,(h+v)*.45);}
        else if(kind>7.5){
          // A yoke; or a body (vMore) with its sleeves let in along a line; or a shirt between two open fronts.
          float x=abs(vRest.x),y=vRest.y;if(kind>7.66&&kind<7.77)ink=mix(vDeco.rgb,ink,smoothstep(-.0012,.0012,1.28-y));
          else{if(kind>7.77&&y>1.255&&x<.235){float line=(kind>7.85&&kind<7.91||kind>7.97?${SEAM[1]}:${SEAM[0]})-.16*max(0.,y-1.34);ink=mix(vMore,vDeco.rgb,smoothstep(-.0012,.0012,x-line));}
            if((kind<7.7||kind>7.91)&&vRest.z<0.){float d=x-(.02+.05*smoothstep(1.08,1.42,y));ink*=1.-.35*smoothstep(.007,.003,d)*step(0.,d);ink=mix(vDeco.rgb,ink,smoothstep(-.0012,.0012,d));}}}
        else if(kind>6.5){float y=vRest.y;if(abs(y-1.055)<.019||abs(y-1.2)<.019||(y>1.2&&abs(abs(side)-.088)<.016))ink=vDeco.rgb;}
        else if(kind>5.5){if(abs(vRest.x)>.112&&abs(vRest.z)<.0115)ink=vDeco.rgb;}
        else if(kind>4.5)ink=mix(vDeco.rgb*2.,ink,smoothstep(-.002,.002,vRest.y-vMore.r));
        else ink=mix(ink,vDeco.rgb,smoothstep(.44,.46,abs(fract(side/.035)-.5)));
      }
      diffuseColor.rgb*=ink;}`);
  };
  m.customProgramCacheKey=()=>'street-fine-1';return m;
}
export function makeFine(scene,{touch=false,level='mid',base=new URL('../people/',document.baseURI).href}={}){
  const shown=new Map(),shelf=new Map();let tailor=null,serial=0;const orders=new Map(),finished=[],refused=new WeakSet();let frame=0,kit=null,shared=null,asked=false,setting=LEVELS[level],built=0;
  const room=()=>setting?setting[touch?'touch':'desk']:{most:0,range:0};
  async function load(){
    asked=true;const k=setting.kit,pic=async (f,space)=>{const r=await fetch(base+f);if(!r.ok)throw new Error(f);const t=new THREE.Texture(await createImageBitmap(await r.blob(),{imageOrientation:'flipY',colorSpaceConversion:'none'}));t.flipY=false;t.colorSpace=space;t.anisotropy=touch?2:4;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;return t;};
    tailor=new Worker(new URL('./fineWorker.js',import.meta.url),{type:'module'});
    const ready=new Promise((done,no)=>{tailor.onerror=e=>no(e);tailor.onmessage=({data:m})=>{if(m.ready)return done(m);if(m.id===undefined)return no(new Error(m.failed));const o=orders.get(m.id);orders.delete(m.id);if(o&&!m.failed)finished.push([o.w,o.look,m,o.done]);else if(o){refused.add(o.look);o.no?.();}};});tailor.postMessage({url:base+k+'.bin'});
    const [q,map,bumps]=await Promise.all([ready,pic(k+'-c.webp',THREE.SRGBColorSpace),pic(k+'-n.webp',THREE.NoColorSpace)]);shared=material(map,bumps,q.flowers.map(v=>v.toFixed(6)));kit=q;
  }
  const seedOf=w=>Math.floor((w.tall??1)*1e7)^Math.imul((w.wears?.skin??1)+(w.wears?.top??0),0x9e3779b1);
  // Costumes and the tall flag of a procession stay as they were drawn.
  const costume=look=>look.prop||look.form||look.hat?.[0]==='smile'||look.gear?.some(g=>g[0]==='pennant');
  // Nobody may run into children, nor into a procession: only the children have a child's big head.
  const childish=(w,look)=>Boolean(w.nimble)&&look.big>1;
  const order=(w,look)=>{for(const o of orders.values())if(o.w===w)return;if(orders.size>=3||refused.has(look))return;const id=++serial;orders.set(id,{w,look});tailor.postMessage({id,look,who:{mood:MOOD[w.mind?.temper?.name],seed:seedOf(w),kid:childish(w,look),tall:w.tall}});};
  function build(w,look,d){
    const g=new THREE.BufferGeometry(),put=(k,arr,s,norm)=>g.setAttribute(k,new THREE.BufferAttribute(arr,s,norm));
    put('position',d.position,3);put('normal',d.normal,3,true);put('uv',d.uv,2,true);put('color',d.color,3,true);put('deco',d.deco,4,true);put('more',d.more,4,true);put('skinIndex',d.bone,4);put('skinWeight',d.weight,4,true);g.setIndex(new THREE.BufferAttribute(d.index,1));
    const bones={},names=[...kit.bones,...EXTRA],list=names.map(k=>{const o=new THREE.Bone();o.name=k;bones[k]=o;return o;}),J=d.joints,root=new THREE.Group();
    for(const k of kit.bones){const p=J[k],q=TREE[k]&&J[TREE[k]];bones[k].position.set(...(q?p.map((v,i)=>v-q[i]):p));(TREE[k]?bones[TREE[k]]:root).add(bones[k]);}
    for(const k of ['loose','still'])root.add(bones[k]);for(const S of ['L','R']){bones['phone'+S].position.set(0,0,0);bones['hand'+S].add(bones['phone'+S]);}const c=J.chest;bones.chest.add(bones.wet);
    const mesh=new THREE.SkinnedMesh(g,shared);root.updateMatrixWorld(true);const inverse=list.map((o,i)=>i<kit.bones.length?o.matrixWorld.clone().invert():names[i].startsWith('phone')?new THREE.Matrix4().makeTranslation(...J['hand'+names[i].at(-1)].map(v=>-v)):names[i]==='wet'?new THREE.Matrix4().makeTranslation(...c.map(v=>-v)):new THREE.Matrix4());
    // The bones stay near the origin and the mesh is moved: far from the origin a sum would lose its last digits.
    mesh.bindMode='detached';mesh.bind(new THREE.Skeleton(list,inverse),new THREE.Matrix4());mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.name='fine';mesh.rotation.order='YXZ';mesh.visible=false;scene.add(mesh);built++;
    return {mesh,root,bones,joints:J,look,style:d.style,face:d.face,body:d.body,narrow:look.legs==='skirt'||look.gear?.some(g=>g[0]==='gown'||g[0]==='robe'),triangles:d.index.length/3,used:frame,big:childish(w,look)&&(w.tall??1)<.72?1.1:1};
  }
  const drop=o=>{scene.remove(o.mesh);o.mesh.geometry.dispose();o.mesh.skeleton.dispose();};
  // A body for a rider (fineSit.js): dressed like anybody, then the rider's own to place.
  const make=(look,who)=>new Promise((done,no)=>{const id=++serial,w={tall:who.tall,nimble:who.kid};orders.set(id,{w,look,no,done:d=>done(build(w,look,d))});tailor.postMessage({id,look,who});});
  const seats=makeSeats(scene,{make,ready:()=>Boolean(kit),level:()=>setting?setting===LEVELS.high?'high':'mid':null,touch});
  return {
    load,get ready(){return Boolean(kit);},get waiting(){return orders.size+finished.length;},get built(){return built;},get shown(){return shown.size;},get triangles(){let n=0;for(const o of shown.values())n+=o.triangles;return n;},of:w=>shown.get(w),get range(){return room().range;},
    setLevel(name){setting=LEVELS[name]??null;if(!setting){for(const o of [...shown.values()])o.mesh.visible=false;}else if(asked===false&&frame>0)load().catch(()=>{});},
    // time: seconds since the street came to life; the kit is fetched a little after that.
    start(time){frame++;if(finished.length){const [w,look,d,done]=finished.shift(),was=shelf.get(w);if(done)done(d);else{if(was){drop(was);shown.delete(w);}shelf.set(w,build(w,look,d));}}seats.step();if(setting&&!asked&&time>2.5)load().catch(()=>{/* No kit, no harm: everybody stays as they were. */});},
    // Draws w close by, if there is a place and the body is ready. Otherwise crowd.js does.
    put(w,look,d,x,y,z,yaw,q,phone=false){
      if(!kit||!setting||costume(look))return false;const q_=room(),most=this.limit??q_.most,range=q_.range,was=shown.get(w);if(d>(was?range*1.2:range)||!was&&shown.size>=most)return false;
      // Somebody new, or in other clothes: ordered now, here a moment later. Until then the old ones do.
      const o=shelf.get(w);if(!o||o.look!==look)order(w,look);if(!o||o.look.skin!==look.skin||o.look.hairHex!==look.hairHex||o.look.woman!==look.woman)return false;
      if(shelf.size>most*2+4){let old=null;for(const [k,v] of shelf)if(!shown.has(k)&&k!==w&&(!old||v.used<old[1].used))old=[k,v];if(old){drop(old[1]);shelf.delete(old[0]);}}
      shown.set(w,o);o.used=frame;o.mesh.visible=true;const B=o.bones,tall=q[P.tall]||1;
      for(const [S,s] of [['L',-1],['R',1]]){
        const k=S==='L'?P.swingL:P.swingR,out=q[k+2],leg=q[S==='L'?P.legL:P.legR]*(o.narrow&&Math.abs(q[P.legL]-q[P.legR])<1.3&&q[P.lift]>-.2?.6:1),knee=q[S==='L'?P.kneeL:P.kneeR]*(o.narrow&&q[P.lift]>-.2?.75:1),lift=Math.max(0,out-.5)*.35;
        turn(B['clav'+S],X,0,Z,lift*s);turn(B['arm'+S],X,q[k]-.02,Z,(out-OUT-lift)*s);turn(B['fore'+S],X,Math.max(-.1,q[k+1]-BENT),Y,q[k+3]*s);
        turn(B['thigh'+S],X,leg,Z,0);turn(B['calf'+S],X,-knee,Z,0);turn(B['foot'+S],X,Math.max(-.35,Math.min(.45,(knee-leg)*.45)),Z,0);B['phone'+S].scale.setScalar(phone?1:1e-4);
      }
      turn(B.neck,X,-q[P.nod]*.4,Y,q[P.look]*.35);turn(B.head,X,-q[P.nod]*.6,Y,q[P.look]*.65);B.head.scale.setScalar(o.big);turn(B.spine,X,-q[P.bend]*.5,Y,q[P.twist]*.5);turn(B.chest,X,-q[P.bend]*.5,Y,q[P.twist]*.5);
      B.loose.position.set(q[P.looseX],q[P.looseY],q[P.looseZ]);B.wet.scale.setScalar(q[P.wet]>.5?1:1e-4);
      o.root.updateMatrixWorld(true);const r=o.mesh;r.position.set(x,y+q[P.lift],z);r.rotation.set(q[P.pitch],yaw,q[P.roll]);r.scale.set(girth(tall),tall,girth(tall));r.updateMatrix();r.matrixWorldNeedsUpdate=true;return true;
    },
    // Whoever was not drawn this time steps back.
    done(){for(const [w,o] of shown)if(o.used!==frame){o.mesh.visible=false;shown.delete(w);}}
  };
}
