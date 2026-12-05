export const BRIDGE_CIRCUIT_INDEX=3;
export const BRIDGE_NAME='雙北跨橋環線';
export const BRIDGE_POINTS=Object.freeze([
  [0,0],[0,-60],[60,-60],[60,-120],[4.8,-120],[4.8,-244],[4.8,-326],
  [60,-326],[60,-302],[-4.8,-302],[-4.8,-244],[-4.8,-120],[-60,-120],[-60,0]
].map(Object.freeze));
export const BRIDGE_GATE_RADIUS=5;
export const BRIDGE_ROUTE={name:BRIDGE_NAME,focus:'BRIDGE CIRCUIT',style:'橋頭連彎・雙向跨河',points:BRIDGE_POINTS,bridge:true};
export const bridgeLapCount=n=>[1,2,3].includes(Number(n))?Number(n):1;
export const bridgeSector=i=>i<=4?'三重街廓':i<=6?'跨河去程':i<=9?'大同折返':i<=11?'跨河回程':'三重終點';
