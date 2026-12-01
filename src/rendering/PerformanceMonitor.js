// Local-only opt-in telemetry. No requests, persistence, or gameplay control.
export class PerformanceMonitor{
  constructor(game){
    this.game=game;this.enabled=new URLSearchParams(location.search).get('perf')==='1';
    this.capacity=600;this.samples=this.enabled?new Float32Array(this.capacity):null;
    this.count=0;this.cursor=0;this.lastDraw=0;this.report=null;
    if(!this.enabled)return;
    this.panel=document.createElement('pre');
    this.panel.setAttribute('aria-label','本機效能監測');
    this.panel.style.cssText='position:fixed;z-index:91;left:8px;bottom:8px;margin:0;padding:8px 10px;border-radius:8px;background:#07111ddd;color:#d8f8ff;font:11px/1.5 ui-monospace,monospace;pointer-events:none;white-space:pre-wrap';
    this.panel.textContent='PERF · 等待遊玩取樣';
    document.body.appendChild(this.panel);
  }
  reset(){
    if(!this.enabled)return;
    this.count=0;this.cursor=0;this.report=null;this.lastDraw=0;
    this.panel.textContent='PERF · 等待遊玩取樣';
  }
  tick(dt,now=performance.now()){
    if(!this.enabled)return;
    if(document.hidden||dt>1){this.reset();return}
    if(this.game.state!=='running'||!(dt>0))return;
    this.samples[this.cursor]=dt*1000;
    this.cursor=(this.cursor+1)%this.capacity;
    this.count=Math.min(this.capacity,this.count+1);
    if(now-this.lastDraw<1000)return;
    this.lastDraw=now;
    const values=Array.from(this.samples.subarray(0,this.count)).sort((a,b)=>a-b);
    const sum=values.reduce((a,b)=>a+b,0),p95=values[Math.ceil(values.length*.95)-1];
    const quality=this.game.quality.snapshot(),info=this.game.renderer.info.render;
    this.report={
      profile:'local-frame-monitor-v1',sampleFrames:values.length,sampleSeconds:sum/1000,
      fps:1000*values.length/sum,p95FrameMs:p95,slowFramePercent:100*values.filter(v=>v>1000/30).length/values.length,
      drawCalls:info.calls,triangles:info.triangles,pixelRatio:quality.pixelRatio,
      quality:quality.effective,softwareRenderer:quality.softwareRenderer,
      viewport:[innerWidth,innerHeight]
    };
    const r=this.report;
    this.panel.textContent=`PERF · ${r.fps.toFixed(1)} FPS · P95 ${r.p95FrameMs.toFixed(1)} ms\n${r.drawCalls} calls · ${r.triangles} tris · DPR ${r.pixelRatio.toFixed(2)}\n${r.quality.toUpperCase()} · ${r.sampleFrames} frames · ${r.slowFramePercent.toFixed(0)}% >33ms`;
  }
  snapshot(){return this.enabled?{enabled:true,report:this.report}: {enabled:false}}
}
