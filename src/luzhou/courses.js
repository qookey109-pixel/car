// Luzhou temple-front district: roads around 得勝街 × 成功路 and its circuits.
// Pure data and logic, shared by the page and the node tests.
import {buildCircuit,courseById} from '../sanchong/courses.js';

// Estimated carriageway widths in metres, judged by eye; no survey data.
export const LUZHOU_WIDTH=Object.freeze({main:12,market:8,street:8.4,lane:7});

const ZHONGZHENG_S=[[-82.88,60.38],[-65.53,80.28],[-38.76,117.72],[1.59,169.04],[14.5,185.5]];
const CHENGGONG_S=[[97.74,154.1],[52.07,73.27],[41.5,58.39],[11.76,16.54],[0,0]];
const DESHENG_E=[[18.97,-9.9],[34.24,-13.72],[59.41,-22.08],[75.48,-27.42]];
const ZHONGYANG=[[12.27,-82.84],[6.21,-82.1],[1.02,-83.69],[-6.5,-92.53]];
const CHENGGONG_N=[[-70.23,-94.38],[-84.14,-115.16]];
const ZHONGXIAO=[[-114.04,-96.49],[-132.78,-88.68],[-174.36,-71.36]];
const ZHONGZHENG_N=[[-150.84,-21.62],[-132.78,3.5],[-114.6,28.78],[-107.82,36.29]];

export const LUZHOU_COURSES=Object.freeze([
  {id:'lz-big',map:'luzhou',name:'廟口大環',waypoints:[...ZHONGZHENG_S,...CHENGGONG_S,...DESHENG_E,[123.22,-44.86],[158.53,-55.23],[144.37,-90.39],[131.06,-121.27],[118.87,-124.73],[57,-101.64],[42.94,-95.94],...ZHONGYANG,[-52,-66.86],...CHENGGONG_N,...ZHONGXIAO,...ZHONGZHENG_N]},
  {id:'lz-temple',map:'luzhou',name:'湧蓮寺廟口圈',waypoints:[[0,0],...DESHENG_E,[63.35,-52.97],[42.94,-95.94],...ZHONGYANG,[-52,-66.86],[-22.33,-22.08],[-5.48,3.35]]},
  {id:'lz-south',map:'luzhou',name:'中正路大街圈',waypoints:[...ZHONGZHENG_S,...CHENGGONG_S,[-5.48,3.35],[-27.27,16.08],[-56.17,34.79]]},
  {id:'lz-north',map:'luzhou',name:'忠孝路圈',waypoints:[[-82.88,60.38],[-56.17,34.79],[-27.27,16.08],[-5.48,3.35],[-22.33,-22.08],[-52,-66.86],...CHENGGONG_N,...ZHONGXIAO,...ZHONGZHENG_N]}
]);

export function luzhouRoads(data){
  if(data.license!=='ODbL-1.0'||!Array.isArray(data.roads))throw Error('Invalid Luzhou road data');
  return data.roads.map(([way,x1,z1,x2,z2,cls,name])=>{
    const width=LUZHOU_WIDTH[cls];
    if(!width||![x1,z1,x2,z2].every(Number.isFinite))throw Error('Invalid road row '+way);
    // The street painter only knows main roads and lanes.
    return {way,name,look:cls,a:{x:x1,z:z1},b:{x:x2,z:z2},half:width/2,cls:cls==='main'?'main':'lane',estimated:way.startsWith('est-')};
  });
}

export function loadLuzhou(courseId,{luzhou}){
  const course=courseById(courseId,LUZHOU_COURSES),roads=luzhouRoads(luzhou);
  return {course,roads,circuit:buildCircuit(roads,course.waypoints)};
}
