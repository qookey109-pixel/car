// People of the street who stop for something: they join a queue, watch a fire, and then go back
// to where they were heading. They stay the town's own walkers; while they are borrowed town.js
// leaves them to whoever asked (play is set). Plain numbers only, so it runs under node.
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const facing=(dx,dz)=>Math.atan2(-dx,-dz);

export function makeBorrow({walkers,knocks,cast,stepAside}){
  const list=[];
  function free(w){const i=list.indexOf(w);if(i>=0)list.splice(i,1);w.play=null;w.moves=null;w.to=null;w.shy=0;w.run=false;if(!w.on)return;w.go=1;w.face=undefined;if(!w.fall){w.mode='return';w.wait=0;w.end=undefined;}}
  return {
    list,free,
    // Somebody with time for it: on the pavement, on their feet, not in the middle of something.
    able:w=>w.on&&!w.play&&!w.fall&&!w.run&&w.mode==='walk'&&!w.mind.chat&&!w.mind.dash&&w.path&&w.mind.idle!=='hawk'&&w.mind.kind!=='runner',
    // horn(player): what they do about one.
    take(w,more={}){w.play={horn(){},gone:()=>free(w),...more};w.moves=null;w.to=null;w.shy=0;w.still=false;w.mind.idle='';w.mind.act=null;w.mind.then=null;w.mind.face=null;list.push(w);return w;},
    clear(){for(const w of [...list])free(w);},
    // to: {x, z, yaw, move, clock, len, speed}. Out of the way of a car first, the rest afterwards.
    step(dt,player){
      const speed=Math.hypot(player.vx,player.vz);
      for(const w of [...list]){
        if(!w.on||w.fall){free(w);continue;}
        const dx=w.x-player.x,dz=w.z-player.z,d=Math.hypot(dx,dz),x=w.x,z=w.z;let danger=false;
        if(d<15&&speed>2.5){const ux=player.vx/speed,uz=player.vz/speed,along=dx*ux+dz*uz,across=-dx*uz+dz*ux;danger=along>-1.5&&along<(speed*1.05+3)*(w.wary??1)&&Math.abs(across)<2.4;if(danger&&!w.shy){const k=across<0?-1:1;w.flee={x:w.x-uz*k*4.2,z:w.z+ux*k*4.2};}}
        if(danger)w.shy=1.5;else w.shy=Math.max(0,w.shy-dt);w.run=w.shy>.9;
        cast.step(w,dt,player,walkers,w.id);if(!w.play)continue;
        if(w.shy){w.moves=null;if(danger||w.shy>1)knocks.walk(w,w.flee.x,w.flee.z,dt,w.nimble?5:4.5);}
        else if(w.to){
          const t=w.to,gap=Math.hypot(t.x-x,t.z-z);
          if(gap>.12){const v=Math.min(t.speed??1.35,gap/dt*.4+.15);w.moves=null;knocks.walk(w,t.x,t.z,dt,v);w.there=false;}else{w.there=true;w.yaw+=wrap(t.yaw-w.yaw)*Math.min(1,dt*7);w.moves=t.move?{name:t.move,t:t.clock??w.mind.off,len:t.len??3}:null;}
        }
        stepAside?.(w,dt,player,.32);
      }
    }
  };
}
// Where the player sees something happen out of nothing.
export const inSight=(p,player,reach)=>{const dx=p.x-player.x,dz=p.z-player.z,d=Math.hypot(dx,dz);return d<reach*(dx*player.fx+dz*player.fz>d*.45?.85:.36);};
