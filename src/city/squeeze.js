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

// What is left of a packed file is text, and it is coded once more on its way out: five guesses
// for every bit, from the last one, two, three, four and six characters, weighed by how well each has
// done so far. Only sums and products of plain numbers, so every browser works out the same bits.
// code(bytes) makes it small, code(small, length) brings it back.
const KNOTS=[1,2,3,6,10,16,27,45,73,120,194,310,488,747,1101,1546,2047,2549,2994,3348,3607,3785,3901,3975,4024,4050,4068,4079,4085,4089,4092,4093,4094],LOOK=[1,2,3,4,6];
export function code(input,length=null){
  const back=length!==null,total=back?length:input.length,text=back?new Uint8Array(total):input,out=[],N=LOOK.length,SIZE=1<<18;
  // Odds out of 4096 from a score, and the other way round.
  const odds=d=>{if(d>2047)return 4094;if(d<-2047)return 1;const w=d&127,i=(d>>7)+16;return Math.max(1,KNOTS[i]*(128-w)+KNOTS[i+1]*w+64>>7);},score=new Int16Array(4096).fill(2047);
  for(let x=-2047,p=0;x<2048;x++)for(const v=odds(x);p<=v;p++)score[p]=x;
  const guess=new Uint16Array(N*SIZE).fill(32768),seen=new Uint8Array(N*SIZE),weight=new Float64Array(N*256).fill(.3),at=new Int32Array(N),said=new Float64Array(N),past=new Int32Array(N);
  let low=0,range=0xffffffff,value=0,next=0;if(back)for(;next<4;next++)value=value*256+input[next];
  const carry=()=>{let i=out.length-1;while(out[i]===255)out[i--]=0;out[i]++;};
  for(let i=0;i<total;i++){
    for(let j=0;j<N;j++){let h=LOOK[j];for(let k=1;k<=LOOK[j];k++)h=Math.imul(h,0x2f0b4c47)+(text[i-k]??0)+1|0;past[j]=Math.imul(h,0x2c1b3c6d);}
    let node=1;
    for(let b=7;b>=0;b--){
      let sum=0;const w=node*N;
      for(let j=0;j<N;j++){let k=Math.imul(past[j]^Math.imul(node,0x9e3779b1),0x297a2d39);k=at[j]=j*SIZE+((k^k>>>15)&SIZE-1);said[j]=seen[k]?score[guess[k]>>>4]/256:0;sum+=said[j]*weight[w+j];}
      const p=odds(Math.round(sum*256)),cut=(range>>>12)*p;let bit;
      if(back){bit=value<cut?1:0;if(!bit)value-=cut;}else{bit=text[i]>>b&1;if(!bit){low+=cut;if(low>0xffffffff){low-=0x100000000;carry();}}}
      range=bit?cut:range-cut;
      while(range<0x1000000){if(back)value=(value*256+(input[next++]??0))%0x100000000;else{out.push(low>>>24);low=low*256%0x100000000;}range*=256;}
      const miss=(bit-p/4096)*.02;
      for(let j=0;j<N;j++){const k=at[j];weight[w+j]+=miss*said[j];guess[k]+=((bit?65535:0)-guess[k])/(seen[k]+1.5);if(seen[k]<30)seen[k]++;}
      node=node*2+bit;
    }
    if(back)text[i]=node;
  }
  if(back)return text;
  for(let i=0;i<4;i++){out.push(low>>>24);low=low*256%0x100000000;}
  return Uint8Array.from(out);
}

// The build sends each map as one file of bytes (vite.config.js): the coded text, then the coded
// rows. apart() makes it, together() puts the map back.
export function apart(v){
  const rest={...v},parts=[],all=[];
  for(const [k,x] of Object.entries(v))if(typeof x==='string'&&x[0]===ROWS){const at=x.indexOf(',',x.indexOf(',')+1)+1,b=fromSigns(x.slice(at));parts.push([k,x.slice(0,at),b.length]);for(const q of b)all.push(q);delete rest[k];}
  const text=new TextEncoder().encode(JSON.stringify(rest)),small=code(text),bytes=new Uint8Array(small.length+all.length);bytes.set(small);bytes.set(all,small.length);
  return {rest:{long:text.length,small:small.length,parts},bytes};
}
export async function together({file,long,small,parts,...v},from){
  if(!file)return v;
  const answer=await fetch(from.replace(/[^/]*$/,file));if(!answer.ok)throw new Error('No '+file);
  const all=new Uint8Array(await answer.arrayBuffer());let i=small;
  v=JSON.parse(new TextDecoder().decode(code(all.subarray(0,small),long)));
  for(const [k,head,n] of parts)v[k]=head+toSigns(all.subarray(i,i+=n));
  return v;
}
