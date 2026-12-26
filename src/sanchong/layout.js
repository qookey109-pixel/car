// Small geometry the street layout is built on: seeded numbers, turned rectangles
// and the solid part of a house front. Pure numbers, shared by rendering, physics and tests.
export function random(seed){
  let a=seed>>>0;
  return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}

// Oriented rectangle: centre, local +z = front normal (toward the road).
export function corners(b,grow=0){
  const s=Math.sin(b.yaw),c=Math.cos(b.yaw),hw=b.w/2+grow,hd=b.d/2+grow;
  return [[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]].map(([x,z])=>({x:b.x+x*c+z*s,z:b.z-x*s+z*c}));
}
// Is a point inside a rectangle grown by a margin?
export function inside(b,p,grow=0){
  const s=Math.sin(b.yaw),c=Math.cos(b.yaw),dx=p.x-b.x,dz=p.z-b.z;
  return Math.abs(dx*c-dz*s)<b.w/2+grow&&Math.abs(dx*s+dz*c)<b.d/2+grow;
}
// Two turned rectangles, each a touch smaller than drawn, on the four axes of their
// sides. Plain numbers only: laying out a city asks this a few hundred thousand times.
export function overlaps(a,b){
  const s=Math.sin(b.yaw-a.yaw),c=Math.cos(b.yaw-a.yaw),S=Math.abs(s),C=Math.abs(c),dx=b.x-a.x,dz=b.z-a.z;
  const aw=a.w/2-.05,ad=a.d/2-.05,bw=b.w/2-.05,bd=b.d/2-.05,ac=Math.cos(a.yaw),as=Math.sin(a.yaw),bc=Math.cos(b.yaw),bs=Math.sin(b.yaw);
  return Math.abs(dx*ac-dz*as)<=aw+bw*C+bd*S&&Math.abs(dx*as+dz*ac)<=ad+bw*S+bd*C&&Math.abs(dx*bc-dz*bs)<=bw+aw*C+ad*S&&Math.abs(dx*bs+dz*bc)<=bd+aw*S+ad*C;
}

// Parked scooters stand between the front and the asphalt; the wall the car
// touches moves out to cover them.
export const CURB_DEPTH=.75;
export function solidFootprint(b){
  const depth=b.apron??(b.curb?CURB_DEPTH:0);
  if(!depth)return b;
  return {...b,x:b.x+Math.sin(b.yaw)*depth/2,z:b.z+Math.cos(b.yaw)*depth/2,d:b.d+depth};
}

