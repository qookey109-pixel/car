import {box,blob,frame,SURF} from '../sanchong/meshKit.js';
import pump from './forecourt-pump.json' with {type:'json'};

// Draw once in the persistent terrain tile, including on the far approach.
export function drawForecourt(solid,site){
  const {station,kiosk,sign,islands,garden}=site;
  const white=0xf5f3e8,blue=0x244d96,steel=0x435461,amber=0xfac342;
  const at=frame(station);
  const original=solid.surf;
  solid.surf=SURF.cement;
  box(solid,at,0,.025,0,20,.05,17,0xaaa9a3);
  solid.surf=SURF.plain;
  box(solid,at,0,5.18,0,20,.76,17,blue,{bottom:true});
  box(solid,at,0,4.79,0,20.04,.12,17.04,white,{bottom:true});
  box(solid,at,0,5.59,0,20.02,.08,17.02,0xd7e0dc);
  for(const x of [-8,-4,4,8]){
    box(solid,at,x,.06,0,.09,.02,13,white);
    box(solid,at,x,4.69,0,.32,.09,12,white,{bottom:true});
  }
  const shop=frame(kiosk);
  box(solid,shop,0,1.8,0,14,3.6,3.6,0xe7e3d6);
  box(solid,shop,0,3.2,1.84,14,.5,.15,blue);
  for(let i=-2;i<=2;i++)box(solid,shop,i*2.6,1.65,1.83,2.42,2.2,.06,steel);
  for(const b of islands){
    const f=frame(b);
    box(solid,f,0,.16,0,b.w,.26,b.d,amber);
    box(solid,f,0,2.5,0,.68,4.6,.68,white);
    for(const s of [-1,1]){
      // Bake the Blender-authored pump into this existing mesh; no extra draw call.
      for(const [color,...points] of pump)solid.quad(points.map(([x,y,z])=>f(x,y,z+s*1.62)),color);
      box(solid,f,0,.77,s*2.67,.16,1.16,.16,0xdc4f26);
    }
  }
  const board=frame(sign);
  box(solid,board,0,3.4,0,.42,6.8,.42,steel);
  box(solid,board,0,5.45,0,1.8,2.7,.55,blue);
  for(const [i,color] of [amber,white,0x69cdba].entries())
    box(solid,board,0,6.1-i*.64,0,1.5,.22,.6,color);
  // Low metal shed and a freestanding two-colour billboard at the fork.
  const shed=frame(site.shed);
  solid.surf=SURF.sheet;
  box(solid,shed,0,1.55,0,5.2,3.1,6.8,0xc57646);
  solid.surf=SURF.plain;
  box(solid,shed,0,3.15,0,5.5,.2,7.2,0x426454);
  box(solid,shed,0,1.42,3.42,4,2.84,.09,0x9d6342);
  for(const x of [-1.7,1.7])box(solid,shed,x,4.6,1,.14,3,.14,steel);
  box(solid,shed,0,5.6,1,5.4,2.6,.18,0x316777);
  for(const y of [5.3,5.9])box(solid,shed,-.8,y,1.1,2.9,.2,.06,white);
  box(solid,shed,1.56,5.6,1.1,1.25,1.7,.06,amber);
  const g=frame(garden);
  solid.surf=SURF.cement;
  box(solid,g,-1.75,.58,0,6.5,1.16,4,0xad9880);
  for(let i=0;i<6;i++){
    const h=.19*(i+1);
    box(solid,g,3.25,h/2,-1.65+i*.64,3.5,h,.64,0xbdb6a9);
    solid.surf=SURF.plain;
    blob(solid,g,-4.4+i,1.42,0,.78,.94,i%2?0x598040:0x77933c,6);
    solid.surf=SURF.cement;
  }
  solid.surf=SURF.plain;
  for(const x of [-4.7,1.3]){
    box(solid,g,x,1.35,-1.8,.21,2.7,.21,steel);
    for(let i=0;i<4;i++)box(solid,g,x,.29+i*.38,-1.8,.23,.18,.23,amber);
  }
  solid.surf=original;
}
