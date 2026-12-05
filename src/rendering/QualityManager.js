export class QualityManager{
  constructor(renderer,world,bloomPass,onChange=()=>{}){
    this.renderer=renderer;this.world=world;this.bloomPass=bloomPass;this.onChange=onChange;
    this.requested='auto';this.resolution=1;this.bloom=true;this.shadows=true;
    this.rendererName=this._rendererName();this.softwareRenderer=/swiftshader|llvmpipe|software rasterizer|software renderer/i.test(this.rendererName);
    this.adaptiveScale=1;this.samples=[];this.sampleTime=0;this.lastDecision=performance.now();this.slowWindows=0;this.fastWindows=0;
    // Start conservatively on touch-first screens; desktop keeps its previous initial quality.
    this.effective=this.softwareRenderer?'low':(window.matchMedia?.('(pointer: coarse)').matches?'medium':'high');
    this.apply({quality:'auto',resolution:1,bloom:true,shadows:true});
  }

  _rendererName(){
    try{
      const gl=this.renderer.getContext();const ext=gl.getExtension('WEBGL_debug_renderer_info');
      return String(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)||'unknown');
    }catch{return'unknown'}
  }

  resetWindow(now=performance.now()){
    this.samples.length=0;this.sampleTime=0;this.slowWindows=0;this.fastWindows=0;this.lastDecision=now;
  }

  apply(s){
    const previous=this.requested;
    this.requested=s.quality||this.requested;this.resolution=s.resolution??this.resolution;this.bloom=s.bloom??this.bloom;this.shadows=s.shadows??this.shadows;
    if(this.requested!=='auto'){this.effective=this.requested;this.adaptiveScale=1}
    else if(this.softwareRenderer){this.effective='low';this.adaptiveScale=1}
    else if(previous!=='auto'){this.adaptiveScale=1}
    this.resetWindow();this._sync();
  }

  _sync(){
    const dpr=Math.min(window.devicePixelRatio||1,this.effective==='high'?1.6:this.effective==='medium'?1.25:1);
    const qualityScale=this.effective==='low'?(this.softwareRenderer?.45:.82):1;
    const adaptive=this.requested==='auto'&&!this.softwareRenderer?this.adaptiveScale:1;
    const minRatio=this.softwareRenderer?.45:(this.requested==='auto'?.45:.6);
    this.renderer.setPixelRatio(Math.max(minRatio,dpr*this.resolution*qualityScale*adaptive));
    this.world?.setDetailQuality?.(this.effective);
    this.renderer.shadowMap.enabled=this.shadows&&this.effective!=='low';
    if(this.world?.sun){this.world.sun.castShadow=this.renderer.shadowMap.enabled;const size=this.effective==='high'?1024:this.effective==='medium'?768:512;this.world.sun.shadow.mapSize.set(size,size)}
    if(this.bloomPass){this.bloomPass.enabled=this.bloom&&this.effective!=='low';this.bloomPass.strength=this.effective==='high'?.5:.34}
    const suffix=this.softwareRenderer&&this.requested==='auto'?' · SOFTWARE':adaptive<1?' · '+Math.round(adaptive*100)+'%':'';
    this.onChange(this.requested==='auto'?`AUTO · ${this.effective}${suffix}`:this.effective);
  }

  tick(dt,now=performance.now()){
    if(this.requested!=='auto'||this.softwareRenderer||!(dt>0))return;
    // A hidden/suspended browser must not train the adaptive policy.
    if(document.hidden){this.resetWindow(now);return}
    if(dt>1){this.resetWindow(now);return}
    this.samples.push(dt);this.sampleTime+=dt;
    if(this.sampleTime<2)return;
    const elapsed=this.sampleTime,frames=this.samples.length;
    const fps=frames/elapsed; // time-weighted throughput, not mean of instantaneous FPS
    const slow=this.samples.filter(t=>t>1/30).length/frames;
    this.samples.length=0;this.sampleTime=0;
    this.slowWindows=(fps<29||slow>.35)?this.slowWindows+1:0;
    this.fastWindows=(fps>55&&slow<.03)?this.fastWindows+1:0;
    const before=this.effective,scale=this.adaptiveScale;
    if(this.slowWindows>=2&&now-this.lastDecision>=3500){
      if(this.effective==='high')this.effective='medium';
      else if(this.effective==='medium')this.effective='low';
      else this.adaptiveScale=Math.max(.55,Math.round((this.adaptiveScale-.15)*100)/100);
      this.lastDecision=now;this.slowWindows=0;this.fastWindows=0;
    }else if(this.fastWindows>=5&&now-this.lastDecision>=10000){
      if(this.adaptiveScale<1)this.adaptiveScale=Math.min(1,Math.round((this.adaptiveScale+.15)*100)/100);
      else if(this.effective==='low')this.effective='medium';
      else if(this.effective==='medium')this.effective='high';
      this.lastDecision=now;this.fastWindows=0;this.slowWindows=0;
    }
    // At the adaptive bounds there is nothing to sync; onChange triggers a renderer/composer resize.
    if(this.effective!==before||this.adaptiveScale!==scale)this._sync();
  }
  snapshot(){return {requested:this.requested,effective:this.effective,adaptiveScale:this.adaptiveScale,pixelRatio:this.renderer.getPixelRatio(),softwareRenderer:this.softwareRenderer}}
}
