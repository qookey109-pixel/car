import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Merge only opaque fixed meshes with the same material, shadow flags and
// render order. Keep authored nodes as non-rendering source slots for GLB QA.
export function batchFixedBody(root,exclude){
  const groups=new Map();
  for(const node of root.children){
    const m=node.material;
    if(!node.isMesh||exclude.has(node)||!m||Array.isArray(m)||m.transparent||node.instanceColor||node.isSkinnedMesh)continue;
    const key=[m.uuid,node.castShadow,node.receiveShadow,node.renderOrder].join(':');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(node);
  }
  let sourceDraws=0,batchDraws=0;
  const instance=new THREE.Matrix4(),matrix=new THREE.Matrix4();
  for(const nodes of groups.values()){
    if(nodes.length<2)continue;
    const pieces=[];
    for(const node of nodes){
      node.updateMatrix();
      const count=node.isInstancedMesh?node.count:1;
      for(let i=0;i<count;i++){
        if(node.isInstancedMesh){node.getMatrixAt(i,instance);matrix.multiplyMatrices(node.matrix,instance)}
        else matrix.copy(node.matrix);
        pieces.push(node.geometry.clone().applyMatrix4(matrix));
      }
    }
    const merged=mergeGeometries(pieces,false);
    pieces.forEach(g=>g.dispose());
    if(!merged)continue;
    const first=nodes[0],batch=new THREE.Mesh(merged,first.material);
    batch.name='FixedBodyBatch:'+first.material.uuid;
    batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;batch.renderOrder=first.renderOrder;
    merged.computeBoundingBox();merged.computeBoundingSphere();
    nodes.forEach(node=>{node.visible=false});
    root.add(batch);
    sourceDraws+=nodes.length;batchDraws++;
  }
  return {profile:'fixed-body-batch-v1',sourceDraws,batchDraws,savedDraws:sourceDraws-batchDraws};
}
