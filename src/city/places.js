// Where real buildings, shop fronts, school grounds and parks stand (data/sanlu/real-places.json,
// made by scripts/sanlu-real-places.py). Outlines and spots are real; heights are partly
// estimated and what a front looks like is ours.
export const USES=['house','school','temple','works','office','public'];

// The build sends the houses and shops as one small file of bytes beside the game (vite.config.js).
export async function fetchBytes(data,from){
  if(!data.bytes)return data;
  const [name,cut]=data.bytes,answer=await fetch(from.replace(/[^/]*$/,name));if(!answer.ok)throw new Error('No '+name);
  const all=new Uint8Array(await answer.arrayBuffer());
  return {...data,boxes:all.subarray(0,cut),shops:all.subarray(cut)};
}

export function readPlaces(data){
  const raw=s=>{if(s.buffer)return new DataView(s.buffer,s.byteOffset,s.byteLength);const t=atob(s),b=new Uint8Array(t.length);for(let i=0;i<t.length;i++)b[i]=t.charCodeAt(i);return new DataView(b.buffer);};
  const b=raw(data.boxes),s=raw(data.shops),boxes=[],shops=[];
  for(let i=0;i<b.byteLength;i+=9){
    const turn=b.getUint16(i+4,true),size=b.getUint16(i+6,true)|b.getUint8(i+8)<<16;
    boxes.push({id:boxes.length,x:b.getInt16(i,true)/10,z:b.getInt16(i+2,true)/10,yaw:-(turn&4095)/4096*Math.PI,use:USES[turn>>12],w:(size&1023)/5,d:(size>>10&255)/5,floors:size>>18||1});
  }
  for(let i=0;i<s.byteLength;i+=5)shops.push({x:s.getInt16(i,true)/10,z:s.getInt16(i+2,true)/10,trade:s.getUint8(i+4)});
  const ring=l=>{const out=[];for(let i=0;i<l.length;i+=2)out.push({x:l[i]/10,z:l[i+1]/10});return out;};
  const lines=data.grounds.filter(g=>g[0]==='rails').map(g=>ring(g[3]));
  const grounds=data.grounds.filter(g=>g[0]!=='rails').map(([kind,name,gate,l])=>{
    const line=ring(l),xs=line.map(p=>p.x),zs=line.map(p=>p.z);let area=0,cx=0,cz=0;
    line.forEach((p,i)=>{const q=line[(i+1)%line.length],k=p.x*q.z-q.x*p.z;area+=k;cx+=(p.x+q.x)*k;cz+=(p.z+q.z)*k;});
    return {kind,name,line,x:cx/area/3,z:cz/area/3,area:Math.abs(area/2),box:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],
      gate:gate&&{x:gate[0]/10,z:gate[1]/10,yaw:Math.atan2(gate[2],gate[3])}};
  });
  const deck=data.freeway&&Object.fromEntries(Object.entries(data.freeway).map(([k,l])=>[k,ring(l)]));
  return {boxes,shops,grounds,tracks:lines,fuel:(data.fuel??[]).map(([x,z,chain])=>({x:x/10,z:z/10,chain})),freeway:deck,lights:ring(data.signals??[]),stops:(data.stops??[]).map(([x,z,name])=>({x:x/10,z:z/10,name})),bikes:ring(data.bikes??[]),marks:data.marks.map(([kind,name,x,z])=>({kind,name,x:x/10,z:z/10}))};
}
