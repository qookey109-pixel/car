// Finer people for close by: one skinned body each, put together from a kit (fineLook.js) and
// bent by the same 24 numbers as the crowd (poses.js). The kit is fetched once the game is
// running and only then; until it is there, and for everybody further off, crowd.js draws them
// the plain way. setLevel('low'|'mid'|'high') is for the quality setting.
import * as THREE from 'three';
import {P,girth} from './poses.js';
import {dressFine,readKit} from './fineLook.js';

const TREE={hips:null,spine:'hips',chest:'spine',neck:'chest',head:'neck',clavL:'chest',armL:'clavL',foreL:'armL',handL:'foreL',clavR:'chest',armR:'clavR',foreR:'armR',handR:'foreR',thighL:'hips',calfL:'thighL',footL:'calfL',thighR:'hips',calfR:'thighR',footR:'calfR'},EXTRA=['loose','phoneL','phoneR','wet','still'];
// Arms hang a little out and forward in the model; the poses count from straight down.
const OUT=.14,BENT=.17,X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(0,0,1),a=new THREE.Quaternion(),b=new THREE.Quaternion();
const turn=(bone,first,x,second,y)=>bone.quaternion.copy(a.setFromAxisAngle(second,y)).multiply(b.setFromAxisAngle(first,x));
// How many at once, how near, and which kit. Somebody already there may stay a little longer.
export const LEVELS={low:null,mid:{kit:'mid',touch:{most:3,range:11},desk:{most:12,range:18}},high:{kit:'mid',touch:{most:5,range:15},desk:{most:20,range:26}}};

function material(map,normalMap,tile){
  const m=new THREE.MeshLambertMaterial({map,normalMap,vertexColors:true,side:THREE.DoubleSide});
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 deco;attribute vec3 more;varying vec4 vDeco;varying vec3 vMore,vRest;').replace('#include <begin_vertex>','#include <begin_vertex>\nvDeco=deco;vMore=more;vRest=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vDeco;varying vec3 vMore,vRest;').replace('#include <color_fragment>',`
      {vec3 ink=vColor*2.;float kind=vDeco.a*8.;
      if(kind>.5){
        float side=atan(vRest.x,-vRest.z)*.16,up=vRest.y;if(abs(vRest.x)>.185){side=vRest.z*1.1+.37;up+=.03;}
        if(kind<1.5){vec3 f=textureLod(map,vec2(${tile[0]},${tile[1]})+(fract(vec2(side,up)/.3)*.98+.01)*${tile[2]},0.).rgb;ink=mix(ink,ink*.45,smoothstep(.1,.6,f.b));ink=mix(ink,vDeco.rgb,smoothstep(.15,.5,f.r));ink=mix(ink,vMore,smoothstep(.3,.7,f.g));}
        else if(kind<2.5)ink=mix(ink,vDeco.rgb,smoothstep(.0,.04,abs(fract(up/.088)-.5)-.24));
        else if(kind<3.5){float h=smoothstep(.32,.36,abs(fract(up/.07)-.5)),v=smoothstep(.32,.36,abs(fract(side/.07)-.5));ink=mix(ink,vDeco.rgb,(h+v)*.45);}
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
  const shown=new Map(),shelf=new Map();let frame=0,kit=null,shared=null,asked=false,setting=LEVELS[level],built=0,budget=0;
  const room=()=>setting?setting[touch?'touch':'desk']:{most:0,range:0};
  async function load(){
    asked=true;const k=setting.kit,get=async f=>{const r=await fetch(base+f);if(!r.ok)throw new Error(f);return r;},pic=async (f,space)=>{const t=new THREE.Texture(await createImageBitmap(await (await get(f)).blob(),{imageOrientation:'flipY',colorSpaceConversion:'none'}));t.flipY=false;t.colorSpace=space;t.anisotropy=touch?2:4;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;return t;};
    const [bytes,map,bumps]=await Promise.all([get(k+'.bin').then(r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),pic(k+'-c.webp',THREE.SRGBColorSpace),pic(k+'-n.webp',THREE.NoColorSpace)]);
    const q=readKit(bytes),t=q.tiles.flowers;shared=material(map,bumps,t.map(v=>v.toFixed(6)));kit=q;
  }
  const seedOf=w=>w.face??=Math.floor((w.tall??1)*1e7)^Math.imul((w.wears?.skin??1)+(w.wears?.top??0),0x9e3779b1);
  function build(w,look){
    const d=dressFine(kit,look,{seed:seedOf(w),kid:w.nimble,tall:w.tall}),g=new THREE.BufferGeometry(),n=d.position.length/3,half=new Uint8Array(n*3),put=(k,arr,s,norm)=>g.setAttribute(k,new THREE.BufferAttribute(arr,s,norm));
    for(let i=0;i<half.length;i++)half[i]=Math.round(d.color[i]*255);
    const nor=new Int8Array(n*3),uv=new Uint16Array(n*2),deco=new Uint8Array(n*4),more=new Uint8Array(n*4),sw=new Uint8Array(n*4);for(let i=0;i<nor.length;i++)nor[i]=Math.round(d.normal[i]*127);for(let i=0;i<uv.length;i++)uv[i]=Math.round(d.uv[i]*65535);for(let i=0;i<deco.length;i++){deco[i]=Math.round(d.deco[i]*255);more[i]=Math.round(d.more[i]*255);sw[i]=Math.round(d.weight[i]*255);}
    put('position',d.position,3);put('normal',nor,3,true);put('uv',uv,2,true);put('color',new THREE.BufferAttribute(half,3,true).array,3,true);put('deco',deco,4,true);put('more',more,4,true);put('skinIndex',d.bone,4);put('skinWeight',sw,4,true);g.setIndex(new THREE.BufferAttribute(d.index,1));
    const bones={},names=[...kit.bones,...EXTRA],list=names.map(k=>{const o=new THREE.Bone();o.name=k;bones[k]=o;return o;}),J=d.joints,root=new THREE.Group();
    for(const k of kit.bones){const p=J[k],q=TREE[k]&&J[TREE[k]];bones[k].position.set(...(q?p.map((v,i)=>v-q[i]):p));(TREE[k]?bones[TREE[k]]:root).add(bones[k]);}
    for(const k of ['loose','still'])root.add(bones[k]);for(const S of ['L','R']){bones['phone'+S].position.set(0,0,0);bones['hand'+S].add(bones['phone'+S]);}const c=J.chest;bones.chest.add(bones.wet);
    const mesh=new THREE.SkinnedMesh(g,shared);root.updateMatrixWorld(true);mesh.add(root);const inverse=list.map((o,i)=>i<kit.bones.length?o.matrixWorld.clone().invert():names[i].startsWith('phone')?new THREE.Matrix4().makeTranslation(...J['hand'+names[i].at(-1)].map(v=>-v)):names[i]==='wet'?new THREE.Matrix4().makeTranslation(...c.map(v=>-v)):new THREE.Matrix4());
    mesh.bind(new THREE.Skeleton(list,inverse),new THREE.Matrix4());mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.name='fine';root.rotation.order='YXZ';mesh.visible=false;scene.add(mesh,root);built++;
    return {mesh,root,bones,look,style:d.style,face:d.face,body:d.body,triangles:d.index.length/3,used:frame,big:w.nimble&&(w.tall??1)<.72?1.1:1};
  }
  const drop=o=>{scene.remove(o.mesh,o.root);o.mesh.geometry.dispose();o.mesh.skeleton.dispose();};
  return {
    load,get ready(){return Boolean(kit);},get kit(){return kit;},get built(){return built;},get shown(){return shown.size;},get triangles(){let n=0;for(const o of shown.values())n+=o.triangles;return n;},of:w=>shown.get(w),get range(){return room().range;},
    setLevel(name){setting=LEVELS[name]??null;if(!setting){for(const o of [...shown.values()])o.mesh.visible=false;}else if(asked===false&&frame>0)load().catch(()=>{});},
    // time: seconds since the street came to life; the kit is fetched a little after that.
    start(time){frame++;budget=1;if(setting&&!asked&&time>2.5)load().catch(()=>{/* No kit, no harm: everybody stays as they were. */});},
    // Draws w close by, if there is a place and the body is ready. Otherwise crowd.js does.
    put(w,look,d,x,y,z,yaw,q,phone=false){
      if(!kit||!setting||look.prop)return false;const {most,range}=room(),was=shown.get(w);if(d>(was?range*1.2:range)||!was&&shown.size>=most)return false;
      let o=shelf.get(w);if(!o||o.look!==look){if(budget<=0)return false;budget--;if(o)drop(o);shelf.set(w,o=build(w,look));if(shelf.size>most*2+4){let old=null;for(const [k,v] of shelf)if(!shown.has(k)&&k!==w&&(!old||v.used<old[1].used))old=[k,v];if(old){drop(old[1]);shelf.delete(old[0]);}}}
      shown.set(w,o);o.used=frame;o.mesh.visible=true;const B=o.bones,tall=q[P.tall]||1;
      for(const [S,s] of [['L',-1],['R',1]]){
        const k=S==='L'?P.swingL:P.swingR,out=q[k+2],leg=q[S==='L'?P.legL:P.legR],knee=q[S==='L'?P.kneeL:P.kneeR],lift=Math.max(0,out-.5)*.35;
        turn(B['clav'+S],X,0,Z,lift*s);turn(B['arm'+S],X,q[k]-.02,Z,(out-OUT-lift)*s);turn(B['fore'+S],X,Math.max(-.1,q[k+1]-BENT),Y,q[k+3]*s);
        turn(B['thigh'+S],X,leg,Z,0);turn(B['calf'+S],X,-knee,Z,0);turn(B['foot'+S],X,Math.max(-.35,Math.min(.45,(knee-leg)*.45)),Z,0);B['phone'+S].scale.setScalar(phone?1:1e-4);
      }
      turn(B.neck,X,-q[P.nod]*.4,Y,q[P.look]*.35);turn(B.head,X,-q[P.nod]*.6,Y,q[P.look]*.65);B.head.scale.setScalar(o.big);turn(B.spine,X,-q[P.bend]*.5,Y,q[P.twist]*.5);turn(B.chest,X,-q[P.bend]*.5,Y,q[P.twist]*.5);
      B.loose.position.set(q[P.looseX],q[P.looseY],q[P.looseZ]);B.wet.scale.setScalar(q[P.wet]>.5?1:1e-4);
      const r=o.root;r.position.set(x,y+q[P.lift],z);r.rotation.set(q[P.pitch],yaw,q[P.roll]);r.scale.set(girth(tall),tall,girth(tall));r.updateMatrixWorld(true);return true;
    },
    // Whoever was not drawn this time steps back.
    done(){for(const [w,o] of shown)if(o.used!==frame){o.mesh.visible=false;shown.delete(w);}}
  };
}
