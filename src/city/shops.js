// What the shops of the open city are called. Where a shop stands and what it sells is
// real (real-places.json); every name is made up, and the chains carry a playful twist
// of their own with colours of our choosing, never a company's lettering, colours or logo.
// name, the character in its roundel, what it sells, colour scheme.
const KIND={
  conv:[['巷口小舖','巷','二十四小時','leaf']],
  drink:[['搖搖茶行','茶','珍珠奶茶．鮮果茶','leaf'],['冰冰有禮','冰','青草茶．冬瓜露','sky'],['阿伯豆花','豆','豆花．剉冰','amber']],
  breakfast:[['阿珍早餐店','早','蛋餅．漢堡．豆漿','leaf'],['日出早點','日','飯糰．燒餅．米漿','amber'],['起床吃飽','吃','吐司．奶茶','red']],
  food:[['阿財便當','飯','雞腿．排骨．爌肉','red'],['春嬌麵店','麵','乾麵．湯麵．滷味','amber'],['廟口蚵仔麵線','蚵','麵線．臭豆腐','red'],['阿水鵝肉','鵝','鵝肉．米粉湯','amber'],['東北水餃','餃','手工現包．酸辣湯','red'],['大碗公滷肉飯','滷','滷肉飯．四神湯','red'],['金寶自助餐','菜','自助餐．外燴','leaf'],['河內小館','粉','河粉．春捲','green']],
  hotpot:[['港邊熱炒','炒','生猛海鮮．合菜','amber'],['海大腳熱炒','海','現撈海產．啤酒','red'],['百元快炒','百','快炒．合菜','amber'],['鴨老大薑母鴨','鴨','薑母鴨．麻油雞','red'],['阿嬤祖傳薑母鴨','薑','薑母鴨．米血','amber'],['圍爐小火鍋','鍋','平價鍋物．沙茶','red'],['鐵板牛排','排','附湯．飲料','amber'],['炭火燒肉','燒','燒烤．串燒','navy']],
  coffee:[['慢慢來咖啡','咖','手沖．輕食','white'],['轉角咖啡','角','咖啡．鬆餅','plum']],
  bakery:[['上好麵包','包','現烤出爐','plum'],['甜滋滋蛋糕','糕','生日蛋糕．餐盒','plum']],
  grocer:[['鮮鮮水果','果','水果．蔬菜','leaf'],['阿土伯雜糧','米','米．雜糧．乾貨','amber']],
  pharmacy:[['安康藥局','藥','健保處方．奶粉尿布','green'],['全心藥局','心','處方箋．保健','green']],
  clinic:[['祥和診所','診','內科．小兒科．健保','white'],['順心中醫','醫','針灸．傷科','white'],['仁心耳鼻喉科','耳','健保．看診','sky']],
  dentist:[['建成牙醫診所','牙','植牙．矯正．健保','sky'],['白白牙醫','牙','洗牙．補牙','white']],
  optic:[['看得清眼鏡','眼','配鏡．驗光','sky']],
  hair:[['美心髮型','髮','洗．剪．燙．染','plum'],['阿美家庭理髮','剪','剪髮．洗頭','white'],['快剪小棧','快','快速剪髮','sky']],
  massage:[['舒筋養生館','筋','按摩．腳底','plum'],['小指頭美甲','甲','美甲．美睫','plum']],
  clothes:[['好日子服飾','衣','女裝．童裝','plum'],['走路有風鞋店','鞋','皮鞋．球鞋','navy']],
  moto:[['正大機車行','車','保養．輪胎．電瓶','amber'],['順風車業','風','新車．中古車','navy'],['阿義機車','義','換機油．補胎','white']],
  car:[['聯興汽車保養','材','引擎．板金．烤漆','navy'],['圓滿輪胎行','胎','輪胎．定位','amber']],
  hardware:[['宏達水電行','電','安裝．修理．抓漏','white'],['大發五金行','金','五金．油漆．工具','amber'],['新居家具','居','家具．窗簾','green']],
  electric:[['冷氣冷凍行','冷','安裝．維修','sky'],['阿明電器','器','家電．修理','navy']],
  phone:[['志明通訊','訊','手機維修．門號','navy']],
  bank:[['三蘆合作社','社','存款．放款','green']],
  estate:[['金城不動產','屋','買賣．租賃','green']],
  cram:[['升學文理補習班','文','國小．國中．高中','amber'],['開口說美語','語','兒童美語','sky'],['小莫札特音樂','音','鋼琴．小提琴','plum']],
  nursery:[['佳佳幼兒園','幼','招生中','amber']],
  pet:[['毛毛寵物','寵','美容．住宿．飼料','leaf']],
  laundry:[['三蘆洗衣','洗','乾洗．水洗．燙衣','sky']],
  altar:[['福德壇','福','合境平安','red'],['慈安堂','慈','問事．收驚','red'],['保庇壇','保','三太子．消災','amber']],
  hotel:[['平安旅社','宿','休息．住宿','plum']],
  gym:[['大力健身','力','健身．拳擊','navy']],
  books:[['新蘆書局','書','參考書．文具','navy']],
  store:[['萬事通百貨','百','生活百貨','amber'],['老街雜貨','雜','日用品．飲料','white'],['福星釣具','釣','釣竿．活餌','navy']],
  firm:[['蘆工實業','工','模具．五金加工','white'],['三蘆企業社','企','工程．承包','white']],
  parking:[['河堤停車場','停','月租．臨停','sky']],
  print:[['大印象印刷','印','影印．名片．招牌','red']],
  flower:[['花開富貴花店','花','花束．盆栽．花籃','leaf']],
  karaoke:[['歡唱歌坊','歌','卡拉OK．小吃','red']]
};
export const TRADES=Object.keys(KIND);
// Same order as CHAINS in scripts/sanlu-real-places.py.
const CHAIN=[
  ['9-12','九','早九晚十二','plum'],['他家','他','便利商店','amber'],['快來富','來','便利商店','navy'],['好呀超商','好','便利商店','plum'],
  ['半聯社','半','生鮮超市','leaf'],['美鄰舍','鄰','社區超市','sky'],['家快樂','樂','量販超市','amber'],['小南百貨','南','五金百貨','green'],['寶優雅','雅','美妝百貨','navy'],['曲先生','曲','藥妝','amber'],['健是美','健','藥妝','navy'],['小樹藥局','樹','處方．保健','plum'],
  ['小五郎','郎','手搖茶飲','plum'],['安心滿全','安','冷飲站','navy'],['叩叩茶','叩','奶茶．鮮茶','green'],['行不行茶行','行','熟成紅茶','sky'],['夠了啦紅茶','夠','古早味紅茶','navy'],['麻吉茶坊','吉','芋泥．鮮奶茶','green'],['迷路夏','迷','鮮奶茶','amber'],['小院子','院','水果茶','plum'],['茶會館','會','觀音茶','navy'],['得意紅茶','得','純茶．奶蓋','leaf'],
  ['麥當家','麥','漢堡．薯條','leaf'],['啃到雞','啃','炸雞．蛋塔','sky'],['莫急漢堡','莫','米漢堡．紅茶','amber'],['必吃客','必','披薩','navy'],['達人樂披薩','達','披薩外送','leaf'],['四方雲遊','四','鍋貼．水餃','navy'],['五湖游魚','湖','鍋貼．湯包','amber'],['眉毛李','眉','滷肉飯','green'],['四姨香香鍋','姨','小火鍋','sky'],['瘦阿伯炸雞','瘦','美式炸雞','green'],['良野家','良','牛丼','leaf'],['搶鮮壽司','搶','迴轉壽司','navy'],['躲貓貓壽司','貓','迴轉壽司','green'],['有錢鍋','錢','涮涮鍋','leaf'],['三訪草堂','訪','滷味','sky'],['永遠豆漿','漿','燒餅．油條','sky'],
  ['麥叔登場','叔','早午餐','navy'],['啦啦漢堡','啦','早餐','sky'],['紅伯漢堡','伯','早餐','leaf'],['呷有飽','呷','早餐','plum'],['QQ堡','Q','早午餐','leaf'],['美又美早餐','美','漢堡．蛋餅','sky'],
  ['月巴克','月','咖啡','navy'],['露意思咖啡','露','咖啡．輕食','plum'],['58度半','半','咖啡．蛋糕','green'],['一杯咖啡','杯','外帶咖啡','sky'],
  ['國安民華銀行','國','銀行','plum'],['玉峰銀行','峰','銀行','amber'],['忠信託銀行','忠','銀行','sky'],['三蘆商業銀行','銀','存款．匯兌','navy'],
  ['常慶不動產','慶','買屋．賣屋','sky'],['仁義房屋','仁','買屋．賣屋','amber'],['寶島好房','房','買屋．租屋','plum'],
  ['近傳電信','近','門號．手機','sky'],['台灣小弟小','弟','門號．手機','green'],['中話電信','話','電話．光纖','amber'],['神手通訊','神','手機．配件','plum'],['全村電子','村','家電．冷氣','navy'],['閃亮3號','閃','電腦．家電','green'],
  ['大林眼鏡','林','配鏡．驗光','plum'],['寶亮眼鏡','亮','配鏡．驗光','amber'],['日式哈利','哈','理髮','navy'],['慢都髮型','慢','剪．燙．染','plum'],
  ['何佳人美語','佳','兒童美語','navy'],['長鼻象美語','象','兒童美語','plum'],['叭叭停車','叭','停車場','navy'],['地球健身','球','健身房','leaf'],['寵物樂園','寵','飼料．美容','amber']
];
export const CHAINS=CHAIN.length;
// Every name once; a trade number leads to its own few names.
const LIST=[],FIRST=[];
for(const names of [...Object.values(KIND),...CHAIN.map(c=>[c])]){FIRST.push([LIST.length,names.length]);LIST.push(...names);}
export const SHOPS=Object.freeze(LIST);
// The sign a shop of this trade hangs out; pick in 0..1 chooses among the invented names.
export const signOf=(trade,pick)=>{const [at,n]=FIRST[trade]??FIRST[0];return at+Math.floor(pick*n);};
export const trades=TRADES.length+CHAINS;

// What one sees inside a shop, by trade (the rooms drawn in meshKit.js), and whether it is glazed.
const ROOM={conv:1,drink:3,breakfast:2,food:2,hotpot:2,coffee:2,bakery:0,grocer:8,pharmacy:5,clinic:5,dentist:5,optic:5,hair:6,massage:6,clothes:9,moto:4,car:4,hardware:0,electric:0,phone:5,bank:5,estate:5,cram:5,nursery:5,pet:0,laundry:9,altar:7,hotel:5,gym:6,books:0,store:0,firm:4,parking:5,print:0,flower:8,karaoke:2};
const OPEN=new Set(['drink','breakfast','food','grocer','moto','car','hardware','altar','store','firm','flower']);
// The chains in order, as trade and how many follow each other.
const RUNS=[['conv',7],['store',2],['pharmacy',3],['drink',10],['food',15],['breakfast',7],['coffee',4],['bank',4],['estate',3],['phone',4],['electric',2],['optic',2],['hair',2],['cram',2],['parking',1],['gym',1],['pet',1]];
const KINDS=[...Object.entries(KIND).flatMap(([k,names])=>names.map(()=>k)),...RUNS.flatMap(([k,n])=>Array(n).fill(k))];
export const kindOf=sign=>KINDS[sign]??'store';
export const roomOf=(kind,seed)=>ROOM[kind]*16+8<<16|(seed*254|0)<<8|(OPEN.has(kind)?0:255);
// Places that put their red tables out under the arcade in the evening (markets.js): wok or duck.
export const supperOf=sign=>/熱炒|快炒/.test(LIST[sign]?.[0])?'wok':/薑母鴨/.test(LIST[sign]?.[0])?'duck':'';
