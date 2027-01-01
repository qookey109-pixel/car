// The map files hold thousands of outlines as plain numbers, which is easy to read and to compare but
// big to send. The build writes each run of points as the short steps from one point to the next, and
// the game turns them back into exactly the same numbers. The files in data/ stay as they are.
// Long Z85 texts (the houses and shops, rows of the same few bytes each) are coded again by how
// often each byte turns up in its place in the row, and written with 91 plain characters.
const MARK='~',ROWS='^',SIGNS=Array.from({length:95},(_,i)=>String.fromCharCode(32+i)).filter(c=>!'"\'`\\'.includes(c)).join('');

// One guess per bit, given the place in the row and the bits before it; it learns as it goes.
const learner=width=>{const odds=new Uint16Array(width*256).fill(32768);return {of:k=>odds[k]>>>4||1,saw(k,bit){odds[k]+=bit?-(odds[k]>>>6):(65535-odds[k])>>>6;}};};
function packRows(bytes,width){
  const l=learner(width),out=[];let low=0,range=0xffffffff;
  const carry=()=>{let i=out.length-1;while(out[i]===255)out[i--]=0;out[i]++;};
  for(let i=0;i<bytes.length;i++)for(let b=7,node=1;b>=0;b--){
    const bit=bytes[i]>>b&1,k=i%width*256+node,cut=(range>>>12)*l.of(k);
    if(bit){low+=cut;range-=cut;if(low>0xffffffff){low-=0x100000000;carry();}}else range=cut;
    l.saw(k,bit);node=node*2+bit;
    while(range<0x1000000){out.push(low>>>24);low=low*256%0x100000000;range=range*256;}
  }
  for(let i=0;i<4;i++){out.push(low>>>24);low=low*256%0x100000000;}
  return out;
}
function unpackRows(code,width,length){
  const l=learner(width),bytes=new Uint8Array(length);let at=4,range=0xffffffff,value=((code[0]<<24|code[1]<<16|code[2]<<8|code[3])>>>0);
  for(let i=0;i<length;i++){
    let node=1;
    while(node<256){
      const k=i%width*256+node,cut=(range>>>12)*l.of(k),bit=value>=cut?1:0;
      if(bit){value-=cut;range-=cut;}else range=cut;
      l.saw(k,bit);node=node*2+bit;
      while(range<0x1000000){value=(value*256+(code[at++]??0))%0x100000000;range*=256;}
    }
    bytes[i]=node;
  }
  return bytes;
}
// 13 bits in two characters.
function toSigns(bytes){let s='',held=0,n=0;const put=()=>{const v=held&8191;s+=SIGNS[v%91]+SIGNS[Math.floor(v/91)];held>>>=13;n-=13;};for(const b of bytes){held|=b<<n;n+=8;if(n>=13)put();}if(n>0)put();return s;}
function fromSigns(s){const out=[],sign={};for(let i=0;i<91;i++)sign[SIGNS[i]]=i;let held=0,n=0;for(let i=0;i<s.length;i+=2){held|=(sign[s[i]]+sign[s[i+1]]*91)<<n;n+=13;while(n>=8){out.push(held&255);held>>>=8;n-=8;}}return out;}
// The same text places.js reads: five characters for four bytes.
const Z85='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#';
const bytesOf=t=>{const o=new Uint8Array(t.length/5*4),v=new DataView(o.buffer);for(let i=0;i<t.length;i+=5){let n=0;for(let k=0;k<5;k++)n=n*85+Z85.indexOf(t[i+k]);v.setUint32(i/5*4,n);}return o;};
const textOf=b=>{const v=new DataView(b.buffer),o=[];for(let i=0;i<b.length;i+=4){let n=v.getUint32(i),s='';for(let k=0;k<5;k++){s=Z85[n%85]+s;n=Math.floor(n/85);}o.push(s);}return o.join('');};
function rows(text){
  if(text.length<4000||text.length%5||[...text].some(c=>!Z85.includes(c)))return text;
  const bytes=bytesOf(text);let best=null;for(let w=1;w<=12;w++){const c=packRows(bytes,w);if(!best||c.length<best.c.length)best={w,c};}
  return ROWS+best.w+','+bytes.length+','+toSigns(best.c);
}
function fromRows(t){const [,w,n]=/^.(\d+),(\d+),/.exec(t);return textOf(unpackRows(fromSigns(t.slice(3+w.length+n.length)),+w,+n));}

export function pack(v){
  if(!Array.isArray(v))return v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,pack(x)])):keep(v);
  let i=v.length;while(i&&Number.isInteger(v[i-1])&&Math.abs(v[i-1])<1e8)i--;
  i+=(v.length-i)%2;if(v.length-i<4)return v.map(pack);
  const bytes=[],put=n=>{n=n<0?-n*2-1:n*2;while(n>127){bytes.push(n&127|128);n>>>=7;}bytes.push(n);};
  for(let k=i;k<v.length;k++)put(v[k]-(k>=i+2?v[k-2]:0));
  return [...v.slice(0,i).map(pack),MARK+btoa(String.fromCharCode(...bytes)).replace(/=+$/,'')];
}
function keep(v){if(typeof v!=='string')return v;if(v[0]===MARK||v[0]===ROWS)throw new Error('This text looks packed: '+v);return rows(v);}

export function unpack(v){
  if(!Array.isArray(v)){if(v&&typeof v==='object')for(const k in v)v[k]=unpack(v[k]);return typeof v==='string'&&v[0]===ROWS?fromRows(v):v;}
  const last=v.at(-1);if(typeof last!=='string'||last[0]!==MARK)return v.map(unpack);
  const out=v.slice(0,-1).map(unpack),from=out.length,text=atob(last.slice(1));
  for(let i=0;i<text.length;){let n=0,s=0,c;do{c=text.charCodeAt(i++);n|=(c&127)<<s;s+=7;}while(c>127);out.push((n&1?-(n+1)/2:n/2)+(out.length>=from+2?out[out.length-2]:0));}
  return out;
}

// The coded rows are bytes, so the build sends them as a file of their own (vite.config.js), a fifth
// smaller than as text. apart() takes them out of a packed file, together() puts them back.
export function apart(v){
  const rest={...v},parts=[],all=[];
  for(const [k,x] of Object.entries(v))if(typeof x==='string'&&x[0]===ROWS){const at=x.indexOf(',',x.indexOf(',')+1)+1,b=fromSigns(x.slice(at));parts.push([k,x.slice(0,at),b.length]);for(const q of b)all.push(q);delete rest[k];}
  return {rest:{...rest,parts},bytes:Uint8Array.from(all)};
}
export async function together({parts,file,...v},from){
  if(!file)return v;
  const answer=await fetch(from.replace(/[^/]*$/,file));if(!answer.ok)throw new Error('No '+file);
  const all=new Uint8Array(await answer.arrayBuffer());let i=0;
  for(const [k,head,n] of parts)v[k]=head+toSigns(all.subarray(i,i+=n));
  return v;
}
