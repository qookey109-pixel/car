// Shop signs and street plates of the open city. Street, station, temple, school and
// market names are the real ones; what shops are called is made up (shops.js).
// Ordinary type, no logos, no copied artwork.
// Enhanced for denser, more local Taiwanese storefront feel.
import * as THREE from 'three';
import {SHOPS} from './shops.js';

const FONT='"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif',W=2048,H=2048;
export const BOARDS=SHOPS.length,BLADES=SHOPS.length;
const SCHEMES={
  green:['#0f7a43','#ffffff','#ffe35a'],
  sky:['#f7fafc','#0b57a4','#d2322a'],
  amber:['#ffd21f','#c3161c','#1b1b1b'],
  red:['#cf1f1f','#fff7e0','#ffd93b'],
  leaf:['#fdfdf4','#1d7f3c','#e8731a'],
  navy:['#123f8c','#ffffff','#ffd93b'],
  plum:['#7c1f63','#fff2f7','#ffc7dd'],
  white:['#ffffff','#c3161c','#134a9a'],
  // extra local-feeling schemes
  orange:['#ff8c1a','#1b1b1b','#fff3e0'],
  teal:['#0d7377','#ffffff','#ffd166'],
  wine:['#6b1e3a','#fff5f5','#f4c95f'],
  slate:['#2c3e50','#ecf0f1','#e74c3c']
};

// Boards six to a row at two thirds of their drawing size, upright blades below them.
const BW=W/6,BH=BW/8,BLADE_Y=Math.ceil(BOARDS/6)*BH+4,VW=48,VH=240,VN=Math.floor(W/VW);
const uv=(x,y,w,h)=>[[x/W,1-(y+h)/H],[(x+w)/W,1-(y+h)/H],[(x+w)/W,1-y/H],[x/W,1-y/H]];
export const boardUV=i=>uv((i%6)*BW+1.5,Math.floor(i/6)*BH+1.5,BW-3,BH-3);
export const bladeUV=i=>uv((i%VN)*VW+1.5,BLADE_Y+Math.floor(i/VN)*VH+1.5,VW-3,VH-3);

export function citySigns(){
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const g=canvas.getContext('2d');g.textAlign='center';g.textBaseline='middle';
  const roundel=(x,y,r,ch,fill,ink)=>{
    g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    g.fillStyle=ink;g.font=`900 ${r*1.35}px ${FONT}`;g.fillText(ch,x,y+r*.08);
  };

  // Horizontal board above the shop front – more layout variety.
  const board=(x,y,[name,ch,sub,scheme],i)=>{
    const schemes=Object.keys(SCHEMES);
    const sch=SCHEMES[scheme]||SCHEMES[schemes[i%schemes.length]];
    const [paper,ink,pop]=sch;
    const kind=i%6; // more variants
    g.fillStyle=paper;g.fillRect(x,y,512,64);

    // accent bars / side blocks / frames
    if(kind===0){ // top+bottom thin accent
      g.fillStyle=pop;g.fillRect(x,y,512,6);g.fillRect(x,y+58,512,6);
    }else if(kind===1){ // left colour block
      g.fillStyle=ink;g.fillRect(x,y,72,64);
      g.fillStyle=pop;g.fillRect(x+72,y,8,64);
    }else if(kind===2){ // right colour block for sub
      g.fillStyle=ink;g.fillRect(x+360,y,152,64);
    }else if(kind===3){ // full border
      g.strokeStyle=ink;g.lineWidth=5;g.strokeRect(x+3,y+3,506,58);
    }else if(kind===4){ // top thick bar + side stripe
      g.fillStyle=pop;g.fillRect(x,y,512,10);
      g.fillStyle=ink;g.fillRect(x,y,10,64);
    }else{ // double side frames
      g.fillStyle=ink;g.fillRect(x,y,12,64);g.fillRect(x+500,y,12,64);
      g.fillStyle=pop;g.fillRect(x+12,y,6,64);g.fillRect(x+494,y,6,64);
    }

    // roundel / logo circle
    const roundelX = (kind===1)?36:36;
    const roundelFill = (kind===1||kind===2)?pop:ink;
    const roundelInk  = (kind===1||kind===2)?paper:paper;
    roundel(x+roundelX,y+32,22,ch,roundelFill,roundelInk);

    // main name
    const nameMax = sub ? 280 : 400;
    const nameX   = sub ? 210 : 280;
    g.font=`900 ${name.length>6?36:name.length>4?42:48}px ${FONT}`;
    g.fillStyle = (kind===1)?ink:ink;
    if(kind===1) g.fillStyle=paper; // on dark block we already handled roundel
    g.fillStyle=ink;
    g.fillText(name,x+nameX,y+34,nameMax);

    // subtitle / secondary line
    if(sub){
      const parts = sub.length>7
        ? [sub.slice(0,Math.ceil(sub.length/2)),sub.slice(Math.ceil(sub.length/2))].map(t=>t.replace(/^．|．$/g,''))
        : [sub];
      g.fillStyle = (kind===2)?paper:pop;
      if(scheme==='amber'||scheme==='orange') g.fillStyle='#1b1b1b';
      g.font=`bold ${parts.length>1?20:24}px ${FONT}`;
      parts.forEach((t,k)=>g.fillText(t,x+440,y+(parts.length>1?18+k*24:32),120));
    }
  };

  // Vertical hanging blade – denser, more authentic Taiwanese vertical signs.
  const blade=(x,y,h,[name,ch,sub,scheme],i)=>{
    const schemes=Object.keys(SCHEMES);
    const sch=SCHEMES[scheme]||SCHEMES[schemes[i%schemes.length]];
    const [paper,ink,pop]=sch;
    const kind=i%5;
    g.fillStyle=paper;g.fillRect(x,y,64,h);

    let top=6, end=h-6;

    // top roundel / header block
    if(kind===0){ // classic roundel on paper
      roundel(x+32,y+30,24,ch,ink,paper);
      top=68;
    }else if(kind===1){ // dark header block + white roundel
      g.fillStyle=ink;g.fillRect(x,y,64,62);
      roundel(x+32,y+31,23,ch,paper,ink);
      top=70;
    }else if(kind===2){ // pop colour header
      g.fillStyle=pop;g.fillRect(x,y,64,58);
      g.fillStyle=ink;g.font=`900 28px ${FONT}`;g.fillText(ch,x+32,y+32);
      top=64;
    }else if(kind===3){ // thin top bar only, no roundel
      g.fillStyle=pop;g.fillRect(x,y,64,8);
      top=14;
    }else{ // full border, roundel inside
      g.strokeStyle=pop;g.lineWidth=4;g.strokeRect(x+2,y+2,60,h-4);
      roundel(x+32,y+32,22,ch,ink,paper);
      top=66;
    }

    // bottom subtitle block
    if(sub && kind!==3){
      const blockH=48;
      g.fillStyle=(kind===0||kind===4)?pop:ink;
      g.fillRect(x,y+h-blockH,64,blockH);
      g.fillStyle=(kind===0||kind===4)
        ? ((scheme==='green'||scheme==='red'||scheme==='navy'||scheme==='plum'||scheme==='wine')?'#1b1b1b':paper)
        : paper;
      g.font=`bold 17px ${FONT}`;
      const t=sub.split('．');
      t.slice(0,2).forEach((s,k)=>g.fillText(s,x+32,y+h-(t.length>1?34-k*18:24),58));
      end=h-blockH-4;
    }

    // border for some styles
    if(kind===1||kind===3){
      g.strokeStyle=pop;g.lineWidth=3;g.strokeRect(x+2,y+2,60,h-4);
    }

    // vertical name – tighter, more natural spacing
    const chars=[...name];
    const avail=end-top;
    const step=Math.min(72, avail/Math.max(chars.length,1));
    const from=top+(avail-step*chars.length)/2;
    g.fillStyle=ink;
    g.font=`900 ${Math.min(52,step*0.82)}px ${FONT}`;
    chars.forEach((c,k)=>g.fillText(c,x+32,y+from+step*(k+0.5),58));
  };

  SHOPS.forEach((s,i)=>{
    g.setTransform(BW/512,0,0,BH/64,(i%6)*BW,Math.floor(i/6)*BH);
    board(0,0,s,i>>1);
  });
  SHOPS.forEach((s,i)=>{
    g.setTransform(0.75,0,0,0.75,(i%VN)*VW,BLADE_Y+Math.floor(i/VN)*VH);
    blade(0,0,320,s,i);
  });

  const t=new THREE.CanvasTexture(canvas);
  t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=4;
  return t;
}

// English line of a street plate, in the spelling the city uses.
const SAY={新北市:'New Taipei',四維:'Siwei',中興:'Zhongxing',更洲:'Gengzhou',國道:'Guodao',三信:'Sanxin',三和:'Sanhe',三寧:'Sanning',三張:'Sanzhang',三民:'Sanmin',三陽:'Sanyang',中原:'Zhongyuan',中山:'Zhongshan',中正:'Zhongzheng',五華:'Wuhua',仁勇:'Renyong',仁化:'Renhua',仁愛:"Ren'ai",仁義:'Renyi',信義:'Xinyi',元信:'Yuanxin',光榮:'Guangrong',光華:'Guanghua',力行:'Lixing',大勇:'Dayong',大智:'Dazhi',安和:'Anhe',得勝:'Desheng',復興:'Fuxing',忠孝:'Zhongxiao',慈愛:"Ci'ai",成功:'Chenggong',捷運:'Jieyun',文化:'Wenhua',正義:'Zhengyi',民族:'Minzu',民權:'Minquan',民生:'Minsheng',民義:'Minyi',水漾:'Shuiyang',永平:'Yongping',永康:'Yongkang',永春:'Yongchun',永福:'Yongfu',溪尾:'Xiwei',環堤:'Huandi',環河:'Huanhe',碧華:'Bihua',福德:'Fude',福隆:'Fulong',自強:'Ziqiang',車路頭:'Chelutou',進安:"Jin'an",重新:'Chongxin',重陽:'Chongyang',長榮:'Changrong',長樂:'Changle',集仁:'Jiren',集美:'Jimei',集賢:'Jixian',頂崁:'Dingkan',龍門:'Longmen',
  三光:'Sanguang',三德:'Sande',三賢:'Sanxian',中央:'Zhongyang',中寮:'Zhongliao',中興:'Zhongxing',中華:'Zhonghua',九芎:'Jiuqiong',五福:'Wufu',仁和:'Renhe',仁壽:'Renshou',仁孝:'Renxiao',仁安:"Ren'an",仁忠:'Renzhong',仁政:'Renzheng',仁昌:'Renchang',仁福:'Renfu',仁美:'Renmei',仁興:'Renxing',仁華:'Renhua',仁賢:'Renxian',介壽:'Jieshou',保和:'Baohe',光復:'Guangfu',光明:'Guangming',光興:'Guangxing',公園:'Gongyuan',六張:'Liuzhang',分子尾:'Fenziwei',化仁:'Huaren',吉祥:'Jixiang',同安:"Tong'an",名源:'Mingyuan',和平:'Heping',國道:'Guodao',國隆:'Guolong',大仁:'Daren',大同:'Datong',大有:'Dayou',大榮:'Darong',如意:'Ruyi',安慶:'Anqing',安樂:'Anle',安興:'Anxing',富福:'Fufu',富華:'Fuhua',富貴:'Fugui',市前:'Shiqian',平安:"Ping'an",後竹圍:'Houzhuwei',新生:'Xinsheng',新興:'Xinxing',昌隆:'Changlong',明德:'Mingde',明志:'Mingzhi',朝陽:'Chaoyang',正和:'Zhenghe',正德:'Zhengde',水湳:'Shuinan',永安:"Yong'an",永德:'Yongde',永樂:'Yongle',河邊:'Hebian',泉州:'Quanzhou',疏洪:'Shuhong',福和:'Fuhe',福華:'Fuhua',福裕:'Fuyu',秀江:'Xiujiang',穀保:'Gubao',竹圍:'Zhuwei',竹圍仔:'Zhuweizai',簡仔舍:'Jianzaishe',自由:'Ziyou',興華:'Xinghua',萬壽:'Wanshou',貴陽:'Guiyang',通華:'Tonghua',過圳:'Guozun',錦通:'Jintong',長元:'Changyuan',長壽:'Changshou',長安:"Chang'an",長春:'Changchun',長興:'Changxing',開元:'Kaiyuan',集勇:'Jiyong',集成:'Jicheng',集智:'Jizhi',集英:'Jiying',雙園:'Shuangyuan',電信:'Dianxin',鷺江:'Lujiang',龍濱:'Longbin'};
export function english(name){
  if(name==='忠孝橋引道')return 'Zhongxiao Bridge';if(name==='永安涵洞')return 'Yongan Culvert';
  const m=/^(.+?)(一|二)?([東西南北])?(路|街|大道)(?:([一二三四五六七])段)?(?:(\d+)巷)?(?:(\d+)弄)?$/.exec(name.replace('新北大道','新北市大道'));if(!m||!SAY[m[1]])return '';
  const road=[SAY[m[1]],{一:'1st',二:'2nd'}[m[2]],{東:'E.',西:'W.',南:'S.',北:'N.'}[m[3]],{路:'Rd.',街:'St.',大道:'Blvd.'}[m[4]]].filter(Boolean).join(' ');
  return (m[7]?`Aly. ${m[7]}, `:'')+(m[6]?`Ln. ${m[6]}, `:'')+(m[5]?`Sec. ${'一二三四五六七'.indexOf(m[5])+1}, `:'')+road;
}
