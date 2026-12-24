import * as THREE from 'three';
import * as CANNON from 'cannon-es';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const expStep=(current,target,rate,dt)=>current+(target-current)*(1-Math.exp(-rate*dt));

export class VehicleController{
  constructor(scene,world,assets=null){
    this.assets=assets;
    this.scene=scene;this.world=world;
    this.input={throttle:0,steer:0,handbrake:false,nitro:false};
    this.nitro=0;this.nitroActive=false;this.driftIntensity=0;this.isDrifting=false;
    this.engineForce=1950;this.reverseForce=1450;this.reverseLimit=42;this.maxSteer=.42;
    this._throttleState=0;this._steerState=0;this._nitroBlend=0;
    this.spawn={position:new CANNON.Vec3(0,1.2,24),quaternion:new CANNON.Quaternion()};
    // The drive model and wall handling load right after the menu appears; Game.start waits for them.
    this.driveParams={maxSpeed:60,highSpeedSteer:.36,slipThreshold:3};this.drive={roll:0,steer:0,slip:0,turbo:0,gauge:0,charges:0,boostT:0};this.nitroCharges=0;this.skidMarks=null;this.skidLoading=null;
    // A dropped connection gets one more try before the page reports it.
    const parts=()=>Promise.all([import('./VectorDrive.js'),import('./WallGuard.js'),import('./CarBody.js')]);
    this.ready=parts().catch(()=>new Promise(r=>setTimeout(r,900)).then(parts)).then(([d,w,b])=>{this.dm=d;this.wall=w;Object.assign(this.driveParams,d.DRIVE_DEFAULTS);this.drive=d.driveState();Object.assign(this,b.buildCarBody(this.visualRoot,this.scene,this.assets));this._syncVisuals();});
    this._buildPhysics();this._buildVisual();
  }

  _buildPhysics(){
    const chassisShape=new CANNON.Box(new CANNON.Vec3(.93,.34,1.9));
    this.chassisBody=new CANNON.Body({mass:165,material:new CANNON.Material('car'),position:this.spawn.position.clone()});
    // Keep the body origin slightly below the geometric center. This lowers the effective
    // center of mass without changing the visible sports-car proportions.
    this.chassisBody.addShape(chassisShape,new CANNON.Vec3(0,.12,0));
    this.chassisBody.angularDamping=0;this.chassisBody.linearDamping=0;
    this.chassisBody.allowSleep=false;

    this.vehicle=new CANNON.RaycastVehicle({chassisBody:this.chassisBody,indexRightAxis:0,indexUpAxis:1,indexForwardAxis:2});
    const wheel={
      radius:.37,directionLocal:new CANNON.Vec3(0,-1,0),suspensionStiffness:38,
      suspensionRestLength:.33,frictionSlip:0,dampingRelaxation:2.4,dampingCompression:4.8,
      maxSuspensionForce:100000,rollInfluence:.008,axleLocal:new CANNON.Vec3(-1,0,0),
      chassisConnectionPointLocal:new CANNON.Vec3(),maxSuspensionTravel:.28,customSlidingRotationalSpeed:-28,useCustomSlidingRotationalSpeed:true
    };
    [[-.86,0,-1.25],[.86,0,-1.25],[-.88,0,1.25],[.88,0,1.25]].forEach(([x,y,z])=>{
      wheel.chassisConnectionPointLocal.set(x,y,z);this.vehicle.addWheel({...wheel,chassisConnectionPointLocal:wheel.chassisConnectionPointLocal.clone()});
    });
    this.vehicle.addToWorld(this.world);
  }

  // Lights and glows only; the car itself arrives with CarBody.js.
  _buildVisual(){
    this.visualRoot=new THREE.Group();this.visualRoot.name='PlayerCar';
    // PlaneGeometry faces +Y after the -90° X rotation, so a second transparent back-face
    // pass is unnecessary for the chase camera and only costs another draw call.
    const underMat=new THREE.MeshBasicMaterial({color:0x16dfff,transparent:true,opacity:.16,blending:THREE.AdditiveBlending,depthWrite:false});
    this.underglow=new THREE.Mesh(new THREE.PlaneGeometry(1.8,3.7),underMat);this.underglow.rotation.x=-Math.PI/2;this.underglow.position.y=-.5;
    this.underglowLight=new THREE.PointLight(0x2de8ff,8,7,2);this.underglowLight.position.set(0,-.05,.25);
    this.headlight=new THREE.SpotLight(0xbfefff,34,34,Math.PI*.18,.72,1.4);this.headlight.position.set(0,.34,-2.2);this.headlight.castShadow=false;this.headlightTarget=new THREE.Object3D();this.headlightTarget.position.set(0,-.35,-16);this.headlight.target=this.headlightTarget;
    this.nitroGlow=new THREE.Mesh(new THREE.BoxGeometry(.58,.07,.2),new THREE.MeshStandardMaterial({color:0x6bf7ff,emissive:0x28dfff,emissiveIntensity:3.2,roughness:.28}));this.nitroGlow.position.set(0,-.36,2.06);this.nitroGlow.visible=false;
    this.visualRoot.add(this.underglow,this.underglowLight,this.headlight,this.headlightTarget,this.nitroGlow);
    this.scene.add(this.visualRoot);
    // Per-wheel transforms, kept separate from the instanced batches that draw them.
    this.wheelMeshes=Array.from({length:4},()=>new THREE.Group());
    this.wheelInstances=[];this._wheelDummy=new THREE.Object3D();
    this._syncVisuals();
  }

  setInput(next){Object.assign(this.input,next);this.input.brakeOnly=Boolean(next.brakeOnly)}
  resetDriveParams(){Object.assign(this.driveParams,this.dm?.DRIVE_DEFAULTS);}
  ensureSkids(){return this.skidLoading??=import('./SkidMarks.js').then(({SkidMarks})=>this.skidMarks=new SkidMarks(this.scene)).catch(()=>{this.skidLoading=null;return null;});}

  _stabilityAssist(dt,speed){
    const grounded=this.vehicle.wheelInfos.reduce((n,w)=>n+(w.isInContact?1:0),0);
    if(grounded<2)return;

    const up=new CANNON.Vec3(0,1,0);this.chassisBody.quaternion.vmult(up,up);
    // Only assist a car that is still broadly upright. Once genuinely overturned, Reset
    // remains the deliberate recovery action rather than an invisible auto-teleport.
    if(up.y>.2){
      const worldUp=new CANNON.Vec3(0,1,0),axis=new CANNON.Vec3();
      up.cross(worldUp,axis);
      const assist=clamp(speed/45,.35,1)*this.chassisBody.mass*7.5;
      axis.scale(assist,axis);this.chassisBody.torque.vadd(axis,this.chassisBody.torque);
    }

    // Damp roll/pitch without suppressing yaw. This is a simcade anti-roll layer and is
    // intentionally strongest on the ground, where Safari testing exposed traction-roll.
    const damp=clamp(1-2.5*dt,.78,1);
    this.chassisBody.angularVelocity.x=clamp(this.chassisBody.angularVelocity.x*damp,-2.1,2.1);
    this.chassisBody.angularVelocity.z=clamp(this.chassisBody.angularVelocity.z*damp,-2.1,2.1);
  }

  update(dt,syncVisuals=true){
    dt=clamp(Number.isFinite(dt)?dt:1/60,1/240,1/20);
    if(!this.dm){if(syncVisuals)this._syncVisuals();return;}
    const body=this.chassisBody,q=body.quaternion;
    this.wall.respond(this);
    const upY=1-2*(q.x*q.x+q.z*q.z);
    const heading=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z));
    const grounded=this.vehicle.wheelInfos.filter(w=>w.isInContact).length>=2&&upY>.35;
    const next=this.dm.driveStep({...this.drive,vx:body.velocity.x,vz:body.velocity.z,yaw:heading},this.input,this.driveParams,dt);
    // Suspension and collision are still Cannon's. Only the planar tyre/engine layer
    // is replaced; never teleport the chassis or override its vertical velocity.
    if(grounded){
      body.velocity.x=next.vx;body.velocity.z=next.vz;body.angularVelocity.y=next.yawRate;
      this.drive=next;
    }else{
      this.drive={...this.drive,steer:next.steer,roll:next.roll,slip:0,turbo:Math.max(0,this.drive.turbo-dt),boostT:Math.max(0,this.drive.boostT-dt),drifting:false,driftCharge:0,nitroHeld:!!this.input.nitro,thr:this.input.throttle};
    }
    this.wall.predict(this,dt);
    this._steerState=this.drive.steer;
    const speed=Math.hypot(body.velocity.x,body.velocity.z);
    const steer=this._steerState*this.maxSteer*(1-(1-this.driveParams.highSpeedSteer)*clamp(speed/this.driveParams.maxSpeed,0,1));
    this.vehicle.setSteeringValue(steer,0);this.vehicle.setSteeringValue(steer,1);
    for(let i=0;i<4;i++){this.vehicle.applyEngineForce(0,i);this.vehicle.setBrake(0,i);this.vehicle.wheelInfos[i].frictionSlip=0;}
    // HUD bar: the drift gauge, or the time left while a nitro charge burns.
    this.nitroActive=this.drive.boostT>0;this.nitroCharges=this.drive.charges;
    this.nitro=this.nitroActive?this.drive.boostT/this.driveParams.boostTime:this.drive.gauge;
    this._nitroBlend=expStep(this._nitroBlend,this.nitroActive||this.drive.turbo>0?1:0,6,dt);
    this.nitroGlow.visible=this._nitroBlend>.04;
    this.underglow.material.opacity=.16+.07*this._nitroBlend;
    this._stabilityAssist(dt,speed*3.6);
    this.driftIntensity=clamp((this.drive.slip-.9)/6.5,0,1)*clamp(speed*3.6/50,0,1);
    this.isDrifting=grounded&&speed*3.6>26&&this.driftIntensity>.08&&(this.input.handbrake||Math.abs(this._steerState)>.5);
    const marking=grounded&&this.drive.slip>this.driveParams.slipThreshold;
    if(marking&&!this.skidMarks&&!this.skidLoading)this.ensureSkids();
    this.skidMarks?.sample(this.vehicle.wheelInfos,marking);
    
    // Standalone fixed-step probes keep their original API. The game loop
    // synchronizes after all physics substeps, not once per substep.
    if(syncVisuals)this._syncVisuals();
  }

  _syncVisuals(){
    const p=this.chassisBody.position,q=this.chassisBody.quaternion;
    this.visualRoot.position.set(p.x,p.y,p.z);this.visualRoot.quaternion.set(q.x,q.y,q.z,q.w);this.visualRoot.rotateZ(this.drive.roll);
    for(let i=0;i<4;i++){
      const wheel=this.vehicle.wheelInfos[i],contact=wheel.isInContact;
      this.vehicle.updateWheelTransform(i);wheel.isInContact=contact;const t=wheel.worldTransform,compat=this.wheelMeshes[i];
      compat.position.set(t.position.x,t.position.y,t.position.z);compat.quaternion.set(t.quaternion.x,t.quaternion.y,t.quaternion.z,t.quaternion.w);
      this._wheelDummy.position.copy(compat.position);this._wheelDummy.quaternion.copy(compat.quaternion);this._wheelDummy.scale.set(1,1,1);this._wheelDummy.updateMatrix();
      this.wheelInstances.forEach(mesh=>mesh.setMatrixAt(i,this._wheelDummy.matrix));
    }
    this.wheelInstances.forEach(mesh=>{mesh.instanceMatrix.needsUpdate=true});
  }

  reset(position={x:0,y:1.2,z:24},yaw=0){
    this.chassisBody.position.set(position.x,position.y,position.z);this.chassisBody.velocity.setZero();this.chassisBody.angularVelocity.setZero();
    this.chassisBody.quaternion.setFromEuler(0,yaw,0);this.chassisBody.force.setZero();this.chassisBody.torque.setZero();
    this.drive=this.dm?.driveState()??this.drive;this._wallHit=null;this.nitroCharges=0;this.skidMarks?.clear();this.vehicle.currentVehicleSpeedKmHour=0;this.nitro=0;this._throttleState=0;this._steerState=0;this._nitroBlend=0;this.nitroActive=false;
    this.input={throttle:0,steer:0,handbrake:false,nitro:false};
  }

  get speedKmh(){return Math.abs(this.vehicle.currentVehicleSpeedKmHour||0)}
  get position(){return this.chassisBody.position}
  get quaternion(){return this.chassisBody.quaternion}
  get velocity(){return this.chassisBody.velocity}
}
