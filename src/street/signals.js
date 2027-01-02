// Where each signal stands: a mast beside the road, facing the traffic it holds, with its
// arm reaching out over that traffic's lane. A mast never stands on the road: where the
// corner it belongs to is carriageway (a wider street goes on past the junction), it moves
// out to the kerb, and its arm grows by as much, so that the lamps stay where they were.
const LONG=8,FURTHER=14,OFF=6;

export function placeSignals(graph,layout,clear,only=graph.signals){
  return only.map(cluster=>{
    const heads=[];
    for(const arm of cluster.arms){
      const d=Math.hypot(arm.q.x-arm.p.x,arm.q.z-arm.p.z),ox=(arm.q.x-arm.p.x)/d,oz=(arm.q.z-arm.p.z)/d,rx=oz,rz=-ox;
      const across=Math.max(...cluster.arms.filter(a=>a!==arm).map(a=>a.road.half));
      const side=arm.road.half+.75,base=Math.min(3.2,arm.road.half*.7),y=5.35,yaw=Math.atan2(ox,oz);
      // along: metres from the corner back towards the driver (below zero: across the junction).
      const at=(along,out)=>({x:arm.p.x+ox*along+rx*(side+out),z:arm.p.z+oz*along+rz*(side+out)});
      // Worse when the lamps would hang over no lane, or the arm would go through a house.
      const poor=(p,out)=>{const over=t=>({x:p.x-rx*(base+out)*t,z:p.z-rz*(base+out)*t});return (layout.roadNear(over(1),0)?0:OFF)+([.25,.5,.75,1].some(t=>layout.stands(over(t),0))?OFF:0);};
      const {pole,out}=stand(at,-(across+1.6),across+3.4,LONG-base,clear,poor);
      const reach=base+out,center={x:pole.x-rx*reach,z:pole.z-rz*reach};
      // Seen by the driver: red on the left, green on the right.
      const lamps=[-1,0,1].map(k=>({x:center.x+rx*k*.42+ox*.17,y,z:center.z+rz*k*.42+oz*.17,size:.17}));
      heads.push({pole,yaw,reach,y,center,group:arm.group,lamps,rx,rz});
    }
    return {cluster,heads,p:cluster.p};
  });
}
// Across the junction if the kerb there is free, else at the stop line; else the free spot
// that needs the shortest arm, a little further along either way.
function stand(at,far,near,most,clear,poor){
  for(const along of [far,near]){const pole=at(along,0);if(clear(pole))return {pole,out:0};}
  let best=null;
  for(const [start,way,price] of [[far,-1,0],[near,1,1.5],[near,-1,1.5]])for(let more=0;more<=FURTHER;more++)for(let out=0;out<=most;out+=.25){
    const cost=price+out+more*.4;if(best&&cost>=best.cost)break;
    const pole=at(start+way*more,out);if(!clear(pole))continue;
    const all=cost+poor(pole,out);if(!best||all<best.cost)best={pole,out,cost:all};
  }
  return best??{pole:at(near,0),out:0,lost:true};
}
