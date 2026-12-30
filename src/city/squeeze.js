// The map files hold thousands of outlines as plain numbers, which is easy to read and to compare but
// big to send. The build writes each run of points as the short steps from one point to the next, and
// the game turns them back into exactly the same numbers. The files in data/ stay as they are.
const MARK='~';
// Two characters out of 91 carry 13 bits, where base64 carries 12. The 91 are those that stand in
// quotes as they are; a short rest goes into a single character. The long base64 texts in the
// files go out this way too and come back as they were.
const SIGNS=Array.from({length:95},(_,i)=>String.fromCharCode(32+i)).filter(c=>!'"\\\'`'.includes(c)).join('');
export function write(bytes){
  let out='',b=0,n=0;const two=()=>{out+=SIGNS[b%91]+SIGNS[Math.floor(b/91)];};
  for(const q of bytes){b|=q<<n;n+=8;if(n>=13){const rest=b>>>13;b&=8191;two();b=rest;n-=13;}}
  if(n>6)two();else if(n)out+=SIGNS[b];return out;
}
const PLACE=Object.fromEntries([...SIGNS].map((c,i)=>[c,i]));
export function read(text){
  const out=[];let b=0,n=0;
  for(let i=0;i<text.length;i+=2){const pair=i+1<text.length;b|=(PLACE[text[i]]+(pair?PLACE[text[i+1]]*91:0))<<n;n+=pair?13:6;while(n>7){out.push(b&255);b>>>=8;n-=8;}}
  return out;
}
const long=s=>s.length>999&&/^[\w+/]+=*$/.test(s)&&btoa(atob(s))===s;

export function pack(v){
  if(!Array.isArray(v))return v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,pack(x)])):keep(v);
  let i=v.length;while(i&&Number.isInteger(v[i-1])&&Math.abs(v[i-1])<1e8)i--;
  i+=(v.length-i)%2;if(v.length-i<4)return v.map(pack);
  const bytes=[],put=n=>{n=n<0?-n*2-1:n*2;while(n>127){bytes.push(n&127|128);n>>>=7;}bytes.push(n);};
  for(let k=i;k<v.length;k++)put(v[k]-(k>=i+2?v[k-2]:0));
  return [...v.slice(0,i).map(pack),MARK+write(bytes)];
}
function keep(v){if(typeof v==='string'&&v[0]===MARK)throw new Error('This text looks like packed points: '+v);return typeof v==='string'&&long(v)?MARK+write([...atob(v)].map(c=>c.charCodeAt(0))):v;}

export function unpack(v){
  if(!Array.isArray(v)){if(v&&typeof v==='object')for(const k in v)v[k]=unpack(v[k]);return typeof v==='string'&&v[0]===MARK?btoa(read(v.slice(1)).map(c=>String.fromCharCode(c)).join('')):v;}
  const last=v.at(-1);if(typeof last!=='string'||last[0]!==MARK)return v.map(unpack);
  const out=v.slice(0,-1).map(unpack),from=out.length,bytes=read(last.slice(1));
  for(let i=0;i<bytes.length;){let n=0,s=0,c;do{c=bytes[i++];n|=(c&127)<<s;s+=7;}while(c>127);out.push((n&1?-(n+1)/2:n/2)+(out.length>=from+2?out[out.length-2]:0));}
  return out;
}
