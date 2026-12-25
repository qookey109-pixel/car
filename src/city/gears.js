// Six gears for the 檔車, as plain numbers. Automatic shifting is plain sailing;
// shifting by hand pulls harder in the right gear and hardly at all in the wrong one.
export const GEAR_TOPS=Object.freeze([10,17,24,31,39,46]);
const PULL=[1.32,1.2,1.12,1.06,1.02,1],SHIFT_TIME=.13,LAST=GEAR_TOPS.length-1;

export const gearState=()=>({gear:0,wait:0,rpm:0});
// speed is forward speed in m/s; want is -1, 0 or +1 (one press each). Returns the new
// state with pull, the share of full engine force on offer, and cut, true while no
// throttle gets through.
export function gearStep(s,{speed,manual=false,want=0},dt=1/60){
  const v=Math.max(0,speed);let gear=s.gear,wait=Math.max(0,s.wait-dt);
  if(manual){
    // A downshift that would over-rev the engine is refused.
    if(want>0&&gear<LAST)gear++;else if(want<0&&gear>0&&v<GEAR_TOPS[gear-1]*1.08)gear--;
  }else if(!wait){
    if(gear<LAST&&v>GEAR_TOPS[gear]*.93)gear++;
    else if(gear>0&&v<GEAR_TOPS[gear-1]*.7)gear--;
  }
  if(gear!==s.gear)wait=SHIFT_TIME;
  const rpm=v/GEAR_TOPS[gear],power=Math.max(.3,Math.min(1,.5+rpm*.85));
  return {gear,wait,rpm:Math.min(1.05,rpm),pull:manual?PULL[gear]*power:1,cut:wait>0||manual&&rpm>=1,changed:gear!==s.gear};
}
