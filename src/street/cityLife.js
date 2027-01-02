// What has a reason and an hour: the police, the rubbish truck and the buses at their stops, and
// where the ambulance and the police set out from. One of town.js's jobs.
import {BASES,makeDispatch} from './dispatch.js';
import {makePolice} from './police.js';
import {makeSanitation} from './sanitation.js';
import {makeBusStops} from './busstop.js';
import {makeDaily} from './daily.js';

// Real places by name: hospitals, and police stations (分局, 派出所).
export function basesOf(layout){
  const hospital=[...(layout.landmarks??[]).filter(l=>l.kind==='hospital').map(l=>l.stop??l),...(layout.grounds??[]).filter(g=>/醫院/.test(g.name??''))].map(p=>({x:p.x,z:p.z}));
  const police=(layout.marks??[]).filter(m=>/派出所|分局(?!.*分隊)/.test(m.name??'')).map(m=>({x:m.x,z:m.z,name:m.name}));
  return {hospital,police};
}
export function makeCityLife(o){
  Object.assign(BASES,basesOf(o.layout));const dispatch=makeDispatch(o.lanes,o.sample),police=makePolice({...o,dispatch}),truck=makeSanitation({...o,dispatch}),buses=makeBusStops({...o,dispatch}),daily=makeDaily({...o,dispatch,police}),all=[police,truck,buses,daily];
  return {
    police,truck,buses,daily,props:daily.props,
    clear(){for(const j of all)j.clear();},
    step(dt,player){for(const j of all)j.step(dt,player);},
    drain(){return all.flatMap(j=>j.drain());}
  };
}
