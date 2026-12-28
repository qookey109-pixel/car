const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export class Input{
  constructor(){this.keys=new Set();this.touch={left:false,right:false,gas:false,brake:false,drift:false,nitro:false};this.taps={jump:false};this.camera={x:0,y:0};this.touchSteer=0;this.lastSampleAt=performance.now();this._bind()}
  _bind(){
    addEventListener('keydown',e=>{if(e.target?.matches?.('input,textarea,select,[contenteditable=true]'))return;if(!e.repeat&&e.code==='Space')this.taps.jump=true;this.keys.add(e.code);if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault()},{passive:false});
    // Space is ours from press to release: it never presses a button that happens to have the focus.
    addEventListener('keyup',e=>{if(e.code==='Space'&&this.keys.has('Space'))e.preventDefault();this.keys.delete(e.code);});
    const clear=()=>this.clear();addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
    document.querySelectorAll('[data-control]').forEach(btn=>{
      const key=btn.dataset.control;
      const set=v=>{this.touch[key]=v;btn.classList.toggle('active',v)};
      btn.addEventListener('pointerdown',e=>{e.preventDefault();set(true);if(key in this.taps)this.taps[key]=true;try{btn.setPointerCapture?.(e.pointerId)}catch{}});
      ['pointerup','pointercancel','lostpointercapture','pointerleave'].forEach(type=>btn.addEventListener(type,e=>{e.preventDefault();set(false)}));
    });
  }
  clear(){this.keys.clear();this.taps.jump=false;for(const k in this.touch)this.touch[k]=false;this.touchSteer=0;document.querySelectorAll('[data-control].active').forEach(el=>el.classList.remove('active'))}
  sample(){
    const gasPressed=this.keys.has('KeyW')||this.keys.has('ArrowUp')||this.touch.gas;
    const brakePressed=this.keys.has('KeyS')||this.keys.has('ArrowDown')||this.touch.brake;
    // Pedal overlap requests a service brake, never reverse.
    let throttle=brakePressed?-1:gasPressed?1:0,brakeOnly=Boolean(gasPressed&&brakePressed);
    // RaycastVehicle's positive steering angle turns the car toward world-left from the
    // default -Z heading, so logical LEFT inputs must map to +1 and RIGHT inputs to -1.
    const keySteer=(this.keys.has('KeyA')||this.keys.has('ArrowLeft')?1:0)-(this.keys.has('KeyD')||this.keys.has('ArrowRight')?1:0);
    const touchTarget=(this.touch.left?1:0)-(this.touch.right?1:0);
    // Raw touch intent; VectorDrive owns the only steering ramp at 60 Hz.
    this.touchSteer=touchTarget;
    let steer=keySteer||touchTarget;
    let stop=this.touch.drift,nitro=this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')||this.touch.nitro;
    let cameraX=0,cameraY=0;
    const pads=navigator.getGamepads?.()||[];const p=[...pads].find(Boolean);
    if(p){
      const dz=v=>Math.abs(v)<.12?0:v;
      steer=clamp(-dz(p.axes[0]||0),-1,1);
      cameraX=clamp(dz(p.axes[2]||0),-1,1);cameraY=clamp(dz(p.axes[3]||0),-1,1);
      const gas=Math.max(p.buttons[7]?.value||0,p.buttons[0]?.pressed ? .7 : 0);
      const brake=Math.max(p.buttons[6]?.value||0,p.buttons[1]?.pressed ? .7 : 0);
      if(gas>.05||brake>.05){throttle=gas-brake;brakeOnly=false;}
      stop=stop||Boolean(p.buttons[2]?.pressed||p.buttons[4]?.pressed);nitro=nitro||Boolean(p.buttons[5]?.pressed||p.buttons[3]?.pressed)
    }
    this.camera.x=cameraX;this.camera.y=cameraY;
    return{throttle:clamp(throttle,-1,1),steer:clamp(steer,-1,1),brakeOnly,handbrake:stop||this.keys.has('Space'),stop,nitro,cameraX,cameraY,jump:Boolean(this.taps?.jump),held:this.keys.has('Space')||Boolean(this.touch.jump)}
  }
}
