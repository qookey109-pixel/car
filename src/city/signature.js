// What sets each of the player's rides apart by ear and at night, fetched beside the map.
import {URLS} from '../audio/real.js';
import {makeHorn} from '../audio/horns.js';
export {makeHeadlights,lampLevel} from './headlights.js';
// Every clip in the folder takes its turn; names that start with taigi are Taiwanese.
const files=import.meta.glob('../audio/voices/*.mp3',{eager:true,query:'?url',import:'default'});
export const horn=audio=>makeHorn(audio,Object.fromEntries(Object.entries(files).map(([path,url])=>[path.split('/').at(-1).replace('.mp3',''),url])));
// The recordings that stand in for the made-up sounds, by the name of their file.
for(const [path,url] of Object.entries(import.meta.glob('../audio/real/*.mp3',{eager:true,query:'?url',import:'default'})))URLS[path.split('/').at(-1).replace('.mp3','')]=url;
export {CharacterSounds} from '../audio/CharacterSounds.js';
