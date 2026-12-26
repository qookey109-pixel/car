// Small pictures of each ride for the chooser, drawn once with the game's own renderer.
import * as THREE from 'three';

export function makePortraits(renderer,scene,rides,car){
  const W=320,H=200,done=new Map();
  function draw(id){
    const stage=new THREE.Scene(),eye=new THREE.PerspectiveCamera(30,W/H,.1,40),target=new THREE.WebGLRenderTarget(W,H,{samples:4,colorSpace:THREE.SRGBColorSpace}),sun=new THREE.DirectionalLight(0xffffff,3);
    stage.background=new THREE.Color(0x3c4c56);sun.position.set(-4,6,-5);stage.add(new THREE.HemisphereLight(0xffffff,0x8a8274,2.2),sun);
    const floor=new THREE.Mesh(new THREE.CircleGeometry(3.4,40),new THREE.MeshLambertMaterial({color:0x56666f}));floor.rotation.x=-Math.PI/2;stage.add(floor);
    let subject;
    if(id==='car'){
      subject=new THREE.Group();const twin=car.visualRoot.clone();twin.position.set(0,0,0);twin.quaternion.identity();twin.traverse(o=>{if(o.isLight||o.name==='BrakeLights')o.visible=false;});twin.children.forEach((o,i)=>{o.visible=rides.own.includes(car.visualRoot.children[i]);});
      const lift=car.wheelMeshes.length?.62:0;twin.position.y=lift;subject.add(twin);
      const p=car.chassisBody.position,q=new THREE.Quaternion().copy(car.chassisBody.quaternion).invert(),m=new THREE.Matrix4();
      for(const mesh of car.wheelInstances){const w=mesh.clone();w.visible=true;for(let i=0;i<4;i++){mesh.getMatrixAt(i,m);const at=new THREE.Vector3(),r=new THREE.Quaternion(),s=new THREE.Vector3();m.decompose(at,r,s);at.sub(p).applyQuaternion(q);r.premultiply(q);w.setMatrixAt(i,m.compose(at.add(new THREE.Vector3(0,lift+.05,0)),r,s));}subject.add(w);}
    }else{const model=rides.build(id);model.pose?.(1,{});subject=model.group.clone();subject.visible=true;subject.position.set(0,0,0);subject.rotation.set(0,0,0);subject.traverse(o=>{if(o!==subject&&o.rotation.z)o.rotation.z=0;});}
    stage.add(subject);
    const big=id==='car'||id==='van',far=id==='van'?10.6:big?9.4:id==='skate'?4.7:5.4;eye.position.set(-far*.62,far*.27+.5,-far*.72);eye.lookAt(0,id==='van'?1.05:big?.55:.78,0);
    const before=renderer.getRenderTarget();renderer.setRenderTarget(target);renderer.render(stage,eye);
    const px=new Uint8Array(W*H*4);renderer.readRenderTargetPixels(target,0,0,W,H,px);renderer.setRenderTarget(before);target.dispose();
    const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const g=canvas.getContext('2d'),image=g.createImageData(W,H);
    for(let y=0;y<H;y++)image.data.set(px.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4);g.putImageData(image,0,0);return canvas;
  }
  return {get(id){if(!done.has(id))try{done.set(id,draw(id));}catch{done.set(id,null);}return done.get(id);}};
}
