const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export class Input{
  constructor(){this.keys=new Set();this.touch={left:false,right:false,gas:false,brake:false,drift:false,nitro:false};this.camera={x:0,y:0};this.touchSteer=0;this.lastSampleAt=performance.now();this._bind()}
  _bind(){
    addEventListener('keydown',e=>{if(e.target?.matches?.('input,textarea,select,[contenteditable=true]'))return;this.keys.add(e.code);if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault()},{passive:false});
    addEventListener('keyup',e=>this.keys.delete(e.code));
    const clear=()=>{this.keys.clear();for(const k in this.touch)this.touch[k]=false;this.touchSteer=0;document.querySelectorAll('[data-control].active').forEach(el=>el.classList.remove('active'));};addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
    document.querySelectorAll('[data-control]').forEach(btn=>{
      const key=btn.dataset.control;
      const set=v=>{this.touch[key]=v;btn.classList.toggle('active',v)};
      btn.addEventListener('pointerdown',e=>{e.preventDefault();set(true);try{btn.setPointerCapture?.(e.pointerId)}catch{}});
      ['pointerup','pointercancel','lostpointercapture','pointerleave'].forEach(type=>btn.addEventListener(type,e=>{e.preventDefault();set(false)}));
    });
  }
  sample(){
    const now=performance.now(),dt=Math.min(.05,Math.max(1/240,(now-this.lastSampleAt)/1000||1/60));this.lastSampleAt=now;
    let throttle=(this.keys.has('KeyW')||this.keys.has('ArrowUp')||this.touch.gas?1:0)-(this.keys.has('KeyS')||this.keys.has('ArrowDown')||this.touch.brake?1:0);
    // RaycastVehicle's positive steering angle turns the car toward world-left from the
    // default -Z heading, so logical LEFT inputs must map to +1 and RIGHT inputs to -1.
    const keySteer=(this.keys.has('KeyA')||this.keys.has('ArrowLeft')?1:0)-(this.keys.has('KeyD')||this.keys.has('ArrowRight')?1:0);
    const touchTarget=(this.touch.left?1:0)-(this.touch.right?1:0),touchRate=touchTarget===0?8.5:5.8;
    this.touchSteer+=(touchTarget-this.touchSteer)*Math.min(1,touchRate*dt);
    let steer=keySteer||touchTarget;
    let handbrake=this.keys.has('Space')||this.touch.drift,nitro=this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')||this.touch.nitro;
    let cameraX=0,cameraY=0;
    const pads=navigator.getGamepads?.()||[];const p=[...pads].find(Boolean);
    if(p){
      const dz=v=>Math.abs(v)<.12?0:v;
      steer=clamp(-dz(p.axes[0]||0),-1,1);
      cameraX=clamp(dz(p.axes[2]||0),-1,1);cameraY=clamp(dz(p.axes[3]||0),-1,1);
      const gas=Math.max(p.buttons[7]?.value||0,p.buttons[0]?.pressed ? .7 : 0);
      const brake=Math.max(p.buttons[6]?.value||0,p.buttons[1]?.pressed ? .7 : 0);
      if(gas>.05||brake>.05)throttle=gas-brake;
      handbrake=handbrake||Boolean(p.buttons[2]?.pressed||p.buttons[4]?.pressed);nitro=nitro||Boolean(p.buttons[5]?.pressed||p.buttons[3]?.pressed)
    }
    this.camera.x=cameraX;this.camera.y=cameraY;
    return{throttle:clamp(throttle,-1,1),steer:clamp(steer,-1,1),handbrake,nitro,cameraX,cameraY}
  }
}
