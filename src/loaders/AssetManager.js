import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const MODEL_PATH='models/vehicles/player_car.glb';
// Upper bound for one part; each part is also held to the triangle count it replaces.
const MAX_PART_TRIANGLES=400;
const triangleCount=g=>(g.index?.count??g.attributes.position.count)/3;
const close=(a,b)=>a.distanceTo(b)<1e-4;

export class AssetManager{
  constructor(){
    this.profile='glb-assets-v1';
    this.state='pending';
    this.reason=null;
    this.parts=null;
    this.appliedParts=0;
    this.promise=null;
  }

  prepare(){
    if(!this.promise)this.promise=this._prepare();
    return this.promise;
  }

  async _prepare(){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),4000);
    try{
      const url=new URL(MODEL_PATH,document.baseURI);
      const response=await fetch(url,{signal:controller.signal});
      if(!response.ok)throw new Error('Model HTTP '+response.status);
      const bytes=await response.arrayBuffer();
      if(bytes.byteLength<20||bytes.byteLength>512*1024)throw new Error('Unexpected GLB size');
      const header=new DataView(bytes);
      if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||header.getUint32(8,true)!==bytes.byteLength)throw new Error('Invalid GLB header');
      const gltf=await new GLTFLoader().parseAsync(bytes,new URL('.',url).href);
      const parts=new Map();
      gltf.scene.traverse(node=>{
        if(!node.isMesh)return;
        if(parts.has(node.name)||node.isSkinnedMesh||node.isInstancedMesh||Array.isArray(node.material)||node.parent!==gltf.scene)throw new Error('Unexpected model part: '+node.name);
        const geom=node.geometry;
        if(!geom?.attributes?.position||!geom.attributes.normal||!geom.attributes.color||!geom.index||triangleCount(geom)>MAX_PART_TRIANGLES)throw new Error('Invalid body geometry: '+node.name);
        geom.computeBoundingBox();
        parts.set(node.name,node);
      });
      if(!parts.size)throw new Error('Empty player body');
      this.parts=parts;
      this.state='ready';
    }catch(e){
      this.state='fallback';this.reason=String(e?.message||e);
    }finally{clearTimeout(timer)}
    return this;
  }

  applyPlayerBody(targets){
    if(this.state!=='ready')return false;
    try{
      // Validate all slots before changing anything. Preserve the original material,
      // object, shadow flags, transforms, physics and wheel/lighting systems.
      const names=Object.keys(targets);
      if(this.parts.size!==names.length)throw new Error('Incomplete player body');
      const pairs=names.map(name=>{
        const target=targets[name],source=this.parts.get(name);
        if(!target||!source)throw new Error('Missing part '+name);
        target.geometry.computeBoundingBox();
        const old=target.geometry.boundingBox,next=source.geometry.boundingBox;
        if(!close(old.min,next.min)||!close(old.max,next.max)||
          !close(target.position,source.position)||!close(target.scale,source.scale)||
          1-Math.abs(target.quaternion.dot(source.quaternion))>1e-6||
          triangleCount(source.geometry)>triangleCount(target.geometry))throw new Error('Part contract mismatch: '+name);
        return [target,source];
      });
      for(const [target,source] of pairs){
        const previous=target.geometry;
        target.geometry=source.geometry;
        previous.dispose();
      }
      this.appliedParts=pairs.length;this.state='loaded';return true;
    }catch(e){
      this.state='fallback';this.reason=String(e?.message||e);return false;
    }
  }

  snapshot(){
    return {profile:this.profile,modelPath:MODEL_PATH,state:this.state,reason:this.reason,appliedParts:this.appliedParts};
  }
}
