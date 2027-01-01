// A finer sort of person for close by: one skinned body each, made in Blender from MakeHuman's
// CC0 figure (tools and sources in THIRD_PARTY_ASSETS.md), bent by the same 24 numbers as the
// crowd (poses.js). Only a sample so far: it is loaded with ?fine in the address and by nothing else.
import * as THREE from 'three';
import {P,girth} from './poses.js';

const TREE={hips:null,spine:'hips',chest:'spine',neck:'chest',head:'neck',clavL:'chest',armL:'clavL',foreL:'armL',handL:'foreL',clavR:'chest',armR:'clavR',foreR:'armR',handR:'foreR',thighL:'hips',calfL:'thighL',footL:'calfL',thighR:'hips',calfR:'thighR',footR:'calfR'};
// How the modelled body already holds its arms; the poses count from straight down.
const OUT=.13,BENT=.16,X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(0,0,1),a=new THREE.Quaternion(),b=new THREE.Quaternion();
const turn=(bone,first,x,second,y)=>bone.quaternion.copy(a.setFromAxisAngle(second,y)).multiply(b.setFromAxisAngle(first,x));

async function load(name,base){
  const bytes=await (await fetch(base+name+'.bin')).arrayBuffer(),head=new Uint32Array(bytes,0,1)[0],info=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,head)));
  const g=new THREE.BufferGeometry(),part=k=>{const [type,from,n]=info.at[k];return new ({i16:Int16Array,u16:Uint16Array,i8:Int8Array,u8:Uint8Array})[type](bytes,from,n);};
  g.setAttribute('position',new THREE.BufferAttribute(part('position'),3,true));g.setAttribute('normal',new THREE.BufferAttribute(part('normal'),3,true));g.setAttribute('uv',new THREE.BufferAttribute(part('uv'),2,true));
  g.setAttribute('skinIndex',new THREE.BufferAttribute(part('bone'),4));g.setAttribute('skinWeight',new THREE.BufferAttribute(part('weight'),4,true));g.setIndex(new THREE.BufferAttribute(part('index'),1));
  const pic=async (file,space)=>{const t=await new THREE.TextureLoader().loadAsync(base+file);t.colorSpace=space;t.anisotropy=4;t.flipY=true;return t;};
  const [map,normalMap]=await Promise.all([pic(name+'-c.webp',THREE.SRGBColorSpace),pic(name+'-n.webp',THREE.NoColorSpace)]);
  return {info,g,m:new THREE.MeshLambertMaterial({map,normalMap,side:THREE.DoubleSide})};
}
export function makeFine(scene,names,base=new URL('../people/',document.baseURI).href){
  const kinds=new Map(),shown=new Map(),spare=[];let frame=0;
  const ready=Promise.all(names.map(async n=>{const k=await load(n,base);kinds.set(n,k);}));
  function body(name){
    const at=spare.findIndex(o=>o.name===name);if(at>=0)return spare.splice(at,1)[0];
    const {info,g,m}=kinds.get(name),bones={},list=info.bones.map(n=>{const o=new THREE.Bone();o.name=n;bones[n]=o;return o;});
    // The corners are kept as shares of a box; the bones live in metres, so the box is undone first.
    for(const n of info.bones){const p=info.joints[n],q=TREE[n]&&info.joints[TREE[n]];bones[n].position.set(...(q?p.map((v,i)=>v-q[i]):p));if(TREE[n])bones[TREE[n]].add(bones[n]);}
    const mesh=new THREE.SkinnedMesh(g,m),root=new THREE.Group();root.add(bones.hips);root.updateMatrixWorld(true);const unpack=new THREE.Matrix4().makeScale(info.scale,info.scale,info.scale).setPosition(...info.middle);
    mesh.add(root);mesh.bind(new THREE.Skeleton(list),unpack);mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.rotation.order='YXZ';scene.add(mesh,root);return {name,mesh,root,bones,info};
  }
  return {
    ready,range:16,most:12,kinds,has:n=>kinds.has(n),start(){frame++;},
    put(w,name,x,y,z,yaw,q){
      let o=shown.get(w);if(!o){if(shown.size>=this.most)return false;shown.set(w,o=body(name));o.mesh.visible=true;}o.frame=frame;
      const B=o.bones,tall=q[P.tall];
      for(const [S,s] of [['L',-1],['R',1]]){
        const k=S==='L'?P.swingL:P.swingR,out=q[k+2],leg=q[S==='L'?P.legL:P.legR],knee=q[S==='L'?P.kneeL:P.kneeR];
        const lift=Math.max(0,out-.5)*.35;turn(B['clav'+S],X,0,Z,lift*s);turn(B['arm'+S],X,q[k]-.02,Z,(out-OUT-lift)*s);turn(B['fore'+S],X,Math.max(-.1,q[k+1]-BENT),Y,q[k+3]*s);
        turn(B['thigh'+S],X,leg,Z,0);turn(B['calf'+S],X,-knee,Z,0);turn(B['foot'+S],X,Math.max(-.35,Math.min(.45,(knee-leg)*.45)),Z,0);
      }
      turn(B.neck,X,-q[P.nod]*.4,Y,q[P.look]*.35);turn(B.head,X,-q[P.nod]*.6,Y,q[P.look]*.65);turn(B.spine,X,-q[P.bend]*.5,Y,q[P.twist]*.5);turn(B.chest,X,-q[P.bend]*.5,Y,q[P.twist]*.5);
      const r=o.root;r.rotation.order='YXZ';r.position.set(x,y+q[P.lift],z);r.rotation.set(q[P.pitch],yaw,q[P.roll]);r.scale.set(girth(tall),tall,girth(tall));r.updateMatrixWorld(true);return true;
    },
    // Whoever was not drawn this time goes back on the shelf.
    done(){for(const [w,o] of shown)if(o.frame!==frame){o.mesh.visible=false;shown.delete(w);spare.push(o);}},
    get shown(){return shown.size;}
  };
}
