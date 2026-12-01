import * as THREE from 'three';

// Keep the existing material objects as palette/opacity authorities, but draw
// the three flat road marking layers in one vertex-color/alpha geometry.
export class RoadMarkBatch{
  constructor(city,materials){
    this.sources=['edge','dash','cross'].map(key=>{
      const material=materials[key];
      return city.group.children.find(o=>o.isInstancedMesh&&o.material===material);
    });
    if(this.sources.some(s=>!s))throw new Error('Missing road mark source');
    const positions=[],indices=[],ranges=[];
    const p=new THREE.Vector3(),matrix=new THREE.Matrix4();
    for(const source of this.sources){
      const geo=source.geometry,attr=geo.getAttribute('position'),idx=geo.index;
      const start=positions.length/3;
      for(let i=0;i<source.count;i++){
        source.getMatrixAt(i,matrix);
        const offset=positions.length/3;
        for(let j=0;j<attr.count;j++){
          p.fromBufferAttribute(attr,j).applyMatrix4(matrix);positions.push(p.x,p.y,p.z);
        }
        for(let j=0;j<idx.count;j++)indices.push(offset+idx.getX(j));
      }
      ranges.push({material:source.material,start,end:positions.length/3});
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setIndex(indices);
    geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(positions.length/3*4),4));
    geometry.computeBoundingSphere();
    this.ranges=ranges;
    this.mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:0xffffff,vertexColors:true,transparent:true,depthWrite:true}));
    this.mesh.name='RoadMarkColorBatch';
    this.syncColors();
    this.sources.forEach(s=>s.visible=false);
    city.group.add(this.mesh);
  }
  syncColors(){
    const attr=this.mesh.geometry.getAttribute('color');
    for(const {material,start,end} of this.ranges){
      const c=material.color;
      for(let i=start;i<end;i++)attr.setXYZW(i,c.r,c.g,c.b,material.opacity);
    }
    attr.needsUpdate=true;
  }
  snapshot(){
    return {sourceCount:this.sources.length,activeBatches:this.mesh.visible?1:0,sourceHidden:this.sources.every(s=>!s.visible),vertices:this.mesh.geometry.getAttribute('position').count,triangles:this.mesh.geometry.index.count/3};
  }
}
