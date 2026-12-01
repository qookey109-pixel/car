import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
// Reproducible source for the existing 11 fixed player-body parts. Not a new car design.
function buildPlayerGLB(){
  const parts=[
    ['Body',[1.9,.5,3.62],[0,.08,0],0,0,[1,1,1]],
    ['Shoulder',[1.98,.22,2.42],[0,.34,.03],0,1,[1,1,1]],
    ['Nose',[1.72,.24,1.12],[0,.34,-1.48],-.075,0,[1,1,1]],
    ['Hood',[1.46,.08,1.18],[0,.49,-1.02],-.04,1,[1,1,1]],
    ['Cabin',[1.44,.5,1.52],[0,.69,.1],0,3,[1,.92,1]],
    ['Roof',[1.28,.07,.9],[0,.95,.14],0,2,[1,1,1]],
    ['CenterStripe',[.16,.025,2.72],[0,.54,-.2],0,4,[1,1,1]],
    ['Splitter',[1.82,.08,.32],[0,-.18,-1.84],0,2,[1,1,1]],
    ['RearDiffuser',[1.75,.1,.32],[0,-.16,1.82],0,2,[1,1,1]],
    ['Wing',[1.72,.07,.36],[0,.68,1.61],0,2,[1,1,1]],
    ['TailBar',[1.5,.055,.07],[0,.3,1.9],0,5,[1,1,1]]
  ];
  const faces=[
    [[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],
    [[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]],
    [[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]]
  ];
  const data=[],views=[],accessors=[],meshes=[],nodes=[];
  const add=(values,componentType,type,target,min,max)=>{
    while(data.length%4)data.push(0);
    const offset=data.length,bytes=componentType===5126?4:2;
    const buf=new ArrayBuffer(values.length*bytes),dv=new DataView(buf);
    values.forEach((v,i)=>componentType===5126?dv.setFloat32(i*bytes,v,true):dv.setUint16(i*bytes,v,true));
    for(const b of new Uint8Array(buf))data.push(b);
    const view=views.length;views.push({buffer:0,byteOffset:offset,byteLength:buf.byteLength,target});
    const acc={bufferView:view,componentType,count:values.length/({SCALAR:1,VEC2:2,VEC3:3}[type]),type};
    if(min)acc.min=min;if(max)acc.max=max;accessors.push(acc);return accessors.length-1;
  };
  const linear=c=>{const v=c/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};
  const material=(name,hex,metallicFactor,roughnessFactor,alpha=1)=>({name,pbrMetallicRoughness:{baseColorFactor:[linear((hex>>16)&255),linear((hex>>8)&255),linear(hex&255),alpha],metallicFactor,roughnessFactor},...(alpha<1?{alphaMode:'BLEND'}:{})});
  const materials=[material('Blue paint',0x1688ff,.68,.22),material('Dark blue paint',0x0757b5,.66,.24),material('Dark trim',0x080d14,.72,.28),material('Tinted cabin',0x0b2946,.12,.08,.86),material('Cyan stripe',0x58ecff,0,.5,.9),material('Red tail lamp',0xff5870,0,.28)];
  for(const [name,size,translation,rx,mat,scale] of parts){
    const pos=[],norm=[],uv=[],idx=[];
    for(const [n,u,v] of faces){
      const start=pos.length/3;
      for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        for(let k=0;k<3;k++)pos.push((n[k]+a*u[k]+b*v[k])*size[k]/2);
        norm.push(...n);uv.push((a+1)/2,(b+1)/2);
      }
      idx.push(start,start+1,start+2,start,start+2,start+3);
    }
    const attrs={POSITION:add(pos,5126,'VEC3',34962,size.map(x=>-x/2),size.map(x=>x/2)),NORMAL:add(norm,5126,'VEC3',34962),TEXCOORD_0:add(uv,5126,'VEC2',34962)};
    meshes.push({name,primitives:[{attributes:attrs,indices:add(idx,5123,'SCALAR',34963,[0],[23]),material:mat}]});
    nodes.push({name,mesh:meshes.length-1,translation,rotation:[Math.sin(rx/2),0,0,Math.cos(rx/2)],scale});
  }
  while(data.length%4)data.push(0);
  const json=JSON.stringify({asset:{version:'2.0',generator:'Sanlu Night Run original player body exporter'},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes,materials,accessors,bufferViews:views,buffers:[{byteLength:data.length}]});
  const jsonBytes=Array.from(json,c=>c.charCodeAt(0));while(jsonBytes.length%4)jsonBytes.push(32);
  const out=new Uint8Array(12+8+jsonBytes.length+8+data.length),dv=new DataView(out.buffer);
  dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,out.length,true);
  dv.setUint32(12,jsonBytes.length,true);dv.setUint32(16,0x4e4f534a,true);out.set(jsonBytes,20);
  const offset=20+jsonBytes.length;dv.setUint32(offset,data.length,true);dv.setUint32(offset+4,0x004e4942,true);out.set(data,offset+8);
  return out;
}
const output=new URL('../public/models/vehicles/player_car.glb',import.meta.url);
fs.mkdirSync(new URL('.',output),{recursive:true});
fs.writeFileSync(fileURLToPath(output),buildPlayerGLB());
