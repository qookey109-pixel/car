// Visual-only fixed time presets. The existing world and physics are never rebuilt.
export const TIME_OF_DAY=Object.freeze({
  morning:Object.freeze({label:'早上 08:00',background:0xc5e1f4,fog:0xc4d9e7,density:.0012,skyTop:0x76b9ed,skyBottom:0xe0edf3,hemi:0xe5f3ff,ground:0x89969b,ambient:0xdce8f0,sun:0xffe2b4,rim:0xb8dcff,fill:0xe0efff,intensity:[2.35,.52,2.4,.32,.22],sunPosition:[95,115,-65],road:0x4b5257,walk:0x858c8c,windows:0x678797,shops:0x9f9581,emissiveScale:.08,glowScale:0}),
  evening:Object.freeze({label:'傍晚 17:30',background:0xe6b397,fog:0xd3a897,density:.00165,skyTop:0x8196ce,skyBottom:0xffba80,hemi:0xffdec6,ground:0x8d7770,ambient:0xe8c8bc,sun:0xffa65e,rim:0x91a5db,fill:0xe1b5a2,intensity:[1.8,.45,2.15,.45,.25],sunPosition:[-145,45,75],road:0x414850,walk:0x777a7b,windows:0x8a8392,shops:0xd7b58a,emissiveScale:.45,glowScale:.4}),
  night:Object.freeze({label:'晚上 21:00'})
});
export const normalizeTimeOfDay=value=>typeof value==='string'&&Object.hasOwn(TIME_OF_DAY,value)?value:'morning';
export class CityDaylight {
  constructor(city,roadMaterials,facadeLights){
    this.city=city;this.road=roadMaterials;this.facades=facadeLights;
    this.materials=new Map();this.sky=[];this.celestial=[];this.glow=[];
    city.group.traverse(obj=>{
      const m=obj.material;if(!m||Array.isArray(m))return;
      if(!this.materials.has(m)&&m.emissive?.isColor)this.materials.set(m,m.emissiveIntensity);
      if(m.uniforms?.top?.value?.isColor&&m.uniforms?.bottom?.value?.isColor)this.sky.push({m,top:m.uniforms.top.value.getHex(),bottom:m.uniforms.bottom.value.getHex()});
      const hex=m.color?.getHex?.();
      if(obj.isPoints&&hex===0xd6e7ff||obj.isMesh&&hex===0xffedcf)this.celestial.push({obj,visible:obj.visible});
      if(m.transparent&&(hex===0xffb259||hex===0x269ddd))this.glow.push({m,opacity:m.opacity});
    });
    this.lightNames=['hemi','ambient','sun','rim','fill'];
    this.intensities=this.lightNames.map(n=>city[n].intensity);
    this.sunPosition=city.sun.position.clone();
    this.roadColor=this.road.road.color.getHex();this.walkColor=this.road.walk.color.getHex();
  }
  apply(mode){
    const p=TIME_OF_DAY[normalizeTimeOfDay(mode)],night=mode==='night',c=this.city;
    this.lightNames.forEach((n,i)=>{c[n].intensity=night?this.intensities[i]:p.intensity[i]});
    if(night)c.sun.position.copy(this.sunPosition);else c.sun.position.set(...p.sunPosition);
    for(const {m,top,bottom} of this.sky){m.uniforms.top.value.setHex(night?top:p.skyTop);m.uniforms.bottom.value.setHex(night?bottom:p.skyBottom)}
    for(const {obj,visible} of this.celestial)obj.visible=night?visible:false;
    for(const {m,opacity} of this.glow)m.opacity=night?opacity:opacity*p.glowScale;
    for(const [m,level] of this.materials)m.emissiveIntensity=night?level:level*p.emissiveScale;
    this.road.road.color.setHex(night?this.roadColor:p.road);
    this.road.walk.color.setHex(night?this.walkColor:p.walk);
    if(!night){
      c.scene.background.setHex(p.background);c.scene.fog.color.setHex(p.fog);c.scene.fog.density=p.density;
      c.hemi.color.setHex(p.hemi);c.hemi.groundColor.setHex(p.ground);
      for(const n of ['ambient','sun','rim','fill'])c[n].color.setHex(p[n]);
      this.facades.windows?.material.color.setHex(p.windows);
      this.facades.shops?.material.color.setHex(p.shops);
    }
    document.documentElement.dataset.timeOfDay=mode;
  }
}
