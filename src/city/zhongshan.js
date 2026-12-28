import {forecourt,styleOf} from './fuel.js';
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
  // The other station in the pictures fills the fork of 中山一路 and 永安南路一段, its canopy
  // turned to the junction. In the forks and beside the steps the pictures and the map data
  // show no houses, so none are made up there.
  const near=forecourt(lot(43,-24,-1.2,22,15),styleOf(1));near.chain=1;near.apron=lot(29.5,-18,-1.2,11,11);near.lots=[near.station,near.kiosk,near.sign,near.apron];
  // Cars left in the open corner behind it.
  [0xd9dbd8,0x4a4f55,0x8b2f2a,0xe8e6de,0x2f4a6d,0xc9ccca].forEach((hex,i)=>{const c={...lot(38+i*2.7,-3.5+i*.75,-.27,1.75,4.3),hex,h:1.4};near.cars.push(c);near.walls.push(c);near.lots.push(c);});
  const ring=l=>l.map(([x,z])=>({x:p.x+x,z:p.z+z})),open=[
    ring([[5,-8],[45,-62],[74,-84],[78,-54],[78,18],[38,8]]),
    ring([[6,-16],[22,-84],[60,-74],[43,-62]]),
    ring([[-12,-14],[-57,-32],[-57,10],[-17,14]])
  ];
  return {p,chain:0,near,open,shed,station,garden,islands,kiosk,sign,walls,lots};
}
