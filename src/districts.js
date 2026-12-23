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
  sanchong:{name:'三重街區',courses:COURSES,load:id=>loadMap(id,{blocks,loop}),layout:buildLayout,theme:SANCHONG_THEME,touchRange:150},
  luzhou:{name:'蘆洲街區',courses:LUZHOU_COURSES,load:id=>loadLuzhou(id,{luzhou}),layout:buildLuzhouLayout,theme:LUZHOU_THEME,touchRange:118}
});
