// Local reconstruction from the owner's April 2022 reference views.
// Offsets are estimated metres in the game network, east and south.
// Leave the existing six approaches, navigation nodes and race paths intact.
export function zhongshan(network){
  const p=network.at([615.8,315.8]);
  const lot=(x,z,yaw,w,d)=>({x:p.x+x,z:p.z+z,yaw,w,d});
  // CPC's official Zhongshan 2nd Rd. 309 station point and OSM node 3665419984
  // place the forecourt north-east of the junction, not in the near corner.
  // Keep the existing model/orientation. A small clearance adjustment fits the
  // traced game streets; this is a location estimate, not a surveyed footprint.
  const station=lot(47,-88,-1.16,20,17);
  const garden=lot(-16,0,-.65,10,4);
  const shed=lot(22,14,-2.13,5.2,6.8);
  const islands=[],walls=[{...shed,h:3.2}];
  function fixed(base,x,z,w,d,h){
    const c=Math.cos(base.yaw),s=Math.sin(base.yaw);
    const block={x:base.x+c*x+s*z,z:base.z-s*x+c*z,w,d,h,yaw:base.yaw};
    walls.push(block);
    return block;
  }
  for(const x of [-6,0,6])islands.push(fixed(station,x,0,1.35,6,4.8));
  const kiosk=fixed(station,0,-10,14,3.6,3.6);
  const sign=fixed(station,-7,9,1.8,.55,6.8);
  fixed(garden,0,0,10,4,1.25);
  // Reserve the entrance separately so filling cannot close the sightline.
  const lots=[station,kiosk,sign,garden,shed,lot(32,-83,-1.16,8,10),lot(41,-85,-1.16,16,13)];
  return {p,shed,station,garden,islands,kiosk,sign,walls,lots};
}
