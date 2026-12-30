// The map files hold thousands of outlines as plain numbers, which is easy to read and to compare but
// big to send. The build writes each run of points as the short steps from one point to the next, and
// the game turns them back into exactly the same numbers. The files in data/ stay as they are.
const MARK='~';

export function pack(v){
  if(!Array.isArray(v))return v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,pack(x)])):keep(v);
  let i=v.length;while(i&&Number.isInteger(v[i-1])&&Math.abs(v[i-1])<1e8)i--;
  i+=(v.length-i)%2;if(v.length-i<4)return v.map(pack);
  const bytes=[],put=n=>{n=n<0?-n*2-1:n*2;while(n>127){bytes.push(n&127|128);n>>>=7;}bytes.push(n);};
  for(let k=i;k<v.length;k++)put(v[k]-(k>=i+2?v[k-2]:0));
  return [...v.slice(0,i).map(pack),MARK+btoa(String.fromCharCode(...bytes)).replace(/=+$/,'')];
}
function keep(v){if(typeof v==='string'&&v[0]===MARK)throw new Error('This text looks like packed points: '+v);return v;}

export function unpack(v){
  if(!Array.isArray(v)){if(v&&typeof v==='object')for(const k in v)v[k]=unpack(v[k]);return v;}
  const last=v.at(-1);if(typeof last!=='string'||last[0]!==MARK)return v.map(unpack);
  const out=v.slice(0,-1).map(unpack),from=out.length,text=atob(last.slice(1));
  for(let i=0;i<text.length;){let n=0,s=0,c;do{c=text.charCodeAt(i++);n|=(c&127)<<s;s+=7;}while(c>127);out.push((n&1?-(n+1)/2:n/2)+(out.length>=from+2?out[out.length-2]:0));}
  return out;
}
