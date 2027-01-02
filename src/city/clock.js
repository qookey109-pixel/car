// The time of day and the day of the week, for whoever keeps to them. minute: minutes since the
// first midnight, set by markets.js each step; null where nobody keeps a clock (tests), and then
// everything may happen at any time. first: the weekday of that first day, 0 for Sunday.
export const CLOCK={minute:null,first:1};
// One minute of the town a second, so an hour a minute. The day as the player can jump to it.
export const SLOTS=Object.freeze([
  {at:300,name:'清晨 5 點　掃街卸貨'},{at:420,name:'早上 7 點　上班上學'},{at:540,name:'上午 9 點　買菜'},{at:720,name:'中午 12 點　便當排隊'},
  {at:960,name:'下午 4 點　放學'},{at:1020,name:'傍晚 5 點　下班、垃圾車'},{at:1140,name:'晚上 7 點　夜市'},{at:1380,name:'深夜 11 點　收攤臨檢'}
]);
export const clockOfDay=(m=CLOCK.minute??0)=>(m%1440+1440)%1440;
// The slot a minute falls in: before the first it is still the night before.
export const slotOf=m=>[...SLOTS].reverse().find(s=>clockOfDay(m)>=s.at)??SLOTS.at(-1);
export const weekdayOf=(m=CLOCK.minute??0)=>((CLOCK.first+Math.floor(m/1440))%7+7)%7;
export const isHoliday=day=>day===0||day===6;
// May what belongs to working days, or to days off, go on now?
export const onWorkdays=()=>CLOCK.minute===null||!isHoliday(weekdayOf());
export const onHolidays=()=>CLOCK.minute===null||isHoliday(weekdayOf());
// Is it between a and b (minutes of the day)? a after b runs over midnight.
export const during=(a,b)=>{if(CLOCK.minute===null)return true;const m=clockOfDay();return a<=b?m>=a&&m<b:m>=a||m<b;};

// How much of the town is out on 自動: by the hour, by whether it is a day off, thinner in the rain
// (the typhoon thins it in every setting, weather.js), and less on a device that cannot keep up.
//        from, working day, day off
const FLOW=[[0,.35,.45],[300,.55,.5],[420,1,.65],[540,.75,.9],[720,.95,.95],[840,.7,1],[960,1,.9],[1140,.85,.95],[1380,.5,.65]];
const RAINY=Object.freeze({雨:.75,豪雨:.55,雷雨:.55});
export function flowOf(weather,slow=false){
  if(CLOCK.minute===null)return 1;const m=clockOfDay(),row=[...FLOW].reverse().find(r=>m>=r[0]);
  return row[isHoliday(weekdayOf())?2:1]*(RAINY[weather]??1)*(slow?.75:1);
}
