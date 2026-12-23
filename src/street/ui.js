// The district page's screen furniture: HUD, touch controls and the signboard
// panels (start, pause, results). Holds no game state of its own.
import {MODES} from './modes.js';
import {formatTime} from '../sanchong/courses.js';

const HTML=`
<div id="view"></div>
<div id="hud">
  <div id="info" class="panel"><span id="courseName"></span><b id="lapTime">0:00.00</b><small id="gates"></small><small id="more"></small></div>
  <div id="dash" class="panel"><span id="speed">0</span> <small>km/h</small><div id="nitroTrack"><i id="nitroBar"></i></div><span id="charges">○○</span></div>
  <canvas id="map" width="180" height="180" aria-label="街區小地圖"></canvas>
  <div id="guide"><span id="arrow" aria-hidden="true">⬆</span><span id="gateDistance"></span></div>
  <div id="menu"><button id="recover" type="button">回到路上</button><button id="pause" type="button">暫停</button></div>
  <div id="toast" role="status"></div>
  <div id="controls">
    <div><button type="button" data-control="left" aria-label="左轉">◀<small>A ←</small></button><button type="button" data-control="right" aria-label="右轉">▶<small>D →</small></button></div>
    <div><button type="button" data-control="nitro">N₂O<small>Shift</small></button><button type="button" data-control="drift">煞車／甩尾<em>直行煞車 · 轉彎甩尾</em><small>空白鍵（直行煞車也可按 S ↓）</small></button><button type="button" data-control="gas">油門<small>W ↑</small></button></div>
  </div>
</div>
<div id="board" hidden>
  <section id="startView" class="board" aria-label="選擇玩法">
    <header><nav id="districts" role="group" aria-label="街區"></nav><a href="../">主遊戲</a></header>
    <div class="columns">
      <div id="modes" role="group" aria-label="玩法"></div>
      <div class="options">
        <label id="courseRow">路線<select id="courseSelect"></select></label>
        <label id="lapRow">圈數<select id="lapSelect"><option value="1">1 圈</option><option value="2">2 圈</option><option value="3">3 圈</option></select></label>
        <label>時段<select id="timeOfDaySelect"><option value="morning">早上</option><option value="evening">傍晚</option><option value="night">晚上</option></select></label>
        <label>車流<select id="trafficSelect"><option value="full">多</option><option value="light">少</option><option value="off">無</option></select></label>
        <label>音量<input id="volume" type="range" min="0" max="100" step="5"></label>
      </div>
      <div class="begin"><p id="record"></p><button id="start" type="button" class="go">開始</button></div>
    </div>
  </section>
  <section id="pauseView" class="board small" aria-label="暫停" hidden>
    <h2>暫停</h2>
    <button id="resume" type="button" class="go">繼續</button><button id="restart" type="button">重新開始</button><button id="leave" type="button">回選單</button>
  </section>
  <section id="resultView" class="board small" aria-label="結算" hidden>
    <h2 id="resultTitle"></h2><div id="rank" aria-label="評價"></div><b id="resultMain"></b><dl id="resultList"></dl>
    <button id="again" type="button" class="go">再來一次</button><button id="back" type="button">換玩法</button>
  </section>
</div>
<div id="credit">道路 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · ODbL · <span id="fiction"></span></div>`;

export function buildUI(root,districts){
  root.insertAdjacentHTML('beforeend',HTML);
  const $=id=>document.getElementById(id),handlers={};
  const on=(name,fn)=>{handlers[name]=fn;};
  const press=(id,name)=>$(id).addEventListener('click',e=>{e.currentTarget.blur();handlers[name]?.();});
  for(const [id,name] of [['pause','pause'],['recover','recover'],['resume','resume'],['restart','restart'],['leave','menu'],['start','start'],['again','restart'],['back','menu']])press(id,name);
  const choice=(box,items,name)=>{
    for(const {id,html} of items){
      const b=document.createElement('button');b.type='button';b.dataset.id=id;b.innerHTML=html;
      b.addEventListener('click',()=>handlers[name]?.(id));$(box).append(b);
    }
  };
  choice('districts',Object.entries(districts).map(([id,d])=>({id,html:d.name})),'district');
  choice('modes',MODES.map(m=>({id:m.id,html:`<b>${m.name}</b><span>${m.blurb}</span>`})),'mode');
  for(const [id,name] of [['courseSelect','course'],['lapSelect','laps'],['timeOfDaySelect','time'],['trafficSelect','traffic']])$(id).addEventListener('change',e=>{handlers[name]?.(e.target.value);e.target.blur();});
  $('volume').addEventListener('input',e=>handlers.volume?.(Number(e.target.value)/100));
  const mark=(box,id)=>{for(const b of $(box).children){const live=b.dataset.id===id;b.classList.toggle('live',live);b.setAttribute('aria-pressed',live);}};

  let toastUntil=0;
  return {
    $,on,
    toast(text,seconds=2.2,tone=''){$('toast').textContent=text;$('toast').dataset.tone=tone;toastUntil=performance.now()+seconds*1000;},
    fadeToast(){if(performance.now()>toastUntil&&$('toast').textContent)$('toast').textContent='';},
    show(view){
      $('board').hidden=!view;document.body.dataset.view=view??'play';
      for(const v of ['start','pause','result'])$(v+'View').hidden=v!==view;
      if(view)requestAnimationFrame(()=>$({start:'start',pause:'resume',result:'again'}[view]).focus({preventScroll:true}));
    },
    setChoices({district,mode,course,laps,time,traffic,volume,courses,record}){
      mark('districts',district);mark('modes',mode);
      const select=$('courseSelect');
      if(select.dataset.for!==district){select.dataset.for=district;select.replaceChildren(...courses.map(c=>new Option(c.name,c.id)));}
      select.value=course;$('lapSelect').value=String(laps);$('timeOfDaySelect').value=time;$('trafficSelect').value=traffic;$('volume').value=String(Math.round(volume*100));
      $('courseRow').hidden=$('lapRow').hidden=mode!=='race';$('record').textContent=record;
      $('fiction').textContent=districts[district].fiction;document.title=`三蘆標仔｜${districts[district].name}`;
    },
    result({title,rank,main,rows,fresh}){
      $('resultTitle').textContent=title;$('rank').textContent=rank;$('rank').dataset.rank=rank;$('resultMain').textContent=main;$('resultView').classList.toggle('fresh',Boolean(fresh));
      $('resultList').replaceChildren(...rows.flatMap(([k,v])=>{const t=document.createElement('dt'),d=document.createElement('dd');t.textContent=k;d.textContent=v;return [t,d];}));
      this.show('result');
    }
  };
}
export {formatTime};
