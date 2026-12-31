// What a neighbourhood park has inside: a path round it, ways in to a paved middle, benches,
// lamps, something to climb on. Only the outline of a park is real; the rest is typical.
import {distance,distanceToSegment} from '../sanchong/courses.js';
import {random} from '../sanchong/layout.js';

// free(p, room): nothing stands within so many metres; inside(p): still in the park.
export function planPark(g,{free,inside}){
  const rand=random(g.id*131+17),c={x:g.x,z:g.z},paths=[],things=[],n=28;if(g.area<700||!inside(c))return {paths,things,plaza:null};
  const out=t=>({x:c.x+Math.sin(t)*1000,z:c.z+Math.cos(t)*1000});
  // How far the edge is in every direction from the middle.
  const reach=Array.from({length:n},(_,i)=>{
    const q=out(i/n*Math.PI*2);let best=1e9;
    g.line.forEach((p,k)=>{const o=g.line[(k+1)%g.line.length],rx=q.x-c.x,rz=q.z-c.z,sx=o.x-p.x,sz=o.z-p.z,d=rx*sz-rz*sx;if(Math.abs(d)<1e-6)return;const t=((p.x-c.x)*sz-(p.z-c.z)*sx)/d,u=((p.x-c.x)*rz-(p.z-c.z)*rx)/d;if(t>0&&u>=0&&u<=1)best=Math.min(best,t*1000);});
    return best;
  });
  const least=Math.min(...reach);if(least<8)return {paths,things,plaza:null};
  const at=(i,k)=>{const t=i/n*Math.PI*2,r=k*reach[(i+n)%n];return {x:c.x+Math.sin(t)*r,z:c.z+Math.cos(t)*r};},lay=(a,b,w)=>{const l=distance(a,b),steps=Math.ceil(l/3);for(let s=0;s<=steps;s++){const p={x:a.x+(b.x-a.x)*s/steps,z:a.z+(b.z-a.z)*s/steps};if(!inside(p)||!free(p,w/2+.2))return false;}paths.push({a,b,w});return true;};
  const wide=g.area>3000?2.6:1.9,plaza={...c,r:Math.min(g.area>3000?9:5.5,least*.34)},paved=free(c,plaza.r);
  // The way round, then three or four ways in.
  const laid=Array.from({length:n},(_,i)=>lay(at(i,.66),at(i+1===n?0:i+1,.66),wide));
  // The longest stretch of it without a gap, for joggers.
  const gap=laid.indexOf(false),points=[],closed=gap<0;{let run=[],from=closed?0:gap+1;for(let k=0;k<n;k++){const i=(from+k)%n;if(laid[i]){if(!run.length)run.push(at(i,.66));run.push(at((i+1)%n,.66));}if(!laid[i]||k===n-1){if(run.length>points.length)points.splice(0,points.length,...run);run=[];}}}
  const ways=g.area>3000?4:3,turn=Math.floor(rand()*n/ways);for(let w=0;w<ways;w++){const i=(turn+Math.round(w*n/ways))%n;lay(at(i,plaza.r/reach[i]*.9),at(i,.985),wide);}
  const put=(p,thing,yaw,room)=>{if(!inside(p)||!free(p,room)||things.some(o=>distance(o,p)<(o.room+room)))return false;things.push({...p,yaw,thing,room,id:things.length});return true;};
  if(paved)for(let k=0;k<4;k++){const t=(k+.5)*Math.PI/2+turn;put({x:c.x+Math.sin(t)*(plaza.r-.9),z:c.z+Math.cos(t)*(plaza.r-.9)},'bench',t+Math.PI,.8);}
  // Children's corner: between the middle and the path where there is most room.
  const best=[...reach.keys()].sort((a,b)=>reach[b]-reach[a]);
  for(const [thing,room] of [['slide',4],['swing',3.4],['shelter',3.2],['gym',2.4]]){if(thing==='shelter'&&g.area<2200)continue;for(const i of best){const mid=(plaza.r/reach[i]+.66)/2;if((.66-plaza.r/reach[i])*reach[i]<room*2+wide)continue;if(paths.some(q=>distanceToSegment(at(i,mid),q.a,q.b)<room+q.w/2))continue;if(put(at(i,mid),thing,i/n*Math.PI*2+Math.PI,room))break;}}
  for(let i=0;i<n;i+=2){const t=i/n*Math.PI*2;put(at(i,.66+(wide/2+.7)/reach[i]),i%4?'lamp':'bench',t+Math.PI,.7);}
  return {paths,things,plaza:paved?plaza:null,ring:{points,closed}};
}
// Is a spot on the paving or beside something? For the trees.
export const onPaving=(plan,p,room=1.2)=>!!plan&&(plan.paths.some(q=>distanceToSegment(p,q.a,q.b)<q.w/2+room)||plan.plaza&&distance(plan.plaza,p)<plan.plaza.r+room||plan.things.some(o=>distance(o,p)<o.room+room));
// What one bumps into, width and depth.
export const SOLID=Object.freeze({bench:[1.6,.45],lamp:[.2,.2],slide:[1.7,1.7],swing:[4,.4],gym:[3.2,.4],backstop:[11,.4],dugout:[8.4,.6]});
// A ball field: which corner is home, and which way the batter looks. The corner with the most
// room down both foul lines wins; yaw points at centre field.
export function planBall(g,inside){
  const far=(p,a)=>{let d=0;while(d<140&&inside({x:p.x+Math.sin(a)*(d+3),z:p.z+Math.cos(a)*(d+3)}))d+=3;return d;};let best=null;
  for(const q of g.line)for(const k of [12,16,21]){const l=Math.hypot(g.x-q.x,g.z-q.z)||1,p={x:q.x+(g.x-q.x)/l*k,z:q.z+(g.z-q.z)/l*k};if(!inside(p))continue;
    const mid=Math.atan2(g.x-p.x,g.z-p.z);for(let i=-4;i<=4;i++){const yaw=mid+i*.12,right=far(p,yaw-Math.PI/4),left=far(p,yaw+Math.PI/4),deep=far(p,yaw),back=Math.min(far(p,yaw+Math.PI),far(p,yaw+2.4),far(p,yaw-2.4)),score=Math.min(right,left,62)*2+Math.min(deep,95)+Math.min(back,9)*6;if(!best||score>best.score)best={...p,yaw,score,right,left,deep};}}
  if(!best||best.right<34||best.left<34)return null;
  const c=Math.sin(best.yaw),s=Math.cos(best.yaw),at=(f,q)=>({x:best.x+c*f-s*q,z:best.z+s*f+c*q}),things=[];
  const put=(f,q,thing,face)=>{const p=at(f,q);if(inside(p))things.push({...p,yaw:best.yaw+face,thing,room:3,id:things.length});};
  put(-7.2,0,'backstop',0);put(4,-13.6,'dugout',-Math.PI/2);put(4,13.6,'dugout',Math.PI/2);
  g.field={x:best.x,z:best.z,yaw:best.yaw,right:best.right,left:best.left};g.plan={things,paths:[],plaza:null};return g.field;
}
