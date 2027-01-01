// Where real buildings, shop fronts, school grounds and parks stand (data/sanlu/real-places.json,
// made by scripts/sanlu-real-places.py). Outlines and spots are real; heights are partly
// counted from the floors in the house numbers, partly estimated; what a front looks like is ours.
export const USES=['house','school','temple','works','office','public'];

const Z85='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#',VALUE=Object.fromEntries([...Z85].map((c,i)=>[c,i]));
// Middle storey count of the house numbers in every square; null where nobody has one.
// 1 stands for low houses of a single family.
const LEVELS=[null,[2,3,3,4],[4],[5],[6,7],[8,9,10],[12,13,14],[16,18,20]];
function readStoreys([x0,z0,wide,cell,text]){
  const plain=text.replace(/\|(.)/g,(_,c)=>'0'.repeat(VALUE[c]+1));
  return (p,roll=0)=>{
    const i=Math.floor(p.x/cell)-x0,j=Math.floor(p.z/cell)-z0;if(i<0||i>=wide||j<0)return null;
    const n=j*wide+i,v=VALUE[plain[n>>1]];if(v===undefined)return null;
    const list=LEVELS[n&1?v&7:v>>3];return list&&list[Math.floor(roll*list.length)];
  };
}

export function readPlaces(data){
  // Five characters hold four bytes.
  const raw=s=>{const v=new DataView(new ArrayBuffer(s.length/5*4));for(let i=0;i<s.length;i+=5){let n=0;for(let k=0;k<5;k++)n=n*85+VALUE[s[i+k]];v.setUint32(i/5*4,n);}return v;};
  const b=raw(data.boxes),s=raw(data.shops),boxes=[],shops=[];
  for(let i=0;i+9<=b.byteLength;i+=9){
    const turn=b.getUint16(i+4,true),size=b.getUint16(i+6,true)|b.getUint8(i+8)<<16;
    boxes.push({id:boxes.length,x:b.getInt16(i,true)/10,z:b.getInt16(i+2,true)/10,yaw:-(turn&4095)/4096*Math.PI,use:USES[turn>>12],w:(size&1023)/5,d:(size>>10&255)/5,floors:size>>18||1});
  }
  for(let i=0;i+5<=s.byteLength;i+=5)shops.push({x:s.getInt16(i,true)/10,z:s.getInt16(i+2,true)/10,trade:s.getUint8(i+4)});
  const ring=l=>{const out=[];for(let i=0;i<l.length;i+=2)out.push({x:l[i]/10,z:l[i+1]/10});return out;};
  const lines=data.grounds.filter(g=>g[0]==='rails').map(g=>ring(g[3]));
  const grounds=data.grounds.filter(g=>g[0]!=='rails').map(([kind,name,gate,l])=>{
    const line=ring(l),xs=line.map(p=>p.x),zs=line.map(p=>p.z);let area=0,cx=0,cz=0;
    line.forEach((p,i)=>{const q=line[(i+1)%line.length],k=p.x*q.z-q.x*p.z;area+=k;cx+=(p.x+q.x)*k;cz+=(p.z+q.z)*k;});
    return {kind,name,line,x:cx/area/3,z:cz/area/3,area:Math.abs(area/2),box:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],
      gate:gate&&{x:gate[0]/10,z:gate[1]/10,yaw:Math.atan2(gate[2],gate[3])}};
  });
  const deck=data.freeway&&Object.fromEntries(Object.entries(data.freeway).map(([k,l])=>[k,ring(l)]));
  return {boxes,shops,storeys:data.storeys?readStoreys(data.storeys):()=>null,grounds,tracks:lines,fuel:(data.fuel??[]).map(([x,z,chain])=>({x:x/10,z:z/10,chain})),freeway:deck,lights:ring(data.signals??[]),stops:(data.stops??[]).map(([x,z,name])=>({x:x/10,z:z/10,name})),bikes:ring(data.bikes??[]),marks:data.marks.map(([kind,name,x,z])=>({kind,name,x:x/10,z:z/10}))};
}
