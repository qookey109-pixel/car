// Bus stops with their real names and the stands of the shared bicycles, on the pavement
// nearest to where they really are (real-places.json). Shelter, pole and bicycles are ours.
import {box,blob,frame,front} from '../sanchong/meshKit.js';
import {distance,distanceToSegment} from '../sanchong/courses.js';

// Room each takes: along the kerb, across the pavement, and how far off the kerb it starts.
const KIND={shelter:[4.6,1.5,.45],pole:[1,.7,.35],bikes:[7.4,1.9,.4]};
export function planStops({stops=[],bikes=[]}={},{streets,clear,free,open,take}){
  const out=[];
  const place=(spot,kinds,extra)=>{
    const near=streets.near(spot.x,spot.z,40).filter(r=>r.look!=='lane'||extra.kind==='bikes').map(r=>({r,d:distanceToSegment(spot,r.a,r.b)-r.half})).filter(o=>o.d<26).sort((a,b)=>a.d-b.d).slice(0,3);
    for(const kind of kinds){
      const [w,d,gap]=KIND[kind];
      for(const {r} of near){
        const len=distance(r.a,r.b),ux=(r.b.x-r.a.x)/len,uz=(r.b.z-r.a.z)/len,along=(spot.x-r.a.x)*ux+(spot.z-r.a.z)*uz,side=(spot.x-r.a.x)*-uz+(spot.z-r.a.z)*ux>0?1:-1,ox=-uz*side,oz=ux*side;
        // Clear of the crossings at either end.
        const room=r.half>5?13:8;
        for(let i=0;i<15;i++){
          const t=along+(i%2?1:-1)*Math.ceil(i/2)*2.5;if(t<w/2+room||t>len-w/2-room)continue;
          const off=r.half+gap+d/2,rect={x:r.a.x+ux*t+ox*off,z:r.a.z+uz*t+oz*off,yaw:Math.atan2(-ox,-oz),w,d};
          if(!open(rect)||!clear(rect,.15)||!free(rect))continue;
          take({...rect,w:w+.4});out.push({...rect,...extra,kind,road:r,h:kind==='bikes'?1.1:2.5});return;
        }
      }
    }
  };
  for(const s of stops)place(s,['shelter','pole'],{name:s.name});
  for(const b of bikes)place(b,['bikes'],{kind:'bikes'});
  return out;
}

const STEEL=0x7c878a,TEAL=0x1f6f78,CREAM=0xf1ead6;
// A stop seen from the street: +z looks at the road.
export function drawStop(main,detail,s,names){
  const {solid}=main,d=detail.solid,at=frame(s);
  if(s.kind==='bikes'){
    const n=8,step=s.w/n;box(solid,at,0,.05,-.55,s.w,.1,.3,0x8d9698);
    const x0=-s.w/2-.05;box(solid,at,x0,.8,-.5,.34,1.6,.3,TEAL);front(main.lit,at,x0-.11,x0+.11,1,1.32,-.34,0xd8f0ea);
    const wheel=(x,z,r=.3)=>{const m=d.lite?4:8,p=k=>[Math.cos((k+.5)*Math.PI*2/m)*r,Math.sin((k+.5)*Math.PI*2/m)*r];for(let k=0;k<m;k+=2){const [a,b,c]=[p(k),p(k+1),p(k+2)];for(const e of [.02,-.02]){const q=[at(x+e,r,z),at(x+e,r+a[1],z+a[0]),at(x+e,r+b[1],z+b[0]),at(x+e,r+c[1],z+c[0])];d.quad(e<0?q:[q[0],q[3],q[2],q[1]],0x23282b);}}};
    for(let i=0;i<n;i++){
      const x=-s.w/2+step*(i+.5);box(d,at,x,.36,-.55,.16,.62,.22,0xc9cfce);
      if((i*5+Math.abs(Math.round(s.x)))%7<2)continue;// Some are out for a ride.
      wheel(x,-.18);wheel(x,.78);
      box(d,at,x,.52,.3,.07,.12,.86,0x4f9fc4);box(d,at,x,.8,.05,.06,.5,.07,CREAM);box(d,at,x,1.06,.05,.13,.06,.26,0x2b3033);box(d,at,x,.85,.7,.06,.6,.07,0x4f9fc4);box(d,at,x,1.12,.66,.46,.05,.05,0x2b3033);box(d,at,x,.88,.92,.3,.2,.24,0x5c6668,{bottom:true});
    }
    return;
  }
  const px=s.kind==='shelter'?s.w/2-.25:0;
  // The pole with its round head and the name plate under it.
  box(solid,at,px,1.35,.1,.07,2.7,.07,STEEL,{top:false});box(solid,at,px,2.62,.1,.62,.62,.07,TEAL);front(solid,at,px-.17,px+.17,2.5,2.74,.142,CREAM);front(solid,at,px-.13,px+.13,2.42,2.47,.142,CREAM);
  names(at,s,px-.62,px+.62,1.92,2.23,.142);box(d,at,px,1.35,.1,.42,.6,.05,CREAM);
  if(s.kind!=='shelter')return;
  const w=s.w-1.1,cx=-.5;
  for(const x of [cx-w/2,cx+w/2])box(solid,at,x,1.2,-.55,.09,2.4,.09,STEEL,{top:false});
  box(solid,at,cx,2.46,-.12,w+.3,.1,1.35,TEAL,{bottom:true});front(main.lit,at,cx-w/2+.2,cx+w/2-.2,2.36,2.41,.2,0xeef5ea);
  box(d,at,cx,1.3,-.62,w-.1,1.5,.03,0x86a4ae);box(d,at,cx-.2,.45,-.35,w*.62,.07,.34,0xb98a52,{bottom:true});for(const x of [-.9,.6])box(d,at,cx+x,.21,-.35,.07,.42,.3,STEEL,{top:false});
  blob(d,at,cx+w/2-.25,.42,-.3,.17,.8,0x55606a,6,false);
}
