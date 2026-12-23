// The street districts the shared district page can load.
import blocks from '../data/sanlu/sanchong-blocks-osm.json';
import loop from '../data/sanlu/sanchong-loop-osm.json';
import luzhou from '../data/sanlu/luzhou-osm.json';
import {COURSES,loadMap} from './sanchong/courses.js';
import {buildLayout} from './sanchong/layout.js';
import {SANCHONG_THEME} from './sanchong/StreetScene.js';
import {LUZHOU_COURSES,loadLuzhou} from './luzhou/courses.js';
import {buildLuzhouLayout} from './luzhou/layout.js';
import {LUZHOU_THEME} from './luzhou/scenery.js';

export const DISTRICTS=Object.freeze({
  sanchong:{name:'三重街區',courses:COURSES,load:id=>loadMap(id,{blocks,loop}),layout:(roads,circuit,{open=false}={})=>buildLayout(roads,circuit,open?{reach:Infinity}:{}),theme:SANCHONG_THEME,touchRange:150,sameTown:false,fiction:'店家與建築為虛構'},
  luzhou:{name:'蘆洲街區',courses:LUZHOU_COURSES,load:id=>loadLuzhou(id,{luzhou}),layout:(roads,circuit)=>buildLuzhouLayout(roads,circuit),theme:LUZHOU_THEME,touchRange:118,sameTown:true,fiction:'店家為虛構，湧蓮寺與學校造型為示意'}
});
