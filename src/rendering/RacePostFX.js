import {Vector2} from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export function createRacePostFX(renderer,scene,camera){
  const composer=new EffectComposer(renderer);
  const renderPass=new RenderPass(scene,camera);
  const bloomPass=new UnrealBloomPass(new Vector2(innerWidth,innerHeight),.48,.32,.84);
  composer.addPass(renderPass);composer.addPass(bloomPass);
  return {composer,renderPass,bloomPass};
}
