// A temperament for everyone on the street, on foot or at the wheel. Four numbers from 0 to 1
// say how someone is; what they mean in practice is up to who reads them:
//   haste  strolls ............ always late
//   heat   shrugs it off ...... flares up
//   nerve  jumps at anything .. does not blink
//   heed   miles away ......... sees all of it coming
// Plain numbers only, no imports, so it runs under node. Used by people.js and the drivers.
export const TEMPERS=Object.freeze({
  calm:{haste:.35,heat:.12,nerve:.7,heed:.7},
  timid:{haste:.45,heat:.05,nerve:.05,heed:.95},
  hot:{haste:.75,heat:.95,nerve:.8,heed:.55},
  hurried:{haste:1,heat:.5,nerve:.55,heed:.5},
  slow:{haste:.05,heat:.15,nerve:.6,heed:.4},
  dreamy:{haste:.3,heat:.1,nerve:.35,heed:.05},
  nosy:{haste:.25,heat:.3,nerve:.6,heed:.85},
  cheerful:{haste:.5,heat:.05,nerve:.65,heed:.65}
});
const NAMES=Object.keys(TEMPERS);
// The same id always gets the same temperament. odds: {name: weight}, 1 where it says nothing.
// No two are quite alike: every number is moved a little.
export function temperOf(id,odds={}){
  let h=Math.imul(id+1,0x9e3779b1)>>>0;const next=()=>{h=Math.imul(h^h>>>15,0x2c1b3c6d)>>>0;h=Math.imul(h^h>>>12,0x297a2d39)>>>0;h^=h>>>15;return (h>>>0)/4294967296;};next();
  const w=NAMES.map(n=>odds[n]??1);let k=next()*w.reduce((a,b)=>a+b,0),i=0;while(i<w.length-1&&(k-=w[i])>=0)i++;
  const out={name:NAMES[i]};for(const [t,v] of Object.entries(TEMPERS[NAMES[i]]))out[t]=Math.max(0,Math.min(1,v+(next()-.5)*.2));return out;
}
