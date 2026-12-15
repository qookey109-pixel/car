import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export function addImportedBuildings(scene,data){
  if(data.schema!=='car-sanlu-visual-v1'||data.license!=='ODbL-1.0'||!Array.isArray(data.buildings))throw Error('Invalid imported visual layer');
  const geometries=[];
  for(const building of data.buildings){
    if(building.ring.length<3||!Number.isFinite(building.height)||building.height<2||building.height>80)throw Error('Invalid footprint');
    const shape=new THREE.Shape(building.ring.map(([x,z])=>new THREE.Vector2(x,-z)));
    const g=new THREE.ExtrudeGeometry(shape,{depth:building.height,bevelEnabled:false,steps:1});
    g.rotateX(-Math.PI/2);geometries.push(g);
  }
  if(geometries.length){
    const merged=mergeGeometries(geometries,false);
    geometries.forEach(g=>g.dispose());
    if(!merged)throw Error('Building geometry merge failed');
    const mesh=new THREE.Mesh(merged,new THREE.MeshLambertMaterial({color:0xd6c7b1}));
    mesh.name='AlephOsmFootprints';scene.add(mesh);
  }
  return {count:data.buildings.length,stats:data.stats};
}
