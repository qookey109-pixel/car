// Builds the meshes for carShape.js. Loaded after the menu appears (see
// VehicleController.ready) so the car adds nothing to the first load.
import * as THREE from 'three';
import {batchFixedBody} from './FixedBodyBatch.js';
import {bodyShape,partArrays,wheelShape} from './carShape.js';

function geometry(part){
  const g=new THREE.BufferGeometry();
  for(const [name,values] of Object.entries(partArrays(part)))g.setAttribute(name,new THREE.BufferAttribute(values,3));
  return g;
}

export function buildCarBody(root,scene,assets=null){
  const vertexColors=true;
  const materials={
    paint:new THREE.MeshPhysicalMaterial({vertexColors,metalness:.05,roughness:.34,clearcoat:.9,clearcoatRoughness:.12}),
    trim:new THREE.MeshStandardMaterial({vertexColors,metalness:.1,roughness:.62}),
    glass:new THREE.MeshStandardMaterial({vertexColors,metalness:.25,roughness:.1}),
    lamp:new THREE.MeshStandardMaterial({color:0xfff0c8,emissive:0xffe2a0,emissiveIntensity:1.5,roughness:.3}),
    tail:new THREE.MeshStandardMaterial({color:0xd8202a,emissive:0xff1a26,emissiveIntensity:.9,roughness:.35})
  };
  const parts={};
  for(const part of bodyShape()){
    const mesh=new THREE.Mesh(geometry(part),materials[part.material]);
    mesh.name=part.name;
    // One shadow setting per material, so each material stays a single draw call.
    mesh.castShadow=part.material==='paint';mesh.receiveShadow=part.material==='paint';
    parts[part.name]=mesh;root.add(mesh);
  }
  assets?.applyPlayerBody(parts);
  const bodyBatch=batchFixedBody(root,new Set(root.children.filter(node=>!parts[node.name])));

  const tyre=new THREE.MeshStandardMaterial({vertexColors,roughness:.75,metalness:.05});
  const rim=new THREE.MeshStandardMaterial({vertexColors,roughness:.32,metalness:.35});
  const wheelInstances=wheelShape().map((part,i)=>{
    const mesh=new THREE.InstancedMesh(geometry(part),i?rim:tyre,4);
    mesh.name=['PlayerTires','PlayerRims','PlayerHubs'][i];mesh.castShadow=i===0;mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);
    return mesh;
  });
  return {bodyBatch,wheelInstances};
}
