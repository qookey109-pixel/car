import {box,blob,frame,front,SURF} from '../sanchong/meshKit.js';
import pump from './forecourt-pump.json' with {type:'json'};

const WHITE=0xf5f3e8,STEEL=0x435461;
// Draw once in the persistent terrain tile, including on the far approach.
export function drawForecourt(solid,site){
  const original=solid.surf;
  drawStation(solid,site);
  if(site.garden)drawCorner(solid,site);
  solid.surf=original;
}

// Canopy on its columns, pumps, the shop at the back and the sign by the street.
function drawStation(solid,{station,kiosk,sign,islands,look,apron,lots}){
  const {w,d}=station,roof=look?.roof??0x244d96,amber=look?.trim??0xfac342,dot=look?.dot??0x69cdba,at=frame(station);
  solid.surf=SURF.cement;
  if(apron){if(lots.length<2)box(solid,frame(lots[0]),0,.022,0,lots[0].w,.044,lots[0].d,0xa4a39d);box(solid,frame(apron),0,.02,0,apron.w,.04,apron.d+1.6,0xa4a39d);}
  box(solid,at,0,.025,0,w,.05,d,0xaaa9a3);
  solid.surf=SURF.plain;
  box(solid,at,0,5.18,0,w,.76,d,roof,{bottom:true});
  box(solid,at,0,4.79,0,w+.04,.12,d+.04,WHITE,{bottom:true});
  box(solid,at,0,5.59,0,w+.02,.08,d+.02,0xd7e0dc);
  if(apron)box(solid,at,0,4.92,0,w+.05,.1,d+.05,amber);
  for(const x of [-.4,-.2,.2,.4]){
    box(solid,at,x*w,.06,0,.09,.02,d*.76,WHITE);
    box(solid,at,x*w,4.69,0,.32,.09,d*.7,WHITE,{bottom:true});
  }
  const shop=frame(kiosk),k=kiosk.w,z=kiosk.d/2,n=Math.max(2,Math.round(k/2.8));
  box(solid,shop,0,1.8,0,k,3.6,kiosk.d,0xe7e3d6);
  box(solid,shop,0,3.2,z+.04,k,.5,.15,roof);
  for(let i=0;i<n;i++)box(solid,shop,-k/2+k*(i+.5)/n,1.65,z+.03,k/n*.9,2.2,.06,STEEL);
  for(const b of islands){
    const f=frame(b),e=b.d/2;
    box(solid,f,0,.16,0,b.w,.26,b.d,amber);
    box(solid,f,0,2.5,0,.68,4.6,.68,WHITE);
    for(const s of e>2.4?[-1,1]:[1]){
      // Bake the Blender-authored pump into this existing mesh; no extra draw call.
      for(const [color,...points] of pump)solid.quad(points.map(([x,y,z])=>f(x,y,z+s*(e>2.4?1.62:e-.9))),color);
      box(solid,f,0,.77,s*(e-.33),.16,1.16,.16,0xdc4f26);
    }
  }
  const board=frame(sign);
  box(solid,board,0,3.4,0,.42,6.8,.42,STEEL);
  box(solid,board,0,5.45,0,1.8,2.7,.55,roof);
  for(const [i,color] of [amber,WHITE,dot].entries())
    box(solid,board,0,6.1-i*.64,0,1.5,.22,.6,color);
}

// Close by: the name on the canopy, lamps, fire extinguishers, a water bucket and cars filling up.
export function dressForecourt(main,detail,site,parkedCar){
  const {station,kiosk,islands}=site,at=frame(station),{w,d}=station,l=Math.min(w*.62,8),solid=detail.solid;
  main.plate(at,site,-l/2,l/2,4.86,4.86+l/8,d/2+.05);
  const shop=frame(kiosk);main.plate(shop,site,-2,2,2.95,3.45,kiosk.d/2+.13);
  for(const e of [-1,1]){front(main.lit,at,e*w*.3-.8,e*w*.3+.8,4.7,4.74,d/2-.4,0xf4f7ee);}
  for(const b of islands){const f=frame(b);box(solid,f,.42,.5,0,.2,.5,.2,0xc4342b);box(solid,f,-.42,.42,.3,.34,.3,.34,0x3f74b4);}
  for(const c of site.cars??[])parkedCar(solid,c);
}

// The planted steps, the metal shed and the billboard at the 中山 junction.
function drawCorner(solid,site){
  const {garden}=site,white=WHITE,amber=0xfac342,steel=STEEL;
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
}
