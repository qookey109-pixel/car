// How finely the city is drawn: 低, 中 or 高, picked by the player or worked out by the game
// (自動). Only the picture changes: the rules, speeds and what is solid are the same on all three.
// No drawing in here, so tests can run it on its own.
//
// Code that draws asks `quality.level` ('low', 'mid', 'high') or `quality.spec`, and is told of a
// change through `quality.on(fn)`; fn(level) is called after the change, never in the middle of a frame.
export const CHOICES=Object.freeze(['auto','low','mid','high']);
export const NAMES=Object.freeze({auto:'自動',low:'低',mid:'中',high:'高'});
const ORDER=['low','mid','high'];

// ratio: picture points per screen point at most, floor: the coarsest it may get. calls and
// triangles: the most one frame may draw, every pass counted; shape: how finely things are modelled.
// The first column is a phone or tablet, the second a computer.
export const LEVELS=Object.freeze({
  low:[{ratio:1.35,floor:.6,calls:95,triangles:130000,shape:0},{ratio:1.35,floor:.6,calls:190,triangles:260000,shape:0}],
  mid:[{ratio:1.35,floor:.8,calls:110,triangles:200000,shape:1},{ratio:1.5,floor:.8,calls:230,triangles:600000,shape:1}],
  high:[{ratio:1.5,floor:1,calls:240,triangles:600000,shape:2},{ratio:2,floor:1,calls:520,triangles:2200000,shape:2}]
});
export const specOf=(level,touch)=>LEVELS[level][touch?0:1];

// What a browser tells about the machine is little, and partly rounded or hidden: a first guess,
// put right by makePace once the game runs. gpu: the name the graphics driver gives, cores and
// memory (GB): undefined where the browser keeps them to itself.
export function guess({touch=false,gpu='',cores,memory}={}){
  const g=gpu.toLowerCase();
  if(/swiftshader|llvmpipe|softpipe|basic render|software/.test(g))return 'low';
  if(touch){
    if(memory<=3||cores<=4)return 'low';
    const adreno=Number(/adreno\D*(\d{3})/.exec(g)?.[1]),mali=Number(/mali-g(\d+)/.exec(g)?.[1]),exynos=Number(/xclipse\D*(\d+)/.exec(g)?.[1]);
    if(adreno)return adreno<640?'low':adreno>=730&&!(memory<8)?'high':'mid';
    if(/mali-[4t]|powervr/.test(g)||mali&&(mali<72||mali>=300&&mali<600))return 'low';
    if((mali>=710||/immortalis/.test(g)||exynos>=920)&&!(memory<8))return 'high';
    return 'mid';
  }
  if(cores<=2||memory<=3)return 'low';
  if(/geforce|nvidia|rtx|gtx|quadro|radeon (rx|pro)|\barc\b|apple m\d/.test(g)&&!/geforce (gt |[2-8]\d\d\b|[2-9]\d\dm)/.test(g))return 'high';
  // Older built-in graphics cannot keep up with a large window.
  if(/hd graphics( [2-5]\d{3}?\b|\b(?! [5-9]\d\d))/.test(g))return 'low';
  return 'mid';
}

// Watches how smoothly the game runs and says what to change. Feed it the seconds of each frame
// while driving; it answers null, or {ratio} (a coarser picture, which nobody notices much) or
// {level} (one step down). Going up is never done on the road: `ready` turns true after a long
// smooth stretch, and the game takes it up when a menu is open. A level that proved too heavy
// is not tried again, so nothing flips back and forth.
export const SLOW=1/42,WINDOW=120,SMOOTH=18;
export function makePace({level,touch=false,auto=true,tooHeavy=null,dots=3}){
  let spec=specOf(level,touch),scale=1,sum=0,n=0,squares=0,slow=0,smooth=0,rest=3,locked=false,trial=null,long=0,count=0,crawls=0;
  const down=()=>{tooHeavy=level;level=ORDER[ORDER.indexOf(level)-1];spec=specOf(level,touch);scale=1;rest=3;slow=0;trial=null;return {level};},fresh=()=>{sum=n=squares=slow=long=count=crawls=0;},heavy=()=>tooHeavy&&ORDER.indexOf(tooHeavy);
  // dots: what the screen itself has; the coarsest picture is counted from there.
  const fine=()=>Math.min(spec.ratio,dots);
  return {
    get level(){return level;},get scale(){return scale;},get tooHeavy(){return tooHeavy;},get locked(){return locked;},
    get ready(){const i=ORDER.indexOf(level);return auto&&!locked&&smooth>=SMOOTH&&i<2&&!(tooHeavy&&i+1>=heavy());},
    get next(){return ORDER[ORDER.indexOf(level)+1];},
    // The player chose, or the game took up what it offered.
    use(to,{by=auto}={}){auto=by;level=to;spec=specOf(to,touch);scale=1;smooth=0;locked=false;trial=null;rest=3;fresh();},
    // After a jump to another place the streets are still being built: that is no slow machine.
    pause(seconds=2){rest=Math.max(rest,seconds);fresh();},
    frame(elapsed){
      // Under twelve pictures a second, twice running: no waiting and no small steps.
      long+=elapsed;count++;
      if(long>=1.5){
        crawls=long/count>1/12?crawls+1:0;long=count=0;
        if(crawls>1&&!locked){
          crawls=sum=n=squares=0;const least=specOf(auto?'low':level,touch).floor;if(auto&&level!=='low')return down();
          if(scale*fine()>least*1.001){scale=least/fine();trial=null;return {ratio:scale};}
        }
      }
      if(rest>0){rest-=elapsed;return null;}
      sum+=elapsed;squares+=elapsed*elapsed;if(++n<WINDOW&&sum<3)return null;
      const mean=sum/n,spread=Math.sqrt(Math.max(0,squares/n-mean*mean)),steady=spread<mean*.16;sum=n=squares=0;
      if(mean<1/54){smooth++;slow=0;trial=null;return null;}
      smooth=0;if(mean<=SLOW||locked){slow=0;return null;}
      // Some phones hold every page at thirty frames a second to save the battery. Then a coarser
      // picture changes nothing: put it back and leave it.
      if(trial&&steady&&Math.abs(mean-trial.mean)<trial.mean*.04&&Math.abs(mean-1/30)<1/400){scale=trial.scale;locked=true;trial=null;return {ratio:scale};}
      // Far too slow for a coarser picture to help: straight on to the plainer level.
      if(auto&&level!=='low'&&mean>1/26&&++slow>1)return down();
      const least=auto&&level!=='low'?spec.floor:specOf('low',touch).floor;
      if(scale*fine()>least*1.001){trial=steady?{mean,scale}:null;scale=Math.max(least/fine(),scale*.85);return {ratio:scale};}
      trial=null;
      // Two slow stretches in a row at the coarsest picture: this level is too much here.
      if(!auto||level==='low'||++slow<2)return null;
      return down();
    }
  };
}

// The one in use. main.js sets it; everything that draws may read it.
const listeners=new Set();
export const quality={
  level:'low',touch:false,get spec(){return specOf(this.level,this.touch);},
  on(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
  set(level){if(level===this.level)return;this.level=level;for(const fn of listeners)fn(level);}
};
