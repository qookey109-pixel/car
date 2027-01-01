// Fetches the kit and dresses people beside the game, so that nobody new ever costs it a frame.
import {dressFine,readKit} from './fineLook.js';
let kit=null;
const bytes=(list,k)=>{const o=new Uint8Array(list.length);for(let i=0;i<o.length;i++)o[i]=Math.round(list[i]*k);return o;};
onmessage=async({data:m})=>{
  try{
    if(m.url){const r=await fetch(m.url);if(!r.ok)throw new Error(m.url);kit=readKit(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());postMessage({ready:true,bones:kit.bones,flowers:kit.tiles.flowers});return;}
    const d=dressFine(kit,m.look,m.who),skin=bytes(d.weight,255),normal=new Int8Array(d.normal.length),uv=new Uint16Array(d.uv.length);
    // The four shares of a corner have to come to exactly one.
    for(let i=0;i<skin.length;i+=4)skin[i]+=255-skin[i]-skin[i+1]-skin[i+2]-skin[i+3];for(let i=0;i<normal.length;i++)normal[i]=Math.round(d.normal[i]*127);for(let i=0;i<uv.length;i++)uv[i]=Math.round(d.uv[i]*65535);
    const o={id:m.id,joints:d.joints,body:d.body,face:d.face,style:d.style,position:d.position,normal,uv,color:bytes(d.color,255),deco:bytes(d.deco,255),more:bytes(d.more,255),bone:d.bone,weight:skin,index:d.index};
    postMessage(o,[o.position,o.normal,o.uv,o.color,o.deco,o.more,o.bone,o.weight,o.index].map(a=>a.buffer));
  }catch(e){postMessage({id:m.id,failed:String(e)});}
};
