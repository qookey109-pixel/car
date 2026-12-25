// Shop signs and street plates of the open city. Street, station, temple, school and
// market names are the real ones; every shop name is made up, because no source we
// may use says which shop stands where. Ordinary type, no logos, no copied artwork.
import * as THREE from 'three';
import {boardUV as oldBoard,bladeUV as oldBlade} from '../sanchong/StreetScene.js';

const FONT='"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif',OLD=1152,H=2048;
export const BOARDS=56,BLADES=64;
// name, the one character in its roundel, what it sells, colour scheme
const MORE=[
  ['安康藥局','藥','健保處方．奶粉尿布','green'],['建成牙醫診所','牙','植牙．矯正．健保','sky'],['正大機車行','車','保養．輪胎．電瓶','amber'],['阿財便當','飯','雞腿．排骨．爌肉','red'],
  ['好茶坊','茶','珍珠奶茶．鮮果茶','leaf'],['志明通訊','訊','手機維修．門號','navy'],['美心髮型','髮','洗．剪．燙．染','plum'],['永安當舖','當','汽機車借款','red'],
  ['金城不動產','屋','買賣．租賃','green'],['升學文理補習班','文','國小．國中．高中','amber'],['大發文具行','筆','影印．刻印．禮品','sky'],['新蘆書局','書','參考書．雜誌','navy'],
  ['阿珍早餐店','早','蛋餅．漢堡．豆漿','leaf'],['三蘆洗衣','洗','乾洗．水洗．燙衣','sky'],['祥和眼科','眼','配鏡．驗光．健保','white'],['順心中醫','醫','針灸．傷科','white'],
  ['東北水餃','餃','手工現包．酸辣湯','red'],['港邊熱炒','炒','生猛海鮮．合菜','amber'],['福星釣具','釣','釣竿．活餌','navy'],['宏達水電行','電','安裝．修理．抓漏','white'],
  ['上好麵包','包','現烤出爐','plum'],['毛毛寵物','寵','美容．住宿．飼料','leaf'],['聯興汽車材料','材','引擎．板金．烤漆','navy'],['佳佳幼兒園','幼','招生中','amber'],
  ['平安旅社','宿','休息．住宿','plum'],['星空網咖','網','二十四小時','navy'],['歡唱歌坊','歌','包廂．餐飲','red'],['鐵板牛排','排','附湯．飲料','amber'],
  ['正骨國術館','骨','跌打損傷','white'],['冷氣冷凍','冷','安裝．維修．灌冷媒','sky'],['鎖匙刻印','鎖','開鎖．晶片鎖','red'],['河堤停車場','停','月租．臨停','sky']
];
const SCHEMES={green:['#0f7a43','#ffffff','#ffe35a'],sky:['#f7fafc','#0b57a4','#d2322a'],amber:['#ffd21f','#c3161c','#1b1b1b'],red:['#cf1f1f','#fff7e0','#ffd93b'],leaf:['#fdfdf4','#1d7f3c','#e8731a'],navy:['#123f8c','#ffffff','#ffd93b'],plum:['#7c1f63','#fff2f7','#ffc7dd'],white:['#ffffff','#c3161c','#134a9a']};
const OLDER=['red','amber','white','navy','green','leaf','amber','plum'];

const uv=(x,y,w,h)=>[[x/2048,1-(y+h)/H],[(x+w)/2048,1-(y+h)/H],[(x+w)/2048,1-y/H],[x/2048,1-y/H]];
// The first sheet keeps its old layout, so the market houses' own coordinates only shift.
export const shift=q=>q.map(([u,v])=>[u,1-(1-v)*OLD/H]);
export const boardUV=i=>i<32||i>=100?shift(oldBoard(i<32?i:i-100+32)):uv(((i-32)%4)*512+2,OLD+Math.floor((i-32)/4)*64+2,508,60);
export const bladeUV=i=>i<32?shift(oldBlade(i)):uv((i-32)*64+2,OLD+386,60,508);

export function citySigns({shops,temples}){
  const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=H;
  const g=canvas.getContext('2d');g.textAlign='center';g.textBaseline='middle';
  const roundel=(x,y,r,ch,fill,ink)=>{g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.fillStyle=ink;g.font=`900 ${r*1.35}px ${FONT}`;g.fillText(ch,x,y+r*.08);};
  const board=(x,y,[name,ch,sub,scheme],i)=>{
    const [paper,ink,pop]=SCHEMES[scheme],kind=!sub&&i%4===2?0:i%4;g.fillStyle=paper;g.fillRect(x,y,512,64);
    if(kind===1){g.fillStyle=pop;g.fillRect(x,y,512,7);g.fillRect(x,y+57,512,7);}
    if(kind===2){g.fillStyle=ink;g.fillRect(x+372,y,140,64);}
    if(kind===3){g.strokeStyle=ink;g.lineWidth=5;g.strokeRect(x+4,y+4,504,56);}
    roundel(x+36,y+32,24,ch,kind===2?pop:ink,paper);
    g.font=`900 ${name.length>5?40:47}px ${FONT}`;g.fillStyle=ink;g.fillText(name,x+(sub?216:286),y+35,sub?290:420);
    if(sub){const [a,b]=[sub.slice(0,Math.ceil(sub.length/2)),sub.slice(Math.ceil(sub.length/2))],parts=sub.length>6?[a,b].map(t=>t.replace(/^．|．$/g,'')):[sub];g.fillStyle=kind===2?paper:pop;if(kind!==2&&scheme==='amber')g.fillStyle='#1b1b1b';g.font=`bold ${parts.length>1?23:27}px ${FONT}`;parts.forEach((t,k)=>g.fillText(t,x+440,y+(parts.length>1?20+k*26:34),126));}
  };
  const blade=(x,y,h,[name,ch,sub,scheme],i)=>{
    const [paper,ink,pop]=SCHEMES[scheme],kind=i%4;g.fillStyle=paper;g.fillRect(x,y,64,h);
    let top=8,end=h-8;
    if(kind!==1){if(kind===2){g.fillStyle=ink;g.fillRect(x,y,64,64);roundel(x+32,y+32,25,ch,paper,ink);}else roundel(x+32,y+34,26,ch,ink,paper);top=70;}
    if(sub&&kind!==3){g.fillStyle=kind===0?pop:ink;g.fillRect(x,y+h-46,64,46);g.fillStyle=kind===0&&(scheme==='green'||scheme==='red'||scheme==='navy'||scheme==='plum')?ink==='#ffffff'||scheme==='red'||scheme==='plum'?'#1b1b1b':paper:paper;g.font=`bold 19px ${FONT}`;const t=sub.split('．');t.slice(0,2).forEach((s,k)=>g.fillText(s,x+32,y+h-(t.length>1?33-k*21:23),60));end=h-50;}
    if(kind===1||kind===3){g.strokeStyle=pop;g.lineWidth=5;g.strokeRect(x+3,y+3,58,h-6);}
    const chars=[...name],step=Math.min(78,(end-top)/chars.length),from=top+((end-top)-step*chars.length)/2;g.fillStyle=ink;g.font=`900 ${Math.min(56,step*.86)}px ${FONT}`;
    chars.forEach((c,k)=>g.fillText(c,x+32,y+from+step*(k+.52),58));
  };
  const older=shops.map((name,i)=>[name,name.at(-1),'',OLDER[(i*5+(i>>3))%8]]);
  older.forEach((s,i)=>{board((i%4)*512,Math.floor(i/4)*64,s,i);blade(i*64,576,448,s,i+1);});
  temples.forEach((text,k)=>{const i=32+k,x=(i%4)*512,y=Math.floor(i/4)*64;g.fillStyle='#8f1512';g.fillRect(x,y,512,64);g.strokeStyle='#f0c24a';g.lineWidth=6;g.strokeRect(x+5,y+5,502,54);g.fillStyle='#ffd76a';g.font=`900 44px ${FONT}`;g.fillText(text,x+256,y+34,470);});
  MORE.slice(0,24).forEach((s,i)=>board((i%4)*512,OLD+Math.floor(i/4)*64,s,i>>1));
  MORE.forEach((s,i)=>blade(i*64,OLD+384,512,s,i));
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}

// English line of a street plate, in the spelling the city uses.
const SAY={新北市:'New Taipei',三信:'Sanxin',三和:'Sanhe',三寧:'Sanning',三張:'Sanzhang',三民:'Sanmin',三陽:'Sanyang',中原:'Zhongyuan',中山:'Zhongshan',中正:'Zhongzheng',五華:'Wuhua',仁勇:'Renyong',仁化:'Renhua',仁愛:"Ren'ai",仁義:'Renyi',信義:'Xinyi',元信:'Yuanxin',光榮:'Guangrong',光華:'Guanghua',力行:'Lixing',大勇:'Dayong',大智:'Dazhi',安和:'Anhe',得勝:'Desheng',復興:'Fuxing',忠孝:'Zhongxiao',慈愛:"Ci'ai",成功:'Chenggong',捷運:'Jieyun',文化:'Wenhua',正義:'Zhengyi',民族:'Minzu',民權:'Minquan',民生:'Minsheng',民義:'Minyi',水漾:'Shuiyang',永平:'Yongping',永康:'Yongkang',永春:'Yongchun',永福:'Yongfu',溪尾:'Xiwei',環堤:'Huandi',環河:'Huanhe',碧華:'Bihua',福德:'Fude',福隆:'Fulong',自強:'Ziqiang',車路頭:'Chelutou',進安:"Jin'an",重新:'Chongxin',重陽:'Chongyang',長榮:'Changrong',長樂:'Changle',集仁:'Jiren',集美:'Jimei',集賢:'Jixian',頂崁:'Dingkan',龍門:'Longmen',
  三光:'Sanguang',三德:'Sande',三賢:'Sanxian',中央:'Zhongyang',中寮:'Zhongliao',中興:'Zhongxing',中華:'Zhonghua',九芎:'Jiuqiong',五福:'Wufu',仁和:'Renhe',仁壽:'Renshou',仁孝:'Renxiao',仁安:"Ren'an",仁忠:'Renzhong',仁政:'Renzheng',仁昌:'Renchang',仁福:'Renfu',仁美:'Renmei',仁興:'Renxing',仁華:'Renhua',仁賢:'Renxian',介壽:'Jieshou',保和:'Baohe',光復:'Guangfu',光明:'Guangming',光興:'Guangxing',公園:'Gongyuan',六張:'Liuzhang',分子尾:'Fenziwei',化仁:'Huaren',吉祥:'Jixiang',同安:"Tong'an",名源:'Mingyuan',和平:'Heping',國道:'Guodao',國隆:'Guolong',大仁:'Daren',大同:'Datong',大有:'Dayou',大榮:'Darong',如意:'Ruyi',安慶:'Anqing',安樂:'Anle',安興:'Anxing',富福:'Fufu',富華:'Fuhua',富貴:'Fugui',市前:'Shiqian',平安:"Ping'an",後竹圍:'Houzhuwei',新生:'Xinsheng',新興:'Xinxing',昌隆:'Changlong',明德:'Mingde',明志:'Mingzhi',朝陽:'Chaoyang',正和:'Zhenghe',正德:'Zhengde',水湳:'Shuinan',永安:"Yong'an",永德:'Yongde',永樂:'Yongle',河邊:'Hebian',泉州:'Quanzhou',疏洪:'Shuhong',福和:'Fuhe',福華:'Fuhua',福裕:'Fuyu',秀江:'Xiujiang',穀保:'Gubao',竹圍:'Zhuwei',竹圍仔:'Zhuweizai',簡仔舍:'Jianzaishe',自由:'Ziyou',興華:'Xinghua',萬壽:'Wanshou',貴陽:'Guiyang',通華:'Tonghua',過圳:'Guozun',錦通:'Jintong',長元:'Changyuan',長壽:'Changshou',長安:"Chang'an",長春:'Changchun',長興:'Changxing',開元:'Kaiyuan',集勇:'Jiyong',集成:'Jicheng',集智:'Jizhi',集英:'Jiying',雙園:'Shuangyuan',電信:'Dianxin',鷺江:'Lujiang',龍濱:'Longbin'};
export function english(name){
  if(name==='忠孝橋引道')return 'Zhongxiao Bridge';
  const m=/^(.+?)(一|二)?([東西南北])?(路|街|大道)(?:([一二三四五六七])段)?(?:(\d+)巷)?(?:(\d+)弄)?$/.exec(name.replace('新北大道','新北市大道'));if(!m||!SAY[m[1]])return '';
  const road=[SAY[m[1]],{一:'1st',二:'2nd'}[m[2]],{東:'E.',西:'W.',南:'S.',北:'N.'}[m[3]],{路:'Rd.',街:'St.',大道:'Blvd.'}[m[4]]].filter(Boolean).join(' ');
  return (m[7]?`Aly. ${m[7]}, `:'')+(m[6]?`Ln. ${m[6]}, `:'')+(m[5]?`Sec. ${'一二三四五六七'.indexOf(m[5])+1}, `:'')+road;
}
