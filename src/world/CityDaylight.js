// Visual-only fixed time presets. The existing world and physics are never rebuilt.
export const TIME_OF_DAY=Object.freeze({
  morning:Object.freeze({background:0xc5e1f4,fog:0xc4d9e7,density:.0012,skyTop:0x76b9ed,skyBottom:0xe0edf3,hemi:0xe5f3ff,ground:0x89969b,ambient:0xdce8f0,sun:0xffe2b4,rim:0xb8dcff,fill:0xe0efff,intensity:[2.35,.52,2.4,.32,.22],sunPosition:[95,115,-65],road:0x4b5257,walk:0x858c8c,windows:0x678797,shops:0x9f9581,emissiveScale:.08,glowScale:0}),
  evening:Object.freeze({background:0xe6b397,fog:0xd3a897,density:.00165,skyTop:0x8196ce,skyBottom:0xffba80,hemi:0xffdec6,ground:0x8d7770,ambient:0xe8c8bc,sun:0xffa65e,rim:0x91a5db,fill:0xe1b5a2,intensity:[1.8,.45,2.15,.45,.25],sunPosition:[-145,45,75],road:0x414850,walk:0x777a7b,windows:0x8a8392,shops:0xd7b58a,emissiveScale:.45,glowScale:.4}),
  night:Object.freeze({})
});
