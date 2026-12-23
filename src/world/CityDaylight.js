// Visual-only fixed time presets. The existing world and physics are never rebuilt.
export const TIME_OF_DAY=Object.freeze({
  morning:Object.freeze({background:0xc5e1f4,fog:0xc4d9e7,density:.0012,skyTop:0x76b9ed,skyBottom:0xe0edf3,hemi:0xe5f3ff,ground:0x89969b,ambient:0xdce8f0,sun:0xffe2b4,rim:0xb8dcff,fill:0xe0efff,intensity:[2.35,.52,2.4,.32,.22],sunPosition:[95,115,-65],road:0x4b5257,walk:0x858c8c,windows:0x678797,shops:0x9f9581,emissiveScale:.08,glowScale:0}),
  evening:Object.freeze({background:0xe6b397,fog:0xd3a897,density:.00165,skyTop:0x8196ce,skyBottom:0xffba80,hemi:0xffdec6,ground:0x8d7770,ambient:0xe8c8bc,sun:0xffa65e,rim:0x91a5db,fill:0xe1b5a2,intensity:[1.8,.45,2.15,.45,.25],sunPosition:[-145,45,75],road:0x414850,walk:0x777a7b,windows:0x8a8392,shops:0xd7b58a,emissiveScale:.45,glowScale:.4}),
  night:Object.freeze({})
});
export const normalizeTimeOfDay=value=>typeof value==='string'&&Object.hasOwn(TIME_OF_DAY,value)?value:'morning';
export class CityDaylight {
  constructor(city,road,facades){
    this.city=city;this.road=road;this.facades=facades;this.applyVisual=[];this.celestial=[];
    const bind=(object,key,dayValue)=>{
      const original=object[key];
      this.applyVisual.push(p=>{object[key]=p?dayValue(p,original):original});
    };
    const color=(object,dayValue)=>{
      const original=object.getHex();
      this.applyVisual.push(p=>object.setHex(p?dayValue(p):original));
    };
    city.group.traverse(obj=>{
      const m=obj.material;if(!m||Array.isArray(m))return;
      if(m.emissive?.isColor)bind(m,'emissiveIntensity',(p,v)=>v*p.emissiveScale);
      if(m.uniforms?.top?.value?.isColor){color(m.uniforms.top.value,p=>p.skyTop);color(m.uniforms.bottom.value,p=>p.skyBottom)}
      const hex=m.color?.getHex?.();
      if(obj.isPoints&&hex===0xd6e7ff||obj.isMesh&&hex===0xffedcf){this.celestial.push({obj});bind(obj,'visible',()=>false)}
      if(m.transparent&&(hex===0xffb259||hex===0x269ddd))bind(m,'opacity',(p,v)=>v*p.glowScale);
    });
    ['hemi','ambient','sun','rim','fill'].forEach((n,i)=>bind(city[n],'intensity',p=>p.intensity[i]));
    const pos=city.sun.position.toArray();
    this.applyVisual.push(p=>city.sun.position.set(...(p?p.sunPosition:pos)));
    // Walls keep their own paint by day and dim at night.
    if(city.wallMaterial)color(city.wallMaterial.color,()=>0xffffff);
    for(const n of ['road','walk'])color(road[n].color,p=>p[n]);
  }
  apply(mode){
    const p=mode==='night'?null:TIME_OF_DAY[mode],c=this.city;
    for(const apply of this.applyVisual)apply(p);
    if(p){
      c.scene.background.setHex(p.background);c.scene.fog.color.setHex(p.fog);c.scene.fog.density=p.density;
      c.hemi.color.setHex(p.hemi);c.hemi.groundColor.setHex(p.ground);
      for(const n of ['ambient','sun','rim','fill'])c[n].color.setHex(p[n]);
      for(const n of ['windows','shops'])this.facades[n]?.material.color.setHex(p[n]);
    }
    document.documentElement.dataset.timeOfDay=mode;
  }
}
