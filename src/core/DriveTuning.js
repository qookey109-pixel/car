import {DRIVE_DEFAULTS} from '../vehicle/VectorDrive.js';
const fields=[['acceleration','加速度',5,60,1],['maxSpeed','極速 (m/s)',20,100,1],['lateralFriction','正常抓地力',.55,.99,.01],['driftFriction','甩尾抓地力',.75,.999,.001],['steerSpeed','轉向速度',.5,5,.05],['steerRise','轉向爬升 (秒)',.03,.5,.01],['steerReturn','回正 (秒)',.02,.4,.01],['brake','煞車力道',10,100,1],['highSpeedSteer','高速轉向比例',.15,1,.01]];
export function openDriveTuning(game){
  if(game.drivePanel){game.drivePanel.hidden=!game.drivePanel.hidden;return;}
  game.tuningActive=true;
  const p=game.vehicle.driveParams,box=document.createElement('div');game.drivePanel=box;
  box.style.cssText='position:fixed;right:8px;top:15%;z-index:110;width:min(260px,48vw);max-height:75dvh;overflow:auto;background:#101a29f2;color:#fff;padding:12px;border:1px solid #61cce5;border-radius:8px;font:12px system-ui;pointer-events:auto;touch-action:pan-y';
  box.addEventListener('pointerdown',e=>e.stopPropagation());
  const header=document.createElement('div');header.textContent='DRIVE LAB · 測試模式（不儲存紀錄）';box.append(header);
  const close=document.createElement('button');close.textContent='關閉 (T)';close.onclick=()=>box.hidden=true;box.append(close);
  const native=document.createElement('div');box.append(native);const controls=[];
  for(const [key,label,min,max,step] of fields){
    const row=document.createElement('label');row.style.cssText='display:block;margin-top:6px';const title=document.createElement('span'),range=document.createElement('input');
    range.type='range';range.min=min;range.max=max;range.step=step;range.value=p[key];range.style.width='100%';
    const sync=()=>{range.value=p[key];title.textContent=label+' '+Number(p[key].toFixed(3));};controls.push(sync);sync();
    range.oninput=()=>{p[key]=Number(range.value);sync();};row.append(title,range);native.append(row);
  }
  const reset=document.createElement('button');reset.textContent='恢復預設';reset.onclick=()=>{Object.assign(p,DRIVE_DEFAULTS);controls.forEach(fn=>fn());game.driveGui?.controllersRecursive().forEach(c=>c.updateDisplay());};box.append(reset);
  const cdn=document.createElement('button');cdn.textContent='使用 lil-gui';box.append(cdn);
  cdn.onclick=async()=>{cdn.disabled=true;try{
    const url='https://cdn.jsdelivr.net/npm/lil-gui@0.20.0/dist/lil-gui.esm.min.js';const {GUI}=await import(/* @vite-ignore */ url);
    const gui=new GUI({container:box,title:'Drive tuning'});game.driveGui=gui;
    for(const [key,label,min,max,step] of fields)gui.add(p,key,min,max,step).name(label).onChange(()=>controls.forEach(fn=>fn()));
    native.hidden=true;cdn.hidden=true;
  }catch{cdn.textContent='CDN 未載入，使用內建面板';}};
  document.body.append(box);
}
