// Many different bodies drawn in one go. Every body has a stretch of one big mesh to itself
// (its corners, and lists of triangles for near, further and far away); a small table in a
// texture says where each of them is and how it is bent, and the list that is drawn holds only
// the bodies in view. When somebody new comes by, only their stretch is written again.
import * as THREE from 'three';

// slots: how many bodies at once; room: corners each may have; cols: texels a body in the table;
// most: triangles drawn at once.
export function makePool(scene,{slots,room,cols,most,name}){
  const n=slots*room,g=new THREE.BufferGeometry(),attr=(key,list,size,norm=false)=>{const a=new THREE.BufferAttribute(list,size,norm).setUsage(THREE.DynamicDrawUsage);g.setAttribute(key,a);return a;};
  const pos=attr('position',new Float32Array(n*3),3),nor=attr('normal',new Int8Array(n*4),4,true),col=attr('color',new Uint8Array(n*4),4,true),who=attr('person',new Uint16Array(n*2),2);
  for(let s=0;s<slots;s++)for(let i=0;i<room;i++)who.array[(s*room+i)*2]=s;
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(most*3),1).setUsage(THREE.DynamicDrawUsage));g.setDrawRange(0,0);
  // A plain texture with numbers in it, one row a body.
  const data=new Float32Array(cols*4*slots),table=new THREE.Texture({data,width:cols,height:slots});table.isDataTexture=true;
  Object.assign(table,{format:THREE.RGBAFormat,type:THREE.FloatType,magFilter:THREE.NearestFilter,minFilter:THREE.NearestFilter,generateMipmaps:false,flipY:false,unpackAlignment:1});
  const lists=Array(slots).fill(null);let mesh=null,last='';
  return {
    free(){mesh?.customDepthMaterial?.dispose();g.dispose();table.dispose();},
    data,table,cols,lists,get mesh(){return mesh;},
    use(material){mesh=new THREE.Mesh(g,material);mesh.frustumCulled=false;mesh.name=name;mesh.visible=false;scene.add(mesh);return mesh;},
    // body: {position, normal (4 each), color (4 each), joint (one each, or none), lists}.
    set(slot,body){
      const at=slot*room,c=body.position.length/3;if(c>room)throw new Error(`${name}: ${c} corners, room for ${room}`);
      pos.array.set(body.position,at*3);nor.array.set(body.normal,at*4);col.array.set(body.color,at*4);if(body.joint)for(let i=0;i<c;i++)who.array[(at+i)*2+1]=body.joint[i];
      for(const [a,size] of [[pos,3],[nor,4],[col,4],...(body.joint?[[who,2]]:[])]){a.addUpdateRange(at*size,c*size);a.needsUpdate=true;}
      lists[slot]=body.lists.map(l=>Uint32Array.from(l,i=>i+at));last='';
    },
    count:(slot,level)=>lists[slot][Math.min(level,lists[slot].length-1)].length/3,
    // shown: [slot, level] of everybody in view.
    draw(shown){
      table.needsUpdate=true;mesh.visible=shown.length>0;const key=shown.join();if(key===last)return;last=key;
      const index=g.index;let k=0;for(const [slot,level] of shown){const l=lists[slot][Math.min(level,lists[slot].length-1)];if(k+l.length>index.array.length)break;index.array.set(l,k);k+=l.length;}
      index.clearUpdateRanges();index.addUpdateRange(0,k);index.needsUpdate=true;g.setDrawRange(0,k);
    }
  };
}
