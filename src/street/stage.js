// Builds one district (scenery, walls, street life) and takes it down again, so the
// player can change place or mode without reloading the page.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import {distanceToSegment} from '../sanchong/courses.js';
import {bounds,colliders,inside} from '../sanchong/layout.js';
import {buildStreetScene} from '../sanchong/StreetScene.js';
import {buildTown} from './town.js';
import {buildAgents,placeSignals} from './agents.js';

export function buildStage(scene,physics,district,{courseId,open,touch}){
  const group=new THREE.Group(),{course,roads,circuit}=district.load(courseId);
  const layout=district.layout(roads,circuit,{open}),area=bounds(layout),viewRange=touch?district.touchRange:150;
  const life=buildTown(layout,{vehicles:touch?20:34,people:touch?30:64,reach:viewRange});
  const signals=placeSignals(life.graph,layout,p=>!layout.roads.some(r=>distanceToSegment(p,r.a,r.b)<r.half+.3)&&![...layout.buildings,...(layout.landmarks??[])].some(b=>inside(b,p,.2)));
  const street=buildStreetScene(group,layout,area,circuit,{detailRange:touch?26:90,viewRange,theme:district.theme,signals});
  const agents=buildAgents(group,{life,signals});
  scene.add(group);scene.background=group.background;scene.fog=group.fog;

  const ground=new CANNON.Body({mass:0,material:new CANNON.Material('asphalt'),shape:new CANNON.Box(new CANNON.Vec3((area.maxX-area.minX)/2+4,.1,(area.maxZ-area.minZ)/2+4)),position:new CANNON.Vec3((area.minX+area.maxX)/2,-.1,(area.minZ+area.maxZ)/2)});
  physics.addBody(ground);
  // Only the walls around the car are in the physics world.
  const walls=colliders(layout,area).map(w=>{
    const body=new CANNON.Body({mass:0,shape:new CANNON.Box(new CANNON.Vec3(w.w/2,w.h/2,w.d/2)),position:new CANNON.Vec3(w.x,w.h/2,w.z)});
    body.quaternion.setFromEuler(0,w.yaw,0);
    return {body,x:w.x,z:w.z,reach:Math.hypot(w.w,w.d)/2,live:false};
  });
  return {
    group,course,roads,circuit,layout,area,viewRange,life,street,agents,walls,
    streamWalls(p){
      for(const w of walls){
        const near=Math.hypot(w.x-p.x,w.z-p.z)<w.reach+34;
        if(near===w.live)continue;
        w.live=near;
        if(near)physics.addBody(w.body);else physics.removeBody(w.body);
      }
    },
    light(mode){street.setTimeOfDay(mode);agents.setNight(mode==='night'?1:mode==='evening'?.6:0);},
    dispose(){
      physics.removeBody(ground);
      for(const w of walls)if(w.live)physics.removeBody(w.body);
      scene.remove(group);
      street.dispose();
      const materials=new Set();
      group.traverse(o=>{o.geometry?.dispose();if(o.material)materials.add(o.material);if(o.isInstancedMesh)o.dispose();});
      for(const m of materials){m.map?.dispose();m.dispose();}
    }
  };
}
