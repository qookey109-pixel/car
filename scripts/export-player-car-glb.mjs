import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {bodyShape,partArrays} from '../src/vehicle/carShape.js';

// GLB copy of the player body in src/vehicle/carShape.js, one named node per part.
export function buildPlayerGLB(){
  const chunks=[],views=[],accessors=[],meshes=[],nodes=[],materials=[];
  let size=0;
  const add=(values,componentType,type,target,extra={})=>{
    const bytes=new Uint8Array(values.buffer),padded=new Uint8Array(Math.ceil(bytes.length/4)*4);padded.set(bytes);
    views.push({buffer:0,byteOffset:size,byteLength:bytes.length,target});chunks.push(padded);size+=padded.length;
    accessors.push({bufferView:views.length-1,componentType,count:values.length/({SCALAR:1,VEC3:3,VEC4:4}[type]),type,...extra});
    return accessors.length-1;
  };
  const finish={paint:[.05,.34],trim:[.1,.62],glass:[.25,.1],lamp:[0,.3],tail:[0,.35]};
  for(const part of bodyShape()){
    let material=materials.findIndex(m=>m.name===part.material);
    if(material<0)material=materials.push({name:part.material,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:finish[part.material][0],roughnessFactor:finish[part.material][1]}})-1;
    // Share identical corners.
    const {position,normal,color}=partArrays(part),seen=new Map(),p=[],n=[],c=[],index=[];
    for(let i=0;i<position.length;i+=3){
      const row=[...position.subarray(i,i+3),...normal.subarray(i,i+3),...color.subarray(i,i+3)],key=row.join();
      if(!seen.has(key)){
        seen.set(key,seen.size);p.push(...row.slice(0,3));n.push(...row.slice(3,6));c.push(...row.slice(6).map(v=>Math.round(v*65535)),65535);
      }
      index.push(seen.get(key));
    }
    const axis=k=>p.filter((_,i)=>i%3===k),positions=new Float32Array(p);
    const attributes={
      POSITION:add(positions,5126,'VEC3',34962,{min:[0,1,2].map(k=>Math.min(...axis(k))),max:[0,1,2].map(k=>Math.max(...axis(k)))}),
      NORMAL:add(new Float32Array(n),5126,'VEC3',34962),
      COLOR_0:add(new Uint16Array(c),5123,'VEC4',34962,{normalized:true})
    };
    meshes.push({name:part.name,primitives:[{attributes,indices:add(new Uint16Array(index),5123,'SCALAR',34963),material}]});
    nodes.push({name:part.name,mesh:meshes.length-1});
  }
  const json=Buffer.from(JSON.stringify({asset:{version:'2.0',generator:'Sanlu Night Run original player body exporter'},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes,materials,accessors,bufferViews:views,buffers:[{byteLength:size}]}));
  const head=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]),out=Buffer.alloc(28+head.length+size);
  [0x46546c67,2,out.length,head.length,0x4e4f534a].forEach((v,i)=>out.writeUInt32LE(v,i*4));head.copy(out,20);
  out.writeUInt32LE(size,20+head.length);out.writeUInt32LE(0x004e4942,24+head.length);
  Buffer.concat(chunks).copy(out,28+head.length);
  return out;
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const output=new URL('../public/models/vehicles/player_car.glb',import.meta.url);
  fs.mkdirSync(new URL('.',output),{recursive:true});
  fs.writeFileSync(output,buildPlayerGLB());
}
