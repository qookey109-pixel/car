import * as THREE from 'three';
import * as CANNON from 'cannon-es';

// Added parts exist only for the fictional circuit. The old course world is untouched.
export function addDrivableBridge(city){
  const group=new THREE.Group();group.name='DrivableTaipeiBridgeCircuit';group.visible=false;city.group.add(group);
  const bodies=[], asphalt=new THREE.MeshStandardMaterial({color:0x253a50,roughness:.78});
  const boxes=new THREE.BoxGeometry(1,1,1);
  const paintMat=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  const obj=new THREE.Object3D();
  function solid(x,y,z,w,h,d,rx=0){
    const b=new CANNON.Body({mass:0,shape:new CANNON.Box(new CANNON.Vec3(w/2,h/2,d/2)),position:new CANNON.Vec3(x,y,z)});
    b.quaternion.setFromAxisAngle(new CANNON.Vec3(1,0,0),rx);bodies.push(b);return b;
  }
  function ramp(z,sign){
    const slope=Math.atan2(.805,14),h=.20,w=17.8,d=Math.hypot(.805,14);
    const surface=.03+.805/2,center=surface-Math.cos(slope)*h/2;
    const mesh=new THREE.Mesh(boxes,asphalt);mesh.position.set(0,center,z);mesh.scale.set(w,h,d);mesh.rotation.x=slope*sign;mesh.receiveShadow=true;group.add(mesh);
    solid(0,center,z,w,h,d,slope*sign);
  }
  solid(0,.46,-244,19,.75,96);
  ramp(-189,1);ramp(-299,-1);
  for(const x of [-9.2,9.2])solid(x,1.15,-244,.28,1.05,96);
  // Replace only the north wall. The two remaining pieces preserve the built city boundary.
  solid(-112,3,-215,206,6,2);solid(112,3,-215,206,6,2);
  solid(0,3,-350,430,6,2);
  // The far bank is a stylized circuit plaza (not real drivable street geometry).
  const plaza=new THREE.Mesh(boxes,asphalt);plaza.position.set(23,.009,-316);plaza.scale.set(97,.033,48);plaza.receiveShadow=true;group.add(plaza);
  const marks=[];
  const mark=(x,y,z,w,h,d,c,yaw=0)=>marks.push([x,y,z,w,h,d,c,yaw]);
  // Painted arrows are cosmetic and batch with the existing bridge paint.
  // Forward is local -Z; wing stripes deliberately point along the lane.
  const guides=[];
  function guide(x,y,z,yaw,color,fold=false){
    guides.push({x,z,yaw,fold});
    const c=Math.cos(yaw),s=Math.sin(yaw);
    function stroke(lx,lz,w,length,angle){
      const px=x+c*lx+s*lz, pz=z-s*lx+c*lz;
      mark(px,y,pz,w+.23,.018,length+.23,0x162a3d,yaw+angle);
      mark(px,y+.012,pz,w,.017,length,color,yaw+angle);
    }
    // Chevron first, plus a second chevron on the tighter return approach.
    for (const offset of fold ? [0,1.23] : [0]){
      stroke(-.56,offset+.18,.31,1.66,-.8);
      stroke(.56,offset+.18,.31,1.66,.8);
    }
    if(!fold)stroke(0,.94,.25,1.35,0);
  }
  const mint=0x5ef2d5, amber=0xffb468;
  for(const z of [-148,-160,-172])guide(4.8,.052,z,0,mint);
  for(const x of [19,33,47])guide(x,.052,-326,-Math.PI/2,mint,true);
  for(const x of [42,27,12])guide(x,.052,-302,Math.PI/2,amber,true);
  for(const z of [-274,-258,-236])guide(-4.8,.859,z,Math.PI,amber);
  group.userData.guides=guides;
  for(let z=-201;z>=-289;z-=5){
    mark(0,.845,z,.22,.018,2.4,0xffe4aa);
    mark(-8.4,.845,z,.32,.018,3.6,0xffab63);
    mark(8.4,.845,z,.32,.018,3.6,0x5ef2d5);
  }
  for(const z of [-326,-302])for(let x=-5;x<=62;x+=5)mark(x,.042,z,.22,.018,2.9,0xffe4aa);
  for(const x of [-4.8,4.8])for(const z of [-202,-286]){
    const c=x<0?0xffab63:0x5ef2d5;
    for(let i=0;i<3;i++)mark(x+(i-1)*.25,.87,z-(i===1?.6:0),.2,.018,.7,c);
  }
  const paint=new THREE.InstancedMesh(boxes,paintMat,marks.length);
  paint.name='BridgeGuidePaint';
  marks.forEach(([x,y,z,w,h,d,c,yaw],i)=>{
    obj.position.set(x,y,z);obj.rotation.y=yaw;obj.scale.set(w,h,d);obj.updateMatrix();paint.setMatrixAt(i,obj.matrix);paint.setColorAt(i,new THREE.Color(c));
  });
  paint.instanceMatrix.needsUpdate=true;paint.instanceColor.needsUpdate=true;paint.computeBoundingSphere();group.add(paint);

  function bankSign(lines,x,z){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=176;
    const ctx=canvas.getContext('2d');if(!ctx)return;
    ctx.fillStyle='#0d2540';ctx.fillRect(0,0,512,176);
    ctx.strokeStyle='#ffcf7a';ctx.lineWidth=8;ctx.strokeRect(7,7,498,162);
    ctx.fillStyle='#fff7e2';ctx.textAlign='center';ctx.font='bold 58px system-ui, sans-serif';ctx.fillText(lines[0],256,78);
    ctx.font='bold 36px system-ui, sans-serif';ctx.fillText(lines[1],256,135);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(8,2.75),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,toneMapped:false}));
    sign.position.set(x,4.1,z);group.add(sign);
  }
  bankSign(['三重','重新路'],13,-183);
  bankSign(['大同','民權西路・延平北路'],13,-312);

  let active=false;
  return function setActive(next){
    if(next===active)return;
    active=next;group.visible=active;
    if(active){
      city.physics.removeBody(city.northBoundary);
      for(const b of bodies)city.physics.addBody(b);
    }else{
      for(const b of bodies)city.physics.removeBody(b);
      city.physics.addBody(city.northBoundary);
    }
    city.physics.broadphase.dirty=true;
  };
}
