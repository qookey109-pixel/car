// Independent road geometry; never infer an intersection from nearby coordinates.
const R=6371008.8, radians=value=>value*Math.PI/180;
function validPoint(p){return Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180}
function distance(a,b){
  const [lat1,lon1,lat2,lon2]=[...a,...b].map(radians);
  const q=Math.sin((lat2-lat1)/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin((lon2-lon1)/2)**2;
  return 2*R*Math.asin(Math.min(1,Math.sqrt(q)));
}
export function buildClosedRoadLoop(data){
  const {ways,nodes,anchor}=data;
  if(!Array.isArray(ways)||ways.length<3||!validPoint(nodes?.[anchor]))throw Error('Invalid loop input');
  const origin=nodes[anchor],points=[],segments=[],seenWays=new Set(),seenNodes=new Set([anchor]);
  const project=p=>({x:R*radians(p[1]-origin[1])*Math.cos(radians(origin[0])),z:-R*radians(p[0]-origin[0])});
  let cursor=anchor,totalMeters=0;
  points.push({id:anchor,...project(origin)});
  for(const [i,way] of ways.entries()){
    if(!way.id||seenWays.has(way.id)||!Array.isArray(way.nodes)||way.nodes.length<2||new Set(way.nodes).size!==way.nodes.length)throw Error('Invalid way identity or topology');
    seenWays.add(way.id);
    const ordered=way.nodes[0]===cursor?way.nodes:way.nodes.at(-1)===cursor?[...way.nodes].reverse():null;
    if(!ordered)throw Error('Disconnected road way '+way.id);
    for(let j=1;j<ordered.length;j++){
      const next=ordered[j],last=i===ways.length-1&&j===ordered.length-1;
      if(!validPoint(nodes[next])||seenNodes.has(next)&&!(last&&next===anchor))throw Error('Invalid node or premature closure');
      const meters=distance(nodes[cursor],nodes[next]);
      if(!(meters>0))throw Error('Degenerate segment');
      const start=points.at(-1),end={id:next,...project(nodes[next])};
      segments.push({wayId:way.id,name:way.name,kind:way.kind,start,end,meters,widthMeters:null,elevationMeters:null});
      totalMeters+=meters;points.push(end);seenNodes.add(next);cursor=next;
    }
  }
  if(cursor!==anchor)throw Error('Open road loop');
  return {points,segments,totalMeters,attribution:data.attribution,license:data.license};
}
