import {MIX_DEFAULTS,MIX_LABELS} from '../audio/mix.js';
import {SLOTS} from './clock.js';
const slider=(id,title)=>`<label class="mixRow"><span>${title}</span><input id="${id}" type="range" min="0" max="100" step="5" aria-label="${title}"><output id="${id}Value" for="${id}"></output></label>`;
// Screen furniture of the open city. Holds no game state.
const HTML=`
<div id="view"></div>
<div id="hud">
  <div id="info" class="panel"><div id="when"><b id="clock">09:10</b><span id="weather"></span></div><span id="area"></span><small id="street"></small></div>
  <div id="job" class="panel" hidden><span id="jobName"></span><b id="jobMain"></b><small id="jobMore"></small></div>
  <div id="arrive" role="status"><b></b><span></span></div>
  <div id="guide" hidden><span id="arrow" aria-hidden="true">⬆</span><span id="gateDistance"></span><em id="guideName"></em></div>
  <div id="toast" role="status"></div>
  <button id="prompt" type="button" hidden><kbd>E</kbd><span></span></button>
  <div id="menu"><button id="openRaces" type="button">比賽<kbd>B</kbd></button><button id="openMap" type="button">地圖<kbd>M</kbd></button><button id="openRides" type="button">換車<kbd>V</kbd></button><button id="openWeather" type="button">天氣<kbd>T</kbd></button><button id="recover" type="button">回到路上<kbd>R</kbd></button><button id="pause" type="button">暫停<kbd>Esc</kbd></button></div>
  <div id="mini"><canvas id="map" width="400" height="400" aria-label="小地圖"></canvas><span id="signal" hidden></span></div>
  <div id="dash" class="panel"><button type="button" id="seat"><span>車內</span><kbd>C</kbd></button><span id="speed">0</span> <small>km/h</small><div id="nitroTrack"><i id="nitroBar"></i></div><span id="charges">○○</span><div id="gearBox" hidden><button type="button" id="shiftDown" aria-label="降檔">－</button><b id="gearNow">1</b><small id="gearMode"></small><button type="button" id="shiftUp" aria-label="升檔">＋</button></div><div id="scoreBox" class="skate"><small>特技</small> <b id="score">0</b><small id="scoreBest"></small></div></div>
  <div id="combo" class="panel" hidden><small id="comboNames"></small><b id="comboScore"></b><i id="comboTime"></i></div>
  <div id="keys"><span class="skate"><kbd>空白鍵</kbd> 跳　按兩下 翻板　按住 轉板</span><span><kbd>W</kbd> <span class="drive">油門</span><span class="skate">往前滑</span></span><span><kbd>S</kbd> 煞車倒車</span><span><kbd>A</kbd><kbd>D</kbd> 轉向</span><span class="drive"><kbd>空白鍵</kbd> 煞車／甩尾</span><span><kbd>Shift</kbd> <span class="drive">氮氣</span><span class="skate">衝刺</span></span><span class="drive"><kbd>H</kbd> 喇叭</span><span id="gearKeys" hidden><kbd>Z</kbd> 降檔 <kbd>X</kbd> 升檔</span></div>
  <div id="controls">
    <button type="button" id="soundHorn"><span class="drive">喇叭</span><span class="skate">喊聲</span></button>
    <div><button type="button" data-control="left" aria-label="左轉">◀</button><button type="button" data-control="right" aria-label="右轉">▶</button></div>
    <div><button type="button" data-control="nitro"><span class="drive">N₂O</span><span class="skate">衝刺</span></button><button type="button" data-control="drift"><span class="drive">煞車／甩尾<em>直行煞車 · 轉彎甩尾</em></span><span class="skate">煞車</span></button><button type="button" data-control="gas"><span class="drive">油門</span><span class="skate">前進</span></button></div>
    <div id="tricks"><button type="button" data-control="jump">跳<em>點兩下翻板 · 按住轉板</em></button></div>
  </div>
</div>
<div id="atlas" hidden role="dialog" aria-label="三蘆地圖">
  <canvas id="big"></canvas>
  <section id="legend"><h2>三蘆地圖</h2><p id="progress"></p><button id="mapRaces" type="button">挑路線比賽</button><div id="places"></div></section>
  <div id="mapBar"><span id="mapHint">點地圖上任何地方設定導航</span><button id="clearNav" type="button">取消導航</button><button id="closeMap" type="button">回到車上</button></div>
</div>
<div id="board" hidden>
  <section id="pauseView" class="board small" aria-label="暫停">
    <h2>暫停</h2>
    <button id="resume" type="button" class="go">繼續開</button><button id="pauseRaces" type="button">挑路線比賽</button><button id="pickWeather" type="button">選天氣</button><button id="quit" type="button" hidden>結束計時賽</button>
    <div class="options">
      <label>時間<select id="timeOfDaySelect">${SLOTS.map(s=>`<option value="${s.at}">${s.name}</option>`).join('')}</select></label>
      <label>日子<select id="daySelect"><option value="0">平日</option><option value="1">假日</option></select></label>
      <label>車流<select id="trafficSelect"><option value="auto">自動</option><option value="full">多</option><option value="light">少</option><option value="off">無</option></select></label>
      <label>畫質<select id="qualitySelect"><option value="auto">自動</option><option value="high">高</option><option value="mid">中</option><option value="low">低</option></select></label>
      ${slider('volume','總音量')}
      <details id="mixPanel"><summary>音效比例</summary>
        ${Object.entries(MIX_LABELS).map(([k,title])=>slider('mix-'+k,title)).join('')}
        <div class="mixActions"><button type="button" id="testMix" aria-pressed="false">試聽 3 秒</button>
        <button type="button" id="resetMix">重設比例</button></div>
      </details>
    </div>
    <a href="../">回首頁</a>
  </section>
  <section id="raceView" class="board" aria-label="挑路線比賽" hidden>
    <h2>挑路線比賽</h2><p id="raceRide"></p><div id="raceList"></div>
    <button id="closeRaces" type="button">先不比</button>
  </section>
  <section id="rideView" class="board" aria-label="換車" hidden>
    <h2>換車</h2><div id="rideList"></div>
    <label id="gearChoice">檔車換檔<select id="gearSelect"><option value="auto">自動</option><option value="manual">手動</option></select></label>
    <button id="closeRides" type="button">不換</button>
  </section>
  <section id="weatherView" class="board" aria-label="天氣" hidden>
    <h2>天氣</h2><div id="weatherList"></div>
    <label id="flashChoice">閃電亮度<select id="flashSelect"><option value="full">正常</option><option value="soft">柔和</option><option value="off">不要閃，只留雷聲</option></select></label>
    <button id="closeWeather" type="button">不換</button>
  </section>
  <section id="resultView" class="board small" aria-label="結算" hidden>
    <h2 id="resultTitle"></h2><div id="rank" aria-label="評價"></div><b id="resultMain"></b><dl id="resultList"></dl>
    <button id="roam" type="button" class="go">繼續逛</button><button id="again" type="button">再來一次</button><button id="otherRace" type="button">換一條路線</button>
  </section>
</div>
<div id="credit">道路參考 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · ODbL，建築外形與店面位置來自 <a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a> · 樓層取自新北市政府民政局門牌（<a href="https://openaddresses.io" target="_blank" rel="noopener">OpenAddresses</a>，CC BY 4.0） · 店名與立面為虛構</div>`;

export function buildUI(root){
  root.insertAdjacentHTML('beforeend',HTML);
  const $=id=>document.getElementById(id),handlers={},on=(name,fn)=>{handlers[name]=fn;};
  for(const id of ['soundHorn','testMix','openMap','recover','pause','prompt','clearNav','closeMap','resume','quit','roam','again','openRides','closeRides','openWeather','closeWeather','openRaces','closeRaces','seat','shiftUp','shiftDown'])$(id).addEventListener('click',e=>{e.currentTarget.blur();handlers[id]?.();});
  for(const [id,name] of [['timeOfDaySelect','time'],['daySelect','day'],['flashSelect','flash'],['trafficSelect','traffic'],['qualitySelect','quality'],['gearSelect','gears']])$(id).addEventListener('change',e=>{handlers[name]?.(e.target.value);e.target.blur();});
  $('pickWeather').addEventListener('click',()=>handlers.openWeather?.());for(const id of ['mapRaces','pauseRaces','otherRace'])$(id).addEventListener('click',()=>handlers.openRaces?.());
  const keys=Object.keys(MIX_DEFAULTS);
  const showValue=(id,v)=>{
    const percent=Math.round(100*v);
    $(id).value=String(percent);$(id+'Value').value=percent+'%';
  };
  const showMix=levels=>{for(const k of keys)showValue('mix-'+k,levels[k]);};
  const emitMix=()=>handlers.mix?.(Object.fromEntries(keys.map(k=>[k,Number($('mix-'+k).value)/100])));
  $('volume').addEventListener('input',e=>{
    const v=Number(e.target.value)/100;showValue('volume',v);handlers.volume?.(v);
  });
  for(const k of keys)$('mix-'+k).addEventListener('input',e=>{
    showValue('mix-'+k,Number(e.target.value)/100);emitMix();
  });
  $('resetMix').addEventListener('click',()=>{showMix(MIX_DEFAULTS);emitMix();});
  // The toggle event comes a moment late; without this the buttons sit below the screen until then.
  $('mixPanel').querySelector('summary').addEventListener('click',()=>$('pauseView').classList.toggle('mixOpen',!$('mixPanel').open));
  $('mixPanel').addEventListener('toggle',()=>{
    $('pauseView').classList.toggle('mixOpen',$('mixPanel').open);
    if(!$('mixPanel').open)handlers.stopPreview?.();
  });
  let toastUntil=0,arriveTimer=0;
  return {
    $,on,
    toast(text,seconds=2.2,tone=''){$('toast').textContent=text;$('toast').dataset.tone=tone;toastUntil=performance.now()+seconds*1000;},
    fadeToast(){if(performance.now()>toastUntil&&$('toast').textContent)$('toast').textContent='';},
    arrive(name,note=''){const a=$('arrive');a.children[0].textContent=name;a.children[1].textContent=note;a.classList.add('on');clearTimeout(arriveTimer);arriveTimer=setTimeout(()=>a.classList.remove('on'),2600);},
    prompt(text){const b=$('prompt');b.hidden=!text;if(text&&b.lastElementChild.textContent!==text)b.lastElementChild.textContent=text;},
    show(view){
      $('board').hidden=!['pause','result','ride','weather','race'].includes(view);$('raceView').hidden=view!=='race';$('weatherView').hidden=view!=='weather';$('rideView').hidden=view!=='ride';$('atlas').hidden=view!=='map';document.body.dataset.view=view??'play';
      $('pauseView').hidden=view!=='pause';$('resultView').hidden=view!=='result';
      const focus={pause:'resume',result:'roam',map:'closeMap',ride:'closeRides',weather:'closeWeather',race:'closeRaces'}[view];if(focus)requestAnimationFrame(()=>$(focus).focus({preventScroll:true}));
    },
    // Says where the button leads.
    seat(inside,ride){const two=ride==='moto'||ride==='scooter'||ride==='skate';$('seat').firstElementChild.textContent=inside?(two?'車後':'車外'):two?'騎士視角':'車內';$('seat').setAttribute('aria-label',inside?'回到後方視角':'第一人稱視角');document.body.dataset.seat=inside?'in':'out';},
    // Gear display: only on the geared bike, with buttons when shifting by hand.
    gears(on,mode){$('gearBox').hidden=!on;$('gearBox').dataset.mode=mode;$('gearMode').textContent=mode==='manual'?'檔 手動':'檔 自動';$('gearKeys').hidden=!on||mode!=='manual';},
    // The chain being linked: its last tricks, points times count, and the time left to go on.
    combo(chain,score,left){
      const on=chain.length>0;$('combo').hidden=!on;if(!on)return;
      const names=chain.slice(-4).map(t=>t.name).join(' ＋ ');$('comboNames').textContent=(chain.length>4?'… ＋ ':'')+names;$('comboScore').textContent=`${score.sum.toLocaleString('en-US')} × ${score.times}`;$('comboTime').style.width=`${Math.round(left*100)}%`;
    },
    score(total,best){$('score').textContent=total.toLocaleString('en-US');$('scoreBest').textContent=best?`最佳 ${best.toLocaleString('en-US')}`:'';},
    rides(list,{current,gears,picture}){
      $('gearSelect').value=gears;
      $('rideList').replaceChildren(...list.map(r=>{const b=document.createElement('button'),n=document.createElement('b'),t=document.createElement('small');b.type='button';b.dataset.ride=r.id;b.setAttribute('aria-pressed',String(r.id===current));n.textContent=r.name;t.textContent=r.note;const c=picture(r.id);if(c)b.append(c);b.append(n,t);b.addEventListener('click',()=>handlers.ride?.(r.id));return b;}));
    },
    // groups: [heading, routes]; one tap on a route starts it.
    races(groups,{ride,busy}){
      $('raceRide').textContent=`點一條就從起點開跑，這次開的是${ride}${busy?'；現在這場會結束':''}`;
      $('raceList').replaceChildren(...groups.flatMap(([town,list])=>{
        const h=document.createElement('h3');h.textContent=town;
        return [h,...list.map(r=>{const b=document.createElement('button'),n=document.createElement('b'),t=document.createElement('small'),best=document.createElement('small');b.type='button';b.dataset.route=r.id;n.textContent=r.name;t.textContent=r.length;best.textContent=r.best;b.append(r.picture,n,t,best);
          b.addEventListener('click',()=>{if($('raceList').dataset.going)return;$('raceList').dataset.going=r.id;best.textContent='開到起點…';handlers.race?.(r.id);});return b;})];
      }));delete $('raceList').dataset.going;$('raceList').scrollTop=0;
    },
    weathers(all,{current,flash}){
      $('flashSelect').value=flash;
      $('weatherList').replaceChildren(...[['',{name:'跟著時鐘走',icon:'🕒',note:'每三小時換一次，下午會打雷'}],...Object.entries(all)].map(([id,w])=>{
        const b=document.createElement('button'),i=document.createElement('i'),n=document.createElement('b'),t=document.createElement('small');b.type='button';b.dataset.weather=id;b.setAttribute('aria-pressed',String(id===current));i.textContent=w.icon;i.setAttribute('aria-hidden','true');n.textContent=w.name;t.textContent=w.note;b.append(i,n,t);b.addEventListener('click',()=>handlers.weather?.(id));return b;}));
    },
    level(choice,name){$('qualitySelect').options[0].textContent=choice==='auto'?`自動（現在：${name}）`:'自動';$('qualitySelect').value=choice;},
    previewing(playing){
      $('testMix').textContent=playing?'停止試聽':'試聽 3 秒';
      $('testMix').setAttribute('aria-pressed',String(playing));
    },
    setChoices({slot,day,traffic,volume,mix=MIX_DEFAULTS,busy}){$('timeOfDaySelect').value=slot;$('daySelect').value=day;$('trafficSelect').value=traffic;showValue('volume',volume);showMix(mix);$('quit').hidden=!busy;},
    result({title,rank,main,rows,fresh}){
      $('resultTitle').textContent=title;$('rank').textContent=rank;$('resultMain').textContent=main;$('resultView').classList.toggle('fresh',Boolean(fresh));
      $('resultList').replaceChildren(...rows.flatMap(([k,v])=>{const t=document.createElement('dt'),d=document.createElement('dd');t.textContent=k;d.textContent=v;return [t,d];}));
      this.show('result');
    }
  };
}
